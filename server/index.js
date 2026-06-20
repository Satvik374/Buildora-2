import express from 'express';
import { WebSocketServer } from 'ws';
import http from 'http';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { createAIHandler } from './ai.js';
import { createTerminalManager } from './terminal.js';
import { getProjectPath, listFiles, readFile, writeFile, resolveProjectPath } from './fileManager.js';
import { getAllSkills, recommendSkills } from './skillMarketplace.js';
import { getCodingBoostSettings, normalizeBoostLevel } from './modelImprovement.js';
import { removeImageBackground, saveGeneratedAsset } from './assetManager.js';
import { getOrCreateProjectSession, getProjectMeta, listProjects, upsertProject } from './projectStore.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// WebSocket server
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(data) {
  const msg = JSON.stringify(data);
  wss.clients.forEach(client => {
    if (client.readyState === 1) client.send(msg);
  });
}

const terminalManager = createTerminalManager(broadcast);
const aiHandler = createAIHandler(broadcast, terminalManager);

function normalizeBaseUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}

function cleanSetting(value) {
  return String(value || '').trim();
}

function formatEnvValue(value) {
  return JSON.stringify(String(value || ''));
}

function saveEnvSettings() {
  const envPath = path.join(process.cwd(), '.env');
  const envContent = [
    `AI_BASE_URL=${formatEnvValue(process.env.AI_BASE_URL)}`,
    `AI_API_KEY=${formatEnvValue(process.env.AI_API_KEY)}`,
    `AI_MODEL_ID=${formatEnvValue(process.env.AI_MODEL_ID)}`,
    `AI_CODING_BOOST=${formatEnvValue(process.env.AI_CODING_BOOST !== 'false' ? 'true' : 'false')}`,
    `AI_CODING_BOOST_LEVEL=${formatEnvValue(normalizeBoostLevel(process.env.AI_CODING_BOOST_LEVEL))}`,
    `PORT=${formatEnvValue(process.env.PORT || 3001)}`,
    ''
  ].join('\n');

  fs.writeFileSync(envPath, envContent);
}

function slugifyProjectName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 30)
    .replace(/^-|-$/g, '');
}

// --- REST API ---

// Saved projects
app.get('/api/projects', (req, res) => {
  try {
    res.json({ projects: listProjects() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/projects/:project', (req, res) => {
  try {
    const project = getProjectMeta(req.params.project);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ project });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:project/save', (req, res) => {
  try {
    const project = upsertProject(req.params.project, req.body || {});
    broadcast({ type: 'projects_changed' });
    res.json({ success: true, project });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:project/compact-context', async (req, res) => {
  try {
    const sessionId = req.body?.sessionId || getOrCreateProjectSession(req.params.project);
    const result = await aiHandler.compactConversation({
      sessionId,
      projectName: req.params.project
    });

    broadcast({ type: 'projects_changed' });
    res.json({ success: true, sessionId, ...result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Skill Marketplace
app.get('/api/skills', (req, res) => {
  const query = String(req.query.q || '').trim();
  const skills = query ? recommendSkills(query, getAllSkills().length) : getAllSkills();
  res.json({ skills, count: skills.length });
});

app.post('/api/skills/recommend', (req, res) => {
  const { prompt, limit } = req.body || {};
  const skills = recommendSkills(prompt, limit);
  res.json({ skills });
});

// AI Settings
app.post('/api/settings', (req, res) => {
  const { baseUrl, apiKey, modelId, codingBoost, codingBoostLevel } = req.body || {};

  process.env.AI_BASE_URL = baseUrl !== undefined ? normalizeBaseUrl(baseUrl) : (process.env.AI_BASE_URL || '');
  process.env.AI_MODEL_ID = modelId !== undefined ? cleanSetting(modelId) : (process.env.AI_MODEL_ID || '');
  process.env.AI_CODING_BOOST = codingBoost !== undefined
    ? (codingBoost === false ? 'false' : 'true')
    : (process.env.AI_CODING_BOOST || 'true');
  process.env.AI_CODING_BOOST_LEVEL = normalizeBoostLevel(codingBoostLevel || process.env.AI_CODING_BOOST_LEVEL);

  if (typeof apiKey === 'string' && apiKey.trim()) {
    process.env.AI_API_KEY = apiKey.trim();
  } else {
    process.env.AI_API_KEY = process.env.AI_API_KEY || '';
  }

  saveEnvSettings();
  
  res.json({ success: true });
});

app.get('/api/settings', (req, res) => {
  const codingBoost = getCodingBoostSettings();

  res.json({
    baseUrl: process.env.AI_BASE_URL || '',
    apiKey: process.env.AI_API_KEY ? '********' : '',
    modelId: process.env.AI_MODEL_ID || '',
    codingBoost,
    configured: !!(process.env.AI_BASE_URL && process.env.AI_API_KEY && process.env.AI_MODEL_ID)
  });
});

// Test AI connection
app.post('/api/test-connection', async (req, res) => {
  const { baseUrl, apiKey, modelId } = req.body || {};
  const url = normalizeBaseUrl(baseUrl || process.env.AI_BASE_URL);
  const key = cleanSetting(apiKey || process.env.AI_API_KEY);
  const model = cleanSetting(modelId || process.env.AI_MODEL_ID);

  if (!url || !key || !model) {
    return res.json({ success: false, error: 'Missing Base URL, API Key, or Model ID' });
  }

  try {
    const response = await fetch(`${url}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: 'Hi' }],
        max_tokens: 5,
        stream: false
      }),
      signal: AbortSignal.timeout(15000)
    });

    if (response.ok) {
      const data = await response.json();
      const modelUsed = data.model || model;
      res.json({ success: true, model: modelUsed, message: `Connected to ${modelUsed}` });
    } else {
      const errText = await response.text();
      res.json({ success: false, error: `API returned ${response.status}: ${errText.slice(0, 200)}` });
    }
  } catch (err) {
    const msg = err.name === 'TimeoutError' ? 'Connection timed out (15s)' : err.message;
    res.json({ success: false, error: msg });
  }
});

// Generate a clean project name/slug using AI
app.post('/api/generate-project-name', async (req, res) => {
  const { prompt } = req.body || {};
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  const url = process.env.AI_BASE_URL;
  const key = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL_ID;

  // Fallback slug generation
  const trimmedPrompt = prompt.trim();
  const fallbackSlug = slugifyProjectName(trimmedPrompt) || 'my-app';
  const fallbackTitle = trimmedPrompt.slice(0, 40) + (trimmedPrompt.length > 40 ? '...' : '');

  if (!url || !key || !model) {
    return res.json({ projectName: fallbackSlug, title: fallbackTitle });
  }

  try {
    const response = await fetch(`${url}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant. Generate a short, clean, catchy project name (slug) and title based on the user\'s prompt. Respond ONLY with a valid JSON object in the format: {"projectName": "slug", "title": "Title"}. Do not add any explanation or markdown formatting.'
          },
          {
            role: 'user',
            content: `Prompt: ${prompt}`
          }
        ],
        temperature: 0.2,
        max_tokens: 100
      }),
      signal: AbortSignal.timeout(8000)
    });

    if (response.ok) {
      const data = await response.json();
      let text = data.choices?.[0]?.message?.content?.trim() || '';
      
      // Strip markdown code block wrappers
      if (text.startsWith('```')) {
        text = text.replace(/^```(json)?\n?/, '').replace(/\n?```$/, '').trim();
      }

      try {
        const parsed = JSON.parse(text);
        if (parsed.projectName && parsed.title) {
          const normalizedSlug = slugifyProjectName(parsed.projectName) || fallbackSlug;
          const title = String(parsed.title || fallbackTitle).trim() || fallbackTitle;
          return res.json({ projectName: normalizedSlug, title });
        }
      } catch (err) {
        console.error('Failed to parse AI project name response:', text, err);
      }
    }
  } catch (err) {
    console.error('AI project name generation error:', err);
  }

  res.json({ projectName: fallbackSlug, title: fallbackTitle });
});

// File operations
app.get('/api/files/:project', (req, res) => {
  try {
    const projectDir = getProjectPath(req.params.project);
    if (!fs.existsSync(projectDir)) {
      return res.json({ files: [] });
    }
    const files = listFiles(projectDir, projectDir);
    res.json({ files });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Generated 2D assets
app.post('/api/assets/:project/upload', (req, res) => {
  try {
    const asset = saveGeneratedAsset(req.params.project, req.body || {});
    upsertProject(req.params.project, { lastMessage: `Uploaded asset ${asset.path}` });
    broadcast({ type: 'files_changed', projectName: req.params.project });
    broadcast({ type: 'projects_changed' });
    res.json({ success: true, asset });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/assets/:project/remove-background', async (req, res) => {
  try {
    const asset = await removeImageBackground(req.params.project, req.body || {});
    upsertProject(req.params.project, { lastMessage: `Removed background ${asset.outputPath}` });
    broadcast({ type: 'files_changed', projectName: req.params.project });
    broadcast({ type: 'projects_changed' });
    res.json({ success: true, asset });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// File read - using middleware to handle nested paths
app.use('/api/file', (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'PUT') return next();
  // URL format: /api/file/projectName/path/to/file.ext
  const parts = req.path.slice(1).split('/');
  const project = parts[0];
  const filePath = parts.slice(1).join('/');
  
  if (!project || !filePath) return res.status(400).json({ error: 'Invalid path' });
  
  try {
    const fullPath = resolveProjectPath(project, filePath);

    if (req.method === 'GET') {
      const content = readFile(fullPath);
      if (content !== null) {
        res.json({ content, path: filePath });
      } else {
        res.status(404).json({ error: 'File not found' });
      }
    } else if (req.method === 'PUT') {
      const content = typeof req.body.content === 'string' ? req.body.content : '';
      writeFile(fullPath, content);
      upsertProject(project, { lastMessage: `Saved ${filePath}` });
      broadcast({ type: 'files_changed', projectName: project });
      broadcast({ type: 'projects_changed' });
      res.json({ success: true });
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Proxy to the user's dev server (Vite runs on 5173)
app.use('/preview', (req, res) => {
  const targetUrl = `http://localhost:5173${req.url}`;
  fetch(targetUrl)
    .then(async r => {
      res.status(r.status);
      r.headers.forEach((val, key) => {
        if (key.toLowerCase() !== 'transfer-encoding') {
          res.setHeader(key, val);
        }
      });
      const body = await r.text();
      res.send(body);
    })
    .catch(() => res.status(502).send('Preview not available'));
});

const distPath = path.join(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get(/^(?!\/api|\/ws|\/preview).*/, (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// --- WebSocket ---
wss.on('connection', (ws) => {
  let sessionId = null;

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw);

      switch (msg.type) {
        case 'init_session':
          sessionId = msg.projectName
            ? getOrCreateProjectSession(msg.projectName, msg.sessionId, {
                title: msg.projectTitle,
                mode: msg.mode,
                initialPrompt: msg.initialPrompt,
                skills: msg.skills
              })
            : (msg.sessionId || Date.now().toString());
          aiHandler.hydrateConversation(sessionId);
          ws.send(JSON.stringify({
            type: 'session_ready',
            sessionId,
            projectName: msg.projectName,
            project: msg.projectName ? getProjectMeta(msg.projectName) : null
          }));
          ws.send(JSON.stringify({
            type: 'session_history',
            projectName: msg.projectName,
            sessionId,
            messages: aiHandler.getConversationHistory(sessionId)
          }));
          break;

        case 'chat':
          await aiHandler.streamChat(ws, {
            sessionId: msg.sessionId,
            message: msg.message,
            mode: msg.mode || 'build',
            projectName: msg.projectName,
            skills: msg.skills || []
          });
          break;

        case 'terminal_init': {
          const projectDir = msg.projectName ? getProjectPath(msg.projectName) : process.cwd();
          if (!fs.existsSync(projectDir)) {
            fs.mkdirSync(projectDir, { recursive: true });
          }
          const term = terminalManager.createTerminal(msg.sessionId, projectDir);
          
          if (term && term.outputHistory) {
            ws.send(JSON.stringify({ 
              type: 'terminal_history', 
              sessionId: msg.sessionId, 
              data: term.outputHistory 
            }));
          } else {
            if (term && term.pty) {
              term.pty.write('\r');
            }
          }
          ws.send(JSON.stringify({ type: 'terminal_ready', sessionId: msg.sessionId }));
          break;
        }

        case 'terminal_input':
          terminalManager.writeToTerminal(msg.sessionId, msg.data);
          break;

        case 'terminal_resize':
          terminalManager.resizeTerminal(msg.sessionId, msg.cols, msg.rows);
          break;

        case 'update_settings':
          process.env.AI_BASE_URL = msg.baseUrl !== undefined ? normalizeBaseUrl(msg.baseUrl) : process.env.AI_BASE_URL;
          process.env.AI_API_KEY = msg.apiKey ? cleanSetting(msg.apiKey) : process.env.AI_API_KEY;
          process.env.AI_MODEL_ID = msg.modelId !== undefined ? cleanSetting(msg.modelId) : process.env.AI_MODEL_ID;
          process.env.AI_CODING_BOOST = msg.codingBoost !== undefined
            ? (msg.codingBoost === false ? 'false' : 'true')
            : (process.env.AI_CODING_BOOST || 'true');
          process.env.AI_CODING_BOOST_LEVEL = normalizeBoostLevel(msg.codingBoostLevel || process.env.AI_CODING_BOOST_LEVEL);
          saveEnvSettings();
          ws.send(JSON.stringify({ type: 'settings_updated' }));
          break;
      }
    } catch (err) {
      ws.send(JSON.stringify({ type: 'error', error: err.message }));
    }
  });

  ws.on('close', () => {
    if (sessionId) {
      terminalManager.destroyTerminal(sessionId);
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`\\n  🚀 Buildora Server running on http://localhost:${PORT}`);
  console.log(`  📡 WebSocket: ws://localhost:${PORT}/ws\\n`);
});
