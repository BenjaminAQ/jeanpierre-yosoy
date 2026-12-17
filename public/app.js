(() => {
  'use strict';

  const STORAGE_KEY = 'jp_alex_turner_comments_real_v2';
  const APPLAUD_KEY = 'jp_alex_turner_applauded_v2';
  const MAX_CHARS = 500;
  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IS_COARSE_POINTER = window.matchMedia('(pointer: coarse)').matches;

  if (!REDUCED_MOTION) {
    document.documentElement.classList.add('js-reveal');
  }

  // =========================================================================
  // 1. BUTTERY INERTIAL SMOOTH SCROLLING + PROGRESS + ACTIVE 3-SECTION NAV
  // =========================================================================
  const progressBar = document.getElementById('scrollProgressBar');
  const heroMedia = document.getElementById('heroMedia');
  const parallaxImgs = Array.from(document.querySelectorAll('.parallax-img'));
  const header = document.getElementById('siteHeader');
  const allNavLinks = Array.from(document.querySelectorAll('[data-nav]'));
  const trackedSections = ['inicio', 'como-votar', 'comunidad', 'comentarios']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  let smoothTargetY = window.scrollY;
  let smoothCurrentY = window.scrollY;
  let isSmoothRunning = false;

  function maxScrollY() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function updateScrollDrivenUI(scrollY) {
    if (progressBar) {
      const total = maxScrollY();
      const ratio = total > 0 ? Math.min(1, Math.max(0, scrollY / total)) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
    }

    if (header) {
      header.classList.toggle('is-scrolled', scrollY > 36);
    }

    const scrollMarker = scrollY + window.innerHeight * 0.36;
    let activeId = 'inicio';
    for (const sec of trackedSections) {
      if (scrollMarker >= sec.offsetTop) {
        activeId = sec.id;
      }
    }

    allNavLinks.forEach((link) => {
      link.classList.toggle('is-active', link.dataset.nav === activeId);
    });

    if (!REDUCED_MOTION) {
      if (heroMedia && scrollY < window.innerHeight * 1.3) {
        const shift = Math.min(90, scrollY * 0.16);
        heroMedia.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
      }

      parallaxImgs.forEach((img) => {
        const rect = img.parentElement?.getBoundingClientRect();
        if (!rect || rect.bottom < -120 || rect.top > window.innerHeight + 120) return;
        const factor = Number(img.dataset.parallax) || 0.1;
        const centerOffset = rect.top + rect.height * 0.5 - window.innerHeight * 0.5;
        const shift = Math.max(-44, Math.min(44, -centerOffset * factor));
        img.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
      });
    }
  }

  function tickSmoothScroll() {
    const diff = smoothTargetY - smoothCurrentY;
    if (Math.abs(diff) < 0.45) {
      smoothCurrentY = smoothTargetY;
      window.scrollTo(0, smoothCurrentY);
      updateScrollDrivenUI(smoothCurrentY);
      isSmoothRunning = false;
      return;
    }
    smoothCurrentY += diff * 0.11;
    window.scrollTo(0, smoothCurrentY);
    updateScrollDrivenUI(smoothCurrentY);
    requestAnimationFrame(tickSmoothScroll);
  }

  function smoothScrollTo(targetY) {
    const clamped = Math.max(0, Math.min(maxScrollY(), targetY));
    if (REDUCED_MOTION) {
      window.scrollTo(0, clamped);
      updateScrollDrivenUI(clamped);
      return;
    }
    if (!isSmoothRunning) {
      smoothCurrentY = window.scrollY;
    }
    smoothTargetY = clamped;
    if (!isSmoothRunning) {
      isSmoothRunning = true;
      requestAnimationFrame(tickSmoothScroll);
    }
  }

  function canElementScrollInternally(el, deltaY) {
    let node = el;
    while (node && node !== document.body && node !== document.documentElement) {
      if (node.tagName === 'TEXTAREA') {
        const scrollable = node.scrollHeight > node.clientHeight;
        if (scrollable) {
          const atTop = node.scrollTop <= 0 && deltaY < 0;
          const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1 && deltaY > 0;
          if (!atTop && !atBottom) return true;
        }
      }
      node = node.parentElement;
    }
    return false;
  }

  if (!REDUCED_MOTION && !IS_COARSE_POINTER) {
    window.addEventListener(
      'wheel',
      (ev) => {
        if (ev.ctrlKey || document.body.style.overflow === 'hidden') return;
        if (canElementScrollInternally(ev.target, ev.deltaY)) return;

        ev.preventDefault();
        const multiplier = ev.deltaMode === 1 ? 34 : ev.deltaMode === 2 ? window.innerHeight * 0.85 : 1;
        const delta = ev.deltaY * multiplier;
        if (!isSmoothRunning) {
          smoothCurrentY = window.scrollY;
          smoothTargetY = window.scrollY;
        }
        smoothScrollTo(smoothTargetY + delta);
      },
      { passive: false }
    );
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!isSmoothRunning) {
        smoothCurrentY = window.scrollY;
        smoothTargetY = window.scrollY;
      }
      updateScrollDrivenUI(window.scrollY);
    },
    { passive: true }
  );

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (ev) => {
      const id = anchor.getAttribute('href')?.slice(1);
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;
      ev.preventDefault();
      const offset = id === 'inicio' ? 0 : Math.max(0, target.getBoundingClientRect().top + window.scrollY - 64);
      smoothScrollTo(offset);
    });
  });

  updateScrollDrivenUI(window.scrollY);

  // =========================================================================
  // 2. SCROLL-REVEAL INTERSECTION OBSERVER
  // =========================================================================
  const revealNodes = Array.from(document.querySelectorAll('[data-reveal]'));
  if (!REDUCED_MOTION && 'IntersectionObserver' in window) {
    const revealObs = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const delay = Number(entry.target.dataset.revealDelay) || 0;
          if (delay > 0) {
            entry.target.style.transitionDelay = `${delay}ms`;
          }
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
    );
    revealNodes.forEach((node) => revealObs.observe(node));
  } else {
    revealNodes.forEach((node) => node.classList.add('is-revealed'));
  }

  // =========================================================================
  // 3. CONCERT FOLLOW-SPOT, 3D TILT & MAGNETIC CTA MICROINTERACTIONS
  // =========================================================================
  if (!REDUCED_MOTION && !IS_COARSE_POINTER) {
    document.querySelectorAll('.dark-stage').forEach((stage) => {
      stage.addEventListener('pointermove', (ev) => {
        const rect = stage.getBoundingClientRect();
        stage.style.setProperty('--spot-x', `${ev.clientX - rect.left}px`);
        stage.style.setProperty('--spot-y', `${ev.clientY - rect.top}px`);
        stage.classList.add('has-spotlight');
      });
      stage.addEventListener('pointerleave', () => {
        stage.classList.remove('has-spotlight');
      });
    });

    document.querySelectorAll('.tilt-target').forEach((card) => {
      card.addEventListener('pointermove', (ev) => {
        const rect = card.getBoundingClientRect();
        const rx = ((ev.clientY - rect.top) / rect.height - 0.5) * -6;
        const ry = ((ev.clientX - rect.left) / rect.width - 0.5) * 6;
        card.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });

    document.querySelectorAll('.magnetic-target').forEach((btn) => {
      btn.addEventListener('pointermove', (ev) => {
        const rect = btn.getBoundingClientRect();
        const dx = Math.max(-5, Math.min(5, ((ev.clientX - rect.left) / rect.width - 0.5) * 10));
        const dy = Math.max(-4, Math.min(4, ((ev.clientY - rect.top) / rect.height - 0.5) * 8));
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  // =========================================================================
  // 4. DUAL-HARMONIC AM OSCILLOSCOPE CANVASES + CELESTE BURST PARTICLES
  // =========================================================================
  let wavePulse = 0;
  const burstCallbacks = [];

  function triggerWavePulse() {
    if (REDUCED_MOTION) return;
    wavePulse = 1.0;
    burstCallbacks.forEach((fn) => fn());
  }

  const vinylPulseBtn = document.getElementById('vinylPulseBtn');
  if (vinylPulseBtn) {
    vinylPulseBtn.addEventListener('click', () => {
      triggerWavePulse();
      vinylPulseBtn.classList.add('is-pulsing');
      window.setTimeout(() => vinylPulseBtn.classList.remove('is-pulsing'), 1100);
    });
  }

  function createAMWaveform(canvasId, options) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    let width = 0;
    let height = 0;
    let pointerOffset = 0;
    let targetOffset = 0;
    let phase = 0;
    const particles = [];

    function spawnParticles() {
      const originX = width * options.center;
      const originY = height * 0.5;
      for (let i = 0; i < 16; i += 1) {
        const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
        const speed = 1.1 + Math.random() * 2.4;
        particles.push({
          x: originX + (Math.random() - 0.5) * width * 0.14,
          y: originY + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.55,
          life: 1,
          size: 1.5 + Math.random() * 2.2
        });
      }
    }

    burstCallbacks.push(spawnParticles);

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function amEnvelope(normX) {
      const u = (normX - options.center) / options.spread;
      if (Math.abs(u) > 1.38) return 0;
      const mainBell = Math.exp(-Math.pow(u * 1.45, 2));
      const valley = 1 - 0.58 * Math.exp(-Math.pow((u - 0.04) * 5.2, 2));
      const leftPeak = 0.26 * Math.exp(-Math.pow((u + 0.42) * 4.5, 2));
      const rightPeak = 0.26 * Math.exp(-Math.pow((u - 0.46) * 4.5, 2));
      return Math.max(0, Math.min(1.18, mainBell * valley + leftPeak + rightPeak));
    }

    function drawWaveLine(ampScale, phaseOffset, strokeStyle, lineWidth) {
      const midY = height * 0.5;
      const baseAmp = height * options.amplitudeRatio * ampScale * (1 + wavePulse * 0.42);
      const step = 2;
      ctx.beginPath();
      for (let x = 0; x <= width; x += step) {
        const normX = x / Math.max(1, width);
        const env = amEnvelope(normX - pointerOffset * 0.045);
        const freq = options.cycles * Math.PI * 2;
        const y = midY + Math.sin(normX * freq + phase + phaseOffset) * env * baseAmp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }

    function drawFrame() {
      ctx.clearRect(0, 0, width, height);
      drawWaveLine(0.74, -0.7, options.echoColor, options.lineWidth);
      drawWaveLine(1.0, 0, options.glowColor, options.lineWidth + 3.5);
      drawWaveLine(1.0, 0, options.strokeColor, options.lineWidth);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.028;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(125, 211, 252, ${(p.life * 0.9).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    resize();
    window.addEventListener('resize', resize);

    if (options.interactive) {
      window.addEventListener(
        'pointermove',
        (ev) => {
          targetOffset = (ev.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        },
        { passive: true }
      );
    }

    if (REDUCED_MOTION) {
      drawFrame();
      return { drawFrame };
    }

    function loop() {
      phase += options.speed + wavePulse * 0.075;
      pointerOffset += (targetOffset - pointerOffset) * 0.06;
      if (wavePulse > 0.002) wavePulse *= 0.955;
      else wavePulse = 0;
      drawFrame();
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
    return {};
  }

  createAMWaveform('heroWaveCanvas', {
    center: 0.29,
    spread: 0.25,
    cycles: 48,
    amplitudeRatio: 0.36,
    speed: 0.022,
    lineWidth: 2,
    strokeColor: 'rgba(248, 250, 252, 0.92)',
    glowColor: 'rgba(56, 189, 248, 0.26)',
    echoColor: 'rgba(125, 211, 252, 0.36)',
    interactive: true
  });

  createAMWaveform('communityWaveCanvas', {
    center: 0.5,
    spread: 0.26,
    cycles: 56,
    amplitudeRatio: 0.36,
    speed: 0.019,
    lineWidth: 1.9,
    strokeColor: 'rgba(56, 189, 248, 0.9)',
    glowColor: 'rgba(125, 211, 252, 0.2)',
    echoColor: 'rgba(248, 250, 252, 0.32)',
    interactive: false
  });

  // =========================================================================
  // 5. LIMA TIME VOTING WINDOW STATUS (Clean formatting, zero double period)
  // =========================================================================
  const limaStatusEl = document.getElementById('limaStatus');
  const phoneClockEl = document.getElementById('phoneClock');

  function updateLimaSchedule() {
    try {
      const now = new Date();
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Lima',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit'
      }).formatToParts(now);

      const hours = Number(parts.find((p) => p.type === 'hour')?.value || 0);
      const minutes = Number(parts.find((p) => p.type === 'minute')?.value || 0);
      const currentMins = hours * 60 + minutes;

      const formatted12 = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Lima',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }).format(now);

      if (phoneClockEl) {
        phoneClockEl.textContent = formatted12;
      }

      if (!limaStatusEl) return;

      const openStart = 21 * 60;
      const openEnd = 22 * 60 + 45;

      if (currentMins >= openStart && currentMins <= openEnd) {
        const left = openEnd - currentMins;
        limaStatusEl.textContent = `Hora en Perú: ${formatted12} · Ventana de votación activa ahora mismo (quedan ${left} min).`;
      } else {
        const minsUntil = currentMins < openStart
          ? openStart - currentMins
          : 24 * 60 - currentMins + openStart;
        const h = Math.floor(minsUntil / 60);
        const m = minsUntil % 60;
        const waitText = h > 0 ? `${h} h ${m} min` : `${m} min`;
        limaStatusEl.textContent = `Hora en Perú: ${formatted12} · Próxima ventana de votación en ${waitText}.`;
      }
    } catch {
      if (limaStatusEl) {
        limaStatusEl.textContent = 'Horario de votación: todas las noches de 9:00 PM - 10:45 PM (hora Perú).';
      }
    }
  }

  updateLimaSchedule();
  setInterval(updateLimaSchedule, 30000);

  // =========================================================================
  // 6. INTERACTIVE 4-STEP VOTING WORKBENCH & REALISTIC LATINA APP SIMULATOR
  // =========================================================================
  const stepEls = Array.from(document.querySelectorAll('.vote-step'));
  const panelEls = Array.from(document.querySelectorAll('.screen-panel'));
  const stepsRailFill = document.getElementById('stepsRailFill');
  const phoneStepReadout = document.getElementById('phoneStepReadout');
  const tabParticipa = document.getElementById('tabParticipa');
  const simVoteBtn = document.getElementById('simVoteBtn');
  const simFeedback = document.getElementById('simFeedback');
  const candidateRow = document.getElementById('candidateRow');

  function activateStep(stepNum) {
    const num = Math.max(1, Math.min(4, Number(stepNum) || 1));
    const target = String(num);

    stepEls.forEach((el) => {
      const active = el.dataset.step === target;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    panelEls.forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.panel === target);
    });

    if (stepsRailFill) {
      stepsRailFill.style.height = `${num * 25}%`;
    }

    if (phoneStepReadout) {
      phoneStepReadout.textContent = `Paso ${num} de 4`;
    }

    if (tabParticipa) {
      tabParticipa.classList.toggle('is-highlighted', num === 3 || num === 4);
    }

    if (num !== 4 && simFeedback) {
      simFeedback.textContent = '';
    }
  }

  stepEls.forEach((step) => {
    step.addEventListener('click', () => activateStep(step.dataset.step));
    step.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        activateStep(step.dataset.step);
      }
    });
  });

  document.querySelectorAll('[data-goto-step]').forEach((btn) => {
    btn.addEventListener('click', () => activateStep(btn.dataset.gotoStep));
  });

  if (tabParticipa) {
    tabParticipa.addEventListener('click', () => activateStep(4));
  }

  if (simVoteBtn) {
    simVoteBtn.addEventListener('click', () => {
      triggerWavePulse();
      if (candidateRow) {
        candidateRow.classList.add('is-celebrating');
        window.setTimeout(() => candidateRow.classList.remove('is-celebrating'), 650);
      }
      if (simFeedback) {
        simFeedback.textContent = 'Voto de prueba listo: así votas por Alex Turner en la app Latina de 9:00 PM a 10:45 PM.';
      }
    });
  }

  activateStep(3);

  // =========================================================================
  // 7. QR MODAL LIGHTBOX
  // =========================================================================
  const qrTrigger = document.getElementById('qrTrigger');
  const qrModal = document.getElementById('qrModal');

  function openQrModal() {
    if (!qrModal) return;
    qrModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeQrModal() {
    if (!qrModal) return;
    qrModal.hidden = true;
    document.body.style.overflow = '';
  }

  if (qrTrigger) {
    qrTrigger.addEventListener('click', openQrModal);
  }

  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', closeQrModal);
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && qrModal && !qrModal.hidden) {
      closeQrModal();
    }
  });

  // =========================================================================
  // 8. CYCLING ARCTIC MONKEYS PLACEHOLDER INSPIRATION
  // =========================================================================
  const messageInput = document.getElementById('commentMessage');
  const songPrompts = [
    'Cuéntale qué tema de Arctic Monkeys quieres escuchar (505, Do I Wanna Know?, R U Mine?) o déjale tu apoyo...',
    '¿Qué fue lo que más te gustó de su interpretación de Fluorescent Adolescent? Escríbele aquí...',
    'Déjale un mensaje bonito a nuestro Alex Turner peruano antes de su próxima gala en Yo Soy...'
  ];
  let promptIdx = 0;

  if (messageInput && !REDUCED_MOTION) {
    setInterval(() => {
      if (document.activeElement === messageInput || messageInput.value.length > 0) return;
      promptIdx = (promptIdx + 1) % songPrompts.length;
      messageInput.placeholder = songPrompts[promptIdx];
    }, 5200);
  }

  // =========================================================================
  // 9. SHARED COMMENTS WALL (Cloudflare Pages Functions KV + Local Server)
  // =========================================================================
  const commentForm = document.getElementById('commentForm');
  const authorInput = document.getElementById('authorName');
  const charCounter = document.getElementById('charCounter');
  const charMeterFill = document.getElementById('charMeterFill');
  const formStatus = document.getElementById('formStatus');
  const submitBtn = document.getElementById('submitBtn');
  const commentsFeed = document.getElementById('commentsFeed');
  const wallCount = document.getElementById('wallCount');
  const sortTabs = Array.from(document.querySelectorAll('.segment-option'));

  let comments = [];
  let sortMode = 'recent';
  let useServerApi = false;
  let newestCommentId = null;

  function loadApplaudedSet() {
    try {
      const raw = localStorage.getItem(APPLAUD_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  }

  function saveApplaudedSet(set) {
    try {
      localStorage.setItem(APPLAUD_KEY, JSON.stringify(Array.from(set)));
    } catch {
      // Ignore storage quota errors
    }
  }

  const applaudedIds = loadApplaudedSet();

  function loadLocalComments() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveLocalComments(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }

  function formatTimestamp(isoString) {
    try {
      const date = new Date(isoString);
      const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
      if (diffSec < 45) return 'Justo ahora';
      if (diffSec < 3600) {
        const mins = Math.max(1, Math.floor(diffSec / 60));
        return `Hace ${mins} min`;
      }
      if (diffSec < 86400) {
        const hrs = Math.floor(diffSec / 3600);
        return `Hace ${hrs} h`;
      }
      return new Intl.DateTimeFormat('es-PE', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      }).format(date);
    } catch {
      return 'Reciente';
    }
  }

  function getInitials(name) {
    const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function getSortedComments() {
    const list = comments.slice();
    if (sortMode === 'applauded') {
      list.sort((a, b) => (b.applause || 0) - (a.applause || 0));
    } else {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return list;
  }

  function renderEmptyWall() {
    const empty = document.createElement('div');
    empty.className = 'empty-wall';

    const disc = document.createElement('div');
    disc.className = 'empty-vinyl';
    disc.setAttribute('aria-hidden', 'true');
    const core = document.createElement('div');
    core.className = 'empty-vinyl-core';
    disc.appendChild(core);

    const title = document.createElement('p');
    title.className = 'empty-title';
    title.textContent = 'El escenario espera el primer comentario';

    const desc = document.createElement('p');
    desc.className = 'empty-desc';
    desc.textContent = 'Sé la primera persona en dejar unas palabras de aliento para Jean Pierre. Quedará guardado aquí para que todos lo lean.';

    empty.append(disc, title, desc);
    commentsFeed.appendChild(empty);
  }

  function renderComments() {
    if (!commentsFeed || !wallCount) return;

    const total = comments.length;
    if (total === 0) {
      wallCount.textContent = 'Aún no hay comentarios en el muro';
      commentsFeed.innerHTML = '';
      renderEmptyWall();
      return;
    }

    wallCount.textContent = total === 1
      ? '1 comentario guardado en el muro'
      : `${total} comentarios guardados en el muro`;

    const ordered = getSortedComments();
    commentsFeed.innerHTML = '';

    ordered.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'comment-item' + (item.id === newestCommentId ? ' is-new' : '');

      const head = document.createElement('div');
      head.className = 'comment-head';

      const avatar = document.createElement('div');
      avatar.className = 'comment-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = getInitials(item.name);

      const meta = document.createElement('div');
      meta.className = 'comment-author-meta';

      const author = document.createElement('span');
      author.className = 'comment-author';
      author.textContent = item.name;

      const time = document.createElement('time');
      time.className = 'comment-time';
      time.dateTime = item.createdAt;
      time.textContent = formatTimestamp(item.createdAt);

      meta.append(author, time);
      head.append(avatar, meta);

      const body = document.createElement('p');
      body.className = 'comment-body';
      body.textContent = item.message;

      const foot = document.createElement('div');
      foot.className = 'comment-foot';

      const isApplauded = applaudedIds.has(item.id);
      const applaudBtn = document.createElement('button');
      applaudBtn.type = 'button';
      applaudBtn.className = 'applause-btn' + (isApplauded ? ' is-applauded' : '');
      applaudBtn.setAttribute('aria-pressed', isApplauded ? 'true' : 'false');
      applaudBtn.setAttribute('aria-label', `Apoyar comentario de ${item.name}`);

      applaudBtn.innerHTML =
        '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
        '<path d="M10 16.5L8.9 15.5C4.9 11.9 2.5 9.7 2.5 6.9C2.5 4.7 4.2 3 6.4 3C7.7 3 9 3.6 10 4.6C11 3.6 12.3 3 13.6 3C15.8 3 17.5 4.7 17.5 6.9C17.5 9.7 15.1 11.9 11.1 15.5L10 16.5Z" ' +
        (isApplauded ? 'fill="currentColor"' : 'stroke="currentColor" stroke-width="1.6"') +
        '/></svg>';

      const countSpan = document.createElement('span');
      countSpan.textContent = String(Number(item.applause) || 0);
      applaudBtn.appendChild(countSpan);

      applaudBtn.addEventListener('click', () => handleApplause(item.id));

      foot.appendChild(applaudBtn);
      card.append(head, body, foot);
      commentsFeed.appendChild(card);
    });
  }

  async function migrateLocalCommentsToServer(serverList) {
    const localPending = loadLocalComments().filter(
      (c) => c && typeof c.id === 'string' && c.id.startsWith('local-') && c.name && c.message
    );
    if (localPending.length === 0) return serverList;

    const existingKeys = new Set(serverList.map((c) => `${c.name}::${c.message}`));
    const uploaded = [];

    for (const item of localPending.reverse()) {
      const key = `${item.name}::${item.message}`;
      if (existingKeys.has(key)) continue;
      try {
        const res = await fetch('/api/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: item.name, message: item.message })
        });
        if (res.ok) {
          const created = await res.json();
          if (created.comment) {
            uploaded.unshift(created.comment);
            existingKeys.add(key);
          }
        }
      } catch {
        // Keep remaining local comments if network fails
      }
    }

    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }

    return uploaded.length > 0 ? [...uploaded, ...serverList] : serverList;
  }

  async function fetchComments() {
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      try {
        const res = await fetch('/api/comments', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.comments)) {
            useServerApi = true;
            comments = await migrateLocalCommentsToServer(data.comments);
            renderComments();
            return;
          }
        }
      } catch {
        // Fallback to local storage cleanly
      }
    }

    useServerApi = false;
    comments = loadLocalComments();
    renderComments();
  }

  async function handleApplause(id) {
    const target = comments.find((c) => c.id === id);
    if (!target) return;

    const already = applaudedIds.has(id);
    if (already) {
      applaudedIds.delete(id);
      target.applause = Math.max(0, (Number(target.applause) || 0) - 1);
    } else {
      applaudedIds.add(id);
      target.applause = (Number(target.applause) || 0) + 1;
      triggerWavePulse();
    }

    saveApplaudedSet(applaudedIds);
    renderComments();

    if (useServerApi) {
      try {
        const res = await fetch(`/api/comments/${encodeURIComponent(id)}/applaud`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: already ? 'remove' : 'add' })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.comment) {
            target.applause = data.comment.applause;
            renderComments();
          }
        }
      } catch {
        // Keep optimistic UI
      }
    } else {
      saveLocalComments(comments);
    }
  }

  function updateCharCounter() {
    if (!messageInput || !charCounter || !charMeterFill) return;
    const len = messageInput.value.length;
    charCounter.textContent = `${len} / ${MAX_CHARS}`;
    const pct = Math.min(100, (len / MAX_CHARS) * 100);
    charMeterFill.style.width = `${pct}%`;
    charMeterFill.classList.toggle('is-near-limit', len >= 440);
  }

  function setFormFeedback(text, kind) {
    if (!formStatus) return;
    formStatus.textContent = text;
    formStatus.classList.remove('is-error', 'is-success');
    if (kind === 'error') formStatus.classList.add('is-error');
    if (kind === 'success') formStatus.classList.add('is-success');
  }

  if (messageInput) {
    messageInput.addEventListener('input', updateCharCounter);
    updateCharCounter();
  }

  sortTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      sortMode = tab.dataset.sort === 'applauded' ? 'applauded' : 'recent';
      sortTabs.forEach((btn) => {
        const active = btn === tab;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      renderComments();
    });
  });

  if (commentForm) {
    commentForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const name = (authorInput?.value || '').trim().replace(/\s+/g, ' ');
      const message = (messageInput?.value || '').trim();

      if (name.length < 2) {
        setFormFeedback('Escribe tu nombre (mínimo 2 caracteres).', 'error');
        authorInput?.focus();
        return;
      }

      if (message.length < 2) {
        setFormFeedback('Escribe un comentario de apoyo para publicar.', 'error');
        messageInput?.focus();
        return;
      }

      if (message.length > MAX_CHARS) {
        setFormFeedback('Tu comentario supera el límite de 500 caracteres.', 'error');
        messageInput?.focus();
        return;
      }

      if (submitBtn) submitBtn.disabled = true;

      try {
        let created = null;

        if (useServerApi) {
          const res = await fetch('/api/comments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, message })
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'No se pudo publicar tu comentario.');
          }
          created = data.comment;
        } else {
          created = {
            id: 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
            name,
            message,
            createdAt: new Date().toISOString(),
            applause: 0
          };
        }

        comments.unshift(created);
        newestCommentId = created.id;

        if (!useServerApi) {
          saveLocalComments(comments);
        }

        if (sortMode !== 'recent') {
          sortMode = 'recent';
          sortTabs.forEach((btn) => {
            const active = btn.dataset.sort === 'recent';
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
          });
        }

        renderComments();
        triggerWavePulse();

        if (messageInput) messageInput.value = '';
        updateCharCounter();
        setFormFeedback('Comentario guardado en el muro para todos.', 'success');
      } catch (err) {
        setFormFeedback(err.message || 'Ocurrió un error al publicar.', 'error');
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  fetchComments();
})();
