/* ==========================================================================
   CTC Homepage – Variante 2 · Animations & Interactions
   GSAP 3 + ScrollTrigger · Vanilla JS · kein Build-Step

   Aufbau
   1. Helpers
   2. UI (Burger, Card-Slider, Testimonial-Slider mit Slide-Animation, Lazy Load)
   3. Header (.is-scrolled / .is-hidden beim Runterscrollen)
   4. Hero: Intro (Bild-Zoom 1.07 → 1), Scroll-Scale, Blur-Drift, Scroll-Gradient
   5. Side Pills (Track läuft beim Scrollen nach oben)
   6. Icons/Karten Stagger-Fade
   7. Numbers: Forced Scroll (Zahlen scrollen beim Scrollen hoch)
   8. Partners: Banderole (Endlos-Marquee)
   9. Batch-Reveals + CTA-Parallax
   10. Init via gsap.matchMedia()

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
  const BP_TABLET = '(min-width: 768px)';
  const BP_DESKTOP = '(min-width: 1024px)';
  const MOTION_OK = '(prefers-reduced-motion: no-preference)';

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
     2b. Card-Slider "What makes us different" (natives Scroll-Snap + Pfeile + Zähler)
     ------------------------------------------------------------------------ */
  function initCarousels() {
    $$('[data-carousel]').forEach((el) => {
      const track = $('[data-track]', el);
      const prev = $('[data-prev]', el);
      const next = $('[data-next]', el);
      const label = $('[data-count-label]', el);
      if (!track) return;
      const total = track.children.length;

      const step = () => {
        const card = track.firstElementChild;
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        return card ? card.getBoundingClientRect().width + gap : track.clientWidth;
      };
      const update = () => {
        const max = track.scrollWidth - track.clientWidth;
        const atEnd = track.scrollLeft >= max - 2;
        const index = atEnd ? total - 1 : Math.round(track.scrollLeft / step());
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = atEnd;
        if (label) label.textContent = `${Math.min(total, index + 1)} / ${total}`;
      };

      prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
      next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
      track.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      update();
    });
  }

  /* ------------------------------------------------------------------------
     2c. Testimonial-Slider – richtungsabhängige Slide-Animation
         Alle Slides liegen im selben Grid-Feld (CSS), dadurch kein Layoutsprung.
         Raus: Karte gleitet zur Seite und blendet aus · Rein: Karte gleitet von
         der anderen Seite herein, Zitat und Name folgen gestaffelt.
         Bedienung: Pfeile, ←/→-Tasten, Wischgeste. Ohne GSAP / reduced motion: harter Wechsel.
     ------------------------------------------------------------------------ */
  function initSlider() {
    $$('[data-slider]').forEach((el) => {
      const slides = $$('[data-slide]', el);
      const viewport = $('.ctc-testimonials__viewport', el);
      const prev = $('[data-prev]', el);
      const next = $('[data-next]', el);
      const label = $('[data-count-label]', el);
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
      let index = 0;
      let busy = null;

      const setState = (i) => {
        slides.forEach((s, n) => {
          s.classList.toggle('is-active', n === i);
          s.setAttribute('aria-hidden', String(n !== i));
          s.inert = n !== i;
        });
        prev.disabled = i === 0;
        next.disabled = i === slides.length - 1;
        if (label) label.textContent = `${i + 1} / ${slides.length}`;
      };

      const go = (i) => {
        const target = Math.max(0, Math.min(slides.length - 1, i));
        if (target === index) return;
        const dir = target > index ? 1 : -1;
        const from = slides[index];
        const to = slides[target];
        index = target;

        if (!window.gsap || reduce.matches) { setState(index); return; }

        if (busy) busy.progress(1);
        const parts = to.querySelectorAll('blockquote p, footer');
        busy = gsap.timeline({ onComplete: () => { busy = null; } })
          .add(() => setState(index), 0)
          // ausgehende Karte bleibt kurz sichtbar und gleitet weg
          .set(from, { visibility: 'visible', zIndex: 1 }, 0)
          .to(from, { xPercent: -40 * dir, opacity: 0, duration: 0.55, ease: 'power2.in' }, 0)
          .set(from, { clearProps: 'all' })
          // eingehende Karte
          .fromTo(to, { xPercent: 60 * dir, opacity: 0, zIndex: 2 },
            { xPercent: 0, opacity: 1, duration: 0.8, ease: 'power3.out', clearProps: 'transform,zIndex' }, 0.25)
          .fromTo(parts, { x: 24 * dir, opacity: 0 },
            { x: 0, opacity: 1, duration: 0.7, stagger: 0.08, ease: 'power3.out', clearProps: 'all' }, 0.4);
      };

      prev.addEventListener('click', () => go(index - 1));
      next.addEventListener('click', () => go(index + 1));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') go(index - 1);
        if (e.key === 'ArrowRight') go(index + 1);
      });

      // Wischgeste (Touch & Stift)
      let startX = null;
      viewport.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') startX = e.clientX; });
      viewport.addEventListener('pointerup', (e) => {
        if (startX === null) return;
        const dx = e.clientX - startX;
        startX = null;
        if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
      });
      viewport.addEventListener('pointercancel', () => { startX = null; });

      setState(0);
    });
  }

  /* ------------------------------------------------------------------------
     2d. Lazy Load: Bilder erst nach dem Laden weich einblenden (CSS: .js img[loading=lazy])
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
     3. Header – .is-scrolled ab 12px · .is-hidden beim Runterscrollen,
        fährt beim Hochscrollen wieder hinein
     ------------------------------------------------------------------------ */
  function initHeader(hasST) {
    const header = $('[data-header]');
    if (!header) return;

    const HIDE_AFTER = 160; // px – erst unterhalb des Header-Bereichs ausblenden
    let lastY = window.scrollY;

    const update = (y, dir) => {
      header.classList.toggle('is-scrolled', y > 12);
      const keep = header.classList.contains('is-open') || header.contains(document.activeElement);
      if (dir > 0) header.classList.toggle('is-hidden', !keep && y > HIDE_AFTER);
      else if (dir < 0 || y <= HIDE_AFTER) header.classList.remove('is-hidden');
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

    header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
    update(window.scrollY, 0);
  }

  /* ------------------------------------------------------------------------
     4a. Hero-Intro
        0.0s  Bild blendet ein und zoomt sanft zurück (scale 1.07 → 1, 1.4s, power2.out)
        0.15s Eyebrow, Headline-Zeilen, CTA gestaffelt von unten
     ------------------------------------------------------------------------ */
  function initHeroIntro() {
    const hero = $('[data-hero]');
    if (!hero) return endLoading();

    const media = $('[data-hero-media]', hero);
    const img = $('[data-hero-img]', hero);
    const lines = $$('[data-hero-line]', hero);
    const header = $('[data-header]');

    const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
    tl.set([media, ...lines], { opacity: 0 })
      .add(endLoading)
      .fromTo(header, { yPercent: -30, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, clearProps: 'transform,opacity' }, 0)
      .to(media, { opacity: 1, duration: 0.9 }, 0)
      .fromTo(img, { scale: 1.07 }, { scale: 1, duration: 1.4 }, 0)
      .fromTo(lines, { y: 24 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.1, ease: 'power3.out' }, 0.15);

    // Wer schon gescrollt hat (Reload mitten auf der Seite), sieht sofort den Endzustand
    if (window.scrollY > 40) tl.progress(1);

    return () => tl.kill();
  }

  /* ------------------------------------------------------------------------
     4b. Hero-Scroll: Bild-Scale 1 → 1.05 (scrub: true) und
         vergrösserte Verlaufsebene per translate3d (scrub 1)
     ------------------------------------------------------------------------ */
  function initHeroScroll() {
    const hero = $('[data-hero]');
    if (!hero) return;
    const zoom = $('[data-hero-zoom]', hero);
    const gradient = $('[data-hero-gradient]', hero);

    gsap.fromTo(zoom, { scale: 1 }, {
      scale: 1.05,
      ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
    });

    // GSAP schreibt translate3d (force3D) → eigene Compositing-Ebene, kein Repaint
    gsap.to(gradient, {
      yPercent: -20,
      ease: 'none',
      force3D: true,
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 1 },
    });
  }

  /* ------------------------------------------------------------------------
     4c. Hero-Blur-Drift: weichgezeichnete Linienebene driftet endlos (12s, yoyo, sine.inOut)
         pointer-events: none ist per CSS auf .ctc-hero__bg gesetzt.
     ------------------------------------------------------------------------ */
  function initHeroDrift() {
    const layer = $('[data-hero-drift]');
    if (!layer) return;
    const tween = gsap.to(layer, {
      x: 60,
      y: -40,
      duration: 12,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      force3D: true,
    });
    // Nur laufen lassen, solange der Hero sichtbar ist (spart Akku/CPU)
    ScrollTrigger.create({
      trigger: '[data-hero]',
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive ? tween.play() : tween.pause()),
    });
  }

  /* ------------------------------------------------------------------------
     5. Side Pills: Track läuft im maskierten Container nach oben (nur ≥ 768px)
        Start: erste Pill knapp unter der oberen Ausblendung
        Ende:  letzte Pill vollständig sichtbar über der unteren Ausblendung
        Der Bereich endet, solange die Section noch gut im Bild ist (bottom 30%),
        damit man die letzten Pills auch wirklich sieht.
     ------------------------------------------------------------------------ */
  function initPills() {
    const section = $('[data-pills]');
    const track = $('[data-pills-track]');
    if (!section || !track) return;

    const mask = track.parentElement;
    const fromY = () => mask.offsetHeight * 0.2;
    const toY = () => Math.min(fromY(), mask.offsetHeight * 0.8 - track.offsetHeight);

    gsap.fromTo(track, { y: fromY }, {
      y: toY,
      ease: 'none',
      scrollTrigger: { trigger: section, start: 'top 75%', end: 'bottom 30%', scrub: 1, invalidateOnRefresh: true },
    });
  }

  /* ------------------------------------------------------------------------
     6. Icons / Karten: Stagger-Fade (opacity 0 → 1, y 12 → 0, stagger .1, .65s, power2.out)
     ------------------------------------------------------------------------ */
  function initIconFade() {
    $$('[data-icon-group]').forEach((group) => {
      const items = $$('[data-icon-item]', group);
      const icons = $$('[data-icon]', group);
      gsap.set(items, { opacity: 0, y: 12 });
      gsap.set(icons, { opacity: 0 });

      ScrollTrigger.create({
        trigger: group,
        start: 'top 85%',
        once: true,
        onEnter: () => {
          gsap.to(items, { opacity: 1, y: 0, stagger: 0.1, duration: 0.65, ease: 'power2.out', clearProps: 'transform' });
          gsap.to(icons, { opacity: 1, stagger: 0.1, duration: 0.65, delay: 0.25, ease: 'power2.out', clearProps: 'opacity' });
        },
      });
    });
  }

  /* ------------------------------------------------------------------------
     7. Numbers – Forced Scroll: Zahlenliste wird scroll-gesteuert hochgeschoben
        Desktop (≥ 1024px): Section gepinnt, scrub 1, invalidateOnRefresh
        Mobile: gleiche Bewegung ohne Pin, solange die Section durchläuft
        Start: erste Zahl im sichtbaren Bereich · Ende: letzte Zahl im sichtbaren Bereich
     ------------------------------------------------------------------------ */
  function initNumbersScroll() {
    const section = $('[data-numbers]');
    const ticker = $('[data-ticker]');
    const track = $('[data-ticker-track]');
    if (!section || !ticker || !track) return;

    const startY = () => ticker.offsetHeight * 0.24;                     // knapp unter der oberen Ausblendung
    const endY = () => -(track.offsetHeight - ticker.offsetHeight * 0.62); // letzte Zahl steht im hellen Bereich
    const distance = () => Math.max(0, startY() - endY());

    // Hochzählen: Zahlen (5,000+ / 100% / 50+) zählen von 0, sobald sie in den hellen Bereich kommen
    const counters = $$('.ctc-ticker__item strong', track).map((el) => {
      const m = el.textContent.trim().match(/^([\d,]+)(\D*)$/);
      if (!m) return null;
      const target = parseInt(m[1].replace(/,/g, ''), 10);
      const suffix = m[2];
      const obj = { v: 0 };
      const fmt = () => { el.textContent = Math.round(obj.v).toLocaleString('en-US') + suffix; };
      fmt();
      const tw = gsap.to(obj, { v: target, duration: 1.4, ease: 'power2.out', paused: true, onUpdate: fmt });
      return { item: el.parentElement, el, target, suffix, tw, done: false };
    }).filter(Boolean);

    // Erst zählen, wenn die Section wirklich im Blick ist (nicht schon beim Laden ausserhalb)
    let armed = false;

    const check = () => {
      if (!armed) return;
      const y = gsap.getProperty(track, 'y');
      const limit = ticker.offsetHeight * 0.7;
      counters.forEach((c) => {
        if (!c.done && c.item.offsetTop + y < limit) { c.done = true; c.tw.play(); }
      });
    };

    // Mobil und Desktop: Section wird gepinnt, die Zahlen laufen beim Scrollen nach oben
    const tween = gsap.fromTo(track, { y: startY }, {
      y: endY,
      ease: 'none',
      onUpdate: check,
      scrollTrigger: {
        trigger: section, start: 'top top', end: () => '+=' + distance() * 2.2,
        pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
      },
    });
    const arm = ScrollTrigger.create({ trigger: section, start: 'top 40%', once: true, onEnter: () => { armed = true; check(); } });

    return () => {
      arm.kill();
      tween.scrollTrigger && tween.scrollTrigger.kill(); tween.kill();
      gsap.set(track, { clearProps: 'transform' });
      counters.forEach((c) => { c.tw.kill(); c.el.textContent = c.target.toLocaleString('en-US') + c.suffix; });
    };
  }

  /* ------------------------------------------------------------------------
     8. Partners – Banderole: Liste einmal duplizieren, xPercent 0 → -50 im Endlos-Loop
        Hover verlangsamt, ausserhalb des Viewports pausiert sie.
     ------------------------------------------------------------------------ */
  function initMarquee() {
    const section = $('[data-marquee]');
    const track = $('[data-marquee-track]');
    if (!section || !track) return;

    const clones = Array.from(track.children).map((li) => {
      const c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      track.appendChild(c);
      return c;
    });

    // Tempo ~ 40 px/s, unabhängig von Anzahl und Breite der Logos
    const speed = () => (track.scrollWidth / 2) / 40;
    const tween = gsap.to(track, { xPercent: -50, duration: speed(), ease: 'none', repeat: -1 });

    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive ? tween.play() : tween.pause()),
    });
    const slow = () => gsap.to(tween, { timeScale: 0.25, duration: 0.6 });
    const fast = () => gsap.to(tween, { timeScale: 1, duration: 0.6 });
    track.addEventListener('mouseenter', slow);
    track.addEventListener('mouseleave', fast);

    // Wischen/Ziehen: Banderole folgt dem Finger, danach gleitet sie aus und läuft weiter.
    // touch-action: pan-y (CSS) lässt vertikales Scrollen der Seite unberührt.
    const viewport = track.parentElement;
    const wrap = gsap.utils.wrap(0, 1);
    let drag = null;
    let glide = null;
    const half = () => track.scrollWidth / 2;
    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (glide) glide.kill();
      tween.pause();
      drag = { x: e.clientX, y: e.clientY, p: tween.progress(), lastX: e.clientX, lastT: performance.now(), v: 0, active: false, id: e.pointerId };
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.active) {
        if (Math.abs(dx) < 6) return;
        if (Math.abs(e.clientY - drag.y) > Math.abs(dx)) { drag = null; tween.play(); return; } // vertikal: Seite scrollt
        drag.active = true;
        try { viewport.setPointerCapture(e.pointerId); } catch (err) { /* Pointer schon weg */ }
        viewport.classList.add('is-dragging');
      }
      const now = performance.now();
      drag.v = (e.clientX - drag.lastX) / Math.max(1, now - drag.lastT); // px/ms
      drag.lastX = e.clientX; drag.lastT = now;
      tween.progress(wrap(drag.p - dx / half()));
    };
    const up = () => {
      if (!drag) return;
      const wasActive = drag.active;
      const v = drag.v;
      drag = null;
      viewport.classList.toggle('is-dragging', false);
      if (!wasActive) { tween.play(); return; }
      const proxy = { p: tween.progress() };
      const throwPx = gsap.utils.clamp(-600, 600, v * 350);
      glide = gsap.to(proxy, {
        p: proxy.p - throwPx / half(),
        duration: 0.9,
        ease: 'power3.out',
        onUpdate: () => tween.progress(wrap(proxy.p)),
        onComplete: () => { if (st.isActive) tween.play(); },
      });
    };
    const noDrag = (e) => e.preventDefault();
    const events = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['dragstart', noDrag]];
    events.forEach(([t, fn]) => viewport.addEventListener(t, fn));

    return () => {
      st.kill();
      tween.kill();
      clones.forEach((c) => c.remove());
      gsap.set(track, { clearProps: 'transform' });
      track.removeEventListener('mouseenter', slow);
      track.removeEventListener('mouseleave', fast);
      events.forEach(([t, fn]) => viewport.removeEventListener(t, fn));
      if (glide) glide.kill();
    };
  }

  /* ------------------------------------------------------------------------
     9a. Batch-Reveals (Headlines, Karten, Panels)
     ------------------------------------------------------------------------ */
  function initReveals() {
    const items = $$('[data-reveal], [data-reveal-item]');
    if (!items.length) return;

    gsap.set(items, { y: 32, opacity: 0 });
    ScrollTrigger.batch(items, {
      start: 'top 92%',
      once: true,
      onEnter: (batch) => gsap.to(batch, {
        y: 0, opacity: 1, duration: 1, stagger: 0.1, ease: 'power3.out', overwrite: true,
        clearProps: 'transform', // Hover-Lift per CSS wieder freigeben
      }),
    });
  }

  /* ------------------------------------------------------------------------
     9b. CTA-Bild: dezente Parallax (Bild ist 112 % hoch, siehe CSS)
     ------------------------------------------------------------------------ */
  function initParallax() {
    $$('[data-parallax-img]').forEach((img) => {
      gsap.fromTo(img, { yPercent: -4 }, {
        yPercent: 4,
        ease: 'none',
        scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });
  }

  /* ------------------------------------------------------------------------
     10. Init
     ------------------------------------------------------------------------ */
  function init() {
    initBurger();
    initCarousels();
    initSlider();
    initLazyImages();

    if (!window.gsap || !window.ScrollTrigger) {
      initHeader(false);
      endLoading();
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    initHeader(true);

    const mm = gsap.matchMedia();

    // Reduzierte Bewegung: alles sofort sichtbar, kein Loop, kein Pin
    mm.add('(prefers-reduced-motion: reduce)', () => { endLoading(); });

    // Hero (alle Breakpoints)
    mm.add(MOTION_OK, () => {
      const cleanup = initHeroIntro();
      initHeroScroll();
      initHeroDrift();
      return cleanup;
    });

    // Pin (Numbers) vor den übrigen Triggern anlegen, damit Pin-Spacing korrekt einfliesst
    mm.add(MOTION_OK, initNumbersScroll);

    // Pills nur ab Tablet (mobil: statische, umbrechende Pills)
    mm.add(`${BP_TABLET} and ${MOTION_OK}`, initPills);

    mm.add(MOTION_OK, () => {
      initIconFade();
      initReveals();
      initParallax();
      return initMarquee();
    });

    // Nach dem Laden aller Bilder Positionen neu berechnen
    window.addEventListener('load', () => ScrollTrigger.refresh());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
