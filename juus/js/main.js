/* =========================================================
   JUUS — animations
   Bibliothèques : GSAP + ScrollTrigger (chargées dans index.html)
   ========================================================= */

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.addEventListener('DOMContentLoaded', async () => {
  // Si GSAP n'a pas chargé (pas d'internet...), on affiche le site sans animation.
  if (!window.gsap || !window.ScrollTrigger || prefersReducedMotion) {
    await setupImageFallbacks();
    showWithoutAnimation();
    return;
  }

  // Le gobelet commence à se remplir pendant que les photos chargent
  const loader = startLoader();

  // Photos manquantes -> dessins (avant de créer les animations)
  await setupImageFallbacks();

  gsap.registerPlugin(ScrollTrigger);
  const lenis = setupSmoothScroll();

  splitChars(document.querySelector('.hero-title'));
  setupTravelCup();
  setupLetterPush();
  setupString();
  setupSeeds();
  setupPlaySection();
  setupFlavors();
  setupOutro();

  lenis?.stop();          // pas de défilement pendant l'intro
  await loader.finish();
  lenis?.start();
  playHeroIntro();

  // Les polices changent la taille des textes : on recalcule les positions.
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
});

/* ---------------------------------------------------------
   Défilement fluide (Lenis) synchronisé avec GSAP
   C'est ce qui donne l'impression « glissante » des sites modernes.
   --------------------------------------------------------- */
function setupSmoothScroll() {
  if (!window.Lenis) return null;
  const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Les liens internes (#saveurs...) glissent au lieu de sauter
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const id = link.getAttribute('href');
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { duration: 1.6 });
    });
  });
  return lenis;
}

/* ---------------------------------------------------------
   Photos : si une image n'existe pas encore dans images/,
   on la remplace par le dessin SVG indiqué dans data-fallback.
   Ajoute la photo plus tard : elle s'affichera toute seule.
   --------------------------------------------------------- */
function setupImageFallbacks() {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const toDrawing = (img) => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', img.dataset.viewbox);
    svg.setAttribute('aria-hidden', 'true');
    if (img.className) svg.setAttribute('class', img.className);
    Object.assign(svg.dataset, img.dataset);
    if (img.dataset.color) svg.style.color = img.dataset.color;
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', img.dataset.fallback);
    svg.appendChild(use);
    img.replaceWith(svg);
  };

  const waits = [...document.querySelectorAll('img[data-fallback]')].map((img) => new Promise((resolve) => {
    const done = () => { if (img.naturalWidth === 0) toDrawing(img); resolve(); };
    if (img.complete) done();
    else {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }
  }));
  return Promise.all(waits);
}

/* ---------------------------------------------------------
   Utilitaires
   --------------------------------------------------------- */

/** Découpe un titre en lettres pour pouvoir les animer une par une. */
function splitChars(el) {
  const text = el.textContent.trim();
  el.setAttribute('aria-label', text);
  el.textContent = '';
  [...text].forEach((ch) => {
    const outer = document.createElement('span');
    outer.className = 'char';
    outer.setAttribute('aria-hidden', 'true');
    const inner = document.createElement('span');
    inner.textContent = ch === ' ' ? ' ' : ch;
    outer.appendChild(inner);
    el.appendChild(outer);
  });
}

/** Effet « écriture à la main » : le texte se dévoile de gauche à droite. */
function revealScript(target, vars = {}) {
  return gsap.fromTo(
    target,
    { clipPath: 'inset(0 100% 0 0)' },
    { clipPath: 'inset(0 0% 0 0)', duration: 1, ease: 'power2.inOut', ...vars }
  );
}

function showWithoutAnimation() {
  document.documentElement.classList.add('reduce-motion');
  document.querySelector('.loader')?.remove();
  document.body.classList.remove('is-loading');
}

/* ---------------------------------------------------------
   1. Chargement : le gobelet se remplit de jus
   Le niveau suit le vrai chargement des images (avec une durée minimale
   pour que l'effet se voie). Une fois plein, le gobelet du chargement est
   pile à la place du gobelet principal : on efface juste le fond.
   --------------------------------------------------------- */
function startLoader() {
  const loader = document.querySelector('.loader');
  const full = loader.querySelector('.lc-full');
  const count = loader.querySelector('.loader-count');

  // Compte les images chargées
  const imgs = [...document.images];
  const total = imgs.length || 1;
  let loaded = 0;
  imgs.forEach((img) => {
    if (img.complete) { loaded++; return; }
    const done = () => { loaded++; };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  });

  const MIN_DURATION = 1.4; // secondes
  const t0 = performance.now();
  let level = 0;            // niveau affiché, de 0 à 1
  let onFull = null;

  const tick = () => {
    const real = loaded / total;
    const time = Math.min((performance.now() - t0) / 1000 / MIN_DURATION, 1);
    const target = Math.min(real, time);
    level += (target - level) * 0.12;          // monte en douceur
    if (target === 1 && level > 0.995) level = 1;

    full.style.clipPath = `inset(${(1 - level) * 100}% 0 0 0)`;
    count.textContent = `${Math.round(level * 100)}%`;

    if (level === 1 && onFull) {
      gsap.ticker.remove(tick);
      onFull();
    }
  };
  gsap.ticker.add(tick);

  return {
    finish: () => new Promise((resolve) => {
      onFull = () => {
        // Place exacte du gobelet principal de l'accueil
        const target = document.querySelector('.travel-cup').getBoundingClientRect();
        gsap.timeline({ delay: 0.2 })
          .to('.loader-meta', { opacity: 0, y: 10, duration: 0.35, ease: 'power2.in' })
          // Le gobelet plein descend et rétrécit jusqu'à sa place
          .to('.loader-cup', {
            left: target.left + target.width / 2,
            top: target.top + target.height / 2,
            width: target.width,
            duration: 0.9,
            ease: 'power3.inOut',
          }, '<0.1')
          // Arrivé : on montre le site (caché jusque-là) et l'accueil s'anime autour
          .add(() => { document.body.classList.remove('is-loading'); resolve(); })
          .to(loader, { opacity: 0, duration: 0.45, ease: 'power1.out', onComplete: () => loader.remove() }, '<');
      };
    }),
  };
}

/* ---------------------------------------------------------
   2. Accueil : lettres, gobelets qui arrivent, mot manuscrit
   --------------------------------------------------------- */
function playHeroIntro() {
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });

  tl.from('.hero-title .char > span', { yPercent: 110, duration: 1.1, stagger: 0.06 })
    .from('.hero-kicker', { opacity: 0, y: 20, duration: 0.8 }, '<0.2')
    // Le gobelet principal est déjà là : c'est celui qui vient de se remplir
    .from('.hero-cup', {
      x: (i, el) => (el.dataset.side === 'left' ? -1 : 1) * window.innerWidth * 0.6,
      rotation: (i, el) => (el.dataset.side === 'left' ? -50 : 50),
      opacity: 0,
      duration: 1.4,
      stagger: 0.08,
      ease: 'power3.out',
    }, '<0.1')
    .add(revealScript('.hero-script'), '-=0.7')
    .from('.hero-bottom > *', { opacity: 0, y: 20, stagger: 0.1, duration: 0.8 }, '-=0.6')
    .add(() => {
      // Les gobelets flottent doucement
      gsap.utils.toArray('.hero-cup').forEach((cup, i) => {
        gsap.to(cup, {
          y: '+=14',
          rotation: i % 2 ? 4 : -4,
          duration: 2 + i * 0.35,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
        });
      });
    });
}

/* ---------------------------------------------------------
   3. Le gobelet qui reste fixe pendant le défilement
   --------------------------------------------------------- */
function setupTravelCup() {
  const wrapper = document.querySelector('.travel-cup');
  const cup = wrapper.querySelector('.cup');

  // Centré à l'écran
  gsap.set(wrapper, { xPercent: -50, yPercent: -50 });

  // Bien droit au départ, il se penche doucement pendant le trajet (accueil -> manifeste)
  gsap.fromTo(cup, { rotation: 0 }, {
    rotation: 12,
    ease: 'none',
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      endTrigger: '.play',
      end: 'top center',
      scrub: 1,
    },
  });

  // Quand la section jaune arrive, il tombe et disparaît
  gsap.to(wrapper, {
    yPercent: 140,
    scale: 0.5,
    rotation: 35,
    opacity: 0,
    ease: 'power2.in',
    immediateRender: false,
    scrollTrigger: {
      trigger: '.play',
      start: 'top 90%',
      end: 'top 30%',
      scrub: 1,
    },
  });

  // Les autres gobelets de l'accueil s'écartent en scrollant
  gsap.to('.hero-cup', {
    yPercent: -80,
    ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });
}

/* ---------------------------------------------------------
   4. Le gobelet traverse le texte
   Seules les lettres proches du gobelet s'écartent, se soulèvent et
   s'étirent, puis reviennent à leur place avec un petit rebond (ressort).
   --------------------------------------------------------- */

/** Découpe un texte en mots puis en lettres, en gardant les balises (<em>...). */
function splitLetters(root) {
  root.setAttribute('aria-label', root.textContent.trim());
  const letters = [];
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const word = document.createElement('span');
          word.className = 'word';
          word.setAttribute('aria-hidden', 'true');
          [...part].forEach((ch) => {
            const letter = document.createElement('span');
            letter.className = 'letter';
            letter.textContent = ch;
            word.appendChild(letter);
            letters.push(letter);
          });
          frag.appendChild(word);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    });
  };
  walk(root);
  return letters;
}

function setupLetterPush() {
  const cup = document.querySelector('.travel-cup .cup');
  const letters = splitLetters(document.querySelector('.manifesto-text')).map((el) => ({
    el, x: 0, y: 0, s: 1, vx: 0, vy: 0, vs: 0,
  }));

  // Réglages de l'effet
  const STIFFNESS = 0.14;  // force du ressort qui ramène la lettre
  const DAMPING = 0.72;    // plus c'est bas, plus ça rebondit
  let active = false;

  ScrollTrigger.create({
    trigger: '.manifesto-text',
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => { active = self.isActive; },
  });

  gsap.ticker.add(() => {
    if (!active && letters.every((l) => Math.abs(l.y) < 0.1 && Math.abs(l.s - 1) < 0.001)) return;

    const c = cup.getBoundingClientRect();
    const cx = c.left + c.width / 2;
    const cy = c.top + c.height * 0.6;        // le corps du gobelet, pas la paille
    const radius = c.width * 0.9;

    // 1) Lecture des positions (toutes d'abord, pour éviter de ralentir la page)
    const targets = letters.map((l) => {
      const r = l.el.getBoundingClientRect();
      // Position "de repos" de la lettre = position actuelle - son déplacement
      const lx = r.left + r.width / 2 - l.x;
      const ly = r.top + r.height / 2 - l.y;
      const dx = lx - cx;
      const dy = (ly - cy) * 0.75;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) return { x: 0, y: 0, s: 1 };
      const f = 1 - dist / radius;
      const e = f * f * (3 - 2 * f);           // courbe douce (smoothstep)
      return {
        x: Math.sign(dx || 1) * e * radius * 0.24,   // écartée sur le côté
        y: -e * radius * 0.28,                        // soulevée
        s: 1 + e * 0.65,                              // étirée vers le bas
      };
    });

    // 2) Ressort vers la cible, puis écriture des transformations
    letters.forEach((l, i) => {
      const t = targets[i];
      l.vx = (l.vx + (t.x - l.x) * STIFFNESS) * DAMPING;
      l.vy = (l.vy + (t.y - l.y) * STIFFNESS) * DAMPING;
      l.vs = (l.vs + (t.s - l.s) * STIFFNESS) * DAMPING;
      l.x += l.vx;
      l.y += l.vy;
      l.s += l.vs;
      l.el.style.transform = `translate(${l.x.toFixed(2)}px, ${l.y.toFixed(2)}px) scaleY(${l.s.toFixed(3)})`;
    });
  });
}

/* ---------------------------------------------------------
   4 bis. Ligne élastique : le gobelet se pose dessus et la courbe
   --------------------------------------------------------- */
function setupString() {
  const svg = document.querySelector('.string');
  const path = svg.querySelector('path');
  const cup = document.querySelector('.travel-cup .cup');
  const state = { depth: 0, v: 0 };
  const REST = 40;   // hauteur de la ligne au repos, dans le SVG

  gsap.ticker.add(() => {
    const box = svg.getBoundingClientRect();
    if (box.bottom < 0 || box.top > window.innerHeight) return;

    const c = cup.getBoundingClientRect();
    const lineY = box.top + REST;
    const cupBottom = c.bottom - c.height * 0.04;
    const pushed = cupBottom - lineY;
    // Le gobelet pousse la ligne vers le bas (90 px max) ; trop loin, elle lâche et rebondit
    const target = pushed > 0 && pushed < 130 ? Math.min(pushed, 90) : 0;

    state.v = (state.v + (target - state.depth) * 0.18) * 0.75;
    state.depth += state.v;

    const w = box.width;
    const cx = c.left + c.width / 2 - box.left;
    const half = c.width * 1.3;
    const d = REST + state.depth;
    path.setAttribute(
      'd',
      `M0 ${REST} L${cx - half} ${REST} ` +
      `C${cx - half / 2} ${REST} ${cx - half / 2} ${d} ${cx} ${d} ` +
      `C${cx + half / 2} ${d} ${cx + half / 2} ${REST} ${cx + half} ${REST} L${w} ${REST}`
    );
  });
}

/* ---------------------------------------------------------
   5. Graines qui tombent avant la section jaune
   --------------------------------------------------------- */
function setupSeeds() {
  const container = document.querySelector('.seeds');
  for (let i = 0; i < 36; i++) {
    const seed = document.createElement('span');
    seed.className = 'seed';
    seed.style.left = `${Math.random() * 100}%`;
    seed.style.top = `${55 + Math.random() * 40}%`;
    container.appendChild(seed);
  }

  const seeds = gsap.utils.toArray('.seed');
  gsap.set(seeds, { rotation: () => gsap.utils.random(0, 180), scale: () => gsap.utils.random(0.5, 1.4) });
  gsap.fromTo(seeds, { y: -250, opacity: 0 }, {
    y: () => gsap.utils.random(150, 450),
    opacity: 1,
    ease: 'none',
    stagger: 0.01,
    scrollTrigger: { trigger: '.manifesto', start: '55% bottom', end: 'bottom top', scrub: true },
  });
}

/* ---------------------------------------------------------
   6. Section jaune : elle monte, puis tout « pop »
   --------------------------------------------------------- */
function setupPlaySection() {
  // Le fond jaune se déplie en montant (variables CSS utilisées par .play::before)
  gsap.fromTo('.play',
    { '--ct': '16%', '--cx': '6%', '--cr': '64px' },
    {
      '--ct': '0%',
      '--cx': '0%',
      '--cr': '0px',
      ease: 'none',
      scrollTrigger: { trigger: '.play', start: 'top bottom', end: 'top top', scrub: true },
    }
  );

  const stickers = gsap.utils.toArray('.sticker');
  stickers.forEach((s) => gsap.set(s, { rotation: Number(s.dataset.rot) || 0 }));

  const tl = gsap.timeline({
    scrollTrigger: { trigger: '.play', start: 'top 45%', toggleActions: 'play none none reverse' },
  });

  tl.from('.play-title .line > span', { yPercent: 110, stagger: 0.12, duration: 1, ease: 'expo.out' })
    .from('.fruit-letter', { scale: 0, rotation: -180, duration: 0.9, ease: 'back.out(2)' }, '-=0.6')
    .from(stickers, {
      scale: 0,
      rotation: () => gsap.utils.random(-70, 70),
      duration: 0.7,
      ease: 'back.out(2.2)',
      stagger: 0.09,
    }, '-=0.5')
    .from('.play-fruit', { scale: 0, y: 60, duration: 0.8, ease: 'back.out(1.8)', stagger: 0.08 }, '<')
    .add(revealScript('.play-script', { duration: 0.9 }), '-=0.4')
    .from('.play-cta', { opacity: 0, duration: 0.6 }, '<');

  // Les fruits flottent ensuite
  gsap.utils.toArray('.play-fruit > *').forEach((svg, i) => {
    gsap.to(svg, {
      y: i % 2 ? 14 : -14,
      rotation: i % 2 ? 12 : -12,
      duration: 2.2 + i * 0.4,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    });
  });
}

/* ---------------------------------------------------------
   7. Saveurs : chaque panneau recouvre le précédent
   --------------------------------------------------------- */
function setupFlavors() {
  const panels = gsap.utils.toArray('.flavor');

  panels.forEach((panel, i) => {
    // Pendant que le panneau monte (avant qu'il ne se fixe en haut)
    const entering = { trigger: panel, start: 'top bottom', end: 'top top', scrub: 1 };

    // Parallaxe : chaque fruit a sa propre vitesse (data-depth)
    gsap.from(panel.querySelectorAll('.ff'), {
      y: (j, el) => window.innerHeight * 0.45 * Number(el.dataset.depth || 1),
      rotation: (j) => (j % 2 ? 70 : -70),
      ease: 'none',
      scrollTrigger: entering,
    });
    gsap.from(panel.querySelector('.flavor-cup'), {
      yPercent: 35,
      rotation: -12,
      ease: 'none',
      scrollTrigger: entering,
    });
    gsap.from(panel.querySelector('.flavor-outline span'), {
      xPercent: i % 2 ? -25 : 25,
      ease: 'none',
      scrollTrigger: entering,
    });

    // Le panneau précédent s'assombrit légèrement pendant que celui-ci le recouvre
    // (sans rétrécir : sinon des bandes sombres apparaissent sur les côtés)
    if (i > 0) {
      // fromTo avec une valeur de départ explicite : partir de « none » donnait un noir total
      gsap.fromTo(panels[i - 1], { filter: 'brightness(1)' }, {
        filter: 'brightness(0.78)',
        ease: 'none',
        scrollTrigger: { trigger: panel, start: 'top 60%', end: 'top top', scrub: true },
      });
    }

    // Textes et boutons
    gsap.from(panel.querySelectorAll('.flavor-info > *, .flavor-buy > *'), {
      opacity: 0,
      y: 30,
      stagger: 0.08,
      duration: 0.7,
      ease: 'power3.out',
      // Apparaissent dès que le panneau entre : il n'arrive jamais « vide »
      scrollTrigger: { trigger: panel, start: 'top 80%', toggleActions: 'play none none reverse' },
    });
    revealScript(panel.querySelector('.flavor-script'), {
      scrollTrigger: { trigger: panel, start: 'top 55%', toggleActions: 'play none none reverse' },
    });
  });
}

/* ---------------------------------------------------------
   8. Fin
   --------------------------------------------------------- */
function setupOutro() {
  const tl = gsap.timeline({
    scrollTrigger: { trigger: '.outro', start: 'top 55%', toggleActions: 'play none none reverse' },
  });
  tl.from('.outro-title .line > span', { yPercent: 110, stagger: 0.12, duration: 1.1, ease: 'expo.out' })
    .add(revealScript('.outro-script'), '-=0.5')
    .from('.outro-actions > *', { opacity: 0, y: 24, stagger: 0.1, duration: 0.7, ease: 'power3.out' }, '-=0.5');
}
