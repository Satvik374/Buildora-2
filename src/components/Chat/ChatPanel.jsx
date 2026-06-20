import { useState, useEffect, useRef, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Cpu, Zap, User, Bot, FileEdit, FilePlus, Trash2, FolderPlus, Terminal, Check, X, Loader2, Store, Image as ImageIcon, Copy, Upload, ClipboardPaste, Eraser } from 'lucide-react';
import wsManager from '../../utils/websocket';
import { recommendSkills, removeAssetBackground, uploadAsset } from '../../utils/api';
import './ChatPanel.css';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function getImageExtension(mimeType = 'image/png') {
  return mimeType.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
}

function getClipboardImageFile(clipboardData) {
  const items = Array.from(clipboardData?.items || []);

  for (const item of items) {
    if (item.kind !== 'file' || !item.type.startsWith('image/')) continue;
    const file = item.getAsFile();
    if (file) return file;
  }

  const files = Array.from(clipboardData?.files || []);
  return files.find(file => file.type.startsWith('image/')) || null;
}

function getClipboardImageDataUrl(clipboardData) {
  const text = clipboardData?.getData('text/plain')?.trim() || '';
  return /^data:image\/(?:png|jpe?g|webp);base64,/i.test(text) ? text : '';
}

function getTransparentOutputPath(inputPath) {
  const cleanPath = String(inputPath || 'src/assets/generated/asset.png').replace(/\\/g, '/');
  const slashIndex = cleanPath.lastIndexOf('/');
  const dotIndex = cleanPath.lastIndexOf('.');
  const basePath = dotIndex > slashIndex ? cleanPath.slice(0, dotIndex) : cleanPath;
  return `${basePath}-transparent.png`;
}

function promptRows(prompt) {
  const lineCount = String(prompt || '').split('\n').length;
  return Math.max(5, Math.min(10, lineCount + 1));
}

function AssetRequestCard({ request, projectName, onUploaded }) {
  const [status, setStatus] = useState('');
  const [uploadedPath, setUploadedPath] = useState(request.uploadedPath || '');
  const [removeBackground, setRemoveBackground] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  const pasteTargetRef = useRef(null);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(request.prompt || '');
      setStatus('Prompt copied.');
    } catch {
      setStatus('Could not copy. Select the prompt text manually.');
    }
  };

  const uploadImageFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatus('Choose a PNG, JPG, or WebP image.');
      return;
    }

    setIsUploading(true);
    setStatus('Uploading image...');

    let finalPath = '';
    let rawPath = '';
    let backgroundRemoved = false;

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const uploadResult = await uploadAsset(projectName, {
        name: request.name || request.assetType || 'generated asset',
        fileName: file.name,
        dataUrl
      });

      rawPath = uploadResult.asset.path;
      finalPath = rawPath;

      if (removeBackground) {
        setStatus('Removing background...');
        const outputPath = request.targetPath || getTransparentOutputPath(rawPath);
        const backgroundResult = await removeAssetBackground(projectName, {
          inputPath: rawPath,
          outputPath,
          tolerance: 38
        });
        finalPath = backgroundResult.asset.outputPath;
        backgroundRemoved = true;
      }

      setUploadedPath(finalPath);
      setStatus(`Ready: ${finalPath}`);
      onUploaded?.({
        requestId: request.requestId,
        name: request.name || 'generated asset',
        path: finalPath,
        rawPath,
        backgroundRemoved
      });
    } catch (err) {
      const fallback = finalPath ? ` Uploaded image is still available at ${finalPath}.` : '';
      setStatus(`${err.message}${fallback}`);
      if (finalPath) {
        onUploaded?.({
          requestId: request.requestId,
          name: request.name || 'generated asset',
          path: finalPath,
          rawPath,
          backgroundRemoved
        });
      }
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePasteImage = () => {
    pasteTargetRef.current?.focus();
    setStatus('Paste an image now with Ctrl+V.');
  };

  const handleAssetPaste = async (e) => {
    const fallbackName = request.name || 'generated-asset';
    const pastedFile = getClipboardImageFile(e.clipboardData);
    const dataUrl = getClipboardImageDataUrl(e.clipboardData);

    if (pastedFile) {
      e.preventDefault();
      await uploadImageFile(pastedFile);
      return;
    }

    if (dataUrl) {
      e.preventDefault();
      try {
        const response = await fetch(dataUrl);
        const blob = await response.blob();
        const extension = getImageExtension(blob.type);
        const file = new File([blob], `${fallbackName}.${extension}`, { type: blob.type });
        await uploadImageFile(file);
      } catch {
        setStatus('Could not read the pasted image data. Use Upload Image instead.');
      }
      return;
    }

    setStatus('No image found. Copy the generated image itself, then paste here.');
  };

  return (
    <div className="chat-msg chat-msg-ai animate-fade-in">
      <div className="chat-msg-avatar chat-avatar-ai"><ImageIcon size={16} /></div>
      <div className="chat-msg-content">
        <div className="chat-asset-card" onPaste={handleAssetPaste}>
          <div className="chat-asset-header">
            <div>
              <span className="chat-asset-kicker">Asset request</span>
              <h4>{request.name || 'Generated 2D asset'}</h4>
            </div>
            <span className="chat-asset-type">{request.assetType || '2D asset'}</span>
          </div>

          {request.notes && <p className="chat-asset-notes">{request.notes}</p>}

          <label className="chat-asset-label">Prompt for your image generator</label>
          <textarea
            className="chat-asset-prompt"
            value={request.prompt || ''}
            readOnly
            rows={promptRows(request.prompt)}
          />

          {request.targetPath && (
            <div className="chat-asset-target">
              Target <code>{request.targetPath}</code>
            </div>
          )}

          <div className="chat-asset-actions">
            <button className="btn chat-asset-btn" type="button" onClick={handleCopyPrompt}>
              <Copy size={14} /> Copy Prompt
            </button>
            <button
              className="btn chat-asset-btn"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              <Upload size={14} /> Upload Image
            </button>
            <button
              className="btn chat-asset-btn"
              type="button"
              onClick={handlePasteImage}
              disabled={isUploading}
            >
              <ClipboardPaste size={14} /> Paste Image
            </button>
          </div>

          <div
            ref={pasteTargetRef}
            className="chat-asset-paste-zone"
            tabIndex={0}
            role="button"
            aria-label="Paste generated asset image"
            onClick={() => pasteTargetRef.current?.focus()}
            onPaste={handleAssetPaste}
          >
            Paste target: press Ctrl+V here with an image copied
          </div>

          <label className="chat-asset-check">
            <input
              type="checkbox"
              checked={removeBackground}
              onChange={(e) => setRemoveBackground(e.target.checked)}
            />
            <Eraser size={14} />
            Remove background after upload
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="chat-asset-file-input"
            onChange={(e) => uploadImageFile(e.target.files?.[0])}
          />

          {(status || uploadedPath) && (
            <div className={`chat-asset-status ${uploadedPath ? 'ready' : ''}`}>
              {isUploading ? <Loader2 size={14} className="chat-spinner" /> : uploadedPath ? <Check size={14} /> : null}
              <span>{status || uploadedPath}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ChatPanel({
  projectName,
  mode,
  onModeChange,
  sessionId,
  selectedSkills = [],
  onSkillsRecommended,
  initialMessages = [],
  onMessagesChange
}) {
  const [messages, setMessages] = useState(() => initialMessages);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isProcessingTools, setIsProcessingTools] = useState(false);
  const [streamBuffer, setStreamBuffer] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const streamBufferRef = useRef('');
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  // Update local state, the ref, and notify the parent — all from the callback
  // body (not inside a setState updater, which runs during render and would
  // trigger "cannot update a component while rendering a different component").
  const commitMessages = useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(messagesRef.current) : updater;
    messagesRef.current = next;
    setMessages(next);
    onMessagesChange?.(next);
  }, [onMessagesChange]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamBuffer, scrollToBottom]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = initialMessages || [];
      messagesRef.current = next;
      setMessages(next);
    }, 0);

    return () => clearTimeout(timer);
  }, [initialMessages]);

  useEffect(() => {
    const unsubs = [];

    unsubs.push(wsManager.on('ai_stream', (data) => {
      streamBufferRef.current += data.content;
      setStreamBuffer(streamBufferRef.current);
      setIsStreaming(true);
      setIsProcessingTools(false);
    }));

    unsubs.push(wsManager.on('ai_stream_end', () => {
      const content = streamBufferRef.current;
      if (content) {
        streamBufferRef.current = '';
        setStreamBuffer('');
        commitMessages(prev => [...prev, { role: 'assistant', content }]);
      }
      setIsStreaming(false);
    }));

    unsubs.push(wsManager.on('ai_error', (data) => {
      commitMessages(prev => [...prev, { role: 'error', content: data.error }]);
      setIsStreaming(false);
      setIsProcessingTools(false);
      streamBufferRef.current = '';
      setStreamBuffer('');
    }));

    unsubs.push(wsManager.on('tool_start', (data) => {
      // When tools start, keep showing activity
      setIsProcessingTools(true);
      setIsStreaming(true);
      commitMessages(prev => [...prev, { role: 'tool', type: 'start', tool: data.tool, args: data.args }]);
    }));

    unsubs.push(wsManager.on('tool_result', (data) => {
      commitMessages(prev => {
        const updated = [...prev];
        for (let i = updated.length - 1; i >= 0; i--) {
          if (updated[i].role === 'tool' && updated[i].tool === data.tool && !updated[i].completed) {
            updated[i] = { ...updated[i], completed: true, result: data.result };
            break;
          }
        }
        return updated;
      });
    }));

    unsubs.push(wsManager.on('file_operation', (data) => {
      commitMessages(prev => [...prev, { role: 'file_op', operation: data.operation, path: data.path }]);
    }));

    unsubs.push(wsManager.on('terminal_command', (data) => {
      commitMessages(prev => [...prev, { role: 'terminal_cmd', command: data.command }]);
    }));

    unsubs.push(wsManager.on('asset_request', (data) => {
      commitMessages(prev => [...prev, {
        role: 'asset_request',
        requestId: data.requestId,
        name: data.name,
        assetType: data.assetType,
        prompt: data.prompt,
        targetPath: data.targetPath,
        notes: data.notes
      }]);
    }));

    return () => unsubs.forEach(fn => fn());
  }, [commitMessages]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isStreaming) return;

    const isFirstMessage = messages.length === 0;
    let skillsForMessage = selectedSkills;

    commitMessages(prev => [...prev, { role: 'user', content: text }]);
    setInput('');
    setIsStreaming(true);

    if (isFirstMessage && skillsForMessage.length === 0) {
      try {
        const data = await recommendSkills(text, 6);
        skillsForMessage = data.skills || [];
        onSkillsRecommended?.(skillsForMessage);
      } catch (err) {
        console.error('Failed to recommend skills:', err);
      }
    }

    wsManager.send({
      type: 'chat',
      sessionId,
      message: text,
      mode,
      projectName,
      skills: skillsForMessage
    });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleApprove = () => {
    commitMessages(prev => [...prev, { role: 'user', content: 'Plan approved! Please proceed with building.' }]);
    if (onModeChange) onModeChange('build');
    wsManager.send({
      type: 'chat',
      sessionId,
      message: 'The plan is approved. Now switch to Build Mode and start building the app step by step. Execute all the tools to create the project.',
      mode: 'build',
      projectName,
      skills: selectedSkills
    });
    setIsStreaming(true);
  };

  const handleDecline = () => {
    commitMessages(prev => [...prev, { role: 'system', content: 'Plan declined. What changes would you like to make?' }]);
  };

  const handleAssetUploaded = useCallback((asset) => {
    const message = `Generated asset "${asset.name}" is uploaded at ${asset.path}. Please use this asset in the project.`;

    commitMessages(prev => [
      ...prev,
      {
        role: 'asset_uploaded',
        name: asset.name,
        path: asset.path,
        rawPath: asset.rawPath,
        backgroundRemoved: asset.backgroundRemoved
      },
      { role: 'user', content: message }
    ]);

    wsManager.send({
      type: 'chat',
      sessionId,
      message,
      mode: 'build',
      projectName,
      skills: selectedSkills
    });
    setIsStreaming(true);
  }, [commitMessages, projectName, selectedSkills, sessionId]);

  const getFileOpIcon = (operation) => {
    switch (operation) {
      case 'create': return <FilePlus size={14} />;
      case 'edit': return <FileEdit size={14} />;
      case 'delete': return <Trash2 size={14} />;
      case 'create_folder': return <FolderPlus size={14} />;
      case 'remove_background': return <Eraser size={14} />;
      default: return <FileEdit size={14} />;
    }
  };

  const getFileOpLabel = (operation) => {
    switch (operation) {
      case 'create': return 'Creating';
      case 'edit': return 'Editing';
      case 'delete': return 'Deleting';
      case 'create_folder': return 'Creating folder';
      case 'remove_background': return 'Removing background';
      default: return 'Modifying';
    }
  };

  const autoResize = (e) => {
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
  };

  const isBusy = isStreaming || isProcessingTools;

  return (
    <div className="chat-panel">
      {selectedSkills.length > 0 && (
        <div className="chat-skill-strip">
          <Store size={14} />
          <div>
            {selectedSkills.slice(0, 4).map(skill => (
              <span key={skill.id}>{skill.name}</span>
            ))}
          </div>
        </div>
      )}
      <div className="chat-messages">
        {messages.length === 0 && !isBusy && (
          <div className="chat-empty">
            <Bot size={40} />
            <h3>Buildora AI</h3>
            <p>Ready to build your app. Start typing or switch modes.</p>
          </div>
        )}

        {messages.map((msg, i) => {
          if (msg.role === 'user') {
            return (
              <div key={i} className="chat-msg chat-msg-user animate-fade-in">
                <div className="chat-msg-avatar chat-avatar-user"><User size={16} /></div>
                <div className="chat-msg-content">
                  <div className="chat-msg-bubble chat-bubble-user">{msg.content}</div>
                </div>
              </div>
            );
          }

          if (msg.role === 'assistant') {
            return (
              <div key={i} className="chat-msg chat-msg-ai animate-fade-in">
                <div className="chat-msg-avatar chat-avatar-ai"><Bot size={16} /></div>
                <div className="chat-msg-content">
                  <div className="chat-msg-bubble chat-bubble-ai markdown-content">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                  </div>
                  {mode === 'plan' && i === messages.length - 1 && !isBusy && msg.content.match(/\d+\.\s/) && (
                    <div className="chat-plan-actions">
                      <button className="btn btn-success" onClick={handleApprove}>
                        <Check size={16} /> Approve Plan
                      </button>
                      <button className="btn btn-danger" onClick={handleDecline}>
                        <X size={16} /> Decline
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          }

          if (msg.role === 'file_op') {
            return (
              <div key={i} className="chat-file-op animate-fade-in">
                {getFileOpIcon(msg.operation)}
                <span className="chat-file-op-label">{getFileOpLabel(msg.operation)}</span>
                <code className="chat-file-op-path">{msg.path}</code>
                <Check size={12} className="chat-file-op-check" />
              </div>
            );
          }

          if (msg.role === 'asset_request') {
            return (
              <AssetRequestCard
                key={msg.requestId || i}
                request={msg}
                projectName={projectName}
                onUploaded={handleAssetUploaded}
              />
            );
          }

          if (msg.role === 'asset_uploaded') {
            return (
              <div key={i} className="chat-file-op chat-asset-uploaded animate-fade-in">
                <ImageIcon size={14} />
                <span className="chat-file-op-label">Asset ready</span>
                <code className="chat-file-op-path">{msg.path}</code>
                {msg.backgroundRemoved && <span className="chat-asset-badge">transparent</span>}
                <Check size={12} className="chat-file-op-check" />
              </div>
            );
          }

          if (msg.role === 'tool') {
            return (
              <div key={i} className={`chat-tool-indicator animate-fade-in ${msg.completed ? 'completed' : 'running'}`}>
                {msg.completed ? <Check size={14} /> : <Loader2 size={14} className="chat-spinner" />}
                <span>{msg.tool === 'run_command' ? 'Running command' : msg.tool?.replace(/_/g, ' ')}</span>
                {msg.args?.command && <code>{msg.args.command}</code>}
                {msg.args?.path && <code>{msg.args.path}</code>}
              </div>
            );
          }

          if (msg.role === 'terminal_cmd') {
            return (
              <div key={i} className="chat-terminal-cmd animate-fade-in">
                <Terminal size={14} />
                <code>{msg.command}</code>
              </div>
            );
          }

          if (msg.role === 'error') {
            return (
              <div key={i} className="chat-msg chat-msg-error animate-fade-in">
                <div className="chat-msg-bubble chat-bubble-error">⚠️ {msg.content}</div>
              </div>
            );
          }

          if (msg.role === 'system') {
            return (
              <div key={i} className="chat-msg chat-msg-system animate-fade-in">
                <div className="chat-msg-bubble chat-bubble-system">{msg.content}</div>
              </div>
            );
          }

          return null;
        })}

        {/* Streaming text */}
        {streamBuffer && (
          <div className="chat-msg chat-msg-ai animate-fade-in">
            <div className="chat-msg-avatar chat-avatar-ai"><Bot size={16} /></div>
            <div className="chat-msg-content">
              <div className="chat-msg-bubble chat-bubble-ai markdown-content">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamBuffer}</ReactMarkdown>
                <span className="chat-cursor" />
              </div>
            </div>
          </div>
        )}

        {/* Thinking indicator - show when busy but no stream text yet */}
        {isBusy && !streamBuffer && (
          <div className="chat-msg chat-msg-ai animate-fade-in">
            <div className="chat-msg-avatar chat-avatar-ai"><Bot size={16} /></div>
            <div className="chat-msg-content">
              <div className="chat-thinking">
                <div className="chat-thinking-dots">
                  <span /><span /><span />
                </div>
                {isProcessingTools ? 'Working...' : 'Thinking...'}
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="chat-input-area">
        <div className="chat-input-row">
          <div className="chat-mode-toggle">
            <button
              className={`chat-mode-btn ${mode === 'plan' ? 'active' : ''}`}
              onClick={() => onModeChange?.('plan')}
              title="Plan Mode"
            >
              <Cpu size={14} />
            </button>
            <button
              className={`chat-mode-btn ${mode === 'build' ? 'active' : ''}`}
              onClick={() => onModeChange?.('build')}
              title="Build Mode"
            >
              <Zap size={14} />
            </button>
          </div>
          <textarea
            ref={inputRef}
            className="chat-input"
            placeholder={mode === 'plan' ? 'Describe your app for planning...' : 'Tell me what to build or change...'}
            value={input}
            onChange={(e) => { setInput(e.target.value); autoResize(e); }}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={isBusy}
          />
          <button
            className={`chat-send-btn ${input.trim() && !isBusy ? 'active' : ''}`}
            onClick={handleSend}
            disabled={!input.trim() || isBusy}
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
