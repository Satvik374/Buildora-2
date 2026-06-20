import { useState, useEffect, useRef, useCallback } from 'react';
import Editor from '@monaco-editor/react';
import FileExplorer from './FileExplorer';
import { fetchFileContent, saveFile } from '../../utils/api';
import { X, Save } from 'lucide-react';
import wsManager from '../../utils/websocket';
import './Editor.css';

export default function CodeEditor({ projectName }) {
  const [openFiles, setOpenFiles] = useState([]);
  const [activeFile, setActiveFile] = useState(null);
  const [fileContents, setFileContents] = useState({});
  const [modified, setModified] = useState(new Set());
  const editorRef = useRef(null);
  const fileContentsRef = useRef({});

  useEffect(() => {
    fileContentsRef.current = fileContents;
  }, [fileContents]);

  const loadFileContent = useCallback(async (filePath, force = false) => {
    if (!projectName || !filePath) return;
    if (fileContentsRef.current[filePath] !== undefined && !force) return;

    try {
      const data = await fetchFileContent(projectName, filePath);
      if (data.content !== undefined) {
        setFileContents(prev => ({ ...prev, [filePath]: data.content }));
      }
    } catch (err) {
      console.error('Failed to load file:', err);
    }
  }, [projectName]);

  useEffect(() => {
    // Auto-reload files on changes
    const unsub = wsManager.on('files_changed', (data) => {
      if (data.projectName === projectName && activeFile) {
        loadFileContent(activeFile, true);
      }
    });
    return () => unsub();
  }, [activeFile, loadFileContent, projectName]);

  const handleFileSelect = async (filePath) => {
    if (!openFiles.includes(filePath)) {
      setOpenFiles(prev => [...prev, filePath]);
    }
    setActiveFile(filePath);
    await loadFileContent(filePath);
  };

  const handleCloseFile = (filePath, e) => {
    e?.stopPropagation();
    setOpenFiles(prev => prev.filter(f => f !== filePath));
    setFileContents(prev => {
      const next = { ...prev };
      delete next[filePath];
      return next;
    });
    setModified(prev => {
      const next = new Set(prev);
      next.delete(filePath);
      return next;
    });
    if (activeFile === filePath) {
      const remaining = openFiles.filter(f => f !== filePath);
      setActiveFile(remaining.length > 0 ? remaining[remaining.length - 1] : null);
    }
  };

  const handleEditorChange = (value) => {
    if (activeFile) {
      setFileContents(prev => ({ ...prev, [activeFile]: value }));
      setModified(prev => new Set(prev).add(activeFile));
    }
  };

  const handleSave = async () => {
    if (!activeFile || !modified.has(activeFile)) return;
    try {
      await saveFile(projectName, activeFile, fileContents[activeFile] ?? '');
      setModified(prev => {
        const next = new Set(prev);
        next.delete(activeFile);
        return next;
      });
    } catch (err) {
      console.error('Failed to save file:', err);
    }
  };

  const getLanguage = (filePath) => {
    const ext = filePath?.split('.').pop()?.toLowerCase();
    const langMap = {
      js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
      css: 'css', html: 'html', json: 'json', md: 'markdown', svg: 'xml',
      py: 'python', sh: 'shell', yml: 'yaml', yaml: 'yaml',
    };
    return langMap[ext] || 'plaintext';
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      handleSave();
    }
  };

  return (
    <div className="code-editor" onKeyDown={handleKeyDown}>
      <div className="code-sidebar">
        <FileExplorer
          projectName={projectName}
          onFileSelect={handleFileSelect}
          selectedFile={activeFile}
        />
      </div>
      <div className="code-main">
        {/* Tabs */}
        <div className="code-tabs">
          {openFiles.map(file => (
            <div
              key={file}
              className={`code-tab ${activeFile === file ? 'active' : ''}`}
              onClick={() => setActiveFile(file)}
            >
              <span className="code-tab-name">
                {modified.has(file) && <span className="code-tab-dot" />}
                {file.split('/').pop()}
              </span>
              <button className="code-tab-close" onClick={(e) => handleCloseFile(file, e)}>
                <X size={12} />
              </button>
            </div>
          ))}
          {openFiles.length > 0 && modified.has(activeFile) && (
            <button className="code-save-btn" onClick={handleSave} title="Save (Ctrl+S)">
              <Save size={14} />
            </button>
          )}
        </div>

        {/* Editor */}
        <div className="code-editor-area">
          {activeFile ? (
            <Editor
              height="100%"
              language={getLanguage(activeFile)}
              value={fileContents[activeFile] ?? ''}
              onChange={handleEditorChange}
              theme="vs-dark"
              onMount={(editor) => { editorRef.current = editor; }}
              options={{
                fontSize: 13,
                fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                fontLigatures: true,
                minimap: { enabled: false },
                lineNumbers: 'on',
                roundedSelection: true,
                scrollBeyondLastLine: false,
                wordWrap: 'on',
                tabSize: 2,
                insertSpaces: true,
                automaticLayout: true,
                padding: { top: 12 },
                renderLineHighlight: 'line',
                cursorBlinking: 'smooth',
                cursorSmoothCaretAnimation: 'on',
                smoothScrolling: true,
                bracketPairColorization: { enabled: true },
              }}
            />
          ) : (
            <div className="code-empty">
              <p>Select a file to edit</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
