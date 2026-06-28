import { useState, useEffect, useRef } from 'react';
import { RefreshCw, ExternalLink, Smartphone, Monitor, Tablet, Loader2 } from 'lucide-react';
import wsManager from '../../utils/websocket';
import './Preview.css';

export default function PreviewPanel({ projectName }) {
  const [previewUrl, setPreviewUrl] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [device, setDevice] = useState('desktop');
  const [hasError, setHasError] = useState(false);
  const iframeRef = useRef(null);
  const checkIntervalRef = useRef(null);

  // The AI starts the generated project's dev server on port 5173.
  // We load the iframe directly from there so the app's own asset paths resolve.
  // For the readiness check we poll the backend's /preview proxy, which returns
  // a clean 502 (not a console error) when the dev server isn't up yet.
  const PREVIEW_TARGET = 'http://localhost:5173';

  useEffect(() => {
    const checkServer = async () => {
      try {
        const res = await fetch('/preview', { cache: 'no-store' });
        if (res.ok) {
          setPreviewUrl(PREVIEW_TARGET);
          setIsLoading(false);
          setHasError(false);
          if (checkIntervalRef.current) {
            clearInterval(checkIntervalRef.current);
            checkIntervalRef.current = null;
          }
        } else {
          setHasError(true);
        }
      } catch {
        // Backend unreachable — keep waiting quietly.
        setHasError(true);
      }
    };

    checkIntervalRef.current = setInterval(checkServer, 3000);
    checkServer();

    return () => {
      if (checkIntervalRef.current) clearInterval(checkIntervalRef.current);
    };
  }, [projectName]);

  useEffect(() => {
    // Refresh preview on file changes
    const unsub = wsManager.on('files_changed', () => {
      // HMR should handle this, but we can force refresh if needed
      setTimeout(() => {
        if (iframeRef.current && previewUrl) {
          try {
            iframeRef.current.contentWindow.location.reload();
          } catch {
            iframeRef.current.src = previewUrl;
          }
        }
      }, 1000);
    });
    return () => unsub();
  }, [previewUrl]);

  const handleRefresh = () => {
    if (iframeRef.current && previewUrl) {
      setIsLoading(true);
      iframeRef.current.src = previewUrl;
    }
  };

  const handleOpen = () => {
    if (previewUrl) window.open(previewUrl, '_blank');
  };

  const deviceWidths = {
    mobile: '375px',
    tablet: '768px',
    desktop: '100%'
  };

  return (
    <div className="preview-panel">
      <div className="preview-toolbar">
        <div className="preview-url-bar">
          <div className={`preview-status ${previewUrl ? 'online' : ''}`} />
          <span className="preview-url-text">
            {previewUrl || 'Waiting for dev server...'}
          </span>
        </div>
        <div className="preview-actions">
          <div className="preview-device-toggle">
            <button
              className={`preview-device-btn ${device === 'mobile' ? 'active' : ''}`}
              onClick={() => setDevice('mobile')}
              title="Mobile"
            >
              <Smartphone size={14} />
            </button>
            <button
              className={`preview-device-btn ${device === 'tablet' ? 'active' : ''}`}
              onClick={() => setDevice('tablet')}
              title="Tablet"
            >
              <Tablet size={14} />
            </button>
            <button
              className={`preview-device-btn ${device === 'desktop' ? 'active' : ''}`}
              onClick={() => setDevice('desktop')}
              title="Desktop"
            >
              <Monitor size={14} />
            </button>
          </div>
          <button className="preview-action-btn" onClick={handleRefresh} title="Refresh">
            <RefreshCw size={14} />
          </button>
          <button className="preview-action-btn" onClick={handleOpen} title="Open in new tab">
            <ExternalLink size={14} />
          </button>
        </div>
      </div>

      <div className="preview-viewport">
        {!previewUrl ? (
          <div className="preview-loading">
            <Loader2 size={32} className="preview-spinner" />
            <h3>{hasError ? 'Preview server unavailable' : 'Starting dev server...'}</h3>
            <p>The AI will start the preview server automatically</p>
          </div>
        ) : (
          <div
            className="preview-frame-wrapper"
            style={{ maxWidth: deviceWidths[device], margin: device !== 'desktop' ? '0 auto' : '0' }}
          >
            <iframe
              ref={iframeRef}
              src={previewUrl}
              className="preview-iframe"
              title="App Preview"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
              onLoad={() => setIsLoading(false)}
              onError={() => { setHasError(true); setIsLoading(false); }}
            />
            {isLoading && (
              <div className="preview-loading-overlay">
                <Loader2 size={24} className="preview-spinner" />
              </div>
            )}
            {hasError && !isLoading && (
              <div className="preview-loading-overlay">
                <span>Preview failed to load</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
