import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock3, FolderOpen, Home, Layers, RefreshCw } from 'lucide-react';
import { fetchProjects } from '../../utils/api';
import wsManager from '../../utils/websocket';
import './ProjectSidebar.css';

function formatUpdatedAt(value) {
  if (!value) return 'Saved just now';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Saved just now';

  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return 'Saved just now';
  if (minutes < 60) return `Saved ${minutes}m ago`;
  if (hours < 24) return `Saved ${hours}h ago`;
  if (days < 7) return `Saved ${days}d ago`;
  return date.toLocaleDateString();
}

function projectInitial(title) {
  return String(title || 'P').trim().charAt(0).toUpperCase() || 'P';
}

export default function ProjectSidebar({ activeProjectName = '', compact = false }) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProjects = useCallback(async () => {
    try {
      setError('');
      const data = await fetchProjects();
      setProjects(data.projects || []);
    } catch (err) {
      setError(err.message || 'Could not load projects.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadProjects, 0);
    const unsub = wsManager.on('projects_changed', loadProjects);
    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, [loadProjects]);

  const visibleProjects = useMemo(() => projects.slice(0, compact ? 12 : 40), [compact, projects]);

  const resumeProject = (project) => {
    if (typeof window !== 'undefined' && project.sessionId) {
      window.sessionStorage.setItem(`buildora-session:${project.projectName}`, project.sessionId);
      window.sessionStorage.setItem(`buildora-prompt-sent:${project.projectName}`, 'true');
    }

    navigate(`/workspace/${project.projectName}`, {
      state: {
        projectTitle: project.title,
        mode: project.mode || 'build',
        skills: project.skills || [],
        resumed: true
      }
    });
  };

  return (
    <aside className={`project-sidebar ${compact ? 'compact' : ''}`}>
      <div className="project-sidebar-brand">
        <div className="project-sidebar-logo">
          <Layers size={18} />
        </div>
        <div>
          <strong>Buildora</strong>
          <span>Auto-saved projects</span>
        </div>
      </div>

      <div className="project-sidebar-tabs">
        <button className="project-sidebar-tab active" type="button">
          <FolderOpen size={15} />
          Projects
        </button>
        <button className="project-sidebar-icon-btn" type="button" onClick={loadProjects} title="Refresh projects">
          <RefreshCw size={14} />
        </button>
      </div>

      <button className="project-sidebar-home" type="button" onClick={() => navigate('/')}>
        <Home size={15} />
        New Project
      </button>

      <div className="project-sidebar-list">
        {isLoading && <div className="project-sidebar-empty">Loading projects...</div>}
        {!isLoading && error && <div className="project-sidebar-empty error">{error}</div>}
        {!isLoading && !error && visibleProjects.length === 0 && (
          <div className="project-sidebar-empty">Your saved projects will appear here.</div>
        )}

        {!isLoading && !error && visibleProjects.map(project => (
          <button
            key={project.projectName}
            type="button"
            className={`project-sidebar-item ${project.projectName === activeProjectName ? 'active' : ''}`}
            onClick={() => resumeProject(project)}
            title={`Resume ${project.title}`}
          >
            <span className="project-sidebar-initial">{projectInitial(project.title)}</span>
            <span className="project-sidebar-meta">
              <strong>{project.title}</strong>
              <span>{project.lastMessage || `${project.fileCount || 0} files`}</span>
              <em>
                <Clock3 size={11} />
                {formatUpdatedAt(project.updatedAt)}
              </em>
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
}
