const BOOST_LEVELS = new Set(['balanced', 'strict', 'ultra']);

export function isCodingBoostEnabled() {
  return process.env.AI_CODING_BOOST !== 'false';
}

export function normalizeBoostLevel(value) {
  return BOOST_LEVELS.has(value) ? value : 'balanced';
}

export function getCodingBoostSettings() {
  return {
    enabled: isCodingBoostEnabled(),
    level: normalizeBoostLevel(process.env.AI_CODING_BOOST_LEVEL)
  };
}

export function formatCodingBoostPrompt({ level = 'balanced', isFirstPrompt = false, projectName = '', projectFiles = [] } = {}) {
  if (!isCodingBoostEnabled()) return '';

  const normalizedLevel = normalizeBoostLevel(level);
  const fileCount = projectFiles.length;
  const projectState = fileCount > 0
    ? `- ${fileCount} visible project files were found. Use them as the source of truth.`
    : '- No visible project files were found yet. If this is a new app, create the smallest useful scaffold first.';
  const fileList = projectFiles.length > 0
    ? projectFiles.slice(0, 80).map(file => `- ${file}`).join('\n')
    : '- No project files are visible yet.';

  const strictRules = normalizedLevel === 'strict' || normalizedLevel === 'ultra'
    ? `
## Strict Mode Additions
- Before editing an existing project, call list_files and read_file for the relevant files.
- After making changes, run the most relevant available check: npm run lint, npm run build, npm test, or the closest project-specific command.
- If a check fails, inspect the error and make one focused repair attempt before summarizing.
- Prefer editing existing files over replacing whole files unless the file is tiny or the rewrite is clearly safer.`
    : '';

  const ultraRules = normalizedLevel === 'ultra'
    ? `
## Ultra Mode Additions
- Always form a short implementation plan before tool use.
- Read at least one relevant file before writing code, even for small changes.
- If you can verify the result in the app browser or with a command, do it.
- Never end with a vague success note; name the files changed and the key behavior that now works.`
    : '';

  return `
## Premium Coding Boost
You may be a weaker coding model, so use this protocol to produce premium-quality code.

### Operating Protocol
1. Understand the request in one sentence before using tools.
2. Break the work into 3-5 concrete implementation steps.
3. Use the repository as the source of truth. Inspect files before changing behavior.
4. Make small, coherent edits that match the existing patterns.
5. After tool results, adapt to the facts instead of continuing a stale plan.
6. Verify with the most relevant available command before claiming completion.
7. Before the final response, self-review imports, syntax, unused variables, UI overflow, responsive behavior, error states, and whether the change actually matches the request.
8. If the task touches UI, check that text fits and controls remain usable at narrow and wide widths.
9. If the task touches backend logic, check for path safety, missing null checks, and accidental state loss.

### Weak Model Safeguards
- Do not invent files, APIs, packages, scripts, routes, or component names.
- Do not leave placeholder code, TODO-only implementations, or fake success messages.
- Do not paste large code blocks into chat when tools can edit files.
- If a tool fails, explain the failure briefly, inspect the affected file or command output, then recover.
- If the request is broad, implement the smallest complete useful version first.
- Preserve user work and unrelated files.
- Prefer deterministic reasoning over guesswork.
- Prefer existing helper functions, then nearby patterns, then the smallest new helper.
- If the request is ambiguous, choose the least surprising interpretation and state it plainly after doing the work.

### Current Request Context
- First prompt for this project: ${isFirstPrompt ? 'yes' : 'no'}
- Current project name: ${projectName || 'unknown'}
- Project state: ${projectState}
- Visible project files:
${fileList}
${strictRules}
${ultraRules}
`;
}
