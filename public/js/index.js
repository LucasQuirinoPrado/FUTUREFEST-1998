// index.js — Korall Cinematic Scroll
// - Lenis smooth scroll integrated with GSAP ticker
// - ScrollTrigger sync + parallax
// - Hero entrada/saída cinematográfica
// - About/Presentation parallax + SplitType
// - Gallery horizontal pinada com parallax de imagem
// - Entradas suaves para cards e footer

// Registro de plugins GSAP
if (window.gsap) {
  if (window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.defaults({ toggleActions: 'restart none none reverse' });
  }
}

// 1) Scroll suave com Lenis (integrado ao gsap.ticker)
let lenis;
(() => {
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  const isCoarse = matchMedia('(pointer: coarse)').matches;
  try {
    lenis = new Lenis({
      syncTouch: true,
      smoothWheel: true,
      smoothTouch: !isCoarse,
      wheelEventsTarget: document,
      wheelMultiplier: 0.85,
      duration: isCoarse ? 1.0 : 1.25,
      easing: (t) => 1 - Math.pow(1 - t, 3)
    });
    lenis.on('scroll', () => { if (window.ScrollTrigger) ScrollTrigger.update(); });
    if (window.gsap) {
      gsap.ticker.add((time) => { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    }
  } catch (e) {
    console.warn('Lenis não disponível, prosseguindo sem scroll suave.', e);
  }
})();

// 2) Utilidades
const q = (sel, ctx = document) => ctx.querySelector(sel);
const qa = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

// 3) HERO — entrada com expo.out e fade-out no scroll
(() => {
  const hero = q('.hero');
  if (!hero || !window.gsap) return;

  const content = q('.hero-content', hero);

  // Hero fade-in inicial (como antes, sem reinício automático)
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  // Split hero title para letras/linhas
  const h1 = q('.hero h1', hero);
  if (h1 && window.SplitType) {
    const initTitle = () => {
      const split = new SplitType(h1, { types: 'lines, words', tagName: 'span' });
      tl.from(split.lines, { yPercent: 100, opacity: 0, stagger: 0.12, duration: 1.1, ease: 'power4.out' });
    };
    (window.requestIdleCallback ? requestIdleCallback(initTitle) : setTimeout(initTitle, 0));
  } else {
    tl.fromTo(content, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 1.2 });
  }
  tl.fromTo(q('.hero .cta-button'), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9 }, '<0.2');

  // Animação roda somente na entrada inicial

  // Hero fade-out no scroll
  gsap.to(content, {
    opacity: 0,
    ease: 'none',
    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true, onLeaveBack: () => gsap.set(content, { opacity: 1 }) }
  });
  // Zoom cinematográfico no vídeo de fundo
  gsap.to('#background-video', {
    scale: 1.08,
    opacity: 0.85,
    ease: 'none',
    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
  });

  // Parallax sutil por mouse (desktop pointer fine)
  const mm = gsap.matchMedia();
  mm.add('(pointer: fine) and (min-width: 1025px)', () => {
    const toX = gsap.quickTo(content, 'x', { duration: 0.5, ease: 'power3.out' });
    const toY = gsap.quickTo(content, 'y', { duration: 0.5, ease: 'power3.out' });
    const video = q('#background-video');
    const vScale = gsap.quickTo(video, 'scale', { duration: 0.6, ease: 'power2.out' });
    window.addEventListener('mousemove', (e) => {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const dx = (e.clientX - cx) / cx; // -1..1
      const dy = (e.clientY - cy) / cy;
      toX(dx * 12);
      toY(dy * 10);
      vScale(1.05 + dx * 0.01);
    }, { passive: true });
  });
})();

// 4) PRESENTATION (About) — parallax + SplitType (letra por letra)
(() => {
  const section = q('.presentation');
  if (!section || !window.gsap) return;

  const img = q('.img img', section);
  if (img) {
    // Removido parallax da imagem da Presentation por solicitação
    // Garante que não haja transform ativo no elemento
    gsap.set(img, { x: 0, y: 0, clearProps: 'transform' });
  }

  const heading = q('.textleft h1', section);
  if (heading && window.SplitType) {
    const initSplit = () => {
      const isMobile = matchMedia('(max-width: 768px)').matches;
      const split = new SplitType(heading, { types: isMobile ? 'words' : 'chars', tagName: 'span' });
      gsap.from(isMobile ? split.words : split.chars, {
        y: '1em',
        opacity: 0,
        stagger: isMobile ? 0.03 : 0.02,
        duration: 0.8,
        ease: 'power4.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 70%',
          toggleActions: 'restart none none reverse'
        }
      });
    };
    (window.requestIdleCallback ? requestIdleCallback(initSplit) : setTimeout(initSplit, 0));
  }

  // Texto overlay com SplitType (linhas) para ritmo mais cinematográfico
  const overlay = q('.text-overlay h2', section);
  if (overlay && window.SplitType) {
    const initOverlay = () => {
      const o = new SplitType(overlay, { types: 'lines', tagName: 'span' });
      gsap.from(o.lines, {
        yPercent: 40,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.12,
        scrollTrigger: {
          trigger: section,
          start: 'top 65%',
          toggleActions: 'restart none none reverse'
        }
      });
    };
    (window.requestIdleCallback ? requestIdleCallback(initOverlay) : setTimeout(initOverlay, 0));
  }
})();

// 6) Footer — fade-in suave
(() => {
  const footer = q('.footer-section');
  if (!footer || !window.gsap) return;
  gsap.from(footer, {
    opacity: 0,
    y: 24,
    duration: 1.0,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: footer,
      start: 'top 85%'
    }
  });
})();

// 7) Ajustes de robustez
window.addEventListener('load', () => {
  // Força recálculo após imagens carregarem
  if (window.ScrollTrigger) ScrollTrigger.refresh();

  // Ativa loop do vídeo de fundo se presente
  const bgVideo = document.getElementById('background-video');
  if (bgVideo && !bgVideo.src) {
    try {
      bgVideo.src = 'vid/hero.mp4';
      bgVideo.loop = true;
      const play = bgVideo.play?.();
      if (play && typeof play.catch === 'function') {
        play.catch(() => {/* ignora bloqueios de autoplay */});
      }
    } catch (_) {}
  }
});

// 8) Mobile nav toggle (sem framework)
(() => {
  const toggle = document.getElementById('menuToggle');
  const links = document.getElementById('navLinks');
  if (!toggle || !links) return;
  toggle.addEventListener('click', () => { links.classList.toggle('active'); });
  document.addEventListener('click', (e) => {
    if (!links.contains(e.target) && !toggle.contains(e.target)) { links.classList.remove('active'); }
  });
})();

// Navbar entrada suave
(() => {
  if (!window.gsap) return;
  gsap.from('.navbar', { y: -16, opacity: 0, duration: 0.8, ease: 'power3.out' });
})();
