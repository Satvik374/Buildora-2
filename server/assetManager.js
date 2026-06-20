import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { ensureDir, getProjectPath, resolveProjectPath } from './fileManager.js';

const GENERATED_ASSET_DIR = 'src/assets/generated';
const MAX_ASSET_BYTES = 30 * 1024 * 1024;
const DATA_URL_PATTERN = /^data:(image\/(?:png|jpe?g|webp));base64,([\s\S]+)$/i;

const MIME_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp'
};

export function sanitizeAssetName(value = 'asset') {
  const clean = String(value || 'asset')
    .toLowerCase()
    .replace(/[^a-z0-9._\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 48);

  return clean || 'asset';
}

function toProjectRelative(projectName, fullPath) {
  return path.relative(getProjectPath(projectName), fullPath).replace(/\\/g, '/');
}

function normalizePngOutputPath(inputPath, outputPath) {
  const cleanInput = String(inputPath || 'asset.png').replace(/\\/g, '/');
  const requestedOutput = String(outputPath || '').trim().replace(/\\/g, '/');

  if (requestedOutput) {
    const parsed = path.posix.parse(requestedOutput);
    return path.posix.join(parsed.dir, `${parsed.name || 'asset'}${parsed.ext === '.png' ? parsed.ext : '.png'}`);
  }

  const parsed = path.posix.parse(cleanInput);
  return path.posix.join(parsed.dir, `${parsed.name || 'asset'}-transparent.png`);
}

function colorDistanceSq(data, index, color) {
  const offset = index * 4;
  const dr = data[offset] - color[0];
  const dg = data[offset + 1] - color[1];
  const db = data[offset + 2] - color[2];
  return dr * dr + dg * dg + db * db;
}

function getPixelColor(data, index) {
  const offset = index * 4;
  return [data[offset], data[offset + 1], data[offset + 2]];
}

function createBackgroundMask(data, width, height, tolerance) {
  const thresholdSq = tolerance * tolerance * 3;
  const totalPixels = width * height;
  const mask = new Uint8Array(totalPixels);
  const queue = [];
  let queueIndex = 0;

  const cornerIndexes = [
    0,
    width - 1,
    (height - 1) * width,
    (height * width) - 1
  ].filter(index => index >= 0 && index < totalPixels);
  const backgroundColors = cornerIndexes.map(index => getPixelColor(data, index));

  function isBackgroundCandidate(index) {
    const alpha = data[index * 4 + 3];
    if (alpha <= 8) return true;
    return backgroundColors.some(color => colorDistanceSq(data, index, color) <= thresholdSq);
  }

  function addSeed(index) {
    if (index < 0 || index >= totalPixels || mask[index] || !isBackgroundCandidate(index)) return;
    mask[index] = 1;
    queue.push(index);
  }

  for (let x = 0; x < width; x++) {
    addSeed(x);
    addSeed((height - 1) * width + x);
  }

  for (let y = 0; y < height; y++) {
    addSeed(y * width);
    addSeed(y * width + width - 1);
  }

  while (queueIndex < queue.length) {
    const index = queue[queueIndex++];
    const x = index % width;
    const y = Math.floor(index / width);

    if (x > 0) addSeed(index - 1);
    if (x < width - 1) addSeed(index + 1);
    if (y > 0) addSeed(index - width);
    if (y < height - 1) addSeed(index + width);
  }

  return mask;
}

export function saveGeneratedAsset(projectName, { name, fileName, dataUrl }) {
  const match = String(dataUrl || '').match(DATA_URL_PATTERN);
  if (!match) {
    throw new Error('Expected a PNG, JPG, or WebP data URL.');
  }

  const mime = match[1].toLowerCase().replace('image/jpg', 'image/jpeg');
  const extension = MIME_EXTENSIONS[mime];
  const base64 = match[2].replace(/\s/g, '');
  const buffer = Buffer.from(base64, 'base64');

  if (!extension) {
    throw new Error('Unsupported image type. Use PNG, JPG, or WebP.');
  }

  if (!buffer.length) {
    throw new Error('The uploaded image was empty.');
  }

  if (buffer.length > MAX_ASSET_BYTES) {
    throw new Error('Image is too large. Use an asset under 30 MB.');
  }

  const sourceName = name || fileName || 'asset';
  const safeName = sanitizeAssetName(sourceName);
  const outputRelative = path.posix.join(
    GENERATED_ASSET_DIR,
    `${safeName}-${Date.now().toString(36)}.${extension}`
  );
  const outputPath = resolveProjectPath(projectName, outputRelative);

  ensureDir(path.dirname(outputPath));
  fs.writeFileSync(outputPath, buffer);

  return {
    name: safeName,
    path: toProjectRelative(projectName, outputPath),
    mime,
    size: buffer.length
  };
}

export async function removeImageBackground(projectName, { inputPath, outputPath, tolerance = 38 }) {
  const relativeInputPath = String(inputPath || '').trim();
  if (!relativeInputPath) {
    throw new Error('Missing inputPath for background removal.');
  }

  const inputFullPath = resolveProjectPath(projectName, relativeInputPath);
  if (!fs.existsSync(inputFullPath)) {
    throw new Error(`Image not found: ${relativeInputPath}`);
  }

  const cleanTolerance = Math.max(4, Math.min(96, Number(tolerance) || 38));
  const outputRelative = normalizePngOutputPath(relativeInputPath, outputPath);
  const outputFullPath = resolveProjectPath(projectName, outputRelative);

  ensureDir(path.dirname(outputFullPath));

  const { data, info } = await sharp(inputFullPath)
    .rotate()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  if (channels !== 4) {
    throw new Error('Could not read image as RGBA data.');
  }

  const mask = createBackgroundMask(data, width, height, cleanTolerance);
  let removedPixels = 0;

  for (let index = 0; index < mask.length; index++) {
    if (!mask[index]) continue;
    data[index * 4 + 3] = 0;
    removedPixels++;
  }

  await sharp(data, { raw: { width, height, channels: 4 } })
    .png()
    .toFile(outputFullPath);

  return {
    inputPath: relativeInputPath.replace(/\\/g, '/'),
    outputPath: toProjectRelative(projectName, outputFullPath),
    width,
    height,
    tolerance: cleanTolerance,
    removedPixels
  };
}
