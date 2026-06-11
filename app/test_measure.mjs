import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1200, height: 800 } });
  const page = await browser.newPage();
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  
  // Find the Ruler button
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const rulerBtn = btns.find(b => b.innerHTML.includes('lucide-ruler'));
    if (rulerBtn) {
      rulerBtn.click();
      console.log('Clicked Ruler button');
    } else {
      console.log('Ruler button not found');
    }
  });
  
  await new Promise(r => setTimeout(r, 500));
  
  const canvas = await page.$('canvas');
  if (canvas) {
    const box = await canvas.boundingBox();
    // Click center
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 + 50);
    await new Promise(r => setTimeout(r, 200));
    // Click offset
    await page.mouse.click(box.x + box.width / 2 + 100, box.y + box.height / 2 + 50);
    await new Promise(r => setTimeout(r, 500));
  } else {
    console.log('Canvas not found');
  }
  
  await page.screenshot({ path: 'puppeteer_measure.png' });
  await browser.close();
  console.log('Test complete, screenshot saved to puppeteer_measure.png');
})();
