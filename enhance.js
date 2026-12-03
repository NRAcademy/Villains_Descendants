/* =========================================================
   ENHANCE.JS — подключается ПОСЛЕ script.js
   Плавное появление блоков, параллакс с инерцией, шапка, прогресс
   ========================================================= */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 900px)');
  const $$ = (s) => [...document.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  root.classList.add('js');

  /* ---------- полоса прогресса ---------- */
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  const header = document.querySelector('.site-header');
  const hero = document.querySelector('.content-center');

  /* ---------- появление блоков при скролле ---------- */
  const items = $$([
    '.story-image', '.story-text', '.story-button',
    '.third-block .title', '.third-block .subtitle', '.third-block .card',
    '.fourth-block .title', '.fourth-block .subtitle', '.icon-wrapper',
    '.fifth-hero', '.fifth-columns .column'
  ].join(','));

  items.forEach((el) => el.classList.add('reveal'));

  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      let n = 0; // каскад: элементы одной «пачки» появляются друг за другом
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        el.style.transitionDelay = (n++ * 90) + 'ms';
        el.classList.add('is-in');
        io.unobserve(el);
        setTimeout(() => { el.style.transitionDelay = ''; }, 1700);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => io.observe(el));
  }

  /* ---------- параллакс с инерцией ---------- */
  // amp > 0: элемент поднимается быстрее скролла, amp < 0: отстаёт (глубина)
  const par = [];
  const addPar = (sel, amp) => $$(sel).forEach((el) =>
    par.push({ el, ref: el.parentElement, amp, cur: 0 }));
  addPar('.story-image', -22);
  addPar('.story-text', 16);
  addPar('.character', 44);

  let heroCur = 0;
  let running = false;

  function frame() {
    const vh = innerHeight;
    const y = window.scrollY || root.scrollTop || 0;
    let busy = false;

    // прогресс и шапка
    const max = root.scrollHeight - vh;
    bar.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
    if (header) header.classList.toggle('scrolled', y > 40);

    if (!reduce) {
      // первый экран уезжает медленнее и растворяется
      if (hero && y < vh * 1.3) {
        const goal = y * 0.3;
        heroCur += (goal - heroCur) * 0.14;
        if (Math.abs(goal - heroCur) > 0.1) busy = true;
        hero.style.setProperty('--hy', heroCur.toFixed(2) + 'px');
        hero.style.setProperty('--ho', clamp(1 - y / (vh * 0.75), 0, 1).toFixed(3));
      }

      // глубина у остальных блоков
      const k = phone.matches ? 0.5 : 1;
      for (const t of par) {
        const r = t.ref.getBoundingClientRect();
        if (r.bottom < -300 || r.top > vh + 300) continue;
        const p = clamp((r.top + r.height / 2 - vh / 2) / vh, -1.2, 1.2);
        const goal = p * t.amp * k;
        t.cur += (goal - t.cur) * 0.12;
        if (Math.abs(goal - t.cur) > 0.05) busy = true;
        t.el.style.setProperty('--py', t.cur.toFixed(2) + 'px');
      }
    }

    running = busy;
    if (busy) requestAnimationFrame(frame);
  }

  function kick() {
    if (!running) { running = true; requestAnimationFrame(frame); }
  }

  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  addEventListener('load', kick);
  kick();

  /* ---------- факультеты: по умолчанию активен первый герб ---------- */
  const firstHerb = document.querySelector('.herbs img[data-id="1"]');
  if (firstHerb) firstHerb.classList.add('active');
})();
