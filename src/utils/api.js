import { SERVER_URL } from './constants';

function encodePath(path) {
  return String(path)
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');
}

async function readJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function fetchFiles(projectName) {
  const res = await fetch(`${SERVER_URL}/api/files/${encodeURIComponent(projectName)}`);
  return readJson(res);
}

export async function fetchFileContent(projectName, filePath) {
  const res = await fetch(`${SERVER_URL}/api/file/${encodeURIComponent(projectName)}/${encodePath(filePath)}`);
  return readJson(res);
}

export async function saveFile(projectName, filePath, content) {
  const res = await fetch(`${SERVER_URL}/api/file/${encodeURIComponent(projectName)}/${encodePath(filePath)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content })
  });
  return readJson(res);
}

export async function getSettings() {
  const res = await fetch(`${SERVER_URL}/api/settings`);
  return readJson(res);
}

export async function saveSettings(settings) {
  const res = await fetch(`${SERVER_URL}/api/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  });
  return readJson(res);
}

export async function testConnection(settings) {
  const res = await fetch(`${SERVER_URL}/api/test-connection`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  });
  return readJson(res);
}

export async function generateProjectName(prompt) {
  const res = await fetch(`${SERVER_URL}/api/generate-project-name`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt })
  });
  return readJson(res);
}

export async function fetchProjects() {
  const res = await fetch(`${SERVER_URL}/api/projects`);
  return readJson(res);
}

export async function fetchProject(projectName) {
  const res = await fetch(`${SERVER_URL}/api/projects/${encodeURIComponent(projectName)}`);
  return readJson(res);
}

export async function saveProject(projectName, project) {
  const res = await fetch(`${SERVER_URL}/api/projects/${encodeURIComponent(projectName)}/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(project)
  });
  return readJson(res);
}

export async function compactProjectContext(projectName, sessionId) {
  const res = await fetch(`${SERVER_URL}/api/projects/${encodeURIComponent(projectName)}/compact-context`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId })
  });
  return readJson(res);
}

export async function fetchSkills(query = '') {
  const params = query ? `?q=${encodeURIComponent(query)}` : '';
  const res = await fetch(`${SERVER_URL}/api/skills${params}`);
  return readJson(res);
}

export async function recommendSkills(prompt, limit = 6) {
  const res = await fetch(`${SERVER_URL}/api/skills/recommend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, limit })
  });
  return readJson(res);
}

export async function uploadAsset(projectName, asset) {
  const res = await fetch(`${SERVER_URL}/api/assets/${encodeURIComponent(projectName)}/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(asset)
  });
  return readJson(res);
}

export async function removeAssetBackground(projectName, asset) {
  const res = await fetch(`${SERVER_URL}/api/assets/${encodeURIComponent(projectName)}/remove-background`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(asset)
  });
  return readJson(res);
}
