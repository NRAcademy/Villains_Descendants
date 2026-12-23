/* =====================================================================
   ЗЕЛЬЕВАРЕНИЕ — общий скрипт меню и игры
   шапка, окна «Инструкция» / «Справочник», курсор-перо и лепестки,
   отметки «уже варил сегодня»
   ===================================================================== */

/* ---------- путь к файлам папки «Зельеварение» из меню/ и зелья/ ---------- */
window.ZEL = '../';
window.zelPath = p => ZEL + p;

/* ---------- отметка «сварено сегодня» (одна попытка в день на зелье) ---------- */
window.PotionDay = {
  key: id => 'potion_day_' + id,
  today: () => new Date().toDateString(),
  get(id) { try { const v = JSON.parse(localStorage.getItem(this.key(id))); return v && v.day === this.today() ? v : null; } catch (e) { return null; } },
  set(id, data) { try { localStorage.setItem(this.key(id), JSON.stringify(Object.assign({ day: this.today() }, data))); } catch (e) {} }
};

/* ---------- шапка: тень при прокрутке ---------- */
(() => {
  const hdr = document.querySelector('.site-header');
  if (!hdr) return;
  const onScroll = () => hdr.classList.toggle('scrolled', scrollY > 30);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
})();

/* ---------- окна с листаемыми страницами ---------- */
window.Gallery = (() => {
  const PAGES = {
    instruction: ['меню/инструкция/правила 1.png', 'меню/инструкция/инструкция 2.png', 'меню/инструкция/инструкция 3.png', 'меню/инструкция/инструкция 4.png', 'меню/инструкция/инструкция 5.png'],
    handbook:    ['меню/справочник/страница 1.png', 'меню/справочник/страница 2.png', 'меню/справочник/страница 3.png', 'меню/справочник/страница 4.png']
  };
  const m = document.createElement('div');
  m.className = 'modal'; m.setAttribute('role', 'dialog');
  m.innerHTML = `<div class="box"><img class="page" alt="">
    <div class="pager"><button class="prev" aria-label="Назад"><img src="${zelPath('меню/справочник/кнопка_назад.png')}" alt=""></button>
    <div class="dots"></div><button class="next" aria-label="Вперёд"><img src="${zelPath('меню/справочник/кнопка_вперед.png')}" alt=""></button></div>
    <button class="close" aria-label="Закрыть">✕</button></div>`;
  document.body.appendChild(m);
  const img = m.querySelector('.page'), dots = m.querySelector('.dots');
  let list = [], page = 0, link = null;
  const warm = new Set();

  function show(n) {
    page = (n + list.length) % list.length;
    img.classList.add('fade');
    setTimeout(() => { img.src = zelPath(list[page]); const done = () => img.classList.remove('fade'); img.onload = done; if (img.complete) done(); }, 120);
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === page));
  }
  function open(name, from) {
    list = PAGES[name]; dots.innerHTML = list.map(() => '<i></i>').join('');
    if (!warm.has(name)) { warm.add(name); list.forEach(s => { const i = new Image(); i.src = zelPath(s); }); }
    link && link.classList.remove('on'); link = from; link && link.classList.add('on');
    show(0); m.classList.add('active');
  }
  function close() { m.classList.remove('active'); link && link.classList.remove('on'); link = null; }

  m.querySelector('.next').onclick = () => show(page + 1);
  m.querySelector('.prev').onclick = () => show(page - 1);
  m.addEventListener('click', e => { if (e.target === m || e.target.classList.contains('close')) close(); });
  addEventListener('keydown', e => {
    if (!m.classList.contains('active')) return;
    if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') show(page + 1); if (e.key === 'ArrowLeft') show(page - 1);
  });
  let sx = null;
  m.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  m.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(page + (dx < 0 ? 1 : -1)); sx = null; });

  document.querySelectorAll('[data-gallery]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); open(a.dataset.gallery, a); }));
  return { open, close };
})();

/* ---------- курсор-перо и лепестки (как на главной) ---------- */
(() => {
  const DIR = '../../Главная/курсор/';
  const cur = document.createElement('img'); cur.id = 'cursor'; cur.alt = ''; cur.src = DIR + 'custom-cursor.png';
  const cv = document.createElement('canvas'); cv.id = 'petals';
  document.body.append(cur, cv);
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && fine) { document.documentElement.classList.add('cursor-on'); cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }
  }, { passive: true });
  document.addEventListener('mouseleave', () => document.documentElement.classList.remove('cursor-on'));

  const PETALS = [1, 2, 3, 4, 5].map(i => { const im = new Image(); im.src = DIR + 'petal' + i + '.png'; return im; });
  const cx = cv.getContext('2d'), reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let W = 0, H = 0, DPR = 1;
  const size = () => { DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; };
  size(); addEventListener('resize', size);
  const parts = [], MAX = 220;
  let down = false, px = 0, py = 0, acc = 0, running = false, last = 0, held = 0;
  function spawn(x, y, n, burst) {
    for (let k = 0; k < n; k++) {
      if (parts.length >= MAX) parts.shift();
      const a = burst ? Math.random() * Math.PI * 2 : (-Math.PI / 2 + (Math.random() - .5) * 2.2);
      const sp = burst ? (120 + Math.random() * 260) : (40 + Math.random() * 120);
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (burst ? 60 : 20), img: PETALS[(Math.random() * 5) | 0], s: 12 + Math.random() * 14,
        r: Math.random() * 6.3, vr: (Math.random() - .5) * 7, fl: Math.random() * 6.3, fs: 3 + Math.random() * 4, t: 0, life: 1.6 + Math.random() * 1.2 });
    }
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
  }
  addEventListener('pointerdown', e => { if (e.button > 0) return; down = true; px = e.clientX; py = e.clientY; acc = 0; spawn(px, py, reduce ? 5 : 14, true); }, { passive: true });
  addEventListener('pointermove', e => {
    if (!down) return; const nx = e.clientX, ny = e.clientY; acc += Math.hypot(nx - px, ny - py);
    while (acc > 9) { acc -= 9; const t = Math.random(); spawn(px + (nx - px) * t, py + (ny - py) * t, 1, false); } px = nx; py = ny;
  }, { passive: true });
  ['pointerup', 'pointercancel', 'blur'].forEach(ev => addEventListener(ev, () => down = false));
  addEventListener('scroll', () => { if (down && !fine) down = false; }, { passive: true });
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (down) { held += dt; while (held > .05) { held -= .05; spawn(px, py, 1, false); } } else held = 0;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; }
      p.vx *= Math.pow(.25, dt); p.vy = p.vy * Math.pow(.35, dt) + 120 * dt; p.fl += p.fs * dt;
      p.x += (p.vx + Math.sin(p.fl) * 28) * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      const k = p.t / p.life, al = k < .1 ? k / .1 : 1 - Math.max(0, (k - .55) / .45);
      if (!p.img.complete || !p.img.naturalWidth) continue;
      const w = p.s, h = w * p.img.naturalHeight / p.img.naturalWidth, flip = Math.cos(p.fl * .8);
      cx.save(); cx.globalAlpha = al; cx.translate(p.x, p.y); cx.rotate(p.r); cx.scale(flip < 0 ? -1 : 1, .35 + .65 * Math.abs(flip));
      cx.drawImage(p.img, -w / 2, -h / 2, w, h); cx.restore();
    }
    if (parts.length || down) requestAnimationFrame(tick); else { running = false; cx.clearRect(0, 0, W, H); }
  }
})();

/* ---------- запрет перетаскивания картинок ---------- */
document.addEventListener('dragstart', e => { if (e.target.tagName === 'IMG') e.preventDefault(); });
