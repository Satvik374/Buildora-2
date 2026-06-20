import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings, Sparkles, Zap, Code2, Eye, Terminal, ArrowRight, Cpu, Layers, Rocket, Store } from 'lucide-react';
import SettingsModal from '../components/Settings/SettingsModal';
import SkillMarketplace from '../components/Skills/SkillMarketplace';
import ProjectSidebar from '../components/Projects/ProjectSidebar';
import { generateProjectName, recommendSkills, saveProject } from '../utils/api';
import './LandingPage.css';

export default function LandingPage() {
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState('build');
  const [showSettings, setShowSettings] = useState(false);
  const [showSkillMarketplace, setShowSkillMarketplace] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const textareaRef = useRef(null);
  const particlesRef = useRef(null);

  useEffect(() => {
    // Animated particles
    const canvas = particlesRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles = [];
    for (let i = 0; i < 60; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        size: Math.random() * 2 + 0.5,
        opacity: Math.random() * 0.4 + 0.1
      });
    }

    let animId;
    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(108, 92, 231, ${p.opacity})`;
        ctx.fill();
      });

      // Draw connections
      particles.forEach((a, i) => {
        particles.slice(i + 1).forEach(b => {
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < 150) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(108, 92, 231, ${0.06 * (1 - dist / 150)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        });
      });
      animId = requestAnimationFrame(animate);
    }
    animate();

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const handleSubmit = async () => {
    if (!prompt.trim() || isSubmitting) return;
    setIsSubmitting(true);
    const trimmedPrompt = prompt.trim();

    try {
      const [nameResult, skillResult] = await Promise.all([
        generateProjectName(trimmedPrompt),
        recommendSkills(trimmedPrompt, 6)
      ]);
      const { projectName: slug, title } = nameResult;
      const recommended = skillResult.skills || [];
      const skills = [...selectedSkills, ...recommended]
        .filter((skill, index, all) => all.findIndex(item => item.id === skill.id) === index)
        .slice(0, 8);

      await saveProject(slug, {
        title,
        initialPrompt: trimmedPrompt,
        mode,
        skills,
        lastMessage: trimmedPrompt
      });

      navigate(`/workspace/${slug}`, {
        state: { initialPrompt: trimmedPrompt, mode, projectTitle: title, skills }
      });
    } catch (err) {
      console.error('Failed to generate project name:', err);
      // Fallback slug generation
      const slug = trimmedPrompt.toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .slice(0, 30)
        .replace(/-$/, '') || 'my-app';
      await saveProject(slug, {
        title: slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        initialPrompt: trimmedPrompt,
        mode,
        skills: selectedSkills,
        lastMessage: trimmedPrompt
      }).catch(() => {});
      navigate(`/workspace/${slug}`, {
        state: { initialPrompt: trimmedPrompt, mode, skills: selectedSkills }
      });
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const autoResize = (e) => {
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px';
  };

  const suggestions = [
    "Build a modern portfolio website with dark theme and animations",
    "Create a task management app with drag & drop kanban board",
    "Make a weather dashboard with location search and charts",
    "Build an e-commerce product page with cart functionality"
  ];

  return (
    <div className="landing-shell">
      <ProjectSidebar compact />
      <div className="landing">
        <canvas ref={particlesRef} className="landing-particles" />

      {/* Gradient orbs */}
      <div className="landing-orb landing-orb-1" />
      <div className="landing-orb landing-orb-2" />
      <div className="landing-orb landing-orb-3" />

      {/* Header */}
      <header className="landing-header">
        <div className="landing-logo">
          <div className="landing-logo-icon">
            <Layers size={22} />
          </div>
          <span className="landing-logo-text">Buildora</span>
        </div>
        <div className="landing-header-actions">
          <button className="btn" onClick={() => setShowSkillMarketplace(true)} title="Skill Marketplace">
            <Store size={16} />
            <span className="landing-settings-label">Skills</span>
          </button>
          <button className="btn" onClick={() => setShowSettings(true)} title="AI Settings">
            <Settings size={16} />
            <span className="landing-settings-label">Settings</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="landing-main">
        <div className="landing-hero animate-slide-up">
          <div className="landing-badge">
            <Sparkles size={14} />
            AI-Powered App Builder
          </div>
          <h1 className="landing-title">
            Turn your <span className="landing-title-accent">ideas</span> into
            <br />fully functional apps
          </h1>
          <p className="landing-subtitle">
            Describe your app and watch Buildora bring it to life with a real React development environment,
            live preview, and iterative AI assistance.
          </p>
        </div>

        {/* Prompt Area */}
        <div className="landing-prompt-container animate-slide-up" style={{ animationDelay: '0.2s' }}>
          <div className="landing-prompt-box">
            <textarea
              ref={textareaRef}
              className="landing-prompt-input"
              placeholder="Describe the app you want to build..."
              value={prompt}
              onChange={(e) => { setPrompt(e.target.value); autoResize(e); }}
              onKeyDown={handleKeyDown}
              rows={1}
            />
            <div className="landing-prompt-actions">
              <div className="landing-mode-toggle">
                <button
                  className={`landing-mode-btn ${mode === 'plan' ? 'active' : ''}`}
                  onClick={() => setMode('plan')}
                >
                  <Cpu size={14} />
                  Plan
                </button>
                <button
                  className={`landing-mode-btn ${mode === 'build' ? 'active' : ''}`}
                  onClick={() => setMode('build')}
                >
                  <Zap size={14} />
                  Build
                </button>
              </div>
              <button
                className={`landing-submit-btn ${prompt.trim() ? 'active' : ''}`}
                onClick={handleSubmit}
                disabled={!prompt.trim() || isSubmitting}
              >
                {isSubmitting ? (
                  <div className="landing-spinner" />
                ) : (
                  <ArrowRight size={20} />
                )}
              </button>
            </div>
          </div>

          {/* Suggestions */}
          <div className="landing-suggestions">
            {suggestions.map((s, i) => (
              <button
                key={i}
                className="landing-suggestion"
                onClick={() => { setPrompt(s); if (textareaRef.current) { textareaRef.current.style.height = 'auto'; textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px'; } }}
              >
                <Sparkles size={12} />
                {s}
              </button>
            ))}
          </div>

          {selectedSkills.length > 0 && (
            <div className="landing-skill-strip">
              {selectedSkills.slice(0, 5).map(skill => (
                <span key={skill.id}>{skill.name}</span>
              ))}
            </div>
          )}
        </div>

        {/* Features */}
        <div className="landing-features animate-slide-up" style={{ animationDelay: '0.4s' }}>
          <div className="landing-feature">
            <div className="landing-feature-icon"><Terminal size={20} /></div>
            <h3>Real Terminal</h3>
            <p>Integrated terminal with full npm & CLI support</p>
          </div>
          <div className="landing-feature">
            <div className="landing-feature-icon"><Code2 size={20} /></div>
            <h3>Live Code Editor</h3>
            <p>Monaco-powered editor with full file management</p>
          </div>
          <div className="landing-feature">
            <div className="landing-feature-icon"><Eye size={20} /></div>
            <h3>Instant Preview</h3>
            <p>See changes in real-time as the AI builds your app</p>
          </div>
          <div className="landing-feature">
            <div className="landing-feature-icon"><Rocket size={20} /></div>
            <h3>Plan & Build</h3>
            <p>Review AI's plan before building, or build instantly</p>
          </div>
        </div>
      </main>

      {/* Settings Modal */}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      <SkillMarketplace
        isOpen={showSkillMarketplace}
        onClose={() => setShowSkillMarketplace(false)}
        prompt={prompt}
        selectedSkills={selectedSkills}
        onSelectionChange={setSelectedSkills}
      />
      </div>
    </div>
  );
}
