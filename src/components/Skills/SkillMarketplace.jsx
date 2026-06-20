import { useEffect, useMemo, useState } from 'react';
import { Check, Search, Sparkles, Store, X } from 'lucide-react';
import { fetchSkills, recommendSkills } from '../../utils/api';
import './SkillMarketplace.css';

export default function SkillMarketplace({
  isOpen,
  onClose,
  prompt = '',
  selectedSkills = [],
  onSelectionChange
}) {
  const [skills, setSkills] = useState([]);
  const [recommendedSkills, setRecommendedSkills] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);

      fetchSkills()
        .then(data => {
          if (!cancelled) setSkills(data.skills || []);
        })
        .catch(err => {
          if (!cancelled) {
            console.error('Failed to load skills:', err);
            setSkills([]);
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !prompt.trim()) {
      const timer = setTimeout(() => setRecommendedSkills([]), 0);
      return () => clearTimeout(timer);
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      recommendSkills(prompt, 6)
        .then(data => {
          if (!cancelled) setRecommendedSkills(data.skills || []);
        })
        .catch(err => {
          if (!cancelled) {
            console.error('Failed to recommend skills:', err);
            setRecommendedSkills([]);
          }
        });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, prompt]);

  const selectedIds = useMemo(
    () => new Set(selectedSkills.map(skill => skill.id)),
    [selectedSkills]
  );

  const recommendedIds = useMemo(
    () => new Set(recommendedSkills.map(skill => skill.id)),
    [recommendedSkills]
  );

  const categories = useMemo(() => {
    return ['All', ...Array.from(new Set(skills.map(skill => skill.category))).sort()];
  }, [skills]);

  const filteredSkills = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return skills.filter(skill => {
      const matchesCategory = category === 'All' || skill.category === category;
      const searchable = [
        skill.name,
        skill.category,
        skill.summary,
        ...(skill.tags || [])
      ].join(' ').toLowerCase();

      return matchesCategory && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [category, query, skills]);

  if (!isOpen) return null;

  const toggleSkill = (skill) => {
    const next = selectedIds.has(skill.id)
      ? selectedSkills.filter(item => item.id !== skill.id)
      : [...selectedSkills, skill];

    onSelectionChange?.(next);
  };

  const applyRecommended = () => {
    onSelectionChange?.(recommendedSkills);
  };

  return (
    <div className="skill-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="skill-marketplace glass-strong animate-fade-in">
        <header className="skill-header">
          <div className="skill-title">
            <Store size={20} />
            <div>
              <h2>Skill Marketplace</h2>
              <span>{skills.length} built-in skills</span>
            </div>
          </div>
          <button className="skill-close" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </header>

        <div className="skill-toolbar">
          <div className="skill-search">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search skills"
            />
          </div>
          <div className="skill-categories">
            {categories.map(item => (
              <button
                key={item}
                className={`skill-category ${category === item ? 'active' : ''}`}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {recommendedSkills.length > 0 && (
          <div className="skill-recommendation-bar">
            <div className="skill-recommendation-copy">
              <Sparkles size={15} />
              <span>{recommendedSkills.length} matched for this prompt</span>
            </div>
            <button className="skill-apply-btn" onClick={applyRecommended}>
              Use Matches
            </button>
          </div>
        )}

        <div className="skill-body">
          {loading ? (
            <div className="skill-empty">Loading skills...</div>
          ) : filteredSkills.length === 0 ? (
            <div className="skill-empty">No matching skills</div>
          ) : (
            <div className="skill-grid">
              {filteredSkills.map(skill => {
                const selected = selectedIds.has(skill.id);
                const recommended = recommendedIds.has(skill.id);

                return (
                  <button
                    key={skill.id}
                    className={`skill-card ${selected ? 'selected' : ''}`}
                    onClick={() => toggleSkill(skill)}
                  >
                    <span className="skill-card-top">
                      <span className="skill-card-name">{skill.name}</span>
                      {selected && <Check size={15} />}
                    </span>
                    <span className="skill-card-meta">
                      <span>{skill.category}</span>
                      <span>{skill.level}</span>
                      {recommended && <span className="skill-card-match">Match</span>}
                    </span>
                    <span className="skill-card-summary">{skill.summary}</span>
                    <span className="skill-card-tags">
                      {(skill.tags || []).slice(0, 4).map(tag => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <footer className="skill-footer">
          <span>{selectedSkills.length} selected</span>
          <button className="btn btn-primary" onClick={onClose}>Done</button>
        </footer>
      </section>
    </div>
  );
}
