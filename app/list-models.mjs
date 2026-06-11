import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function loadLocalEnv() {
  const envPath = resolve(__dirname, '.env');
  if (!existsSync(envPath)) return;

  const content = readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf('=');
    if (idx <= 0) continue;

    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

function getApiKey() {
  loadLocalEnv();
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.VITE_GEMINI_API_KEY || '';
}

async function listModels() {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('Missing API key. Set GEMINI_API_KEY, GOOGLE_API_KEY, or VITE_GEMINI_API_KEY in app/.env');
  }
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
  if (!res.ok) {
    throw new Error(`Model list API failed with status ${res.status}`);
  }
  const data = await res.json();
  const names = data.models.map((m) => m.name);
  writeFileSync(resolve(__dirname, 'models.txt'), names.join('\n'));
}
listModels().catch((e) => {
  console.error('Failed to list models:', e.message || e);
  process.exitCode = 1;
});
