import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT = 'E:\\deepseek文件\\portfolio\\qa';
const PORT = 9238;
const profile = path.join(os.tmpdir(), `edge-lightbox-${Date.now()}`);
const edge = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--no-first-run',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1920,1080', 'about:blank',
], { stdio: 'ignore', windowsHide: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getTarget() {
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page;
    } catch {}
    await sleep(250);
  }
  throw new Error('no CDP target');
}

const target = await getTarget();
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
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result?.value;
};
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
  console.log('shot', name);
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:5173/' });
await sleep(2200);
await evaluate(`document.querySelector('.projects').scrollIntoView({block:'start'});`);
await sleep(900);
await evaluate(`document.querySelectorAll('.project-card')[0].click();`);
await sleep(900);
const modalInfo = await evaluate(`(() => ({
  modal: !!document.querySelector('.modal-cards'),
  thumbs: document.querySelectorAll('.modal-cards__thumb').length,
  firstActive: document.querySelector('.modal-cards__thumb')?.classList.contains('is-active'),
  image: document.querySelector('.modal-cards__visual-img')?.getAttribute('src'),
  title: document.querySelector('.modal-cards__title')?.textContent,
}))()`);
console.log('modal', modalInfo);
await shot('lightbox-01-modal-1920.png');

await evaluate(`document.querySelector('.modal-cards__zoom')?.click();`);
await sleep(400);
const lightboxInfo = await evaluate(`(() => {
  const lb = document.querySelector('.modal-lightbox');
  const img = lb?.querySelector('.modal-lightbox__image');
  return {
    open: !!lb,
    count: lb?.querySelector('.modal-lightbox__count')?.textContent?.trim(),
    natural: img ? [img.naturalWidth, img.naturalHeight] : null,
    display: img ? [Math.round(img.getBoundingClientRect().width), Math.round(img.getBoundingClientRect().height)] : null,
    scrollWidth: document.documentElement.scrollWidth,
  };
})()`);
console.log('lightbox', lightboxInfo);
await shot('lightbox-02-open-1920.png');
await evaluate(`document.querySelector('.modal-lightbox__nav--next')?.click();`);
await sleep(250);
console.log('next', await evaluate(`document.querySelector('.modal-lightbox__count')?.textContent?.trim()`));
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));`);
await sleep(250);
console.log('afterEscape', await evaluate(`({ lightbox: !!document.querySelector('.modal-lightbox'), modal: !!document.querySelector('.modal-cards') })`));
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));`);
await sleep(300);

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send('Page.navigate', { url: 'http://127.0.0.1:5173/' });
await sleep(1800);
await evaluate(`document.querySelector('.projects').scrollIntoView({block:'start'});`);
await sleep(800);
await evaluate(`document.querySelectorAll('.project-card')[0].click();`);
await sleep(900);
await evaluate(`document.querySelector('.modal-cards__zoom')?.click();`);
await sleep(400);
console.log('mobile', await evaluate(`({ lightbox: !!document.querySelector('.modal-lightbox'), scrollWidth: document.documentElement.scrollWidth, innerWidth })`));
await shot('lightbox-03-open-390.png');

await send('Browser.close');
edge.kill();
