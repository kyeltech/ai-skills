#!/usr/bin/env node
// Films an app running in a browser, one frame at a time, from a script.
//
//   node film.mjs video.config.mjs --stills 24 out/stills   look before you render
//   node film.mjs video.config.mjs --out out/raw.mp4        the real render
//
// The page's clock is stopped and stepped by hand, so every frame is exactly
// 1/30 s after the last however slow this machine is. That is why it does not
// drop frames, and why two renders of one script match.
//
// Needs: Node 20+, playwright (with its Chromium) and ffmpeg. All three are
// looked for in the project it is run from. It installs nothing.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync} from 'node:fs';
import {dirname, extname, join, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const FPS = 30;
const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = name => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const configPath = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : undefined;
const out = flag('--out') && resolve(flag('--out'));
const every = args.includes('--stills') ? Number(flag('--stills')) : 1;
const stillsDir = args.includes('--stills') ? resolve(args[args.indexOf('--stills') + 2] ?? 'stills') : undefined;
const die = why => { console.error(`film: ${why}`); process.exit(1); };
if (!configPath || !existsSync(configPath) || (!out && !stillsDir)) {
  die('usage: film.mjs <config.mjs> (--stills <every nth frame> <folder> | --out <file.mp4>)');
}
if (!(every >= 1)) die('--stills takes a number of frames, such as 24');

const load = async () => {
  for (const from of [join(process.cwd(), 'x.js'), configPath, import.meta.url]) {
    try { return createRequire(from)('playwright'); } catch {}
  }
  die('playwright is not installed in this project. Ask before adding it.');
};
const {chromium} = await load();
const c = (await import(pathToFileURL(configPath))).default;
if (typeof c?.script !== 'function') die('the config needs a script function');
if (!c.dir && !c.url) die('the config needs dir (a built app) or url (one already running)');

// ---- where everything sits ---------------------------------------------------
const [W, H] = c.size ?? [1080, 1920];
const [vw, vh] = c.view ?? [393, 852];
const phone = c.frame ? c.frame === 'phone' : vw < 600;
const portrait = H > W;
const capH = Math.round(H * (portrait ? 0.18 : 0.17));
const edge = phone ? 15 : 6;
const k = Math.min((W * (portrait ? 0.62 : 0.86)) / vw, ((H - capH) * 0.95) / vh);
const scrW = vw * k, scrH = vh * k, devW = scrW + edge * 2, devH = scrH + edge * 2;
const capSize = Math.round(Math.min(W, H) * (portrait ? 0.059 : 0.055));
const px = v => `${v}px`;
const vars = {
  W: px(W), H: px(H), bg: c.colours?.background ?? '#14201a', ink: c.colours?.text ?? '#fff',
  font: c.font ?? 'system-ui, -apple-system, Helvetica, Arial, sans-serif',
  pad: px(Math.round(W * 0.074)), capH: px(capH), capGap: px(Math.round(H * 0.022)), capSize: px(capSize),
  devX: px((W - devW) / 2), devW: px(devW), devH: px(devH), edge: px(edge), scrW: px(scrW), scrH: px(scrH),
  outer: px(phone ? scrW * 0.15 : 20), inner: px(phone ? scrW * 0.13 : 14),
  viewW: px(vw), viewH: px(vh), k: String(k), barH: '59px',
};

// ---- serve the stage, and the app if it is a folder ---------------------------
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2', '.wasm': 'application/wasm'};
const root = c.dir && resolve(dirname(configPath), c.dir);
if (root && !existsSync(root)) die(`no folder at ${root}. Build the app first.`);
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/__stage') return res.writeHead(200, {'content-type': 'text/html'}).end(readFileSync(join(HERE, 'stage.html')));
  if (!root) return res.writeHead(404).end();
  let file = resolve(root, '.' + path);
  if (file !== root && !file.startsWith(root + sep)) return res.writeHead(403).end();
  if (!existsSync(file) || statSync(file).isDirectory()) {
    // A single-page app answers every address with its own index.
    file = existsSync(join(file, 'index.html')) ? join(file, 'index.html') : join(root, 'index.html');
    if (extname(path) && extname(path) !== '.html') return res.writeHead(404).end();
  }
  if (!existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, {'content-type': TYPES[extname(file)] ?? 'application/octet-stream'}).end(readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const appUrl = c.url ?? base + (c.path ?? '/');

// ---- the browser, with its clock in our hands ---------------------------------
const browser = await chromium.launch();
const page = await (await browser.newContext({viewport: {width: W, height: H}, colorScheme: c.scheme ?? 'light', locale: c.locale ?? 'en-GB', timezoneId: c.timezone ?? 'Europe/London'})).newPage();
let broke = 0;
page.on('pageerror', e => { broke++; console.log('page error:', e.message.slice(0, 300)); });
const start = new Date(c.now ?? '2026-01-05T12:40:00Z');
await page.clock.install({time: start});
await page.clock.pauseAt(new Date(start.getTime() + 1000));
for (const s of c.before ?? []) await page.addInitScript(s);
await page.goto(`${base}/__stage`);
await page.evaluate(([v, isPhone, card, clock]) => {
  for (const [n, x] of Object.entries(v)) document.documentElement.style.setProperty(`--${n}`, x);
  document.body.classList.toggle('phone', isPhone);
  document.querySelector('#bar b').textContent = clock;
  const [img, b, span] = document.querySelector('#end').children;
  if (card.logo) img.src = card.logo;
  b.textContent = card.title ?? ''; span.textContent = card.line ?? '';
}, [vars, phone && c.statusBar !== false, {...c.end, logo: c.end?.logo && dataUrl(resolve(dirname(configPath), c.end.logo))}, c.clock ?? '12:40']);
await page.evaluate(url => { document.getElementById('app').src = url; }, appUrl);
const handle = await page.$('#app');
const app = await handle.contentFrame();
await app.waitForLoadState('load');
if (app.url().startsWith('chrome-error') || app.url() === 'about:blank') die(`the app at ${appUrl} did not open inside a frame`);
await page.evaluate(() => document.fonts.ready);
function dataUrl(file) { return `data:${TYPES[extname(file)] ?? 'image/png'};base64,${readFileSync(file).toString('base64')}`; }

const bar = phone && c.statusBar !== false;

// ---- one frame ----------------------------------------------------------------
if (stillsDir) mkdirSync(stillsDir, {recursive: true});
if (out) mkdirSync(dirname(out), {recursive: true});
const temp = out && out.replace(/\.mp4$/, '') + '.part.mp4';
const ff = out && spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '17', '-preset', 'veryfast', '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-r', String(FPS), temp]);
ff?.on('error', () => die('ffmpeg is not installed. Ask before adding it.'));
ff?.stderr.on('data', d => console.log(String(d)));
const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const area = [W / 2, (H - capH) / 2];
let n = 0, owed = 0;
const events = [], marks = [];
const s = {cap: '', next: null, capA: 0, cam: [1, 0, 0], from: null, to: null, t: 1, len: 1, dot: null, end: 0, endTo: 0};
async function frame() {
  n++; owed += 1000 / FPS;
  const ms = Math.floor(owed); owed -= ms;
  await page.clock.runFor(ms);
  if (s.next !== null) { s.capA -= 0.2; if (s.capA <= 0) { s.cap = s.next; s.next = null; s.capA = 0; } } else s.capA = Math.min(1, s.capA + 0.14);
  if (s.to) { s.t = Math.min(1, s.t + 1 / s.len); s.cam = s.from.map((v, i) => v + (s.to[i] - v) * ease(s.t)); if (s.t >= 1) s.to = null; }
  s.end += (s.endTo - s.end) * 0.16;
  // The clock is drawn over the app, so it takes whichever colour can be read there.
  if (bar) s.dark = await app.evaluate(() => {
    for (const e of document.elementsFromPoint(60, 30)) {
      const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > 0.9)) return 0.3 * m[0] + 0.59 * m[1] + 0.11 * m[2] < 100;
    }
    return false;
  });
  let d = null;
  if (s.dot) { const a = ++s.dot.a; d = {x: s.dot.x, y: s.dot.y, o: a < 5 ? a / 5 : a < 13 ? 1 : Math.max(0, 1 - (a - 13) / 6), z: a < 5 ? 1.35 - 0.07 * a : a < 9 ? 0.86 : 1}; if (a > 19) s.dot = null; }
  await page.evaluate(v => {
    const $ = i => document.getElementById(i);
    if ($('cap').textContent !== v.cap) $('cap').textContent = v.cap;
    $('cap').style.opacity = v.capA; $('cap').style.transform = `translateY(${(1 - v.capA) * 14}px)`;
    $('device').style.transform = `translate(${v.cam[1]}px,${v.cam[2]}px) scale(${v.cam[0]})`;
    $('bar').style.color = v.dark ? '#fff' : '#14201a';
    $('end').style.opacity = v.end > 0.99 ? 1 : v.end;
    const dot = $('dot').style; dot.opacity = v.d ? v.d.o : 0;
    if (v.d) { dot.left = v.d.x + 'px'; dot.top = v.d.y + 'px'; dot.transform = `scale(${v.d.z})`; }
  }, {...s, d});
  if (n % every) return;
  const shot = await page.screenshot({type: 'jpeg', quality: 92});
  if (stillsDir) writeFileSync(join(stillsDir, `${String(n).padStart(5, '0')}.jpg`), shot);
  if (ff && !ff.stdin.write(shot)) await new Promise(r => ff.stdin.once('drain', r));
}

// ---- what a script can say ----------------------------------------------------
const now = () => n / FPS;
const wait = async seconds => { for (let i = Math.round(seconds * FPS); i > 0; i--) await frame(); };
const caption = text => { s.next = text; };
/** Close in on a point of the app, in the app's own pixels. zoom(1) goes back. */
const zoom = (z, x = vw / 2, y = vh / 2, seconds = 0.8) => {
  s.from = s.cam.slice(); s.t = 0; s.len = seconds * FPS;
  // Never past the edge of the device: that would open a gap beside it.
  const keep = (v, size) => Math.max(-size * (z - 1), Math.min(0, v));
  s.to = z <= 1 ? [1, 0, 0] : [z, keep(area[0] - (W - devW) / 2 - (edge + x * k) * z, devW), keep(area[1] - (edge + y * k) * z, devH)];
};
const find = target => {
  const l = typeof target === 'string' ? app.getByText(target, {exact: true})
    : target.label ? app.getByLabel(target.label, {exact: true})
    : target.role ? app.getByRole(target.role, {name: target.name, exact: true})
    : app.locator(target.css);
  // The last one drawn: a screen or a sheet on top comes after what is under it.
  return l.filter({visible: true}).last();
};
const pointAt = async (x, y, sound) => {
  s.dot = {x: x * k, y: y * k, a: 0};
  for (let i = 0; i < 7; i++) await frame();
  if (sound) events.push([now(), sound]);
};
/** Tap what a person would: the words on it, {label}, {role, name} or {css}. */
const tap = async (target, sound = 'tap') => {
  const [x, y, inside] = await find(target).evaluate(e => {
    const q = e.getBoundingClientRect(), x = q.x + q.width / 2, y = q.y + q.height / 2, top = document.elementFromPoint(x, y);
    return [x, y, !!top && (e.contains(top) || top.contains(e))];
  }, null, {timeout: 5000});
  if (!inside) throw new Error(`${JSON.stringify(target)} is off screen or covered, so nobody could tap it. Scroll to it first.`);
  await pointAt(x, y, sound);
  await app.evaluate(([x, y]) => {
    const e = document.elementFromPoint(x, y), o = {bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, view: window};
    const p = {...o, pointerId: 1, isPrimary: true, pointerType: 'mouse'};
    e.dispatchEvent(new PointerEvent('pointerdown', {...p, buttons: 1})); e.dispatchEvent(new MouseEvent('mousedown', {...o, buttons: 1}));
    e.dispatchEvent(new PointerEvent('pointerup', p)); e.dispatchEvent(new MouseEvent('mouseup', o)); e.dispatchEvent(new MouseEvent('click', o));
    const field = e.closest('input,textarea,[contenteditable=true]'); if (field) field.focus();
  }, [x, y]);
};
/** Types into the field that was just tapped, a key at a time. Replaces what is there. */
const type = async (text, gap = 0.13) => {
  const ok = await app.evaluate(() => { const e = document.activeElement; if (!e || !/^(INPUT|TEXTAREA)$/.test(e.tagName)) return false; e.select(); return true; });
  if (!ok) throw new Error(`nothing to type "${text}" into: tap the field first`);
  for (const key of text) { await page.keyboard.type(key); events.push([now(), 'key']); await wait(gap); }
};
/** Scroll by so many of the app's pixels. Says so if nothing scrolls. */
const scroll = async (dy, seconds = 0.8, css) => {
  const from = await app.evaluate(css => {
    const can = e => e.scrollHeight > e.clientHeight + 20 && (e === document.scrollingElement || /auto|scroll/.test(getComputedStyle(e).overflowY));
    const seen = e => { const q = e.getBoundingClientRect(); return q.width > innerWidth / 2 && q.right > innerWidth / 2 && q.left < innerWidth / 2; };
    window.__scroller = css ? document.querySelector(css) : [document.scrollingElement, ...document.querySelectorAll('body *')].filter(e => can(e) && seen(e)).at(-1);
    return window.__scroller ? window.__scroller.scrollTop : null;
  }, css);
  if (from === null) throw new Error('nothing on this screen scrolls');
  const steps = Math.round(seconds * FPS);
  for (let i = 1; i <= steps; i++) { await app.evaluate(y => { window.__scroller.scrollTop = y; }, from + dy * ease(i / steps)); await frame(); }
};
const sound = name => { events.push([now(), name]); };
const scheme = async colorScheme => { await page.emulateMedia({colorScheme}); };
const endCard = async (seconds = 3.4) => { s.next = ''; s.endTo = 1; await wait(seconds); };
const mark = name => { marks.push([now(), name]); console.log(`${now().toFixed(1).padStart(6)}s  ${name}`); };

let failed;
try { await c.script({wait, caption, zoom, tap, type, scroll, sound, scheme, endCard, mark, app, page, now}); }
catch (e) {
  failed = e;
  const at = resolve(dirname(out ?? join(stillsDir, 'x')), 'failed.png');
  await page.screenshot({path: at}).catch(() => {});
  console.error(`film: stopped at ${now().toFixed(1)}s: ${e.message.split('\n')[0]}\n      what was on screen: ${at}`);
}
if (ff) {
  ff.stdin.end();
  const code = await new Promise(r => ff.on('close', r));
  // Under a temporary name until it is whole: half a video still plays.
  if (!failed && code === 0) {
    renameSync(temp, out);
    writeFileSync(out.replace(/\.mp4$/, '') + '.events.json', JSON.stringify({duration: now(), events, marks}));
  }
}
await browser.close(); server.close();
console.log(`${now().toFixed(1)}s filmed${broke ? `, with ${broke} page error(s) to look into` : ''}`);
process.exit(failed ? 1 : 0);
