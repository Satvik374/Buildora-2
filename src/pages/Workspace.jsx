import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { Archive, Layers, MessageSquare, Code2, Eye, Terminal, Settings, ChevronLeft, PanelLeftClose, PanelLeft, Store } from 'lucide-react';
import ChatPanel from '../components/Chat/ChatPanel';
import TerminalPanel from '../components/Terminal/TerminalPanel';
import CodeEditor from '../components/Editor/CodeEditor';
import PreviewPanel from '../components/Preview/PreviewPanel';
import SettingsModal from '../components/Settings/SettingsModal';
import SkillMarketplace from '../components/Skills/SkillMarketplace';
import ProjectSidebar from '../components/Projects/ProjectSidebar';
import wsManager from '../utils/websocket';
import { compactProjectContext, recommendSkills, saveProject } from '../utils/api';
import './Workspace.css';

function formatProjectTitle(projectName) {
  return projectName?.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'New Project';
}

function getStoredSessionId(projectName) {
  if (typeof window === 'undefined') return Date.now().toString();
  return window.sessionStorage.getItem(`buildora-session:${projectName || 'default'}`) || Date.now().toString();
}

export default function Workspace() {
  const { projectName } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const initialPrompt = location.state?.initialPrompt || '';
  const initialMode = location.state?.mode || 'build';
  const sessionStorageKey = `buildora-session:${projectName || 'default'}`;
  const initialPromptKey = `buildora-prompt-sent:${projectName || 'default'}`;

  const [activeTab, setActiveTab] = useState('chat');
  const [mode, setMode] = useState(initialMode);
  const [showSettings, setShowSettings] = useState(false);
  const [showSkillMarketplace, setShowSkillMarketplace] = useState(false);
  const [sessionId, setSessionId] = useState(() => getStoredSessionId(projectName));
  const [projectTitle, setProjectTitle] = useState(() => location.state?.projectTitle || formatProjectTitle(projectName));
  const [wsConnected, setWsConnected] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState(() => Array.isArray(location.state?.skills) ? location.state.skills : []);
  const [chatMessages, setChatMessages] = useState([]);
  const [leftPanelWidth, setLeftPanelWidth] = useState(420);
  const [terminalHeight, setTerminalHeight] = useState(200);
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showTerminal, setShowTerminal] = useState(true);
  const [showSidebar, setShowSidebar] = useState(() => {
    try {
      return window.localStorage.getItem('buildora:showSidebar') !== 'false';
    } catch {
      return true;
    }
  });

  const toggleSidebar = useCallback(() => {
    setShowSidebar(prev => {
      const next = !prev;
      try {
        window.localStorage.setItem('buildora:showSidebar', String(next));
      } catch {
        /* ignore persistence failures */
      }
      return next;
    });
  }, []);
  const [mobileTab, setMobileTab] = useState('chat');
  const [isCompactingContext, setIsCompactingContext] = useState(false);

  const isDraggingLeft = useRef(false);
  const isDraggingTerminal = useRef(false);
  const containerRef = useRef(null);
  const sentInitialPrompt = useRef(false);
  const initPayloadRef = useRef({});
  const routeStateRef = useRef(location.state);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem(sessionStorageKey, sessionId);
    sentInitialPrompt.current = window.sessionStorage.getItem(initialPromptKey) === 'true';
  }, [sessionId, sessionStorageKey, initialPromptKey]);

  useEffect(() => {
    routeStateRef.current = location.state;
    initPayloadRef.current = {
      projectTitle,
      initialPrompt,
      mode,
      skills: selectedSkills
    };
  }, [initialPrompt, location.state, mode, projectTitle, selectedSkills]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSessionId(getStoredSessionId(projectName));
      setProjectTitle(location.state?.projectTitle || formatProjectTitle(projectName));
      setMode(location.state?.mode || 'build');
      setSelectedSkills(Array.isArray(location.state?.skills) ? location.state.skills : []);
      setChatMessages([]);
      setSessionReady(false);
      sentInitialPrompt.current = typeof window !== 'undefined'
        ? window.sessionStorage.getItem(initialPromptKey) === 'true'
        : false;
    }, 0);

    return () => clearTimeout(timer);
  }, [initialPromptKey, location.state, projectName]);

  // Connect WebSocket
  useEffect(() => {
    const initSession = () => {
      const initPayload = initPayloadRef.current;
      wsManager.send({
        type: 'init_session',
        sessionId,
        projectName,
        projectTitle: initPayload.projectTitle,
        initialPrompt: initPayload.initialPrompt,
        mode: initPayload.mode,
        skills: initPayload.skills
      });
    };

    wsManager.connect();
    const unsub1 = wsManager.on('connection', (data) => {
      setWsConnected(data.status === 'connected');
      if (data.status === 'disconnected') {
        setSessionReady(false);
      }
      if (data.status === 'connected') {
        setSessionReady(false);
        initSession();
      }
    });

    const unsubReady = wsManager.on('session_ready', (data) => {
      if (data.projectName && data.projectName !== projectName) return;

      if (data.sessionId && data.sessionId !== sessionId) {
        setSessionId(data.sessionId);
      }

      if (typeof window !== 'undefined' && data.sessionId) {
        window.sessionStorage.setItem(sessionStorageKey, data.sessionId);
      }

      if (data.project) {
        setProjectTitle(data.project.title || formatProjectTitle(projectName));
        if (!routeStateRef.current?.mode && data.project.mode) setMode(data.project.mode);
        if (!routeStateRef.current?.skills && Array.isArray(data.project.skills)) setSelectedSkills(data.project.skills);
      }

      setSessionReady(true);
    });

    const openTimer = setTimeout(() => {
      if (wsManager.ws?.readyState === WebSocket.OPEN) {
        setWsConnected(true);
        setSessionReady(false);
        initSession();
      }
    }, 0);

    return () => {
      clearTimeout(openTimer);
      unsub1();
      unsubReady();
    };
  }, [projectName, sessionId, sessionStorageKey]);

  useEffect(() => {
    const unsubHistory = wsManager.on('session_history', (data) => {
      if (data.sessionId === sessionId || data.projectName === projectName) {
        setChatMessages(data.messages || []);
      }
    });

    return () => unsubHistory();
  }, [projectName, sessionId]);

  useEffect(() => {
    if (!sessionReady || !projectName) return;

    const timer = setTimeout(() => {
      saveProject(projectName, {
        sessionId,
        title: projectTitle,
        mode,
        skills: selectedSkills
      }).catch(err => console.error('Failed to auto-save project:', err));
    }, 400);

    return () => clearTimeout(timer);
  }, [mode, projectName, projectTitle, selectedSkills, sessionId, sessionReady]);

  // Send initial prompt when connected
  useEffect(() => {
    if (wsConnected && sessionReady && initialPrompt && !sentInitialPrompt.current) {
      sentInitialPrompt.current = true;
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(initialPromptKey, 'true');
      }
      setTimeout(async () => {
        let skillsForPrompt = selectedSkills;

        if (skillsForPrompt.length === 0) {
          try {
            const data = await recommendSkills(initialPrompt, 6);
            skillsForPrompt = data.skills || [];
            setSelectedSkills(skillsForPrompt);
          } catch (err) {
            console.error('Failed to recommend skills:', err);
          }
        }

        wsManager.send({
          type: 'chat',
          sessionId,
          message: initialPrompt,
          mode,
          projectName,
          skills: skillsForPrompt
        });
      }, 500);
    }
  }, [wsConnected, sessionReady, initialPrompt, sessionId, mode, projectName, selectedSkills, initialPromptKey]);

  // Resizable left panel
  const handleLeftDragStart = useCallback(() => {
    isDraggingLeft.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handleMove = (e) => {
      if (!isDraggingLeft.current) return;
      const containerRect = containerRef.current?.getBoundingClientRect();
      if (!containerRect) return;
      const newWidth = e.clientX - containerRect.left;
      setLeftPanelWidth(Math.max(280, Math.min(newWidth, containerRect.width * 0.6)));
    };

    const handleUp = () => {
      isDraggingLeft.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', handleUp);
    };

    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', handleUp);
  }, []);

  // Resizable terminal
  const handleTerminalDragStart = useCallback((e) => {
    isDraggingTerminal.current = true;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';

    const startY = e.clientY;
    const startHeight = terminalHeight;

    const handleMove = (e) => {
      if (!isDraggingTerminal.current) return;
      const delta = startY - e.clientY;
      setTerminalHeight(Math.max(100, Math.min(startHeight + delta, 500)));
    };

    const handleUp = () => {
      isDraggingTerminal.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', handleUp);
    };

    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', handleUp);
  }, [terminalHeight]);

  const handleCompactContext = async () => {
    if (!projectName || !sessionId || isCompactingContext) return;

    setIsCompactingContext(true);
    try {
      const result = await compactProjectContext(projectName, sessionId);
      if (Array.isArray(result.messages)) {
        setChatMessages(result.messages);
      }
    } catch (err) {
      setChatMessages(prev => [
        ...prev,
        { role: 'error', content: err.message || 'Could not compact context.' }
      ]);
    } finally {
      setIsCompactingContext(false);
    }
  };

  const tabs = [
    { id: 'chat', icon: MessageSquare, label: 'Chat' },
    { id: 'code', icon: Code2, label: 'Code' },
    { id: 'preview', icon: Eye, label: 'Preview' },
  ];

  return (
    <div className="workspace-shell">
      {showSidebar && <ProjectSidebar activeProjectName={projectName} />}
      <div className="workspace" ref={containerRef}>
      {/* Header */}
      <header className="ws-header">
        <div className="ws-header-left">
          <button
            className={`ws-back-btn ${showSidebar ? 'active' : ''}`}
            onClick={toggleSidebar}
            title={showSidebar ? 'Hide Projects' : 'Show Projects'}
            aria-label={showSidebar ? 'Hide Projects' : 'Show Projects'}
            aria-pressed={showSidebar}
          >
            {showSidebar ? <PanelLeftClose size={18} /> : <PanelLeft size={18} />}
          </button>
          <button className="ws-back-btn" onClick={() => navigate('/')} title="Back to Home">
            <ChevronLeft size={18} />
          </button>
          <div className="ws-logo">
            <Layers size={18} />
          </div>
          <div className="ws-project-info">
            <h1 className="ws-project-title">{projectTitle}</h1>
            <div className={`ws-status ${wsConnected ? 'connected' : ''}`}>
              <span className="ws-status-dot" />
              {wsConnected ? 'Connected' : 'Connecting...'}
            </div>
          </div>
        </div>

        {/* Desktop tabs */}
        <div className="ws-tabs-desktop">
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`ws-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <tab.icon size={15} />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="ws-header-right">
          <button
            className={`ws-toggle-panel ${showTerminal ? 'active' : ''}`}
            onClick={() => setShowTerminal(!showTerminal)}
            title={showTerminal ? 'Hide Terminal' : 'Show Terminal'}
          >
            <Terminal size={16} />
          </button>
          <button
            className="ws-toggle-panel"
            onClick={() => setShowLeftPanel(!showLeftPanel)}
            title={showLeftPanel ? 'Hide Chat Panel' : 'Show Chat Panel'}
          >
            {showLeftPanel ? <PanelLeftClose size={16} /> : <PanelLeft size={16} />}
          </button>
          <button
            className={`ws-skill-btn ${selectedSkills.length > 0 ? 'active' : ''}`}
            onClick={() => setShowSkillMarketplace(true)}
            title="Skill Marketplace"
          >
            <Store size={15} />
            <span>{selectedSkills.length || 'Skills'}</span>
          </button>
          <button
            className={`ws-context-btn ${isCompactingContext ? 'active' : ''}`}
            onClick={handleCompactContext}
            disabled={isCompactingContext || !sessionReady}
            title="Compact saved AI context"
          >
            <Archive size={15} />
            <span>{isCompactingContext ? 'Compacting' : 'Compact'}</span>
          </button>
          <button className="btn" onClick={() => setShowSettings(true)} title="Settings">
            <Settings size={15} />
          </button>
        </div>
      </header>

      {/* Main Content - Desktop */}
      <div className="ws-content ws-desktop">
        {/* Left Panel: Chat only */}
        {showLeftPanel && (
          <>
            <div className="ws-left-panel" style={{ width: leftPanelWidth }}>
              <div className="ws-chat-section" style={{ flex: 1 }}>
                <ChatPanel
                  projectName={projectName}
                  mode={mode}
                  onModeChange={setMode}
                  sessionId={sessionId}
                  selectedSkills={selectedSkills}
                  onSkillsRecommended={setSelectedSkills}
                  initialMessages={chatMessages}
                  onMessagesChange={setChatMessages}
                />
              </div>
            </div>
            <div className="ws-panel-drag" onMouseDown={handleLeftDragStart} />
          </>
        )}

        {/* Right Panel: Code or Preview + Terminal */}
        <div className="ws-right-panel">
          <div className="ws-right-panel-content">
            {activeTab === 'preview' && (
              <PreviewPanel projectName={projectName} />
            )}
            {activeTab === 'code' && (
              <CodeEditor projectName={projectName} />
            )}
            {activeTab === 'chat' && (
              <PreviewPanel projectName={projectName} />
            )}
          </div>
          
          {showTerminal && (
            <>
              <div className="ws-terminal-drag" onMouseDown={handleTerminalDragStart} />
              <div className="ws-terminal-section" style={{ height: terminalHeight }}>
                <div className="ws-section-header">
                  <Terminal size={14} />
                  <span>Terminal</span>
                </div>
                <div className="ws-terminal-content">
                  <TerminalPanel sessionId={sessionId} projectName={projectName} />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile Content */}
      <div className="ws-content ws-mobile">
        <div className="ws-mobile-content">
          {mobileTab === 'chat' && (
            <ChatPanel
              projectName={projectName}
              mode={mode}
              onModeChange={setMode}
              sessionId={sessionId}
              selectedSkills={selectedSkills}
              onSkillsRecommended={setSelectedSkills}
              initialMessages={chatMessages}
              onMessagesChange={setChatMessages}
            />
          )}
          {mobileTab === 'code' && (
            <CodeEditor projectName={projectName} />
          )}
          {mobileTab === 'preview' && (
            <PreviewPanel projectName={projectName} />
          )}
          {mobileTab === 'terminal' && (
            <TerminalPanel sessionId={sessionId} projectName={projectName} />
          )}
        </div>
        <nav className="ws-mobile-nav">
          {[...tabs, { id: 'terminal', icon: Terminal, label: 'Terminal' }].map(tab => (
            <button
              key={tab.id}
              className={`ws-mobile-tab ${mobileTab === tab.id ? 'active' : ''}`}
              onClick={() => setMobileTab(tab.id)}
            >
              <tab.icon size={18} />
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Settings */}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      <SkillMarketplace
        isOpen={showSkillMarketplace}
        onClose={() => setShowSkillMarketplace(false)}
        prompt={initialPrompt}
        selectedSkills={selectedSkills}
        onSelectionChange={setSelectedSkills}
      />
      </div>
    </div>
  );
}
