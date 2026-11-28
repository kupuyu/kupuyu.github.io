import { chromium } from 'playwright-core';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL = 'http://127.0.0.1:5173/';
const OUT = path.resolve('qa');
const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu'] });

for (const viewport of [{ width: 390, height: 844, name: '390' }, { width: 768, height: 1024, name: '768' }]) {
  const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  for (const [id, label] of [['about', 'about'], ['projects', 'projects'], ['contact', 'contact']]) {
    await page.evaluate((sectionId) => {
      const el = document.getElementById(sectionId);
      window.scrollTo(0, el.offsetTop - 2);
    }, id);
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, `mobile-${viewport.name}-${label}.png`) });
  }
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    pageHeight: document.documentElement.scrollHeight,
    aboutHeight: document.getElementById('about')?.offsetHeight,
    projectsHeight: document.getElementById('projects')?.offsetHeight,
    contactHeight: document.getElementById('contact')?.offsetHeight,
    aboutTop: document.getElementById('about')?.offsetTop,
    projectsTop: document.getElementById('projects')?.offsetTop,
    contactTop: document.getElementById('contact')?.offsetTop,
    videoDisplay: getComputedStyle(document.querySelector('.forest-hero__video') || document.body).display,
    poster: (() => {
      const el = document.querySelector('.forest-hero__poster');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { width: r.width, height: r.height, objectPosition: cs.objectPosition, display: cs.display };
    })(),
  }));
  console.log(viewport.name, metrics);
  await page.close();
}

await browser.close();