const SKILL_CATALOG = [
  {
    id: 'responsive-layout',
    name: 'Responsive Layout Architect',
    category: 'UI Systems',
    level: 'Core',
    summary: 'Builds adaptive layouts that hold up across mobile, tablet, and desktop.',
    tags: ['responsive', 'mobile', 'tablet', 'desktop', 'layout', 'grid', 'flex'],
    triggers: ['responsive', 'mobile', 'tablet', 'desktop', 'layout', 'landing page'],
    guidance: 'Start mobile-first, define stable breakpoints, avoid overflow, and verify core flows at narrow and wide widths.'
  },
  {
    id: 'saas-dashboard',
    name: 'SaaS Dashboard Builder',
    category: 'Product Apps',
    level: 'Core',
    summary: 'Creates dense dashboards with metrics, tables, filters, and operational navigation.',
    tags: ['dashboard', 'analytics', 'admin', 'saas', 'table', 'metrics', 'filters'],
    triggers: ['dashboard', 'analytics', 'admin', 'crm', 'metrics', 'reporting'],
    guidance: 'Prioritize scan-friendly hierarchy, compact controls, real-looking data, and clear empty/loading states.'
  },
  {
    id: 'commerce-flow',
    name: 'Commerce Flow Designer',
    category: 'Product Apps',
    level: 'Core',
    summary: 'Designs product grids, product detail pages, carts, checkout, and price states.',
    tags: ['ecommerce', 'shop', 'cart', 'checkout', 'product', 'pricing', 'inventory'],
    triggers: ['shop', 'store', 'ecommerce', 'cart', 'checkout', 'product page', 'marketplace'],
    guidance: 'Include product state, cart totals, primary purchase actions, trust cues, and responsive product browsing.'
  },
  {
    id: 'portfolio-brand',
    name: 'Portfolio Brand Studio',
    category: 'Websites',
    level: 'Core',
    summary: 'Builds polished portfolios, personal sites, case studies, and brand-led pages.',
    tags: ['portfolio', 'brand', 'case study', 'resume', 'agency', 'personal'],
    triggers: ['portfolio', 'personal website', 'case study', 'agency', 'resume', 'brand'],
    guidance: 'Make the person or brand visible immediately, use strong project sections, and keep calls to action concrete.'
  },
  {
    id: 'marketing-landing',
    name: 'Marketing Landing Page',
    category: 'Websites',
    level: 'Core',
    summary: 'Creates conversion-focused landing pages with hero, proof, pricing, and CTA sections.',
    tags: ['landing', 'marketing', 'hero', 'pricing', 'cta', 'startup', 'product'],
    triggers: ['landing page', 'startup', 'marketing', 'pricing', 'launch', 'waitlist'],
    guidance: 'Lead with the literal product or offer, use focused sections, and keep the first viewport visually specific.'
  },
  {
    id: 'design-system',
    name: 'Design System Kit',
    category: 'UI Systems',
    level: 'Core',
    summary: 'Establishes reusable tokens, buttons, forms, cards, typography, spacing, and states.',
    tags: ['design system', 'tokens', 'components', 'buttons', 'forms', 'typography'],
    triggers: ['design system', 'components', 'style guide', 'ui kit', 'consistent'],
    guidance: 'Define a compact token set first, then reuse components consistently across every view.'
  },
  {
    id: 'form-workflow',
    name: 'Form Workflow Expert',
    category: 'Interaction',
    level: 'Core',
    summary: 'Builds multi-step forms, validation, onboarding, settings, and submission states.',
    tags: ['form', 'wizard', 'onboarding', 'validation', 'settings', 'input'],
    triggers: ['form', 'wizard', 'onboarding', 'survey', 'settings', 'profile'],
    guidance: 'Add validation, disabled/loading states, inline error messages, and progress feedback for multi-step flows.'
  },
  {
    id: 'realtime-collab',
    name: 'Realtime Collaboration UI',
    category: 'Interaction',
    level: 'Advanced',
    summary: 'Designs chat, presence, activity feeds, comments, notifications, and realtime workspaces.',
    tags: ['chat', 'comments', 'notifications', 'presence', 'realtime', 'collaboration'],
    triggers: ['chat', 'comments', 'collaboration', 'live', 'notifications', 'team'],
    guidance: 'Represent presence, optimistic state, activity history, and clear message or notification grouping.'
  },
  {
    id: 'ai-chat-product',
    name: 'AI Chat Product UX',
    category: 'AI Apps',
    level: 'Advanced',
    summary: 'Builds AI assistants, prompt panels, generation states, citations, and tool activity surfaces.',
    tags: ['ai', 'chatbot', 'assistant', 'prompt', 'generation', 'tools'],
    triggers: ['ai', 'chatbot', 'assistant', 'prompt', 'generator', 'copilot'],
    guidance: 'Show user intent, streamed output, tool progress, error recovery, and editable generated results.'
  },
  {
    id: 'data-visualization',
    name: 'Data Visualization Lab',
    category: 'Data',
    level: 'Advanced',
    summary: 'Creates charts, scorecards, trends, comparisons, maps, and insight-focused visual panels.',
    tags: ['chart', 'graph', 'data', 'visualization', 'map', 'trend', 'comparison'],
    triggers: ['chart', 'graph', 'analytics', 'map', 'visualization', 'statistics'],
    guidance: 'Use the simplest chart that answers the question, add legends/labels, and include useful comparison context.'
  },
  {
    id: 'booking-scheduling',
    name: 'Booking and Scheduling',
    category: 'Product Apps',
    level: 'Core',
    summary: 'Builds calendars, appointment pickers, reservations, availability, and booking confirmations.',
    tags: ['booking', 'calendar', 'schedule', 'reservation', 'availability', 'appointment'],
    triggers: ['booking', 'schedule', 'calendar', 'reservation', 'appointment', 'availability'],
    guidance: 'Make availability obvious, separate selection from confirmation, and show timezone/date details clearly.'
  },
  {
    id: 'media-gallery',
    name: 'Media Gallery Studio',
    category: 'Websites',
    level: 'Core',
    summary: 'Creates image galleries, portfolios, carousels, lightboxes, video pages, and visual browsing.',
    tags: ['gallery', 'image', 'video', 'media', 'carousel', 'lightbox', 'photography'],
    triggers: ['gallery', 'photo', 'video', 'media', 'carousel', 'showcase'],
    guidance: 'Use real visual structure, stable aspect ratios, keyboard-safe browsing, and clear selected media state.'
  },
  {
    id: 'game-interface',
    name: 'Game Interface Builder',
    category: 'Games',
    level: 'Advanced',
    summary: 'Builds browser game screens, HUDs, scoreboards, menus, levels, and interactive game loops.',
    tags: ['game', 'hud', 'score', 'level', 'canvas', 'play', 'animation'],
    triggers: ['game', 'playable', 'score', 'level', 'arcade', 'puzzle'],
    guidance: 'Use proven mechanics, clear controls, score/state feedback, and a first screen that starts the playable experience.'
  },
  {
    id: 'three-d-scene',
    name: '3D Scene Composer',
    category: 'Immersive',
    level: 'Advanced',
    summary: 'Creates Three.js-style scenes, product viewers, spatial backgrounds, and interactive 3D moments.',
    tags: ['3d', 'three.js', 'webgl', 'scene', 'model', 'product viewer'],
    triggers: ['3d', 'three.js', 'webgl', 'model', 'immersive', 'scene'],
    guidance: 'Use stable camera framing, lighting, fallback states, and verify that the canvas renders nonblank.'
  },
  {
    id: 'accessibility-review',
    name: 'Accessibility Reviewer',
    category: 'Quality',
    level: 'Core',
    summary: 'Improves semantic HTML, keyboard flow, contrast, labels, focus states, and reduced-motion behavior.',
    tags: ['accessibility', 'a11y', 'keyboard', 'contrast', 'aria', 'focus'],
    triggers: ['accessible', 'accessibility', 'keyboard', 'screen reader', 'contrast', 'aria'],
    guidance: 'Use semantic elements first, preserve visible focus, label controls, and keep contrast readable.'
  },
  {
    id: 'performance-polish',
    name: 'Performance Polish',
    category: 'Quality',
    level: 'Core',
    summary: 'Keeps pages fast with lean rendering, sensible assets, lazy loading, and lightweight effects.',
    tags: ['performance', 'fast', 'lazy load', 'bundle', 'animation', 'optimization'],
    triggers: ['fast', 'performance', 'optimize', 'speed', 'lightweight', 'seo'],
    guidance: 'Avoid unnecessary dependencies, keep animations cheap, lazy-load heavy media, and use stable layout dimensions.'
  },
  {
    id: 'auth-account',
    name: 'Auth and Account UX',
    category: 'Product Apps',
    level: 'Core',
    summary: 'Builds login, signup, account settings, roles, permission states, and session surfaces.',
    tags: ['auth', 'login', 'signup', 'account', 'roles', 'permissions', 'profile'],
    triggers: ['login', 'signup', 'account', 'auth', 'profile', 'permissions'],
    guidance: 'Include error states, password visibility, session affordances, and permission-aware navigation.'
  },
  {
    id: 'content-publishing',
    name: 'Content Publishing Desk',
    category: 'Product Apps',
    level: 'Core',
    summary: 'Creates blogs, docs, CMS-style editors, article lists, tags, and publishing workflows.',
    tags: ['blog', 'docs', 'cms', 'article', 'editor', 'publishing', 'tags'],
    triggers: ['blog', 'docs', 'cms', 'article', 'publishing', 'knowledge base'],
    guidance: 'Represent drafts, reading views, taxonomy, search/filtering, and clean long-form typography.'
  }
];

function normalize(text) {
  return String(text || '').toLowerCase();
}

function tokenize(text) {
  return normalize(text)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function scoreSkill(skill, promptTokens, promptText) {
  const haystack = normalize([
    skill.name,
    skill.category,
    skill.summary,
    skill.tags.join(' '),
    skill.triggers.join(' ')
  ].join(' '));

  let score = 0;

  for (const trigger of skill.triggers) {
    if (promptText.includes(normalize(trigger))) {
      score += 12;
    }
  }

  for (const tag of skill.tags) {
    if (promptText.includes(normalize(tag))) {
      score += 7;
    }
  }

  for (const token of promptTokens) {
    if (token.length < 3) continue;
    if (haystack.includes(token)) {
      score += 2;
    }
  }

  if (skill.level === 'Core') {
    score += 1;
  }

  return score;
}

export function getAllSkills() {
  return SKILL_CATALOG;
}

export function recommendSkills(prompt, limit = 6) {
  const cleanLimit = Math.max(1, Math.min(Number(limit) || 6, SKILL_CATALOG.length));
  const promptText = normalize(prompt);
  const promptTokens = tokenize(prompt);

  const ranked = SKILL_CATALOG
    .map(skill => ({ ...skill, score: scoreSkill(skill, promptTokens, promptText) }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  const scored = ranked.filter(skill => skill.score > 1);
  const fallback = ranked.filter(skill => skill.score <= 1);
  return [...scored, ...fallback].slice(0, cleanLimit);
}

export function formatSkillsForPrompt(skills = []) {
  if (!Array.isArray(skills) || skills.length === 0) return '';

  const lines = skills.slice(0, 8).map(skill => {
    const name = String(skill.name || '').trim();
    const category = String(skill.category || '').trim();
    const guidance = String(skill.guidance || skill.summary || '').trim();
    return `- ${name}${category ? ` (${category})` : ''}: ${guidance}`;
  });

  return [
    '',
    '## Active Skill Marketplace Selections',
    'Use these skills as specialist guidance for this request. Briefly mention the selected skills before major implementation work, then apply their guidance while planning, coding, and verifying.',
    ...lines
  ].join('\n');
}
