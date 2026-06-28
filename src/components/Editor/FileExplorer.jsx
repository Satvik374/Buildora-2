import { useState, useEffect, useCallback } from 'react';
import { File, Folder, FolderOpen, ChevronRight, ChevronDown, RefreshCw } from 'lucide-react';
import { fetchFiles } from '../../utils/api';
import wsManager from '../../utils/websocket';

export default function FileExplorer({ projectName, onFileSelect, selectedFile }) {
  const [files, setFiles] = useState([]);
  const [expanded, setExpanded] = useState(new Set());
  const [loading, setLoading] = useState(false);

  const loadFiles = useCallback(async () => {
    if (!projectName) return;
    setLoading(true);
    try {
      const data = await fetchFiles(projectName);
      setFiles(data.files || []);
    } catch (e) {
      console.error('Failed to load files:', e);
    }
    setLoading(false);
  }, [projectName]);

  useEffect(() => {
    const initialLoad = setTimeout(() => {
      loadFiles();
    }, 0);

    const unsub = wsManager.on('files_changed', (data) => {
      if (data.projectName === projectName) {
        setTimeout(loadFiles, 500);
      }
    });

    return () => {
      clearTimeout(initialLoad);
      unsub();
    };
  }, [projectName, loadFiles]);

  const toggleDir = (path) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const getFileIcon = (name) => {
    const ext = name.split('.').pop()?.toLowerCase();
    const colors = {
      jsx: '#61dafb', js: '#f7df1e', ts: '#3178c6', tsx: '#61dafb',
      css: '#1572b6', html: '#e34c26', json: '#ffa500', md: '#ffffff',
      svg: '#ffb13b', png: '#a855f7', jpg: '#a855f7',
    };
    return colors[ext] || '#9898b0';
  };

  // Build tree structure
  const buildTree = (fileList) => {
    const tree = {};
    fileList.forEach(f => {
      const parts = f.path.split('/');
      let current = tree;
      parts.forEach((part, i) => {
        if (!current[part]) {
          current[part] = i === parts.length - 1 && f.type === 'file'
            ? { __file: true, ...f }
            : {};
        }
        if (i < parts.length - 1) current = current[part];
      });
    });
    return tree;
  };

  const renderTree = (node, parentPath = '', depth = 0) => {
    const entries = Object.entries(node).filter(([k]) => k !== '__file');
    const dirs = entries.filter(([, v]) => !v.__file).sort(([a], [b]) => a.localeCompare(b));
    const fils = entries.filter(([, v]) => v.__file).sort(([a], [b]) => a.localeCompare(b));

    return [...dirs, ...fils].map(([name, value]) => {
      const fullPath = parentPath ? `${parentPath}/${name}` : name;
      const isDir = !value.__file;
      const isExpanded = expanded.has(fullPath);
      const isSelected = selectedFile === fullPath;

      if (isDir) {
        return (
          <div key={fullPath}>
            <div
              className={`fe-item fe-dir ${isExpanded ? 'expanded' : ''}`}
              style={{ paddingLeft: depth * 16 + 8 }}
              onClick={() => toggleDir(fullPath)}
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              {isExpanded ? <FolderOpen size={14} className="fe-folder-icon" /> : <Folder size={14} className="fe-folder-icon" />}
              <span className="fe-name">{name}</span>
            </div>
            {isExpanded && renderTree(value, fullPath, depth + 1)}
          </div>
        );
      }

      return (
        <div
          key={fullPath}
          className={`fe-item fe-file ${isSelected ? 'selected' : ''}`}
          style={{ paddingLeft: depth * 16 + 28 }}
          onClick={() => onFileSelect?.(fullPath)}
        >
          <File size={14} style={{ color: getFileIcon(name) }} />
          <span className="fe-name">{name}</span>
        </div>
      );
    });
  };

  const tree = buildTree(files);

  return (
    <div className="file-explorer">
      <div className="fe-header">
        <span className="fe-header-title">Files</span>
        <button className="fe-refresh" onClick={loadFiles} title="Refresh">
          <RefreshCw size={13} className={loading ? 'fe-spin' : ''} />
        </button>
      </div>
      <div className="fe-tree">
        {files.length === 0 && !loading ? (
          <div className="fe-empty">No files yet</div>
        ) : (
          renderTree(tree)
        )}
      </div>
    </div>
  );
}
