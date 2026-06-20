import { SYSTEM_PROMPT } from './systemPrompt.js';
import fs from 'fs';
import { getProjectPath, listFiles, readFile, writeFile, deleteFile, editFile, createFolder, resolveProjectPath } from './fileManager.js';
import { formatSkillsForPrompt, getAllSkills } from './skillMarketplace.js';
import { formatCodingBoostPrompt, getCodingBoostSettings } from './modelImprovement.js';
import { removeImageBackground, sanitizeAssetName } from './assetManager.js';
import { loadConversationHistory, saveConversationHistory, upsertProject } from './projectStore.js';

function normalizeBaseUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}

function historyMessageToText(message) {
  if (!message || typeof message !== 'object') return '';

  if (message.role === 'user' || message.role === 'assistant' || message.role === 'system') {
    const content = typeof message.content === 'string' ? message.content : '';
    const toolCalls = Array.isArray(message.tool_calls) && message.tool_calls.length > 0
      ? `\nTool calls: ${message.tool_calls.map(toolCall => toolCall.function?.name || 'unknown').join(', ')}`
      : '';
    return `${message.role.toUpperCase()}: ${content}${toolCalls}`.trim();
  }

  if (message.role === 'tool') {
    const content = typeof message.content === 'string' ? message.content : JSON.stringify(message.content ?? '');
    return `TOOL RESULT (${message.tool_call_id || 'unknown'}): ${content}`;
  }

  return `${message.role || 'message'}: ${JSON.stringify(message).slice(0, 1000)}`;
}

function formatHistoryForCompaction(history) {
  const formatted = history
    .map(historyMessageToText)
    .filter(Boolean)
    .join('\n\n---\n\n');

  return formatted.length > 55000
    ? `${formatted.slice(0, 22000)}\n\n...[middle trimmed for compaction]...\n\n${formatted.slice(-30000)}`
    : formatted;
}

function buildFallbackCompactSummary(history, projectName) {
  const userMessages = history
    .filter(message => message.role === 'user' && typeof message.content === 'string')
    .map(message => message.content.trim())
    .filter(Boolean);
  const assistantMessages = history
    .filter(message => message.role === 'assistant' && typeof message.content === 'string')
    .map(message => message.content.trim())
    .filter(Boolean);
  const toolNames = history
    .flatMap(message => Array.isArray(message.tool_calls) ? message.tool_calls : [])
    .map(toolCall => toolCall.function?.name)
    .filter(Boolean);
  const fileMentions = historyMessageToText({ role: 'system', content: formatHistoryForCompaction(history) })
    .match(/(?:src|server|public|projects|dist)\/[\w./-]+|[\w.-]+\.(?:js|jsx|css|html|json|md|png|jpg|webp)/g) || [];
  const uniqueFiles = [...new Set(fileMentions)].slice(0, 40);
  const lastUserMessages = userMessages.slice(-8);
  const lastAssistantMessages = assistantMessages.slice(-5);

  return [
    `Project: ${projectName || 'unknown'}`,
    '',
    'Compacted conversation summary:',
    userMessages[0] ? `- Original user goal: ${userMessages[0]}` : '- Original user goal: not captured.',
    lastUserMessages.length > 0 ? `- Recent user requests: ${lastUserMessages.join(' | ')}` : '- Recent user requests: none captured.',
    lastAssistantMessages.length > 0 ? `- Recent assistant outcomes: ${lastAssistantMessages.join(' | ')}` : '- Recent assistant outcomes: none captured.',
    toolNames.length > 0 ? `- Tools used: ${[...new Set(toolNames)].join(', ')}` : '- Tools used: none captured.',
    uniqueFiles.length > 0 ? `- Files/assets mentioned: ${uniqueFiles.join(', ')}` : '- Files/assets mentioned: none captured.',
    '',
    'Continue from this compacted state. Use the repository files as source of truth before making future edits.'
  ].join('\n');
}

async function summarizeConversation(history, projectName) {
  const fallbackSummary = buildFallbackCompactSummary(history, projectName);
  const baseUrl = normalizeBaseUrl(process.env.AI_BASE_URL);
  const apiKey = process.env.AI_API_KEY || '';
  const modelId = process.env.AI_MODEL_ID || '';

  if (!baseUrl || !apiKey || !modelId || history.length === 0) {
    return fallbackSummary;
  }

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: modelId,
        stream: false,
        temperature: 0.1,
        max_tokens: 1400,
        messages: [
          {
            role: 'system',
            content: 'You compact Buildora AI app-builder conversations. Produce a dense but readable summary that preserves the user goal, decisions, current app state, files changed, assets requested/uploaded, bugs fixed, remaining tasks, and any important constraints. Do not invent facts.'
          },
          {
            role: 'user',
            content: `Project name: ${projectName || 'unknown'}\n\nConversation/tool history to compact:\n\n${formatHistoryForCompaction(history)}`
          }
        ]
      }),
      signal: AbortSignal.timeout(25000)
    });

    if (!response.ok) {
      return fallbackSummary;
    }

    const data = await response.json();
    const summary = data.choices?.[0]?.message?.content?.trim();
    return summary || fallbackSummary;
  } catch {
    return fallbackSummary;
  }
}

const UPLOADED_ASSET_MESSAGE_PATTERN = /^Generated asset "([^"]+)" is uploaded at (.+?)\. Please use this asset in the project\.$/;
const NEGATIVE_ASSET_PATTERN = /\b(no|without|skip|avoid)\s+(custom\s+)?(image|images|asset|assets|sprite|sprites|art|backgrounds?)\b/i;
const DIRECT_ASSET_PATTERN = /\b(sprite\s*sheet|sprite|sprites|2d\s+asset|2d\s+assets|asset\s+prompt|image\s+generator|generate\s+(an?\s+)?(image|asset|sprite|character|icon|background)|character\s+asset|tile\s*set|tileset|game\s+asset|background\s+image|transparent\s+png|pixel\s+art)\b/i;
const GAME_VISUAL_PATTERN = /\b(flappy|platformer|runner|side\s*scroller|top\s*down|shooter|arcade|rpg|metroidvania|mario|sonic|space\s+invader|2d\s+game|game)\b/i;
const APP_ONLY_PATTERN = /\b(calculator|todo|to-do|dashboard|admin|crm|portfolio|landing\s+page|form|auth|login|settings|kanban|calendar|chat\s+app)\b/i;

function shouldRequireAssetRequest(message = '') {
  const text = String(message || '').trim();
  if (!text || UPLOADED_ASSET_MESSAGE_PATTERN.test(text) || NEGATIVE_ASSET_PATTERN.test(text)) {
    return false;
  }

  if (DIRECT_ASSET_PATTERN.test(text)) {
    return true;
  }

  const wantsGameVisuals = GAME_VISUAL_PATTERN.test(text)
    && !APP_ONLY_PATTERN.test(text)
    && !/\b(text\s*only|css\s*only|placeholder\s*only|wireframe)\b/i.test(text);

  return wantsGameVisuals;
}

function formatAssetWorkflowPrompt(message, mode) {
  if (!shouldRequireAssetRequest(message)) return '';

  const buildModeRule = mode === 'plan'
    ? '- In Plan Mode, include a clear asset-request step and the exact prompt style you will use after approval.'
    : '- In Build Mode, your first tool call for this turn MUST be request_asset before run_command, write_file, or edit_file.';

  return `

## Asset Request Required For This Turn
The current user request needs custom 2D/game/image assets. Buildora has no image generator API key, so you must ask the user to generate the asset externally.
${buildModeRule}
- Use request_asset for the highest-value visual first: sprite sheet, main character, game object, tile set, background, icon, or UI art.
- The request_asset prompt must be copy-ready for an image generator and include style, dimensions, transparent/solid background, frame layout if animated, and consistency notes.
- Suggest a targetPath under src/assets/generated/.
- After the user uploads the generated image, use that uploaded path in the project and call remove_background when transparency is needed.`;
}

function buildFallbackAssetRequest(message = '') {
  const text = String(message || '').trim();
  const lowerText = text.toLowerCase();
  const wantsBackground = /\b(background|sky|scene|environment|landscape)\b/i.test(text)
    && !/\b(sprite|character|player|enemy|bird|hero)\b/i.test(text);
  const wantsTiles = /\b(tile\s*set|tileset|platform\s+tiles|terrain)\b/i.test(text);
  const wantsIcon = /\b(icon|logo|badge)\b/i.test(text);
  const wantsSpriteSheet = /\b(sprite\s*sheet|animation|animated|flappy|bird|character|player|enemy|hero|game)\b/i.test(text);

  let name = 'Main 2D Game Asset';
  let assetType = '2d_asset';
  let promptFocus = 'a polished 2D game asset';
  let notes = 'Upload the generated image here. Keep the style consistent with the app.';

  if (wantsTiles) {
    name = 'Game Tile Set';
    assetType = 'tile_set';
    promptFocus = 'a seamless 2D game tile set with ground, platform, obstacle, and decorative tiles';
    notes = 'A square tile sheet such as 1024x1024 works best.';
  } else if (wantsBackground) {
    name = 'Game Background';
    assetType = 'background';
    promptFocus = 'a wide 2D game background environment';
    notes = 'Use a wide background image, for example 1792x1024 or 1536x864.';
  } else if (wantsIcon) {
    name = 'App Icon';
    assetType = 'icon';
    promptFocus = 'a crisp app icon or game logo mark';
    notes = 'A square PNG works best.';
  } else if (wantsSpriteSheet) {
    name = lowerText.includes('flappy') || lowerText.includes('bird')
      ? 'Flappy Bird Sprite Sheet'
      : 'Main Character Sprite Sheet';
    assetType = 'sprite_sheet';
    promptFocus = 'a sprite sheet for the main playable 2D character';
    notes = 'Use transparent or flat solid background. Buildora can remove simple backgrounds after upload.';
  }

  const prompt = [
    `Create ${promptFocus} for this web app/game request: "${text || 'a 2D web game'}".`,
    'Style: clean modern 2D game art, vibrant but readable, consistent lighting, sharp edges, high contrast against the background.',
    assetType === 'sprite_sheet'
      ? 'Layout: sprite sheet grid with 4-8 evenly spaced frames, same character size in every frame, idle/flap/run motion depending on the game, no text labels.'
      : 'Composition: centered, production-ready, no watermark, no text labels unless specifically requested.',
    assetType === 'background'
      ? 'Background: full scene image with clear playable foreground/midground separation.'
      : 'Background: transparent if supported, otherwise a single flat bright color that can be removed cleanly.',
    'Output: PNG or WebP, game-ready, no mockup frame, no UI chrome.'
  ].join(' ');

  return {
    name,
    assetType,
    prompt,
    targetPath: `src/assets/generated/${sanitizeAssetName(name)}.png`,
    notes
  };
}

const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "run_command",
      description: "Execute a terminal command in the project directory. Use for npm install, creating projects, starting dev servers, etc.",
      parameters: {
        type: "object",
        properties: {
          command: { type: "string", description: "The command to execute" },
          background: { type: "boolean", description: "Run in background (for dev servers). Default: false" }
        },
        required: ["command"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description: "Create a new file or overwrite an existing file with the given content.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "File path relative to project root" },
          content: { type: "string", description: "File content to write" }
        },
        required: ["path", "content"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "edit_file",
      description: "Edit a specific section of an existing file by replacing content.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "File path relative to project root" },
          search: { type: "string", description: "The exact content to search for and replace" },
          replace: { type: "string", description: "The replacement content" }
        },
        required: ["path", "search", "replace"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "delete_file",
      description: "Delete a file or directory.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "File path relative to project root" }
        },
        required: ["path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "create_folder",
      description: "Create a new directory.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Directory path relative to project root" }
        },
        required: ["path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read the contents of a file.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "File path relative to project root" }
        },
        required: ["path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "list_files",
      description: "List all files and directories in a path.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Directory path relative to project root. Use '.' for project root" }
        },
        required: ["path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "request_asset",
      description: "Ask the user to generate a sprite sheet, 2D character, icon, background, tile, texture, or UI image with an external image generator. For games, sprites, 2D assets, image-generation requests, and custom visual assets, use this before writing placeholder-only code because no image generator API key is available.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Short asset name, for example 'bird sprite sheet'." },
          assetType: { type: "string", description: "Asset category such as sprite_sheet, character, background, tile_set, icon, texture, or ui." },
          prompt: { type: "string", description: "Complete prompt the user can copy into an external image generator." },
          targetPath: { type: "string", description: "Suggested project path where the final image should be used, usually under src/assets/generated/." },
          notes: { type: "string", description: "Optional short notes about size, transparency, animation frames, or style consistency." }
        },
        required: ["name", "prompt"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "remove_background",
      description: "Remove a simple solid or near-solid background from an uploaded image and save a transparent PNG in the project.",
      parameters: {
        type: "object",
        properties: {
          inputPath: { type: "string", description: "Existing image path relative to the project root." },
          outputPath: { type: "string", description: "Transparent PNG output path relative to the project root." },
          tolerance: { type: "number", description: "Background color tolerance from 4 to 96. Default: 38." }
        },
        required: ["inputPath"]
      }
    }
  }
];

export function createAIHandler(wsBroadcast, terminalManager) {
  const conversations = new Map();
  const skillById = new Map(getAllSkills().map(skill => [skill.id, skill]));

  function ensureConversation(sessionId) {
    if (!conversations.has(sessionId)) {
      conversations.set(sessionId, loadConversationHistory(sessionId));
    }

    return conversations.get(sessionId);
  }

  function normalizeSkills(skills = []) {
    if (!Array.isArray(skills)) return [];

    return skills
      .map(skill => {
        if (typeof skill === 'string') return skillById.get(skill);
        if (skill?.id && skillById.has(skill.id)) return skillById.get(skill.id);
        return null;
      })
      .filter(Boolean)
      .slice(0, 8);
  }

  function parseToolArguments(toolCall) {
    try {
      return JSON.parse(toolCall?.function?.arguments || '{}');
    } catch {
      return {};
    }
  }

  function formatHistoryForClient(history) {
    const clientMessages = [];

    for (const message of history) {
      if (message.role === 'user') {
        clientMessages.push({ role: 'user', content: message.content });

        const uploadedMatch = String(message.content || '').match(UPLOADED_ASSET_MESSAGE_PATTERN);
        if (uploadedMatch) {
          clientMessages.splice(clientMessages.length - 1, 0, {
            role: 'asset_uploaded',
            name: uploadedMatch[1],
            path: uploadedMatch[2],
            backgroundRemoved: uploadedMatch[2].endsWith('-transparent.png')
          });
        }

        continue;
      }

      if (message.role === 'assistant') {
        if (message.content) {
          clientMessages.push({ role: 'assistant', content: message.content });
        }

        for (const toolCall of message.tool_calls || []) {
          const toolName = toolCall.function?.name;
          const args = parseToolArguments(toolCall);

          if (toolName === 'request_asset') {
            const name = typeof args.name === 'string' && args.name.trim()
              ? args.name.trim()
              : 'Generated asset';
            const safeName = sanitizeAssetName(name);
            clientMessages.push({
              role: 'asset_request',
              requestId: toolCall.id || `asset-${clientMessages.length}`,
              name,
              assetType: args.assetType || '2d_asset',
              prompt: args.prompt || '',
              targetPath: args.targetPath || `src/assets/generated/${safeName}.png`,
              notes: args.notes || ''
            });
          }
        }
      }
    }

    return clientMessages;
  }

  async function streamChat(ws, { sessionId, message, mode, projectName, skills }) {
    const activeProjectName = projectName || 'default';
    const history = ensureConversation(sessionId);
    const isFirstPrompt = history.length === 0;
    const boostSettings = getCodingBoostSettings();
    let projectFiles = [];

    try {
      const projectDir = getProjectPath(activeProjectName);
      if (fs.existsSync(projectDir)) {
        projectFiles = listFiles(projectDir, projectDir)
          .filter(file => file.type === 'file')
          .map(file => file.path);
      }
    } catch {
      projectFiles = [];
    }

    const modeInstruction = mode === 'plan'
      ? '\n\n[MODE: PLAN] — The user wants you to create a detailed plan first. Create a numbered step-by-step implementation plan. Do NOT execute any tools yet. Present the plan and wait for approval.'
      : '\n\n[MODE: BUILD] — Immediately start building. Use tools to create/edit files and run commands.';

    const systemMessage = {
      role: 'system',
      content: SYSTEM_PROMPT
        + modeInstruction
        + formatAssetWorkflowPrompt(message, mode)
        + (projectName ? `\n\nCurrent project name: ${projectName}` : '')
        + formatSkillsForPrompt(normalizeSkills(skills))
        + formatCodingBoostPrompt({
          level: boostSettings.level,
          isFirstPrompt,
          projectName,
          projectFiles
        })
    };

    history.push({ role: 'user', content: message });
    saveConversationHistory(sessionId, history);
    upsertProject(activeProjectName, {
      sessionId,
      mode,
      skills: normalizeSkills(skills),
      initialPrompt: isFirstPrompt ? message : undefined,
      lastMessage: message
    });

    // Build messages from history each time - single source of truth
    const baseUrl = normalizeBaseUrl(process.env.AI_BASE_URL);
    const apiKey = process.env.AI_API_KEY || '';
    const modelId = process.env.AI_MODEL_ID || '';

    if (!baseUrl || !apiKey || !modelId) {
      ws.send(JSON.stringify({
        type: 'ai_error',
        error: 'AI not configured. Please set AI_BASE_URL, AI_API_KEY, and AI_MODEL_ID in Settings.'
      }));
      return;
    }

    try {
      let continueLoop = true;
      let loopCount = 0;
      const MAX_LOOPS = 20; // safety limit
      const forceAssetRequest = mode !== 'plan' && shouldRequireAssetRequest(message);

      while (continueLoop && loopCount < MAX_LOOPS) {
        continueLoop = false;
        loopCount++;

        // Always rebuild messages from history
        const messages = [systemMessage, ...history];

        const response = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: modelId,
            messages,
            tools: TOOL_DEFINITIONS,
            tool_choice: forceAssetRequest && loopCount === 1
              ? { type: 'function', function: { name: 'request_asset' } }
              : 'auto',
            stream: true,
            temperature: boostSettings.enabled ? 0.2 : undefined
          })
        });

        if (!response.ok) {
          const errText = await response.text();
          ws.send(JSON.stringify({ type: 'ai_error', error: `API Error ${response.status}: ${errText}` }));
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentContent = '';
        let toolCalls = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (data === '[DONE]') continue;

            try {
              const parsed = JSON.parse(data);
              const delta = parsed.choices?.[0]?.delta;
              if (!delta) continue;

              // Stream text content to client
              if (delta.content) {
                currentContent += delta.content;
                ws.send(JSON.stringify({ type: 'ai_stream', content: delta.content }));
              }

              // Accumulate tool calls
              if (delta.tool_calls) {
                for (const tc of delta.tool_calls) {
                  if (tc.index !== undefined) {
                    if (!toolCalls[tc.index]) {
                      toolCalls[tc.index] = { id: tc.id || '', function: { name: '', arguments: '' } };
                    }
                    if (tc.id) toolCalls[tc.index].id = tc.id;
                    if (tc.function?.name) toolCalls[tc.index].function.name = tc.function.name;
                    if (tc.function?.arguments) toolCalls[tc.index].function.arguments += tc.function.arguments;
                  }
                }
              }
            } catch { /* skip parse errors in stream */ }
          }
        }

        // Handle tool calls
        const completedToolCalls = toolCalls.filter(Boolean).filter(tc => tc.function?.name);
        const hasAssetToolCall = completedToolCalls.some(tc => tc.function?.name === 'request_asset');
        if (forceAssetRequest && loopCount === 1 && !hasAssetToolCall) {
          completedToolCalls.unshift({
            id: `fallback_asset_${Date.now().toString(36)}`,
            function: {
              name: 'request_asset',
              arguments: JSON.stringify(buildFallbackAssetRequest(message))
            }
          });
        }

        if (completedToolCalls.length > 0) {
          completedToolCalls.forEach((tc, index) => {
            if (!tc.id) tc.id = `call_${loopCount}_${index}`;
          });

          // End current stream segment (if any text was streamed)
          if (currentContent) {
            ws.send(JSON.stringify({ type: 'ai_stream_end' }));
          }

          // Push the assistant message with tool calls to history
          const assistantMsg = {
            role: 'assistant',
            content: currentContent || null,
            tool_calls: completedToolCalls.map(tc => ({
              id: tc.id,
              type: 'function',
              function: { name: tc.function.name, arguments: tc.function.arguments }
            }))
          };
          history.push(assistantMsg);
          saveConversationHistory(sessionId, history);

          // Execute each tool and push results to history
          for (const tc of completedToolCalls) {
            const fnName = tc.function.name;
            let args;
            try {
              args = JSON.parse(tc.function.arguments);
            } catch {
              args = {};
            }

            ws.send(JSON.stringify({ type: 'tool_start', tool: fnName, args }));

            let result;
            try {
              result = await executeTool(fnName, args, projectName, ws, terminalManager, sessionId, tc.id);
            } catch (err) {
              result = `Error: ${err.message}`;
            }

            ws.send(JSON.stringify({ type: 'tool_result', tool: fnName, result, args }));

            // Push tool result to history (single source of truth)
            history.push({
              role: 'tool',
              tool_call_id: tc.id,
              content: typeof result === 'string' ? result : JSON.stringify(result)
            });
            saveConversationHistory(sessionId, history);
          }

          // Continue the loop so the AI can respond after tool results
          continueLoop = true;

        } else {
          // No tool calls — pure text response, we're done
          ws.send(JSON.stringify({ type: 'ai_stream_end' }));

          if (currentContent) {
            history.push({ role: 'assistant', content: currentContent });
            saveConversationHistory(sessionId, history);
          }
        }
      }

    } catch (err) {
      console.error('AI Error:', err);
      ws.send(JSON.stringify({ type: 'ai_error', error: err.message }));
    }
  }

  function getConversationHistory(sessionId) {
    return formatHistoryForClient(ensureConversation(sessionId));
  }

  function hydrateConversation(sessionId) {
    return ensureConversation(sessionId);
  }

  async function compactConversation({ sessionId, projectName }) {
    const history = ensureConversation(sessionId);
    const beforeCount = history.length;
    const summary = await summarizeConversation(history, projectName);
    const compactedAt = new Date().toISOString();
    const compactedHistory = [
      {
        role: 'system',
        content: [
          `Buildora context was compacted at ${compactedAt}.`,
          'Use this summary as the source of prior conversation context. Read project files before making code changes when exact current code matters.',
          '',
          summary
        ].join('\n')
      },
      {
        role: 'assistant',
        content: `Context compacted. I compressed ${beforeCount} saved history item${beforeCount === 1 ? '' : 's'} into a project summary so future prompts use less context.`
      }
    ];

    conversations.set(sessionId, compactedHistory);
    saveConversationHistory(sessionId, compactedHistory);
    if (projectName) {
      upsertProject(projectName, {
        sessionId,
        lastMessage: `Compacted ${beforeCount} context item${beforeCount === 1 ? '' : 's'}`
      });
    }

    return {
      beforeCount,
      afterCount: compactedHistory.length,
      messages: formatHistoryForClient(compactedHistory)
    };
  }

  async function executeTool(name, args, projectName, ws, terminalManager, sessionId, toolCallId) {
    const activeProjectName = projectName || 'default';
    const projectDir = getProjectPath(activeProjectName);

    function requireRelativePath() {
      const relativePath = typeof args.path === 'string' ? args.path.trim() : '';
      if (!relativePath) throw new Error('Missing file path');
      return relativePath;
    }

    switch (name) {
      case 'run_command': {
        const command = typeof args.command === 'string' ? args.command.trim() : '';
        const { background } = args;

        if (!command) return 'Error: Missing command';

        return new Promise((resolve) => {
          ws.send(JSON.stringify({ type: 'terminal_command', command }));

          // Get the terminal for this session
          const terminal = terminalManager.terminals.get(sessionId);
          if (terminal && terminal.sendCommand) {
            terminal.sendCommand(command, (output) => {
              resolve(output || 'Command executed');
            }, background);
          } else if (terminalManager.createTerminal) {
            // Create terminal if it doesn't exist yet
            const newTerminal = terminalManager.createTerminal(sessionId, projectDir);
            if (newTerminal && newTerminal.sendCommand) {
              newTerminal.sendCommand(command, (output) => {
                resolve(output || 'Command executed');
              }, background);
            } else {
              resolve('Terminal not available');
            }
          } else {
            resolve('Terminal not available');
          }
        });
      }

      case 'write_file': {
        const relativePath = requireRelativePath();
        const filePath = resolveProjectPath(activeProjectName, relativePath);
        const content = typeof args.content === 'string' ? args.content : String(args.content ?? '');
        writeFile(filePath, content);
        ws.send(JSON.stringify({ type: 'file_operation', operation: 'create', path: relativePath }));
        wsBroadcast({ type: 'files_changed', projectName: activeProjectName });
        upsertProject(activeProjectName, { sessionId, lastMessage: `Created ${relativePath}` });
        return `File written: ${relativePath}`;
      }

      case 'edit_file': {
        const relativePath = requireRelativePath();
        const filePath = resolveProjectPath(activeProjectName, relativePath);
        const search = typeof args.search === 'string' ? args.search : '';
        const replace = typeof args.replace === 'string' ? args.replace : String(args.replace ?? '');

        if (!search) return 'Error: Missing search content.';

        const success = editFile(filePath, search, replace);
        if (success) {
          ws.send(JSON.stringify({ type: 'file_operation', operation: 'edit', path: relativePath }));
          wsBroadcast({ type: 'files_changed', projectName: activeProjectName });
          upsertProject(activeProjectName, { sessionId, lastMessage: `Edited ${relativePath}` });
          return `File edited: ${relativePath}`;
        }
        return `Error: Search block not found in file '${relativePath}'. Please verify the exact lines and spacing of the search content, or use 'write_file' to rewrite the entire file.`;
      }

      case 'delete_file': {
        const relativePath = requireRelativePath();
        if (relativePath === '.' || relativePath === '/' || relativePath === '\\') {
          return 'Error: Refusing to delete the project root.';
        }
        const filePath = resolveProjectPath(activeProjectName, relativePath);
        deleteFile(filePath);
        ws.send(JSON.stringify({ type: 'file_operation', operation: 'delete', path: relativePath }));
        wsBroadcast({ type: 'files_changed', projectName: activeProjectName });
        upsertProject(activeProjectName, { sessionId, lastMessage: `Deleted ${relativePath}` });
        return `Deleted: ${relativePath}`;
      }

      case 'create_folder': {
        const relativePath = requireRelativePath();
        const folderPath = resolveProjectPath(activeProjectName, relativePath);
        createFolder(folderPath);
        ws.send(JSON.stringify({ type: 'file_operation', operation: 'create_folder', path: relativePath }));
        wsBroadcast({ type: 'files_changed', projectName: activeProjectName });
        upsertProject(activeProjectName, { sessionId, lastMessage: `Created folder ${relativePath}` });
        return `Folder created: ${relativePath}`;
      }

      case 'read_file': {
        const relativePath = requireRelativePath();
        const filePath = resolveProjectPath(activeProjectName, relativePath);
        const content = readFile(filePath);
        return content !== null ? content : `File not found: ${relativePath}`;
      }

      case 'list_files': {
        const relativePath = typeof args.path === 'string' && args.path.trim() ? args.path.trim() : '.';
        const dirPath = relativePath === '.' ? projectDir : resolveProjectPath(activeProjectName, relativePath);
        const files = listFiles(dirPath, projectDir);
        return JSON.stringify(files, null, 2);
      }

      case 'request_asset': {
        const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : '';
        if (!prompt) return 'Error: Missing asset generation prompt.';

        const name = typeof args.name === 'string' && args.name.trim()
          ? args.name.trim()
          : 'Generated asset';
        const safeName = sanitizeAssetName(name);
        const targetPath = typeof args.targetPath === 'string' && args.targetPath.trim()
          ? args.targetPath.trim().replace(/\\/g, '/')
          : `src/assets/generated/${safeName}.png`;
        const requestId = toolCallId || `${sessionId || 'asset'}-${Date.now().toString(36)}`;

        ws.send(JSON.stringify({
          type: 'asset_request',
          requestId,
          name,
          assetType: args.assetType || '2d_asset',
          prompt,
          targetPath,
          notes: args.notes || ''
        }));

        return `Asset request shown to the user. Wait for the generated image upload, then use it from ${targetPath}.`;
      }

      case 'remove_background': {
        const inputPath = typeof args.inputPath === 'string' ? args.inputPath.trim() : '';
        if (!inputPath) return 'Error: Missing inputPath.';

        const result = await removeImageBackground(activeProjectName, {
          inputPath,
          outputPath: args.outputPath,
          tolerance: args.tolerance
        });

        ws.send(JSON.stringify({ type: 'file_operation', operation: 'remove_background', path: result.outputPath }));
        wsBroadcast({ type: 'files_changed', projectName: activeProjectName });
        upsertProject(activeProjectName, { sessionId, lastMessage: `Removed background ${result.outputPath}` });
        return `Background removed: ${result.outputPath} (${result.removedPixels} pixels made transparent).`;
      }

      default:
        return `Unknown tool: ${name}`;
    }
  }

  return { streamChat, conversations, getConversationHistory, hydrateConversation, compactConversation };
}
