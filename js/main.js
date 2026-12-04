(function () {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);

  /* ---------- Footer year ---------- */
  $('year').textContent = new Date().getFullYear();

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- Theme toggle ---------- */
  $('themeBtn').addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) { /* storage blocked */ }
  });

  /* ---------- Mobile menu ---------- */
  const header = $('header');
  const burger = $('burger');
  function setMenu(open) {
    header.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  burger.addEventListener('click', () => setMenu(!header.classList.contains('menu-open')));
  $('nav').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- Scroll progress ---------- */
  const bar = $('progress');
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(window.scrollY / max, 1) : 0) + ')';
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Active nav link ---------- */
  if ('IntersectionObserver' in window) {
    const links = [...document.querySelectorAll('#nav a[href^="#"]')];
    const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          links.forEach((a) => a.removeAttribute('aria-current'));
          const a = map.get(en.target.id);
          if (a) a.setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((_, id) => { const s = $(id); if (s) spy.observe(s); });
  }

  /* ---------- Reveal on scroll + counters ---------- */
  function countUp(el) {
    const target = parseInt(el.dataset.count, 10);
    if (reduceMotion || !target) { el.textContent = target; return; }
    const t0 = performance.now(), dur = 900;
    (function step(now) {
      const p = Math.min((now - t0) / dur, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  const revealEls = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    revealEls.forEach((el) => io.observe(el));

    const statsIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.querySelectorAll('[data-count]').forEach(countUp);
          statsIO.unobserve(en.target);
        }
      });
    }, { threshold: 0.4 });
    const stats = document.querySelector('.stats');
    if (stats) statsIO.observe(stats);
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  /* ---------- Typed role line ---------- */
  (function () {
    const el = $('typed');
    const roles = ['Embedded Systems Engineer', 'Embedded C developer', 'ARM LPC2148 builder', 'Fast learner'];
    if (reduceMotion) { el.textContent = roles[0]; return; }
    let r = 0, i = 0, del = false;
    function tick() {
      const word = roles[r];
      el.textContent = word.slice(0, i);
      let wait = del ? 35 : 70;
      if (!del && i === word.length) { del = true; wait = 1600; }
      else if (del && i === 0) { del = false; r = (r + 1) % roles.length; wait = 350; }
      else i += del ? -1 : 1;
      setTimeout(tick, wait);
    }
    tick();
  })();

  /* ---------- Photo tilt (mouse only) ---------- */
  (function () {
    const card = $('photoCard');
    if (!card || reduceMotion) return;
    const wrap = card.parentElement;
    wrap.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = wrap.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = 'rotateY(' + (px * 9).toFixed(2) + 'deg) rotateX(' + (-py * 9).toFixed(2) + 'deg)';
    });
    wrap.addEventListener('pointerleave', () => { card.style.transform = ''; });
  })();

  /* ---------- Hero: circuit traces with travelling signals ---------- */
  (function () {
    const cv = $('traces');
    if (!cv) return;
    const hero = cv.parentElement;
    const ctx = cv.getContext('2d');
    const G = 36;
    let W = 0, H = 0, dpr = 1, paths = [], layer = null, last = 0, raf = 0, visible = true;

    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    const css = (n) => getComputedStyle(root).getPropertyValue(n).trim();

    function makePath(cols, rows) {
      let gx = Math.floor(cols * (0.4 + Math.random() * 0.6));
      let gy = Math.floor(Math.random() * rows);
      const pts = [[gx, gy]];
      let prev = null;
      const segs = 4 + Math.floor(Math.random() * 4);
      for (let s = 0; s < segs; s++) {
        let d, tries = 0;
        do { d = DIRS[Math.floor(Math.random() * DIRS.length)]; tries++; }
        while (prev && (d[0] === -prev[0] && d[1] === -prev[1] || (d[0] === prev[0] && d[1] === prev[1])) && tries < 12);
        const len = 2 + Math.floor(Math.random() * 4);
        const nx = gx + d[0] * len, ny = gy + d[1] * len;
        if (nx < 0 || ny < 0 || nx > cols || ny > rows) break;
        gx = nx; gy = ny; prev = d;
        pts.push([gx, gy]);
      }
      if (pts.length < 3) return null;
      const P = pts.map((p) => [p[0] * G, p[1] * G]);
      const cum = [0];
      for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      return { P, cum, len: cum[cum.length - 1], d: Math.random() * cum[cum.length - 1], v: 70 + Math.random() * 70 };
    }

    function pointAt(p, d) {
      let i = 1;
      while (i < p.cum.length - 1 && p.cum[i] < d) i++;
      const t = (d - p.cum[i - 1]) / (p.cum[i] - p.cum[i - 1] || 1);
      return [p.P[i - 1][0] + (p.P[i][0] - p.P[i - 1][0]) * t, p.P[i - 1][1] + (p.P[i][1] - p.P[i - 1][1]) * t];
    }

    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = hero.clientWidth; H = hero.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const cols = Math.floor(W / G), rows = Math.floor(H / G);
      const n = Math.max(7, Math.round(W / 120));
      paths = [];
      for (let i = 0; i < n * 3 && paths.length < n; i++) { const p = makePath(cols, rows); if (p) paths.push(p); }

      layer = document.createElement('canvas');
      layer.width = cv.width; layer.height = cv.height;
      const l = layer.getContext('2d');
      l.scale(dpr, dpr);
      l.strokeStyle = css('--trace'); l.lineWidth = 2; l.lineJoin = 'round'; l.lineCap = 'round';
      paths.forEach((p) => {
        l.beginPath();
        p.P.forEach((pt, i) => (i ? l.lineTo(pt[0], pt[1]) : l.moveTo(pt[0], pt[1])));
        l.stroke();
        [p.P[0], p.P[p.P.length - 1]].forEach((pt) => { l.beginPath(); l.arc(pt[0], pt[1], 4.5, 0, Math.PI * 2); l.stroke(); });
      });
      paintStatic();
    }

    function paintStatic() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (layer) ctx.drawImage(layer, 0, 0);
    }

    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      paintStatic();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const amber = css('--amber');
      ctx.lineCap = 'round';
      paths.forEach((p) => {
        p.d += p.v * dt;
        if (p.d > p.len + 60) p.d = -Math.random() * 200;
        const head = Math.min(p.d, p.len);
        if (head <= 0) return;
        const trail = 60;
        for (let k = 0; k < 10; k++) {
          const a = Math.max(head - (k + 1) * (trail / 10), 0), b = Math.max(head - k * (trail / 10), 0);
          if (b <= 0) break;
          const p1 = pointAt(p, a), p2 = pointAt(p, b);
          ctx.globalAlpha = (1 - k / 10) * 0.9;
          ctx.strokeStyle = amber; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
        }
        if (p.d <= p.len) {
          const h = pointAt(p, head);
          ctx.globalAlpha = 0.25; ctx.fillStyle = amber; ctx.beginPath(); ctx.arc(h[0], h[1], 7, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(h[0], h[1], 3, 0, Math.PI * 2); ctx.fill();
        }
      });
      ctx.globalAlpha = 1;
      start();
    }
    function start() { if (!raf && !reduceMotion) raf = requestAnimationFrame(frame); }

    build();
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { build(); last = performance.now(); start(); }, 200); });
    new MutationObserver(() => { build(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener('visibilitychange', () => { last = performance.now(); start(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) { last = performance.now(); start(); } }).observe(hero);
    }
    last = performance.now();
    start();
  })();

  /* ---------- Train booking: typed terminal session ---------- */
  (function () {
    const term = $('term');
    const win = $('termWin');
    if (!term) return;
    const script = [
      ['$ make\n', 'cmd'],
      ['Building project... done\n', ''],
      ['$ ./train_booking\n\n', 'cmd'],
      ['==== Train Ticket Booking ====\n 1. Login\n 2. Book ticket\n 3. Cancel ticket\n 4. Ticket details\n 5. Exit\n\n', ''],
      ['Enter choice: ', ''], ['2\n', 'in'],
      ['Passenger name: ', ''], ['Ravi\n', 'in'],
      ['Seats: ', ''], ['2\n', 'in'],
      ['Ticket booked. ID: TKT001\nSaved to file.\n', '']
    ];
    let run = 0, started = false;

    function play() {
      const id = ++run;
      term.textContent = '';
      if (reduceMotion) {
        script.forEach(([txt, cls]) => append(txt, cls));
        return;
      }
      let si = 0, ci = 0, node = null;
      (function step() {
        if (id !== run || si >= script.length) return;
        const [txt, cls] = script[si];
        if (ci === 0) { node = document.createElement('span'); if (cls) node.className = 't-' + cls; term.appendChild(node); }
        node.textContent += txt[ci++];
        let wait = cls === 'cmd' || cls === 'in' ? 55 : 10;
        if (ci >= txt.length) { si++; ci = 0; wait = cls === 'in' ? 500 : 140; }
        setTimeout(step, wait);
      })();
    }
    function append(txt, cls) {
      const n = document.createElement('span');
      if (cls) n.className = 't-' + cls;
      n.textContent = txt;
      term.appendChild(n);
    }
    $('termReplay').addEventListener('click', play);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((en, ob) => {
        if (en[0].isIntersecting && !started) { started = true; play(); ob.disconnect(); }
      }, { threshold: 0.35 }).observe(win);
    } else { play(); }
  })();

  /* ---------- ATM simulator demo ---------- */
  (function () {
    const atmEl = $('atm');
    if (!atmEl) return;
    const lcd1 = $('lcd1'), lcd2 = $('lcd2'), logEl = $('uartLog'), buzzer = $('buzzer');
    const MAX_TRIES = 3, START_BALANCE = 10000, DEFAULT_PIN = '1234';
    let s, lockTimer;

    const fresh = () => ({ pin: DEFAULT_PIN, balance: START_BALANCE, tries: 0, mode: 'pin', buf: '', temp: '' });
    const pad = (t) => String(t).slice(0, 16).padEnd(16, ' ');
    const two = (n) => String(n).padStart(2, '0');

    function hot(id) {
      const el = $(id);
      if (!el) return;
      el.classList.add('hot');
      setTimeout(() => el.classList.remove('hot'), 450);
    }
    function show(a, b) { lcd1.textContent = pad(a); lcd2.textContent = pad(b || ''); hot('b-lcd'); }
    function stamp() {
      const d = new Date();
      return '[' + two(d.getDate()) + '/' + two(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()) + ']';
    }
    function log(text) {
      logEl.textContent += stamp() + ' ' + text + '\n';
      logEl.scrollTop = logEl.scrollHeight;
      hot('b-uart');
    }
    function beep(times) {
      buzzer.classList.add('on');
      hot('b-buzz');
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        for (let i = 0; i < times; i++) {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'square'; o.frequency.value = 880; g.gain.value = 0.04;
          o.connect(g); g.connect(ctx.destination);
          o.start(ctx.currentTime + i * 0.3);
          o.stop(ctx.currentTime + i * 0.3 + 0.18);
        }
        setTimeout(() => ctx.close(), times * 300 + 300);
      } catch (e) { /* audio unavailable; the LED still shows the alert */ }
      if (s.mode !== 'locked') setTimeout(() => buzzer.classList.remove('on'), times * 300 + 100);
    }

    function screenPin() { s.mode = 'pin'; s.buf = ''; show('Enter PIN:', ''); }
    function screenMenu() { s.mode = 'menu'; s.buf = ''; show('1Bal 2Wdr 3Dep', '4Pin 5Exit'); }
    function screenAmount(kind) { s.mode = kind; s.buf = ''; show(kind === 'withdraw' ? 'Withdraw amount' : 'Deposit amount', ''); }
    function message(a, b, next) {
      s.mode = 'msg';
      show(a, b);
      clearTimeout(lockTimer);
      lockTimer = setTimeout(next || screenMenu, 1600);
    }

    function redraw() {
      const masked = '*'.repeat(s.buf.length);
      if (s.mode === 'pin') show('Enter PIN:', masked);
      else if (s.mode === 'newpin') show('New PIN (4 dig):', masked);
      else if (s.mode === 'confirmpin') show('Confirm new PIN:', masked);
      else if (s.mode === 'withdraw') show('Withdraw amount', 'Rs ' + s.buf);
      else if (s.mode === 'deposit') show('Deposit amount', 'Rs ' + s.buf);
    }

    function press(key) {
      if (s.mode === 'msg' || s.mode === 'locked') return;
      hot('b-keypad'); hot('b-mcu');
      if (key === 'clear') { s.buf = ''; redraw(); return; }
      if (key === 'enter') { enter(); return; }
      if (s.mode === 'menu') { menuChoice(key); return; }
      if (s.mode === 'info') return;
      const max = (s.mode === 'withdraw' || s.mode === 'deposit') ? 6 : 4;
      if (s.buf.length < max) s.buf += key;
      redraw();
    }

    function menuChoice(k) {
      if (k === '1') { s.mode = 'info'; show('Balance:', 'Rs ' + s.balance); log('BALANCE ENQUIRY  BAL Rs ' + s.balance); }
      else if (k === '2') screenAmount('withdraw');
      else if (k === '3') screenAmount('deposit');
      else if (k === '4') { s.mode = 'newpin'; s.buf = ''; show('New PIN (4 dig):', ''); }
      else if (k === '5') { log('SESSION END'); message('Thank you', 'Card ejected', screenPin); }
    }

    function enter() {
      if (s.mode === 'info') { screenMenu(); return; }

      if (s.mode === 'pin') {
        if (s.buf.length < 4) return;
        if (s.buf === s.pin) {
          s.tries = 0; log('LOGIN OK'); message('PIN accepted', 'Welcome', screenMenu);
        } else {
          s.tries++;
          log('LOGIN FAIL  attempt ' + s.tries + '/' + MAX_TRIES);
          if (s.tries >= MAX_TRIES) {
            s.mode = 'locked';
            show('CARD BLOCKED', 'Press Reset demo');
            log('ALERT  card blocked, buzzer ON');
            beep(6);
            buzzer.classList.add('on');
          } else {
            message('Wrong PIN', (MAX_TRIES - s.tries) + ' tries left', screenPin);
            beep(1);
          }
        }
        return;
      }

      if (s.mode === 'withdraw' || s.mode === 'deposit') {
        const amt = parseInt(s.buf || '0', 10);
        if (!amt) return;
        if (s.mode === 'withdraw') {
          if (amt > s.balance) { log('WITHDRAW FAIL  Rs ' + amt + ' (insufficient)'); message('Low balance', 'Rs ' + s.balance); }
          else { s.balance -= amt; log('WITHDRAW  Rs ' + amt + '  BAL Rs ' + s.balance); message('Collect cash', 'Rs ' + amt); }
        } else {
          s.balance += amt; log('DEPOSIT  Rs ' + amt + '  BAL Rs ' + s.balance); message('Deposit done', 'Rs ' + amt);
        }
        return;
      }

      if (s.mode === 'newpin') {
        if (s.buf.length < 4) return;
        s.temp = s.buf; s.buf = ''; s.mode = 'confirmpin'; show('Confirm new PIN:', '');
        return;
      }

      if (s.mode === 'confirmpin') {
        if (s.buf.length < 4) return;
        if (s.buf === s.temp) { s.pin = s.temp; log('PIN CHANGED'); message('PIN changed', 'Use it next time'); }
        else { log('PIN CHANGE FAIL  mismatch'); message('PINs differ', 'Try again'); }
      }
    }

    function reset() {
      clearTimeout(lockTimer);
      s = fresh();
      buzzer.classList.remove('on');
      logEl.textContent = '';
      log('SYSTEM READY');
      screenPin();
    }

    atmEl.querySelectorAll('.keypad button').forEach((b) => b.addEventListener('click', () => press(b.dataset.key)));
    $('atmReset').addEventListener('click', reset);
    atmEl.addEventListener('keydown', (e) => {
      if (e.target.closest('button') && (e.key === 'Enter' || e.key === ' ')) return;
      if (/^[0-9]$/.test(e.key)) { press(e.key); e.preventDefault(); }
      else if (e.key === 'Enter') { press('enter'); e.preventDefault(); }
      else if (e.key === 'Backspace' || e.key === 'Escape') { press('clear'); e.preventDefault(); }
    });
    reset();
  })();

  /* ---------- Copy email ---------- */
  $('copyMail').addEventListener('click', async () => {
    const mail = 'malireddychandra5@gmail.com';
    try { await navigator.clipboard.writeText(mail); toast('Email copied'); }
    catch (e) {
      const t = document.createElement('textarea');
      t.value = mail; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); toast('Email copied'); } catch (err) { toast('Copy failed. Select the address instead.'); }
      t.remove();
    }
  });

  /* ---------- Contact form -> opens email app ---------- */
  $('contactForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const fd = new FormData(f);
    const name = String(fd.get('name')).trim(), email = String(fd.get('email')).trim(), msg = String(fd.get('message')).trim();
    const subject = 'Portfolio enquiry from ' + name;
    const body = msg + '\n\n' + name + '\n' + email;
    window.location.href = 'mailto:malireddychandra5@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    toast('Opening your email app');
  });
})();
