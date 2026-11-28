import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 9241;
const profile = path.join(os.tmpdir(), `edge-hero-${Date.now()}`);
const out = 'E:\\deepseek文件\\portfolio\\qa';
const edge = spawn(EDGE, ['--headless=new','--disable-gpu','--no-first-run',`--remote-debugging-port=${port}`,`--user-data-dir=${profile}`,'about:blank'], { stdio: 'ignore', windowsHide: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page;
    } catch {}
    await sleep(250);
  }
  throw new Error('no target');
}
const t = await target();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
let id = 1; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const { resolve, reject } = pending.get(m.id); pending.delete(m.id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); } });
const send = (method, params = {}) => { const n = id++; ws.send(JSON.stringify({ id: n, method, params })); return new Promise((resolve, reject) => pending.set(n, { resolve, reject })); };
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
await send('Page.enable'); await send('Runtime.enable');
for (const [w, h] of [[390, 844], [1440, 900]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
  await send('Page.navigate', { url: 'http://127.0.0.1:5173/' });
  await sleep(4000);
  const info = await evaluate(`(() => {
    const v = document.querySelector('.forest-hero__video');
    const p = document.querySelector('.forest-hero__poster');
    return {
      reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
      video: v ? {
        paused: v.paused, readyState: v.readyState, currentTime: v.currentTime,
        duration: v.duration, w: v.videoWidth, h: v.videoHeight,
        src: v.currentSrc, display: getComputedStyle(v).display,
        opacity: getComputedStyle(v).opacity, rect: v.getBoundingClientRect().toJSON(),
        muted: v.muted, defaultMuted: v.defaultMuted, autoplay: v.autoplay,
        error: v.error ? v.error.message : null
      } : null,
      scrollY: window.scrollY, hidden: document.hidden,
      poster: p ? { display: getComputedStyle(p).display, rect: p.getBoundingClientRect().toJSON() } : null
    };
  })()`);
  console.log(w, JSON.stringify(info, null, 2));
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85, fromSurface: true });
  fs.writeFileSync(path.join(out, `hero-video-${w}.jpg`), Buffer.from(shot.data, 'base64'));
}
await send('Browser.close'); edge.kill();