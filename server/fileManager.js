import fs from 'fs';
import path from 'path';

export const PROJECTS_DIR = path.resolve(process.cwd(), 'projects');
const PROJECT_NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

if (!fs.existsSync(PROJECTS_DIR)) {
  fs.mkdirSync(PROJECTS_DIR, { recursive: true });
}

function assertInside(rootPath, targetPath) {
  const root = path.resolve(rootPath);
  const target = path.resolve(targetPath);
  const relative = path.relative(root, target);

  if (relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))) {
    return target;
  }

  throw new Error('Path escapes the project directory');
}

export function getProjectPath(projectName = 'default') {
  const normalizedName = String(projectName || 'default').trim();

  if (!PROJECT_NAME_PATTERN.test(normalizedName) || normalizedName.includes('..')) {
    throw new Error('Invalid project name');
  }

  return assertInside(PROJECTS_DIR, path.join(PROJECTS_DIR, normalizedName));
}

export function resolveProjectPath(projectName, relativePath = '.') {
  const projectDir = getProjectPath(projectName);
  const cleanRelativePath = String(relativePath || '.').replace(/^[/\\]+/, '');
  const fullPath = path.resolve(projectDir, cleanRelativePath);

  return assertInside(projectDir, fullPath);
}

export function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export function listFiles(dirPath, relativeTo = dirPath) {
  const results = [];
  if (!fs.existsSync(dirPath)) return results;
  
  const items = fs.readdirSync(dirPath);
  for (const item of items) {
    if (item === 'node_modules' || item === '.git') continue;
    const fullPath = path.join(dirPath, item);
    const relPath = path.relative(relativeTo, fullPath).replace(/\\/g, '/');
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results.push({ name: item, path: relPath, type: 'directory' });
      results.push(...listFiles(fullPath, relativeTo));
    } else {
      results.push({ name: item, path: relPath, type: 'file', size: stat.size });
    }
  }
  return results;
}

export function readFile(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, 'utf-8');
}

export function writeFile(filePath, content) {
  const dir = path.dirname(filePath);
  ensureDir(dir);
  fs.writeFileSync(filePath, content, 'utf-8');
}

export function deleteFile(filePath) {
  if (fs.existsSync(filePath)) {
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      fs.rmSync(filePath, { recursive: true });
    } else {
      fs.unlinkSync(filePath);
    }
    return true;
  }
  return false;
}

export function editFile(filePath, searchContent, replaceContent) {
  if (!fs.existsSync(filePath)) return false;
  let content = fs.readFileSync(filePath, 'utf-8');
  
  if (content.includes(searchContent)) {
    content = content.replace(searchContent, replaceContent);
    fs.writeFileSync(filePath, content, 'utf-8');
    return true;
  }

  // Fallback: line-ending normalized match
  const normContent = content.replace(/\r\n/g, '\n');
  const normSearch = searchContent.replace(/\r\n/g, '\n');
  if (normContent.includes(normSearch)) {
    const updatedNorm = normContent.replace(normSearch, replaceContent.replace(/\r\n/g, '\n'));
    fs.writeFileSync(filePath, updatedNorm, 'utf-8');
    return true;
  }
  
  return false;
}

export function createFolder(folderPath) {
  ensureDir(folderPath);
  return true;
}
