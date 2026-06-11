// Test Gemini 2.5 Flash - CAD JSON generation
import { GoogleGenerativeAI } from '@google/generative-ai';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const MODEL_NAME = 'gemini-2.5-flash';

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
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    ''
  );
}

const SYSTEM_PROMPT = `You are a professional 3D CAD designer. Respond with ONLY a raw JSON array of primitives. No markdown, no code fences, no explanations.
Each object: { type: "box"|"sphere"|"cylinder"|"cone"|"torus", name, position:[x,y,z], rotation:[rx,ry,rz], scale:[sx,sy,sz], color:"#hex", parameters:{} }
Parameters: box={width,height,depth}, sphere={radius}, cylinder={radiusTop,radiusBottom,height}, cone={radius,height}, torus={radius,tube}
Use 5-15 objects. Y=0 is ground. Be creative with colors.`;

async function test() {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('Missing API key. Set GEMINI_API_KEY, GOOGLE_API_KEY, or VITE_GEMINI_API_KEY in app/.env');
  }

  console.log(`Testing ${MODEL_NAME}...`);
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: MODEL_NAME });

  const result = await model.generateContent(`${SYSTEM_PROMPT}\n\nCreate: A simple wooden chair with 4 legs`);
  const text = result.response.text().trim();
  const outputPath = resolve(__dirname, 'test-output.json');
  writeFileSync(outputPath, text);
  console.log('Raw response written to test-output.json');

  const cleaned = text.replace(/^```[\w]*\n?/, '').replace(/\n?```$/, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    console.log(`SUCCESS! Parsed ${parsed.length} objects:`);
    parsed.forEach((obj, i) => console.log(`  ${i+1}. ${obj.type} "${obj.name}" pos=[${obj.position}] color=${obj.color}`));
  } catch (e) {
    console.error('JSON parse failed:', e.message);
    console.log('First 500 chars:', cleaned.slice(0, 500));
  }
}

test().catch((e) => {
  console.error('Fatal:', e.message || e);
  process.exitCode = 1;
});
