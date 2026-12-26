(() => {
'use strict';
const $ = id => document.getElementById(id);
const DIR = 'картинки/';
const CARDS = { 'Хартслабьюл': 3, 'Саванакло': 3, 'Игнихайд': 1, 'Диасомния': 3, 'Хэллоуин': 1 }; // сколько карт у группы
const CHECK_NEW = decodeURIComponent(location.hash) === '#новые'; // mirror.html#новые — примеры заданий от генератора
const CHECK = decodeURIComponent(location.hash) === '#проверка'; // mirror.html#проверка — просмотр всех заданий
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = a => a[Math.floor(Math.random() * a.length)];

/* ---------- память браузера (может быть недоступна) ---------- */
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

/* ---------- выбор задания ---------- */
const pad = n => String(n).padStart(2, '0');
const dayOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); // местная дата, смена ровно в полночь
const inSeason = (s, md) => s.from <= s.to ? md >= s.from && md <= s.to : md >= s.from || md <= s.to;

// сезон этого дня или null, если сегодня обычное задание
const seasonOf = date => Object.keys(MIRROR_SEASONS).find(g => inSeason(MIRROR_SEASONS[g], date.slice(5)) && Math.random() < (MIRROR_SEASONS[g].chance ?? 1)) || null;

function pool(season) {
  const out = [];
  for (const [group, list] of Object.entries(MIRROR_TASKS)) {
    if (season ? group === season : !MIRROR_SEASONS[group]) list.forEach(text => out.push({ group, text }));
  }
  return out;
}
function dress(t) { // карта и фон для задания
  const house = CARDS[t.group] ? t.group : rnd(Object.keys(CARDS).filter(h => !MIRROR_SEASONS[h]));
  return { ...t, house, card: 1 + Math.floor(Math.random() * CARDS[house]) };
}
function keptFor(date) { // сегодня уже открывали — то же задание
  const kept = load('mirrorToday', null);
  return kept && kept.date === date && CARDS[kept.house] ? kept : null;
}
function taskFor(date, season) { // задание из списка
  const all = pool(season);
  let seen = load('mirrorSeen', []);
  let fresh = all.filter(t => !seen.includes(t.text));
  if (!fresh.length) { // показаны все: начинаем новый круг, но без вчерашнего
    const last = seen[seen.length - 1];
    seen = seen.filter(x => x === last || !all.some(t => t.text === x));
    fresh = all.filter(t => t.text !== last);
    if (!fresh.length) fresh = all;
  }
  const task = { date, ...dress(rnd(fresh)) };
  save('mirrorSeen', [...seen.filter(x => x !== task.text), task.text]);
  save('mirrorToday', task);
  return task;
}

/* ---------- генератор: причина + последствие ---------- */
function invent(date, season) {
  const house = CARDS[season] ? season : rnd(Object.keys(CARDS).filter(h => !MIRROR_SEASONS[h]));
  let used = load('mirrorParts', []);                       // недавние части не повторяем
  const part = (kind, themed) => {
    const M = MIRROR_MAKER[kind], own = M[season || house] || [], other = [...(M['Общие'] || []), ...(season ? M[house] || [] : [])];
    const from = own.length && (themed || !other.length || Math.random() < .5) ? own : other;
    const fresh = from.filter(x => !used.includes(x));
    return rnd(fresh.length ? fresh : from);
  };
  const soft = season && !CARDS[season];                    // Новый год и зима: праздничной всегда бывает хотя бы причина
  const a = part('причины', soft), b = part('последствия', soft && Math.random() < .4);
  if (!CHECK_NEW) save('mirrorParts', [...used, a, b].slice(-24));
  return { date, ...dress({ group: house }), text: a + ', и теперь ' + b + '...' };
}
function today(date) {
  const kept = keptFor(date);
  if (kept) return show(kept);
  const season = seasonOf(date);
  // два дня из трёх — новое задание от генератора, остальные — из списка задания.js
  if (Math.random() < 2 / 3 || !pool(season).length) { const t = invent(date, season); save('mirrorToday', t); return show(t); }
  return show(taskFor(date, season));
}

/* ---------- надпись на ленте: строки идут по изгибу ленты ---------- */
const NS = 'http://www.w3.org/2000/svg', pen = document.createElement('canvas').getContext('2d');
function wrap(words, width) {
  const lines = []; let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (line && pen.measureText(next).width > width) { lines.push(line); line = w; } else line = next;
  }
  lines.push(line);
  return lines;
}
function write(text, ghost) {
  const svg = $('text'), words = text.trim().split(/\s+(?![—–-]\s)/); // тире не переносим в начало строки
  const W = ghost ? 455 : 500, H = 142, cx = ghost ? 366 : 384;
  let size = 40, lines;
  for (; size > 13; size--) {
    pen.font = size + 'px Brahms, Georgia, serif';
    lines = wrap(words, W);
    if (lines.length * size * 1.14 <= H && lines.every(l => pen.measureText(l).width <= W)) break;
  }
  for (let w = W - 10; w > W * .5; w -= 10) { // выравниваем длину строк
    const l = wrap(words, w);
    if (l.length > lines.length || l.some(x => pen.measureText(x).width > w)) break;
    lines = l;
  }
  svg.replaceChildren(); svg.setAttribute('aria-label', text);
  const step = size * 1.14, defs = svg.appendChild(document.createElementNS(NS, 'defs'));
  lines.forEach((line, i) => {
    const y = 274 + (i - (lines.length - 1) / 2) * step + size * .28;
    // парабола y(u) = y - 38u + 14u², u от -1.3 до 1.3
    const k = 1.3, at = u => y - 38 * u + 14 * u * u, x0 = cx - 230 * k, x2 = cx + 230 * k;
    const p = document.createElementNS(NS, 'path'), t = document.createElementNS(NS, 'text'), tp = document.createElementNS(NS, 'textPath');
    p.id = 'line' + i; p.setAttribute('d', `M${x0} ${at(-k)}Q${cx} ${at(-k) + (-38 - 28 * k) * k} ${x2} ${at(k)}`);
    tp.setAttribute('href', '#line' + i); tp.setAttribute('startOffset', '50%'); tp.setAttribute('text-anchor', 'middle'); tp.textContent = line;
    t.setAttribute('font-size', size); t.appendChild(tp); defs.appendChild(p); svg.appendChild(t);
  });
}

/* ---------- показ ---------- */
let current = null, opened = false;
const scene = $('scene');
const ready = src => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); };
async function show(task) {
  current = task;
  const card = DIR + task.house + ' карта ' + task.card + '.webp', bg = DIR + task.house + ' фон.webp', ok = DIR + task.house + ' кнопка.webp';
  await Promise.race([Promise.all([ready(card), ready(bg), ready(ok), ready(DIR + 'лента.webp'), document.fonts.load('30px Brahms', 'Жя').catch(() => {})]), new Promise(r => setTimeout(r, 6000))]);
  if (current !== task) return;
  $('card').src = card; $('bg').src = bg; $('okImg').src = ok;
  $('ghost').hidden = task.house !== 'Хэллоуин';
  write(task.text, task.house === 'Хэллоуин');
  if (opened) play();
}
function play() { scene.classList.remove('show'); void scene.offsetWidth; scene.classList.add('show'); }

let loaded;
if (CHECK) {
  // режим проверки: нажатие листает все задания подряд, ничего не запоминая
  const all = Object.entries(MIRROR_TASKS).flatMap(([group, l]) => l.map(text => ({ group, text })));
  let n = 0;
  const step = d => { n = (n + d + all.length) % all.length; $('check').hidden = false; $('check').textContent = `${n + 1} из ${all.length}: ${all[n].group}`; return show(dress(all[n])); };
  loaded = step(0);
  $('ribbon').addEventListener('click', () => step(1)); $('card').addEventListener('click', () => step(1));
  addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
} else if (CHECK_NEW) {
  const next = () => { const d = dayOf(new Date()); return show(invent(d, seasonOf(d))); };
  loaded = next();
  $('ribbon').addEventListener('click', next); $('card').addEventListener('click', next);
} else {
  loaded = today(dayOf(new Date()));
  // страница осталась открытой до следующего дня — зеркало обновится само
  const renew = () => { const d = dayOf(new Date()); if (!document.hidden && d !== current.date) today(d); };
  document.addEventListener('visibilitychange', renew);
  setInterval(renew, 30000);
}

/* ---------- вступление ---------- */
const intro = $('intro'), video = $('video');
function open() {
  if (opened) return;
  opened = true;
  intro.classList.add('gone'); video.pause();
  setTimeout(() => intro.remove(), 600);
  loaded.then(play);
}
if (CHECK || CHECK_NEW || calm) open();
else {
  video.addEventListener('ended', open);
  video.addEventListener('error', open);
  intro.addEventListener('click', open);
  addEventListener('keydown', open, { once: true });
  video.play().catch(open);
  setTimeout(() => { if (video.currentTime < .1) open(); }, 5000); // видео не загрузилось — не заставляем ждать
}

/* ---------- музыка ---------- */
const music = $('music'), sound = $('sound');
let wanted = load('mirrorSound', true);
music.volume = .8;
const tune = () => { sound.setAttribute('aria-pressed', wanted); if (wanted) music.play().catch(() => {}); else music.pause(); };
sound.addEventListener('click', e => { e.stopPropagation(); wanted = !wanted; save('mirrorSound', wanted); tune(); });
addEventListener('pointerup', e => { if (wanted && music.paused && !sound.contains(e.target)) tune(); }); // браузеры разрешают звук после касания
document.addEventListener('visibilitychange', () => { if (document.hidden) music.pause(); else if (wanted) tune(); });
tune();

/* ---------- полный экран по двойному нажатию ---------- */
let tap = 0;
addEventListener('touchend', () => {
  const now = Date.now();
  if (now - tap < 300) {
    const r = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen?.();
    else r.requestFullscreen?.().catch(() => {});
  }
  tap = now;
}, { passive: true });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('dragstart', e => e.preventDefault());

/* ---------- курсор и лепестки: летят вверх ---------- */
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches, root = document.documentElement;
  const cur = new Image(); cur.src = DIR + 'курсор.png'; cur.id = 'cursor'; cur.alt = '';
  const cv = document.createElement('canvas'); cv.id = 'petals';
  document.body.append(cur, cv);
  const cx = cv.getContext('2d'), P = Array.from({ length: 9 }, (_, i) => { const im = new Image(); im.src = DIR + 'лепесток ' + (i + 1) + '.webp'; return im; });
  let W, H, D, parts = [], down = false, x = 0, y = 0, held = 0, last = 0, run = false;
  const size = () => { D = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; };
  size(); addEventListener('resize', size);
  const spawn = n => {
    for (let k = 0; k < n && parts.length < 160; k++) parts.push({ x, y, vx: (Math.random() - .5) * 150, vy: -70 - Math.random() * 170, r: Math.random() * 6, vr: (Math.random() - .5) * 7, s: 18 + Math.random() * 16, t: 0, life: 1.1 + Math.random() * .6, im: rnd(P) });
    if (!run) { run = true; last = performance.now(); requestAnimationFrame(tick); }
  };
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (down && !calm) { held += dt; while (held > .03) { held -= .03; spawn(1); } }
    cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H);
    parts = parts.filter(p => (p.t += dt) < p.life);
    for (const p of parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      const k = p.t / p.life, s = p.s * (1 - .6 * k);
      if (!p.im.naturalWidth) continue;
      cx.save(); cx.globalAlpha = 1 - k; cx.translate(p.x, p.y); cx.rotate(p.r); cx.drawImage(p.im, -s / 2, -s / 2, s, s); cx.restore();
    }
    if (parts.length || down) requestAnimationFrame(tick); else { run = false; cx.clearRect(0, 0, W, H); }
  }
  addEventListener('pointermove', e => {
    x = e.clientX; y = e.clientY;
    if (fine && cur.naturalWidth && e.pointerType === 'mouse') { root.classList.add('cursor-on'); cur.style.transform = `translate(${x}px,${y}px)`; }
  }, { passive: true });
  document.addEventListener('mouseleave', () => root.classList.remove('cursor-on'));
  addEventListener('pointerdown', e => { if (e.button > 0) return; down = true; x = e.clientX; y = e.clientY; spawn(calm ? 3 : 8); }, { passive: true });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { down = false; });
})();
})();
