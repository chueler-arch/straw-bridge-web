(() => {
  'use strict';
  const $ = (s, p = document) => p.querySelector(s);
  const stateKey = 'straw-bridge-state-v1';
  const controllers = new Map();
  function state() { try { return JSON.parse(localStorage.getItem(stateKey) || '{}'); } catch { return {}; } }
  const whistleSources = {
    single: 'audio/%E3%83%9B%E3%82%A4%E3%83%83%E3%82%B9%E3%83%AB%E3%83%BB%E5%8D%98%E7%99%BA02.mp3',
    finish: 'audio/%E3%83%9B%E3%82%A4%E3%83%83%E3%82%B9%E3%83%AB%E3%83%BB%E9%80%A3%E7%B6%9A02.mp3'
  };
  const whistlePlayers = {};
  function primeWhistles() {
    Object.entries(whistleSources).forEach(([key, source]) => {
      if (whistlePlayers[key]) return;
      const player = new Audio(source);
      player.preload = 'auto';
      player.load();
      whistlePlayers[key] = player;
    });
  }
  function whistle(kind) {
    if (state().sound === false) return;
    primeWhistles();
    const player = whistlePlayers[kind];
    if (!player) return;
    player.pause();
    player.currentTime = 0;
    player.play().catch(() => {});
  }
  function guidance(timer) {
    const title = $('#buildTitle'); if (!title || timer.key !== 'build') return;
    const elapsed = timer.total - timer.remaining;
    const progress = timer.total ? elapsed / timer.total * 100 : 0;
    const saved = state();
    const noticeAt = Math.max(1, Math.min(99, Number(saved.buildNoticePercent) || 40));
    const importantAt = Math.max(1, Math.min(99, Number(saved.buildImportantPercent) || 60));
    const urgentAt = Math.max(1, Math.min(99, Number(saved.buildUrgentPercent) || 80));
    let html = `製作開始。<br><em>${Math.round(timer.total / 60)}分の真剣勝負。</em>`, level = 'ready';
    if (progress >= urgentAt) { html = 'もうそろそろ、<br><em>補強と架橋テストを<br>始めてください。</em>'; level = 'urgent'; }
    else if (progress >= importantAt) { html = '三角形のトラス構造の<br><em>強度</em>'; level = 'important'; }
    else if (progress >= noticeAt) { html = 'もうそろそろ<br><em>組み立てを始めてください。</em>'; level = 'notice'; }
    if (title.innerHTML !== html) title.innerHTML = html;
    title.dataset.level = level;
    if (timer.lastGuidance == null) timer.lastGuidance = level;
    else if (timer.lastGuidance !== level) {
      timer.lastGuidance = level;
      if (level !== 'ready' && timer.remaining > 0) whistle('single');
    }
  }
  function install(card, total) {
    if (!card) return;
    const key = card.dataset.timer, previous = controllers.get(key); if (previous?.id) clearInterval(previous.id);
    const timer = { key, total, remaining: total, running: false, id: null, lastGuidance: null }; controllers.set(key, timer);
    const display = $('.timer-display', card), bar = $('.timer-track i', card), toggle = $('.timer-toggle', card);
    const paint = () => { display.textContent = `${String(Math.floor(timer.remaining / 60)).padStart(2,'0')}:${String(timer.remaining % 60).padStart(2,'0')}`; bar.style.width = `${timer.total ? timer.remaining / timer.total * 100 : 0}%`; toggle.textContent = timer.running ? '一時停止' : 'スタート'; guidance(timer); };
    const storageKey = `straw-bridge-timer-v1:${key}`;
    let deadline = 0;
    function persist() {
      try { localStorage.setItem(storageKey, JSON.stringify({ total, remaining: timer.remaining, deadline })); } catch {}
    }
    function stop() {
      clearInterval(timer.id);
      timer.id = null;
      timer.running = false;
      deadline = 0;
    }
    function refresh(skip = 0) {
      if (timer.running) {
        deadline -= skip * 1000;
        timer.remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      } else if (skip && timer.remaining > 0) {
        timer.remaining = Math.max(0, timer.remaining - skip);
      } else return;
      if (timer.remaining === 0) {
        stop();
        persist();
        if (card.closest('.slide.is-active')) whistle('finish');
        if (key === 'build') window.dispatchEvent(new Event('sona-game-completed'));
      }
      paint();
    }
    function start() {
      timer.running = true;
      timer.id = setInterval(() => refresh(), 1000);
    }
    toggle.onclick = () => {
      primeWhistles();
      if (timer.running) {
        refresh();
        stop();
      } else {
        if (!timer.remaining) timer.reset();
        deadline = Date.now() + timer.remaining * 1000;
        start();
        if (key === 'build' && timer.remaining === total) window.dispatchEvent(new Event('sona-game-started'));
      }
      persist();
      paint();
    };
    timer.reset = () => {
      stop();
      timer.remaining = total;
      timer.lastGuidance = null;
      persist();
      paint();
    };
    timer.refresh = refresh;
    $('[data-reset-timer]', card).onclick = timer.reset;
    $('[data-skip-timer]', card).onclick = () => { refresh(30); persist(); };
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved?.total === total && Number.isFinite(saved.remaining)) {
        timer.remaining = Math.max(0, Math.min(total, saved.remaining));
        if (Number.isFinite(saved.deadline) && saved.deadline > 0) {
          timer.remaining = Math.max(0, Math.ceil((saved.deadline - Date.now()) / 1000));
          if (timer.remaining > 0) { deadline = saved.deadline; start(); }
          else persist();
        }
      }
    } catch {}
    paint();
  }
  function installAll() { const saved = state(); install($('[data-timer="strategy"]'), Math.max(1, Number(saved.strategyMinutes) || 5) * 60); install($('[data-timer="build"]'), Math.max(1, Number(saved.buildMinutes) || 25) * 60); install($('[data-timer="reflection"]'), Math.max(1, Number(saved.reflectionMinutes) || 5) * 60); install($('[data-timer="presentation"]'), Math.max(1, Number(saved.presentationMinutes) || 1) * 60); }
  $('#langBtn').addEventListener('click', () => setTimeout(installAll));
  $('#saveSetupBtn').addEventListener('click', () => setTimeout(installAll));
  document.addEventListener('strawbridge:reset-timer', event => controllers.get(event.detail?.key)?.reset?.());
  document.addEventListener('strawbridge:reset-session', () => controllers.forEach(timer => timer.reset()));
  let screenLock;
  let requestingLock = false;
  async function keepScreenAwake() {
    const active = () => !document.hidden && !!$('.slide.is-active [data-timer]');
    if (!active()) {
      if (screenLock && !screenLock.released) await screenLock.release().catch(() => {});
      return;
    }
    if (!navigator.wakeLock || requestingLock || (screenLock && !screenLock.released)) return;
    requestingLock = true;
    try {
      screenLock = await navigator.wakeLock.request('screen');
      if (!active()) await screenLock.release();
    } catch {
      // The saved deadline also works when the browser or OS denies a wake lock.
    } finally {
      requestingLock = false;
    }
  }
  function resumeTimers() {
    controllers.forEach(timer => timer.refresh());
    keepScreenAwake();
  }
  window.addEventListener('pageshow', resumeTimers);
  document.addEventListener('visibilitychange', resumeTimers);
  new MutationObserver(keepScreenAwake).observe($('#deck'), {
    subtree: true, attributes: true, attributeFilter: ['class']
  });
  installAll();
  keepScreenAwake();
})();
