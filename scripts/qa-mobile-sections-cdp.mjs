import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9229;
const OUT = 'E:\\deepseek文件\\portfolio\\qa';
const URL = 'http://127.0.0.1:5173/';
const profile = path.join(os.tmpdir(), `edge-mobile-sections-${Date.now()}`);
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=390,844', URL], { stdio: 'ignore', windowsHide: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let target;
for (let i = 0; i < 80; i += 1) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    target = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (target) break;
  } catch {}
  await sleep(250);
}
if (!target) throw new Error('no CDP target');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});
let id = 1;
const pending = new Map();
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
});
const send = (method, params = {}) => {
  const n = id++;
  ws.send(JSON.stringify({ id: n, method, params }));
  return new Promise((resolve, reject) => pending.set(n, { resolve, reject }));
};
const evalJs = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return r.result?.value;
};
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
  console.log('shot', name);
};
await send('Page.enable');
await send('Runtime.enable');

for (const vp of [{ width: 390, height: 844, label: '390' }, { width: 768, height: 1024, label: '768' }]) {
  await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.width < 700 });
  await send('Page.navigate', { url: URL });
  await sleep(2800);
  const sections = await evalJs(`(() => {
    const top = (id) => document.getElementById(id).offsetTop;
    const bg = (id) => { const el = document.getElementById(id); const cs = getComputedStyle(el); return { backgroundImage: cs.backgroundImage, backgroundSize: cs.backgroundSize, backgroundPosition: cs.backgroundPosition }; };
    return {
      pageHeight: document.documentElement.scrollHeight,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth,
      about: { top: top('about'), height: document.getElementById('about').offsetHeight, bg: bg('about') },
      projects: { top: top('projects'), height: document.getElementById('projects').offsetHeight, bg: bg('projects') },
      contact: { top: top('contact'), height: document.getElementById('contact').offsetHeight, bg: bg('contact') },
      videoDisplay: getComputedStyle(document.querySelector('.forest-hero__video') || document.body).display,
      poster: (() => { const el = document.querySelector('.forest-hero__poster'); if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { display: cs.display, objectPosition: cs.objectPosition, w: r.width, h: r.height }; })(),
    };
  })()`);
  console.log(vp.label, JSON.stringify(sections));
  for (const [id, name] of [['about', 'about'], ['projects', 'projects'], ['contact', 'contact']]) {
    await evalJs(`scrollTo({top: document.getElementById('${id}').offsetTop - 2, behavior:'instant'})`);
    await sleep(1000);
    await shot(`mobile-${vp.label}-${name}.png`);
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: URL });
  await sleep(1600);
  await evalJs(`scrollTo({top: 520, behavior:'instant'})`);
  await sleep(500);
  await shot(`mobile-${vp.label}-hero-scroll.png`);
}

await send('Browser.close').catch(() => {});
ws.close();
edge.kill();
await sleep(300);
process.exit(0);