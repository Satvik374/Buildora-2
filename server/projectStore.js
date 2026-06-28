import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { PROJECTS_DIR, getProjectPath, listFiles } from './fileManager.js';

const STORE_DIR = path.resolve(process.cwd(), '.buildora');
const SESSIONS_DIR = path.join(STORE_DIR, 'sessions');
const PROJECT_INDEX_PATH = path.join(STORE_DIR, 'projects.json');
const SESSION_ID_PATTERN = /^[a-zA-Z0-9._:-]+$/;

function ensureStore() {
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

function readJson(filePath, fallback) {
  ensureStore();
  if (!fs.existsSync(filePath)) return fallback;

  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  ensureStore();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function readProjectIndex() {
  const data = readJson(PROJECT_INDEX_PATH, { projects: {} });
  return data && typeof data === 'object' && data.projects && typeof data.projects === 'object'
    ? data
    : { projects: {} };
}

function writeProjectIndex(index) {
  writeJson(PROJECT_INDEX_PATH, index);
}

function toTitle(projectName) {
  return String(projectName || 'Untitled Project')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase());
}

function normalizeSessionId(sessionId) {
  const value = String(sessionId || '').trim();
  return SESSION_ID_PATTERN.test(value) ? value : crypto.randomUUID();
}

function sessionFilePath(sessionId) {
  return path.join(SESSIONS_DIR, `${normalizeSessionId(sessionId)}.json`);
}

function getFileCount(projectName) {
  try {
    const projectDir = getProjectPath(projectName);
    if (!fs.existsSync(projectDir)) return 0;
    return listFiles(projectDir, projectDir).filter(file => file.type === 'file').length;
  } catch {
    return 0;
  }
}

function getProjectStat(projectName) {
  try {
    const projectDir = getProjectPath(projectName);
    return fs.existsSync(projectDir) ? fs.statSync(projectDir) : null;
  } catch {
    return null;
  }
}

export function getProjectMeta(projectName) {
  const normalizedName = String(projectName || '').trim();
  if (!normalizedName) return null;

  const index = readProjectIndex();
  const existing = index.projects[normalizedName];
  const stat = getProjectStat(normalizedName);

  if (!existing && !stat) return null;

  return {
    projectName: normalizedName,
    title: existing?.title || toTitle(normalizedName),
    sessionId: existing?.sessionId || '',
    initialPrompt: existing?.initialPrompt || '',
    mode: existing?.mode || 'build',
    skills: Array.isArray(existing?.skills) ? existing.skills : [],
    lastMessage: existing?.lastMessage || '',
    createdAt: existing?.createdAt || stat?.birthtime?.toISOString() || new Date().toISOString(),
    updatedAt: existing?.updatedAt || stat?.mtime?.toISOString() || new Date().toISOString(),
    fileCount: getFileCount(normalizedName)
  };
}

export function upsertProject(projectName, patch = {}) {
  const normalizedName = String(projectName || '').trim();
  if (!normalizedName) {
    throw new Error('Project name is required');
  }

  getProjectPath(normalizedName);

  const index = readProjectIndex();
  const existing = index.projects[normalizedName] || {};
  const now = new Date().toISOString();
  const next = {
    projectName: normalizedName,
    title: patch.title || existing.title || toTitle(normalizedName),
    sessionId: patch.sessionId ? normalizeSessionId(patch.sessionId) : (existing.sessionId || crypto.randomUUID()),
    initialPrompt: patch.initialPrompt !== undefined ? String(patch.initialPrompt || '') : (existing.initialPrompt || ''),
    mode: patch.mode || existing.mode || 'build',
    skills: Array.isArray(patch.skills) ? patch.skills : (Array.isArray(existing.skills) ? existing.skills : []),
    lastMessage: patch.lastMessage !== undefined ? String(patch.lastMessage || '') : (existing.lastMessage || ''),
    createdAt: existing.createdAt || now,
    updatedAt: now
  };

  index.projects[normalizedName] = next;
  writeProjectIndex(index);
  return { ...next, fileCount: getFileCount(normalizedName) };
}

export function getOrCreateProjectSession(projectName, requestedSessionId, patch = {}) {
  const normalizedName = String(projectName || '').trim();
  const index = readProjectIndex();
  const existing = index.projects[normalizedName];
  const requested = requestedSessionId ? normalizeSessionId(requestedSessionId) : '';
  const requestedOwnedByAnotherProject = requested && Object.entries(index.projects).some(([name, meta]) => (
    name !== normalizedName && meta?.sessionId === requested
  ));
  const sessionId = existing?.sessionId || (requested && !requestedOwnedByAnotherProject ? requested : crypto.randomUUID());
  const project = upsertProject(projectName, { ...patch, sessionId });
  return project.sessionId;
}

export function listProjects() {
  ensureStore();
  const index = readProjectIndex();
  const projects = new Map();

  for (const [projectName, meta] of Object.entries(index.projects)) {
    projects.set(projectName, {
      ...meta,
      projectName,
      title: meta.title || toTitle(projectName),
      fileCount: getFileCount(projectName)
    });
  }

  if (fs.existsSync(PROJECTS_DIR)) {
    for (const item of fs.readdirSync(PROJECTS_DIR, { withFileTypes: true })) {
      if (!item.isDirectory() || item.name.startsWith('.')) continue;
      const stat = getProjectStat(item.name);
      const existing = projects.get(item.name);
      projects.set(item.name, {
        projectName: item.name,
        title: existing?.title || toTitle(item.name),
        sessionId: existing?.sessionId || '',
        initialPrompt: existing?.initialPrompt || '',
        mode: existing?.mode || 'build',
        skills: Array.isArray(existing?.skills) ? existing.skills : [],
        lastMessage: existing?.lastMessage || '',
        createdAt: existing?.createdAt || stat?.birthtime?.toISOString() || new Date().toISOString(),
        updatedAt: existing?.updatedAt || stat?.mtime?.toISOString() || new Date().toISOString(),
        fileCount: getFileCount(item.name)
      });
    }
  }

  return [...projects.values()].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export function loadConversationHistory(sessionId) {
  return readJson(sessionFilePath(sessionId), []);
}

export function saveConversationHistory(sessionId, history) {
  if (!Array.isArray(history)) return;
  writeJson(sessionFilePath(sessionId), history);
}
