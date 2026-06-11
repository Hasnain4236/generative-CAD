import { GoogleGenerativeAI } from '@google/generative-ai';

const API_KEY = 'AIzaSyBXwQ-1pYBdQ_o3WVK-W5ImFe-tFaHFT8E';

async function test() {
  console.log('Testing with gemini-2.5-flash...');
  const genAI = new GoogleGenerativeAI(API_KEY);
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const result = await model.generateContent({
    contents: [{
      role: 'user',
      parts: [{ text: 'Create precise CAD geometry for: A spur gear with 20 teeth\n\nOutput ONLY JavaScript code. Define result array like: result = [{ geometry: makeGear(20, 2, 10), name: "Gear", color: "#A8A8A8", position: [0, 0.5, 0] }];\nAvailable: makeGear(numTeeth, module, faceWidth, pressureAngle?, holeRadius?), makeBox(w,h,d), makeCylinder(r,h). No imports.' }],
    }],
    generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
  });

  const text = result.response.text();
  console.log('\n=== OUTPUT ===');
  console.log(text);
  
  let code = text;
  const m = text.match(/```(?:javascript|js)?\s*\n([\s\S]*?)```/);
  if (m) code = m[1];
  code = code.replace(/^(import|require).*$/gm, '');
  
  console.log('\n=== CODE ===');
  console.log(code);
  
  // Mock test
  const mock = { mock: true };
  const fns = {
    makeGear: (...a) => ({ ...mock, op: 'gear', args: a }),
    makeBox: (...a) => ({ ...mock, op: 'box', args: a }),
    makeCylinder: (...a) => ({ ...mock, op: 'cyl', args: a }),
    PI: Math.PI, TAU: Math.PI*2,
  };
  try {
    const fn = new Function(...Object.keys(fns), `let result=[];\n${code}\nreturn result;`);
    const out = fn(...Object.values(fns));
    console.log('\n✅ Parts:', out.length);
    out.forEach((p,i) => console.log(`  ${i+1}. ${p.name} color=${p.color} pos=[${p.position}]`));
  } catch(e) { console.log('❌ Error:', e.message); }
}
test().catch(e => console.error('Fatal:', e.message));
