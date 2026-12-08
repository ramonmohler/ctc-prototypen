/* ==========================================================================
   CTC Homepage – Animations & Interactions
   GSAP 3 + ScrollTrigger · Vanilla JS · kein Build-Step

   Aufbau
   1. Helpers
   2. UI ohne GSAP-Abhängigkeit (Burger, Carousel, Testimonial-Slider)
   3. Sticky Header (.is-scrolled)
   4. Hero-Intro-Timeline (Dot-Grid → Kacheln → Headline) + Scroll-Out der Kacheln
   5. Horizontal Scroll (Desktop: Pin + Scrub)
   6. Scroll-Reveals (ScrollTrigger.batch) + weiches Lazy Load
   7. Zahlen-Counter
   8. Init via gsap.matchMedia()

   WordPress: als Theme-Asset per wp_enqueue_script() mit Abhängigkeit
   ['gsap', 'gsap-scrolltrigger'] und 'strategy' => 'defer' laden.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Helpers
     ------------------------------------------------------------------------ */
  const root = document.documentElement;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const BP_DESKTOP = '(min-width: 1024px)';
  const MOTION_OK = '(prefers-reduced-motion: no-preference)';
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  const endLoading = () => root.classList.remove('is-loading');

  /* ------------------------------------------------------------------------
     2a. Mobile-Burger-Menü
     ------------------------------------------------------------------------ */
  function initBurger() {
    const header = $('[data-header]');
    const btn = $('[data-burger]');
    const panel = $('[data-mobile-nav]');
    if (!header || !btn || !panel) return;

    const setOpen = (open) => {
      header.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      panel.hidden = !open;
    };

    btn.addEventListener('click', () => setOpen(panel.hidden));
    panel.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !panel.hidden) { setOpen(false); btn.focus(); }
    });
    window.matchMedia(BP_DESKTOP).addEventListener('change', (e) => { if (e.matches) setOpen(false); });
  }

  /* ------------------------------------------------------------------------
     2b. Card-Carousel "What makes us different" (natives Scroll-Snap)
     ------------------------------------------------------------------------ */
  function initCarousels() {
    $$('[data-carousel]').forEach((el) => {
      const track = $('[data-carousel-track]', el);
      const prev = $('[data-carousel-prev]', el);
      const next = $('[data-carousel-next]', el);
      if (!track) return;

      const step = () => {
        const card = track.firstElementChild;
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        return card ? card.getBoundingClientRect().width + gap : track.clientWidth;
      };
      const update = () => {
        const max = track.scrollWidth - track.clientWidth;
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft >= max - 2;
      };

      prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
      next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
      track.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      update();
    });
  }

  /* ------------------------------------------------------------------------
     2c. Testimonial-Slider (CSS-Crossfade, Fortschrittsbalken)
     ------------------------------------------------------------------------ */
  function initSlider() {
    $$('[data-slider]').forEach((el) => {
      const slides = $$('[data-slide]', el);
      const prev = $('[data-slider-prev]', el);
      const next = $('[data-slider-next]', el);
      const bar = $('[data-slider-progress]', el);
      let index = 0;

      const go = (i) => {
        index = Math.max(0, Math.min(slides.length - 1, i));
        slides.forEach((s, n) => {
          s.classList.toggle('is-active', n === index);
          s.setAttribute('aria-hidden', String(n !== index));
        });
        bar.style.transform = `scaleX(${(index + 1) / slides.length})`;
        prev.disabled = index === 0;
        next.disabled = index === slides.length - 1;
      };

      prev.addEventListener('click', () => go(index - 1));
      next.addEventListener('click', () => go(index + 1));
      go(0);
    });
  }

  /* ------------------------------------------------------------------------
     3. Sticky Header – Klasse .is-scrolled (Blur + Schatten)
     ------------------------------------------------------------------------ */
  function initHeader(hasST) {
    const header = $('[data-header]');
    if (!header) return;

    // .is-scrolled: Blur + Schatten · .is-hidden: beim Runterscrollen weg, beim Hochscrollen wieder da
    const HIDE_AFTER = 160; // px – erst unterhalb des Header-Bereichs ausblenden
    let lastY = window.scrollY;

    const update = (y, dir) => {
      header.classList.toggle('is-scrolled', y > 12);
      const keep = header.classList.contains('is-open') || header.contains(document.activeElement);
      header.classList.toggle('is-hidden', !keep && dir > 0 && y > HIDE_AFTER);
    };

    if (hasST) {
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: (self) => update(self.scroll(), self.direction),
      });
    } else {
      window.addEventListener('scroll', () => {
        const y = window.scrollY;
        update(y, y > lastY ? 1 : -1);
        lastY = y;
      }, { passive: true });
    }

    // Tastatur-Nutzer: Fokus im Header holt ihn immer zurück
    header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
    update(window.scrollY, 0);
  }

  /* ------------------------------------------------------------------------
     4a. Hero-Intro (≈ 2s bis die CTAs voll lesbar sind) – keine grossen Bilder,
         die Kacheln behalten ihre Grösse aus Figma
        0.0s  Logo-Punkt gleitet in die Aussparung des ersten "C"
        0.0s  Punktraster blendet mit weicher Kante von links nach rechts ein (Maske)
        0.3s  Bildkacheln skalieren gestaffelt aus der oberen linken Ecke (scale .85 → 1)
        1.0s  Headline, Subline & CTA
     ------------------------------------------------------------------------ */
  function initHeroIntro() {
    const hero = $('[data-hero]');
    if (!hero) return endLoading();

    const dots = $('[data-hero-dots]', hero);
    const inners = $$('[data-hero-tile-inner]', hero);
    const lines = $$('[data-hero-line]', hero);
    const logoDot = $('[data-logo-dot]');
    const logo = $('.ctc-logo');

    // Startzustände (werden bei matchMedia-Revert automatisch zurückgesetzt)
    gsap.set(dots, { '--reveal': '-10%', opacity: 0 }); // weiche Maskenkante, siehe .ctc-hero__dots
    gsap.set(inners, { opacity: 0, scale: 0.85, transformOrigin: '0% 0%' });
    gsap.set(lines, { opacity: 0, y: 24 });
    gsap.set(logoDot, { x: -56, opacity: 0 });
    gsap.set(logo, { opacity: 1 });
    endLoading();

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    tl.to(logoDot, { x: 0, opacity: 1, duration: 0.85, ease: 'back.out(2.4)' }, 0.1)
      .to(dots, { opacity: 1, duration: 0.6, ease: 'power1.out' }, 0)
      .to(dots, { '--reveal': '160%', duration: 1.6, ease: 'power2.inOut' }, 0)
      .to(inners, { opacity: 1, scale: 1, duration: 0.7, stagger: 0.12 }, 0.3)
      .to(lines, { opacity: 1, y: 0, duration: 0.7, stagger: 0.08 }, 1.0);

    // Wer schon gescrollt hat (Reload mitten auf der Seite), sieht sofort den Endzustand
    if (window.scrollY > 40) tl.progress(1);

    // Ungeduldige Nutzer: jede Interaktion beschleunigt das Intro
    const speedUp = () => tl.timeScale(3);
    const opts = { once: true, passive: true };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => window.addEventListener(ev, speedUp, opts));

    return () => {
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => window.removeEventListener(ev, speedUp));
    };
  }

  /* ------------------------------------------------------------------------
     4b. Hero-Scroll-Out: Kacheln wischen beim Scrollen nach rechts aus dem Bild
         und werden dabei transparent (scrub = an die Scrollposition gekoppelt).
         Animiert wird das <figure>, das Intro animiert das innere Element →
         beide Animationen kommen sich nicht in die Quere.
     ------------------------------------------------------------------------ */
  function initHeroScrollOut() {
    const hero = $('[data-hero]');
    if (!hero) return;
    const tiles = $$('[data-hero-tile]', hero);

    const tl = gsap.timeline({
      defaults: { ease: 'power1.in' },
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: 'bottom 25%',
        scrub: 0.6,
        invalidateOnRefresh: true,
      },
    });

    tiles.forEach((tile, i) => {
      const at = i * 0.06; // leicht versetzt → organischer Wisch
      // bis knapp über den rechten Rand der Bühne
      tl.to(tile, { x: () => hero.clientWidth - tile.offsetLeft + 24, duration: 1 }, at)
        .to(tile, { opacity: 0, duration: 0.7, ease: 'none' }, at + 0.1);
    });
  }

  /* ------------------------------------------------------------------------
     5. Horizontal Scroll – nur Desktop (≥ 1024px)
        < 1024px greift natives Swipen mit Scroll-Snap (styles.css)
     ------------------------------------------------------------------------ */
  function initHorizontalScroll() {
    const section = $('[data-hscroll]');
    if (!section) return;
    const viewport = $('[data-hscroll-viewport]', section);
    const track = $('[data-hscroll-track]', section);

    section.classList.add('is-pinned');
    const distance = () => Math.max(0, track.scrollWidth - viewport.offsetWidth);

    gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => '+=' + distance(),
        pin: true,
        scrub: 1,
        invalidateOnRefresh: true,
      },
    });

    return () => section.classList.remove('is-pinned');
  }

  /* ------------------------------------------------------------------------
     6. Einheitliche Scroll-Reveals
     ------------------------------------------------------------------------ */
  function initReveals() {
    const items = $$('[data-reveal]');
    if (!items.length) return;

    gsap.set(items, { y: 32, opacity: 0 });
    ScrollTrigger.batch(items, {
      start: 'top 92%',
      once: true,
      onEnter: (batch) => {
        gsap.to(batch, {
          y: 0, opacity: 1, duration: 1, stagger: 0.1, ease: 'power3.out', overwrite: true,
          clearProps: 'transform', // Hover-Transforms der Karten wieder freigeben
        });
        // Bildkarten: Foto zoomt beim Einblenden sanft zurück (1.06 → 1)
        const imgs = batch.map((el) => $('.ctc-card__bg', el)).filter(Boolean);
        if (imgs.length) gsap.fromTo(imgs, { scale: 1.06 }, { scale: 1, duration: 1.4, stagger: 0.1, ease: 'power2.out', clearProps: 'transform' });
      },
    });
  }

  /* ------------------------------------------------------------------------
     6b. Lazy Load: Bilder erst nach dem Laden weich einblenden (CSS: .js img[loading=lazy])
     ------------------------------------------------------------------------ */
  function initLazyImages() {
    $$('img[loading="lazy"]').forEach((img) => {
      const done = () => img.classList.add('is-loaded');
      if (img.complete && img.naturalWidth) done();
      else {
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. Zahlen-Counter (einmalig beim Erreichen des Viewports)
     ------------------------------------------------------------------------ */
  function initCounters() {
    $$('[data-count]').forEach((el) => {
      const target = parseFloat(el.dataset.count);
      const state = { v: 0 };
      el.textContent = fmt(0);

      gsap.to(state, {
        v: target,
        duration: 1.6,
        ease: 'power2.out',
        onUpdate: () => { el.textContent = fmt(state.v); },
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      });
    });
  }

  /* ------------------------------------------------------------------------
     8. Init
     ------------------------------------------------------------------------ */
  function init() {
    initBurger();
    initLazyImages();
    initCarousels();
    initSlider();

    const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
    if (!hasGSAP) {
      // CDN nicht erreichbar → statische, voll funktionsfähige Seite
      initHeader(false);
      endLoading();
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    initHeader(true);

    const mm = gsap.matchMedia();

    // Reduzierte Bewegung: alles sofort sichtbar, kein Pinning (natives Swipen)
    mm.add('(prefers-reduced-motion: reduce)', () => { endLoading(); });

    // Hero-Intro (alle Breakpoints, solange Bewegung erlaubt ist)
    mm.add(MOTION_OK, () => { const cleanup = initHeroIntro(); initHeroScrollOut(); return cleanup; });

    // Horizontal Scroll nur Desktop – vor den Reveals anlegen, damit Pin-Spacing korrekt einfliesst
    mm.add(`${BP_DESKTOP} and ${MOTION_OK}`, initHorizontalScroll);

    // Reveals + Counter
    mm.add(MOTION_OK, () => {
      initReveals();
      initCounters();
    });

    // Nach Webfont-Load Positionen neu berechnen (Textumbrüche ändern Höhen)
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
    window.addEventListener('load', () => ScrollTrigger.refresh());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
