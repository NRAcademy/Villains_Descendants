(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

/* ===== Плавный скролл (Lenis, если загрузился; иначе нативный) ===== */
let lenis = null;
if (window.Lenis && !reduceMotion) {
  lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}
const scrollToEl = el => lenis
  ? lenis.scrollTo(el, { offset: -parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0 })
  : el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });

/* ===== Шапка: бургер, скрытие при скролле вниз ===== */
const header = $('#siteHeader'), burger = $('#burger');
const setMenu = open => {
  document.body.classList.toggle('menu-open', open);
  header.classList.toggle('menu-open', open);
  burger.setAttribute('aria-expanded', open);
  lenis && (open ? lenis.stop() : lenis.start());
};
burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
header.querySelectorAll('.header-nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));
matchMedia('(min-width: 901px)').addEventListener('change', e => e.matches && setMenu(false));

let lastY = scrollY, ticking = false;
addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const y = scrollY, d = y - lastY;
    header.classList.toggle('is-scrolled', y > innerHeight * 0.5);
    if (!document.body.classList.contains('menu-open')) {
      if (y < 120 || d < -6) header.classList.remove('is-hidden');
      else if (d > 6) header.classList.add('is-hidden');
    }
    lastY = y; ticking = false;
  });
}, { passive: true });

/* ===== Музыка и пластинка ===== */
const startBtn = $('#startBtn'), bgMusic = $('#bgMusic'), vinyl = $('#vinyl');
let playing = false, fadeIv = null;
const TARGET = 0.8;

function playMusic() {
  clearInterval(fadeIv);
  bgMusic.volume = 0;
  bgMusic.play().then(() => {
    playing = true;
    vinyl.classList.add('playing');
    fadeIv = setInterval(() => {
      bgMusic.volume = Math.min(TARGET, bgMusic.volume + 0.05);
      if (bgMusic.volume >= TARGET) clearInterval(fadeIv);
    }, 120);
  }).catch(() => {});
}
function fadeOutAndPause() {
  clearInterval(fadeIv);
  playing = false;
  vinyl.classList.remove('playing');
  fadeIv = setInterval(() => {
    if (bgMusic.volume > 0.06) bgMusic.volume = Math.max(0, bgMusic.volume - 0.06);
    else { clearInterval(fadeIv); bgMusic.pause(); bgMusic.currentTime = 0; bgMusic.volume = TARGET; }
  }, 120);
}
const toggleMusic = () => (playing ? fadeOutAndPause() : playMusic());
startBtn.addEventListener('click', () => { if (!playing) playMusic(); scrollToEl($('#second')); });
vinyl.addEventListener('click', toggleMusic);
vinyl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMusic(); } });

/* ===== Факультеты ===== */
const herbs = document.querySelectorAll('.herbs img');
const section = $('.third-block'), card = $('.card');
const miniHerb = $('.button-icon'), character = $('.character'), cardBackground = $('.background-card');
const faculty = $('.faculty'), descSmall = $('.description-small'), descBig = $('.description-big'), buttonBox = $('.button-box');
let currentId = '1';

  const data = {

    1: {
      background: "фон 3.png",
      character: "персонаж 1.png",
      miniHerb: "мини герб 1.png",
      cardBg: "подкладка.png",
      faculty: "Heartslabiyul",
      link: "https://vk.com/pages?oid=-237442725&p=Heartslabyul",

      descSmall: `По мотивам: Алиса в стране чудес<br>
                  Вдохновлен: Красная королева<br>
                  Сильные стороны: Дисциплина и порядок<br>
                  Описание:`,

      descBig: `Хартслабьюл, основанный на суровом наследии Червонной<br>
                Королевы, славится не только своей строгостью, но и<br>
                длинным списком законов. Каждый студент обязан<br>
                соблюдать все 810 правил, составленных Королевой.<br>
                Нарушение хотя бы одного из них влечёт за собой суровое<br>
                наказание, символически именуемое «казнью».`
    },

    2: {
      background: "фон 3 2.png",
      character: "персонаж 2.png",
      width: "280px",
      miniHerb: "мини герб 2.png",
      cardBg: "подкладка 2.png",
      faculty: "Savanaclaw",
      link: "https://vk.com/pages?oid=-237442725&p=Savanaclaw",

      descSmall: `По мотивам: Король Лев<br>
                  Вдохновлен: Король зверей Шрам<br>
                  Сильные стороны: Сила и выносливость<br>
                  Описание:`,

      descBig: `Саванакло, основанный на принципах упрямства<br>
                и могущества Короля зверей, славится своей<br>
                силой и спортивными достижениями. Здесь превыше<br>
                всего ценятся выносливость, физическая форма<br>
                и боевые искусства.`
    },

    3: {
      background: "фон 3 3.png",
      character: "персонаж 3.png",
      width: "360px",
      miniHerb: "мини герб 3.png",
      cardBg: "подкладка 3.png",
      faculty: "Octavinelle",
      link: "https://vk.com/pages?oid=-237442725&p=Octavinelle",

      descSmall: `По мотивам: Русалочка<br>
                  Вдохновлен: Морская ведьма Урсула<br>
                  Сильные стороны: Хитрость и торговая жилка<br>
                  Описание:`,

      descBig: `Основанный в честь хитроумной Морской ведьмы,<br>
                Октавинель известен тем, что здесь учатся самые<br>
                находчивые и изворотливые студенты. Их умение<br>
                мыслить стратегически и заключать сделки делает<br>
                их незаменимыми посредниками и опасными противниками.`
    },

    4: {
      background: "фон 3 4.png",
      character: "персонаж 4.png",
      width: "360px",
      miniHerb: "мини герб 4.png",
      cardBg: "подкладка 4.png",
      faculty: "Scarabia",
      link: "https://vk.com/pages?oid=-237442725&p=Scarabia",

      descSmall: `По мотивам: Аладдин<br>
                  Вдохновлен: Колдун песков Джафар<br>
                  Сильные стороны: Харизма и убеждение<br>
                  Описание:`,

      descBig: `Скарабия, основанный на мудрости и скрупулёзном<br>
                планировании Колдуна Песков, объединяет студентов,<br>
                чья сила в хитрости и дальновидности. Девиз<br>
                общежития: «Планируй с предвкушением». Здесь ценят<br>
                способность продумывать каждую деталь перед действием`
    },

    5: {
      background: "фон 3 5.png",
      character: "персонаж 5.png",
      width: "360px",
      miniHerb: "мини герб 5.png",
      cardBg: "подкладка 5.png",
      faculty: "Pomefiore",
      link: "https://vk.com/pages?oid=-237442725&p=Pomefiore",

      descSmall: `По мотивам: Белоснежка и семь гномов<br>
                  Вдохновлен: Злая Королева<br>
                  Сильные стороны: Стремление к совершенству и красоте<br>
                  Описание:`,

      descBig: `Помфиор, основанный на идеалах Прекрасной Королевы,<br>
                воспитывает студентов в духе утончённости и стремления<br>
                к красоте. Здесь превыше всего ценится красота<br>
                во всех проявлениях, а также мастерство<br>
                в алхимии и зельеварении.`
    },

    6: {
      background: "фон 3 6.png",
      character: "персонаж 6.png",
      width: "360px",
      miniHerb: "мини герб 6.png",
      cardBg: "подкладка 6.png",
      faculty: "Ignihyde",
      link: "https://vk.com/pages?oid=-237442725&p=Ignihyde",

      descSmall: `По мотивам: Геркулес<br>
                  Вдохновлен: Подземный бог Аид<br>
                  Сильные стороны: Интеллект и изобретательность<br>
                  Описание:`,

      descBig: `Игнихайд, основанный на упорстве Короля<br>
                Подземного мира, объединяет студентов, посвятивших<br>
                себя исследованию интеграции магии и технологий.<br>
                Студенты факультета ведут отшельнический образ жизни,<br>
                предпочитая уединение и сосредоточенность.`
    },

    7: {
      background: "фон 3 7.png",
      character: "персонаж 7.png",
      width: "360px",
      miniHerb: "мини герб 7.png",
      cardBg: "подкладка 7.png",
      faculty: "Diasomnia",
      link: "https://vk.com/pages?oid=-237442725&p=Diasomnia",

      descSmall: `По мотивам: Спящая красавица<br>
                  Вдохновлен: Терновая ведьма Малефисента<br>
                  Сильные стороны: Могущество и талант в магии.<br>
                  Описание:`,

      descBig: `Диасомния, основанная на принципах элегантности<br>
                Терновой ведьмы, собирает студентов, преуспевающих<br>
                в общей магии. Это одно из самых загадочных и<br>
                таинственных open-общежитий, окутанное атмосферой<br>
                мрачного величея.`
    }
  };

// положение персонажа: left / bottom / width — в % от ширины карточки
const pose = {
  1: [-7, -20, 42], 2: [-3, -11, 34], 3: [-9, -19, 43], 4: [-7, -12, 43],
  5: [-9, -8, 43], 6: [-8, -8, 44], 7: [-10, -10, 40]
};
const base = 'third_block_home_page/';
const oneLine = h => h.replace(/<br>\s*/g, ' ').replace(/\s+/g, ' ').trim();

// прогрев картинок, чтобы смена была без мигания
Object.values(data).forEach(d => [d.background, d.character, d.miniHerb, d.cardBg].forEach(f => { new Image().src = base + f; }));

const applyFaculty = id => {
  const d = data[id], p = pose[id];
  section.style.setProperty('--faculty-bg', `url("${base}${d.background}")`);
  cardBackground.src = base + d.cardBg;
  miniHerb.src = base + d.miniHerb;
  character.src = base + d.character;
  card.style.setProperty('--cx', p[0]);
  card.style.setProperty('--cy', p[1]);
  card.style.setProperty('--cw', p[2]);
  faculty.textContent = d.faculty;
  descSmall.innerHTML = d.descSmall;
  descBig.textContent = oneLine(d.descBig.replace(/<br>/g, ' '));
};
applyFaculty('1');
descSmall.innerHTML = data[1].descSmall;

buttonBox.addEventListener('click', e => {
  e.preventDefault();
  const item = data[currentId];
  item && item.link && window.open(item.link, '_blank', 'noopener');
});

let switching = false;
herbs.forEach(herb => {
  herb.setAttribute('role', 'button');
  herb.setAttribute('tabindex', '0');
  herb.setAttribute('aria-label', data[herb.dataset.id].faculty);
  const select = () => {
    const id = herb.dataset.id;
    if (!data[id] || id === currentId || switching) return;
    switching = true; currentId = id;
    herbs.forEach(h => h.classList.toggle('active', h === herb));
    card.classList.add('is-out');
    setTimeout(() => {
      applyFaculty(id);
      card.classList.add('is-in');
      void card.offsetWidth;                  // фиксируем стартовое состояние
      card.classList.remove('is-out', 'is-in');
      switching = false;
    }, reduceMotion ? 0 : 450);
  };
  herb.addEventListener('click', select);
  herb.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(); } });
});
herbs[0] && herbs[0].classList.add('active');

/* ===== Появление блоков при скролле ===== */
if (!reduceMotion && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.story-section, .story-button, .third-container > .title, .third-container > .subtitle, .fourth-block .title, .fourth-block .subtitle, .icon-row, .fifth-columns')
    .forEach(el => { el.classList.add('reveal'); io.observe(el); });
}

/* ===== Лепестки (мышь и касание) ===== */
const petalImages = [1, 2, 3, 4, 5].map(n => `first_block_home_page/petal${n}.png`);
function createPetal(x, y) {
  const petal = document.createElement('img');
  petal.src = petalImages[Math.floor(Math.random() * petalImages.length)];
  Object.assign(petal.style, {
    position: 'fixed', left: (x - 15) + 'px', top: (y - 15) + 'px',
    width: (20 + Math.random() * 30) + 'px', pointerEvents: 'none', opacity: '1',
    zIndex: '9999', willChange: 'transform, opacity',
    transition: 'transform 1.5s ease-out, opacity 1.5s ease-out'
  });
  document.body.appendChild(petal);
  const dx = (Math.random() - 0.5) * 100, rot = (Math.random() - 0.5) * 720;
  requestAnimationFrame(() => {
    petal.style.transform = `translate(${dx}px, -150px) rotate(${rot}deg)`;
    petal.style.opacity = '0';
  });
  setTimeout(() => petal.remove(), 1500);
}
if (!reduceMotion) {
  document.addEventListener('click', e => createPetal(e.clientX, e.clientY));
  let down = false, last = 0;
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) down = true; });
  document.addEventListener('pointerup', () => { down = false; });
  document.addEventListener('pointermove', e => {
    if (down && e.pointerType === 'mouse' && Date.now() - last > 50) { createPetal(e.clientX, e.clientY); last = Date.now(); }
  });
}

/* ===== Защита контента (как было) ===== */
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('copy', e => e.preventDefault());
document.addEventListener('keydown', e => {
  if ((e.ctrlKey && ['c', 'u', 's', 'a'].includes(e.key.toLowerCase())) || e.key === 'F12') e.preventDefault();
});
})();
