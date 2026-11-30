/* Business English — app logic. Content comes from course-data.js (built from the Word document). */
(() => {
  'use strict';
  const C = window.COURSE;
  const app = document.getElementById('app');
  const popEl = document.getElementById('pop');

  /* ================= helpers ================= */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sample = (a, n) => shuffle(a).slice(0, n);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };
  const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
  const starsHtml = (n, max = 3) => `<span class="stars">${[...Array(max)].map((_, i) => `<span class="${i < n ? 'on' : ''}">★</span>`).join('')}</span>`;
  const starsFor = (r) => (r >= 0.9 ? 3 : r >= 0.7 ? 2 : r > 0 ? 1 : 0);
  const PLURALS = { life: 'lives', miss: 'misses' };
  const plural = (n, w) => `${n} ${n === 1 ? w : PLURALS[w] || (/(s|sh|ch|x)$/.test(w) ? w + 'es' : w + 's')}`;
  const SKILLY = (cls = '') => `<img class="skilly ${cls}" src="img/skilly-${cls === 'big' ? 256 : 128}.png" alt="">`;
  const WARM = window.WARMUPS || {};

  let timers = [];
  let cleanups = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const onCleanup = (fn) => cleanups.push(fn);
  function teardown() {
    timers.forEach(clearTimeout); timers = [];
    cleanups.forEach((f) => { try { f(); } catch (e) { /* ignore */ } }); cleanups = [];
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    hidePop();
  }
  function onKey(fn) { const h = (e) => { if (e.target.matches('input, textarea')) return; fn(e); }; document.addEventListener('keydown', h); onCleanup(() => document.removeEventListener('keydown', h)); }

  /* ================= storage ================= */
  const KEY = 'business-english-tarzan.v1';
  const DEFAULTS = { stars: {}, cards: {}, days: {}, last: 1, settings: { dir: 'en', accent: 'en-GB', rate: 1, sound: true, autoplay: true, theme: 'auto' } };
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
  S = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), S || {});
  S.settings = Object.assign({}, DEFAULTS.settings, S.settings || {});
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable */ } }
  function practised() { S.days[today()] = 1; save(); }
  function streak() { let d = today(); let n = 0; if (!S.days[d]) d--; while (S.days[d]) { n++; d--; } return n; }
  function applyTheme() { if (S.settings.theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', S.settings.theme); }
  applyTheme();

  /* ================= course index ================= */
  const L = {};
  const CARDS = {};
  const EMOJI = { 1: '🤝', 2: '☕', 3: '📇', 4: '🏢', 6: '📞', 7: '📅', 8: '🔄', 9: '✉️', 11: '📋', 12: '💭', 13: '⚖️', 14: '✋', 16: '🍷', 17: '📈', 18: '📊', 19: '❓', 21: '🧳', 22: '🍽️', 23: '🌍', 24: '🤔', 26: '🎯', 27: '💼', 28: '💰', 29: '✅', 31: '⚠️', 32: '🙏', 33: '🔍', 34: '💡', 36: '📜', 37: '🚀', 38: '🥂', 39: '🏆' };
  const UNIT_COLORS = ['#1f6feb', '#0e9f8e', '#7a5af8', '#e8590c', '#d6336c', '#1c7ed6', '#c92a2a', '#f08c00'];
  const PEOPLE_ICONS = { Tarzan: '🦁', Jane: '📋', 'Martin Král': '🧮', 'Petr Svoboda': '📦', 'Klara Weber': '🏨', 'Stefan Huber': '🍷', 'Marco Bellini': '👔', 'Tom Harris': '🥊' };

  C.lessons.forEach((l) => {
    L[l.n] = l;
    l.map = C.map.find((m) => m.n === l.n) || {};
    l.words = []; l.phrs = []; l.sw = [];
    l.vocab.forEach((g, gi) => g.items.forEach((it, ii) => { const c = { id: `L${l.n}v${gi}.${ii}`, en: it.en, cz: it.cz, kind: 'word', lesson: l.n, topic: g.topic }; CARDS[c.id] = c; l.words.push(c); }));
    l.storyWords.forEach((g, gi) => g.items.forEach((it, ii) => { const c = { id: `L${l.n}s${gi}.${ii}`, en: it.en, cz: it.cz, kind: 'word', lesson: l.n, topic: 'Words from the story' }; CARDS[c.id] = c; l.sw.push(c); }));
    l.phrases.forEach((p, i) => { const c = { id: `L${l.n}p${i}`, en: p.en, cz: p.cz, kind: 'phrase', lesson: l.n, topic: 'Useful phrases' }; CARDS[c.id] = c; l.phrs.push(c); });
  });
  const unitOf = (n) => C.units.find((u) => n >= u.from && n <= u.to);

  function pools(l) {
    if (l.custom) return l.custom;
    if (!l.story) {
      const u = unitOf(l.n);
      const unitWords = C.lessons.filter((x) => x.n >= u.from && x.n <= u.to).flatMap((x) => [...x.words, ...x.sw]);
      return { words: l.words, phrases: l.phrs, extra: unitWords };
    }
    const prev = [1, 2, 3, 4].map((k) => L[l.n - k]).filter(Boolean);
    const words = [...l.sw, ...prev.flatMap((x) => x.words)];
    return { words, phrases: prev.flatMap((x) => x.phrs), extra: words };
  }

  /* ================= activities ================= */
  const ACTS = {
    warmup: { icon: '🔁', name: 'Warm-up', desc: 'Grammar from Holiday English' },
    cards: { icon: '📖', name: 'Words & phrases', desc: 'Word list and flashcards' },
    storywords: { icon: '🗂️', name: 'Words from the story', desc: 'New words: list and flashcards' },
    memory: { icon: '🃏', name: 'Memory', desc: 'Find the English–Czech pairs' },
    rush: { icon: '⚡', name: 'Word rush', desc: '60 seconds. How many can you get?' },
    pop: { icon: '🎈', name: 'Pop the word', desc: 'Pop the right balloon before it flies away' },
    listen: { icon: '🎧', name: 'Listen & choose', desc: 'Hear it, pick the meaning' },
    scramble: { icon: '🔤', name: 'Unscramble', desc: 'Put the letters in order' },
    build: { icon: '🧩', name: 'Build the sentence', desc: 'Put the words in the right order' },
    dictation: { icon: '✍️', name: 'Dictation', desc: 'Listen and write the sentence' },
    gaps: { icon: '📝', name: 'Fill in the gaps', desc: 'The exercise from the course' },
    speak: { icon: '🎤', name: 'Speak!', desc: 'Say the phrases out loud' },
    story: { icon: '📚', name: 'Read the story', desc: 'Read and listen. Tap words for help' },
    tf: { icon: '✅', name: 'True or false?', desc: 'Did you understand the story?' },
  };
  const REGULAR = ['cards', 'memory', 'rush', 'pop', 'listen', 'scramble', 'build', 'dictation', 'gaps', 'speak'];
  const STORY = ['story', 'tf', 'storywords', 'gaps', 'memory', 'rush', 'pop', 'build', 'speak'];
  const actsOf = (l) => [...(WARM[l.n] ? ['warmup'] : []), ...(l.story ? STORY : REGULAR)];
  const actName = (l, a) => (a === 'warmup' && WARM[l.n] ? WARM[l.n].title :l.story && a === 'gaps' ? 'Revision: fill in the gaps' : l.story && ['memory', 'rush', 'pop', 'build', 'speak'].includes(a) ? `${ACTS[a].name} (unit review)` : ACTS[a].name);
  const starOf = (n, a) => S.stars[`${n}:${a}`] || 0;
  function setStars(l, a, n) { if (l.custom) return; const k = `${l.n}:${a}`; if ((S.stars[k] || 0) < n) S.stars[k] = n; practised(); }
  const lessonStars = (l) => actsOf(l).reduce((s, a) => s + starOf(l.n, a), 0);
  const lessonMax = (l) => actsOf(l).length * 3;
  const totalStars = () => C.lessons.reduce((s, l) => s + lessonStars(l), 0);

  /* ================= spaced repetition (Leitner boxes) ================= */
  // box 0 = still learning (due now); boxes 1..5 come back after 1, 3, 7, 14, 30 days.
  const IV = [0, 1, 3, 7, 14, 30];
  function mark(id, known) {
    if (!CARDS[id]) return;
    const t = today();
    const c = S.cards[id] || { b: 0, r: 0, w: 0 };
    if (known) { c.b = Math.min((c.b || 0) + 1, 5); c.r++; c.due = t + IV[c.b]; } else { c.b = 0; c.w++; c.due = t; }
    c.seen = t; S.cards[id] = c; practised();
  }
  function status(id) { const c = S.cards[id]; if (!c) return 'new'; if (c.b === 0) return 'learning'; if (c.b >= 3) return 'known'; return 'review'; }
  const dueIds = () => { const t = today(); return Object.keys(S.cards).filter((id) => CARDS[id] && S.cards[id].due <= t); };
  const learningIds = () => Object.keys(S.cards).filter((id) => CARDS[id] && S.cards[id].b === 0);
  const STATUS_LABEL = { new: 'New', learning: 'Still learning', review: 'Getting there', known: 'Known' };

  /* ================= audio ================= */
  let voices = [];
  const hasTTS = 'speechSynthesis' in window;
  if (hasTTS) { const lv = () => { voices = speechSynthesis.getVoices(); }; lv(); speechSynthesis.addEventListener?.('voiceschanged', lv); }
  function pickVoice() {
    const acc = S.settings.accent;
    const en = voices.filter((v) => v.lang && v.lang.replace('_', '-').toLowerCase().startsWith(acc.toLowerCase()));
    return en.find((v) => /natural|online|google/i.test(v.name)) || en[0] || voices.find((v) => /^en/i.test(v.lang));
  }
  const speakable = (t) => t.replace(/\.\.\./g, ' ').replace(/\s*\(([-_/.@])\)/g, '').replace(/\bsb\b/g, 'somebody').replace(/\bsth\b/g, 'something').replace(/ \/ /g, ', ');
  function say(text, slow = false, onend) {
    if (!hasTTS) { onend && onend(); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(speakable(text));
    const v = pickVoice(); if (v) u.voice = v;
    u.lang = S.settings.accent; u.rate = (slow ? 0.62 : 0.95) * S.settings.rate;
    if (onend) { u.onend = onend; u.onerror = onend; }
    speechSynthesis.speak(u);
  }
  const sayBtns = (text, slow = true) => `<button class="say" data-say="${esc(text)}" title="Listen" aria-label="Listen">🔊</button>${slow ? `<button class="say slow" data-say="${esc(text)}" data-slow="1" title="Listen slowly" aria-label="Listen slowly">🐢</button>` : ''}`;
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-say]'); if (b) { e.stopPropagation(); say(b.dataset.say, !!b.dataset.slow); } }, true);

  let ac;
  function tone(freqs, dur = 0.11, type = 'sine') {
    if (!S.settings.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      let t = ac.currentTime;
      freqs.forEach((f) => {
        const o = ac.createOscillator(); const g = ac.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02); t += dur * 0.85;
      });
    } catch (e) { /* no audio */ }
  }
  const sndGood = () => tone([660, 990]);
  const sndBad = () => tone([200, 150], 0.15, 'triangle');
  const sndWin = () => tone([523, 659, 784, 1047], 0.13);
  const sndPop = () => tone([880], 0.06, 'square');

  function confetti() {
    const cols = ['#1f6feb', '#f5b81c', '#1f9d63', '#e0484e', '#7a5af8'];
    for (let i = 0; i < 46; i++) {
      const s = document.createElement('span'); s.className = 'confetti';
      s.style.left = Math.random() * 100 + 'vw'; s.style.background = cols[i % cols.length];
      s.style.animationDuration = 1.6 + Math.random() * 1.6 + 's'; s.style.animationDelay = Math.random() * 0.4 + 's';
      document.body.appendChild(s); setTimeout(() => s.remove(), 3800);
    }
  }

  /* ================= answer checking ================= */
  const norm = (s) => String(s).toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').replace(/^[\s"'.,!?;:]+|[\s"'.,!?;:]+$/g, '').trim();
  const expand = (s) => s.replace(/\bwon't\b/g, 'will not').replace(/\bcan't\b/g, 'can not').replace(/\bcannot\b/g, 'can not').replace(/\bshan't\b/g, 'shall not')
    .replace(/n't\b/g, ' not').replace(/'ll\b/g, ' will').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/\s+/g, ' ');
  const variants = (s) => { const e = expand(norm(s)); return /'d\b/.test(e) ? [e.replace(/'d\b/g, ' would'), e.replace(/'d\b/g, ' had')] : [e]; };
  const same = (a, b) => { const va = variants(a); const vb = variants(b); return va.some((x) => vb.includes(x)); };
  function lev(a, b) {
    const m = a.length; const n = b.length; if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[n];
  }
  // Possible correct answers for a vocabulary item: "find, found" → find / found; "hyphen (-)" → hyphen; "Welcome to..." → welcome to
  function accepted(en) {
    const base = en.replace(/\s*\([^)]*\)/g, '').replace(/\.\.\./g, '').trim();
    const out = [base];
    if (/[,/]/.test(base) && !/[.?!]$/.test(base)) base.split(/\s*[,/]\s*/).forEach((p) => p && out.push(p));
    return out;
  }
  function checkTyped(input, en) {
    const opts = accepted(en);
    if (opts.some((o) => same(input, o))) return 'ok';
    const n = expand(norm(input));
    if (opts.some((o) => { const t = expand(norm(o)); return t.length >= 5 && lev(n, t) <= 1; })) return 'typo';
    return 'no';
  }
  const words = (s) => expand(norm(s)).replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);

  function lcsMatch(a, b) { // returns boolean array for a: is a[i] part of the LCS with b
    const m = a.length; const n = b.length; const d = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) d[i][j] = a[i] === b[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
    const hit = new Array(m).fill(false); let i = 0; let j = 0;
    while (i < m && j < n) { if (a[i] === b[j]) { hit[i] = true; i++; j++; } else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++; }
    return hit;
  }
  const similarity = (target, said) => { const a = words(target); const hit = lcsMatch(a, words(said)); return a.length ? hit.filter(Boolean).length / a.length : 0; };

  function choices(target, pool, extra, field, n = 4) {
    const seen = new Set([norm(target[field])]); const out = [target];
    const add = (list) => { for (const c of shuffle(list)) { if (out.length >= n) return; const k = norm(c[field]); if (seen.has(k) || c.id === target.id) continue; seen.add(k); out.push(c); } };
    add(pool.filter((c) => c.kind === target.kind)); add(extra || []); add(pool);
    return shuffle(out);
  }

  /* ================= popover ================= */
  function showPop(anchor, html) {
    popEl.innerHTML = html; popEl.hidden = false;
    const r = anchor.getBoundingClientRect(); const pw = popEl.offsetWidth; const ph = popEl.offsetHeight;
    let x = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 8);
    let y = r.bottom + 8; if (y + ph > window.innerHeight - 8) y = r.top - ph - 8;
    popEl.style.left = x + 'px'; popEl.style.top = y + 'px';
  }
  function hidePop() { popEl.hidden = true; }
  document.addEventListener('click', (e) => { if (!popEl.hidden && !popEl.contains(e.target) && !e.target.closest('.term')) hidePop(); });
  window.addEventListener('scroll', hidePop, { passive: true });

  /* ================= router ================= */
  function route() {
    teardown();
    const p = location.hash.replace(/^#\/?/, '').split('/');
    window.scrollTo(0, 0);
    if (p[0] === 'lesson' && L[p[1]]) { const l = L[p[1]]; S.last = l.n; save(); return p[2] ? play(l, p[2]) : renderLesson(l); }
    if (p[0] === 'review') return p[1] === 'game' && p[2] ? play(reviewLesson(), p[2]) : p[1] === 'cards' ? reviewCards(p[2]) : renderReview();
    if (p[0] === 'words') return renderWords();
    if (p[0] === 'settings') return renderSettings();
    if (p[0] === 'people') return renderPeople();
    if (p[0] === 'about') return renderAbout();
    renderHome();
  }
  window.addEventListener('hashchange', route);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  /* ================= home ================= */
  const TIPS = [
    'Connection over perfection.', 'Ready for your next meeting?', 'Five minutes a day beats one hour a week.',
    'Mistakes are welcome here. They go into your review cards.', "Don't forget your calendar. Jane won't always save you!",
    'Small talk first, business second.', 'Could you tell me what your goal is today?',
  ];
  function nextLesson() {
    const cur = L[S.last] || L[1];
    if (lessonStars(cur) < lessonMax(cur)) return cur;
    return C.lessons.find((l) => l.n > cur.n && lessonStars(l) < lessonMax(l)) || C.lessons.find((l) => lessonStars(l) < lessonMax(l)) || cur;
  }
  function renderHome() {
    const due = dueIds().length; const learning = learningIds().length; const nl = nextLesson();
    const known = Object.keys(S.cards).filter((id) => CARDS[id] && status(id) === 'known').length;
    const offs = [0, 62, 92, 62, 0, -62, -92, -62];
    let k = 0;
    const units = C.units.map((u, ui) => {
      const ls = C.lessons.filter((l) => l.n >= u.from && l.n <= u.to);
      const us = ls.reduce((s, l) => s + lessonStars(l), 0); const um = ls.reduce((s, l) => s + lessonMax(l), 0);
      return `<div class="unit-head" style="--u:${UNIT_COLORS[ui]}"><div><div class="un">Unit ${u.n} · ${esc(u.level)}</div><h3>${esc(u.title)}</h3></div><span class="pill lvl">⭐ ${us}/${um}</span></div>
      <div class="path" style="--u:${UNIT_COLORS[ui]}">${ls.map((l) => {
        const off = offs[k++ % offs.length]; const pct = Math.round((lessonStars(l) / lessonMax(l)) * 100);
        const here = l.n === nl.n ? `<span class="here"><img src="img/icon-192.png" alt=""></span>` : '';
        return `<a class="node ${l.story ? 'story' : ''} ${off > 0 ? 'left' : ''}" href="#/lesson/${l.n}" id="node-${l.n}" style="--x:${off}px;--p:${pct}">
          <span class="ring"><span class="bubble">${l.story ? '📖' : EMOJI[l.n] || '💼'}</span></span><span class="num">${l.n}</span>${here}
          <span class="nlabel">${l.story ? `Story ${l.storyNo}: ` : ''}${esc(l.title)}</span><span class="nstars">⭐ ${lessonStars(l)}/${lessonMax(l)}</span></a>`;
      }).join('')}</div>`;
    }).join('');
    app.innerHTML = `
      <header class="top">
        <a class="brand" href="#/about"><span class="logo-tile"><img src="img/icon-192.png" alt="Business English logo"></span><div><h1>Business English</h1><p>B1 → B2+</p></div></a>
        <span class="spacer"></span>
        <div class="top-stats"><span class="pill" title="Days in a row">🔥 ${streak()}</span><span class="pill" title="Stars">⭐ ${totalStars()}</span><a class="icon-btn" href="#/settings" aria-label="Settings">⚙️</a></div>
      </header>
      <section class="hero">
        <div><span class="bubble-say">💬 ${esc(TIPS[Math.floor(Math.random() * TIPS.length)])}</span>
          <h2>Lesson ${nl.n}: ${esc(nl.title)}</h2><p>${esc(nl.story ? 'Story lesson · ' + nl.subtitle : nl.subtitle)}</p>
          <a class="btn yellow" href="#/lesson/${nl.n}">${lessonStars(nl) ? 'Continue' : 'Start'} ▶</a></div>
        <img src="img/logo.png" alt="">
      </section>
      <section class="quick">
        <a class="qcard ${due ? 'hot' : ''}" href="#/review"><span class="qi">${SKILLY('big')}</span><b>${due}</b><span>cards to review</span></a>
        <a class="qcard" href="#/words"><span class="qi">📚</span><b>${known}</b><span>words known · ${learning} learning</span></a>
        <a class="qcard" href="#/people"><span class="qi">👥</span><b>${C.people.length}</b><span>Meet Tarzan & co.</span></a>
      </section>
      ${units}
      <p class="footer">SKILLS · Business English · Connection over perfection</p>`;
  }

  /* ================= lesson page ================= */
  function grammarHtml(l) {
    return l.grammar.map((g) => {
      if (typeof g === 'object' && g.table) {
        const [head, ...rows] = g.table;
        return `<div class="tblwrap"><table><thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      }
      if (g.includes('→')) return `<p class="gp ex">${esc(g)}</p>`;
      const m = g.match(/^(.{3,70}?[:.])\s(.+)$/);
      return m ? `<p class="gp"><b>${esc(m[1])}</b> ${esc(m[2])}</p>` : `<p class="gp">${esc(g)}</p>`;
    }).join('');
  }
  function renderLesson(l) {
    const u = unitOf(l.n);
    const prev = L[l.n - 1]; const next = L[l.n + 1];
    const acts = actsOf(l).map((a) => {
      const s = starOf(l.n, a);
      return `<a class="act" href="#/lesson/${l.n}/${a}"><span class="ai">${ACTS[a].icon}</span><span class="at"><b>${esc(actName(l, a))}</b><span>${s ? '' : 'Not played yet · '}${esc(a === 'warmup' ? WARM[l.n].desc : ACTS[a].desc)}</span></span>${starsHtml(s)}</a>`;
    }).join('');
    app.innerHTML = `
      <div class="pagebar"><a class="icon-btn" href="#/" aria-label="Back to lessons">←</a><span class="spacer"></span><span class="pill">⭐ ${lessonStars(l)}/${lessonMax(l)}</span></div>
      <div class="row"><span class="tag">Lesson ${l.n}</span><span class="tag soft">Unit ${u.n} · ${esc(u.title)}</span><span class="tag gold">${esc(l.level)}</span></div>
      <div class="lesson-title"><h2>${l.story ? '📖' : EMOJI[l.n] || ''} ${l.story ? `Story ${l.storyNo}: ` : ''}${esc(l.title)}</h2><p class="muted">${esc(l.story ? (l.map.situation ? l.map.situation + ' · ' : '') + l.subtitle : l.subtitle)}</p></div>
      ${l.story ? '' : `<details class="card gram" style="margin-top:14px" ${starOf(l.n, 'cards') ? '' : 'open'}><summary>💡 Grammar: ${esc(l.map.grammar || 'in the phrases')}</summary>${grammarHtml(l)}${l.map.builds ? `<p class="small muted" style="margin:10px 0 0">Builds on: ${esc(l.map.builds)}</p>` : ''}</details>`}
      <div class="sec-title">Activities</div>
      <div class="acts">${acts}</div>
      <div class="lnav">${prev ? `<a class="btn ghost" href="#/lesson/${prev.n}">← Lesson ${prev.n}</a>` : ''}${next ? `<a class="btn ghost" href="#/lesson/${next.n}">Lesson ${next.n} →</a>` : ''}</div>`;
  }

  /* ================= game shell + results ================= */
  function shell(l, act, sub) {
    const back = l.custom ? '#/review' : `#/lesson/${l.n}`;
    app.innerHTML = `<div class="game"><div class="gbar"><a class="icon-btn" href="${back}" aria-label="Close">✕</a><div class="progress"><div class="fill"></div></div><div class="gscore"></div></div>
      <div class="ghead"><h2>${ACTS[act] ? ACTS[act].icon : ''} ${esc(l.custom ? ACTS[act].name : actName(l, act))}</h2><p class="muted small">${esc(sub || (l.custom ? l.title : `Lesson ${l.n} · ${l.title}`))}</p></div><div class="gbody"></div></div>`;
    const body = $('.gbody', app);
    return {
      body, back,
      progress: (f) => { $('.fill', app).style.width = Math.min(100, f * 100) + '%'; },
      score: (t) => { $('.gscore', app).innerHTML = t; },
    };
  }
  function result(sh, l, act, ratio, line, missed = []) {
    const stars = starsFor(ratio);
    setStars(l, act, stars);
    sh.progress(1);
    if (stars) sndWin(); else sndBad();
    if (stars === 3) confetti();
    const acts = l.custom ? [] : actsOf(l); const nextAct = acts[acts.indexOf(act) + 1];
    const head = ['Keep practising!', 'Good start!', 'Well done!', 'Excellent!'][stars];
    const uniq = [...new Map(missed.filter(Boolean).map((c) => [c.id, c])).values()];
    sh.body.innerHTML = `<div class="result"><div class="rstars">${[1, 2, 3].map((i) => `<span class="${i <= stars ? 'on' : ''}">★</span>`).join('')}</div>
      <h3>${head}</h3><div class="muted">${line}</div>
      ${uniq.length ? `<div class="missed card"><b>Added to your review cards</b><p class="small muted" style="margin:2px 0 8px">You'll see these again in ${SKILLY()} Review.</p>${uniq.map((c) => `<div class="witem"><div class="wt"><b>${esc(c.en)}</b><span>${esc(c.cz)}</span></div>${sayBtns(c.en, false)}</div>`).join('')}</div>` : ''}
      <div class="row"><button class="btn ghost" data-again>↻ Play again</button>${nextAct ? `<a class="btn primary" href="#/lesson/${l.n}/${nextAct}">Next: ${esc(ACTS[nextAct].name)} →</a>` : `<a class="btn primary" href="${sh.back}">Done</a>`}</div></div>`;
    $('[data-again]', sh.body).onclick = () => route();
  }
  function feedback(el, ok, title, extra = '') {
    el.className = 'feedback show ' + (ok ? 'ok' : 'no');
    el.innerHTML = `${title}${extra ? `<span class="fx">${extra}</span>` : ''}`;
  }
  const tooFew = (sh, what) => { sh.body.innerHTML = `<div class="card center"><p>There aren't enough ${what} here for this game yet.</p><a class="btn primary" href="${sh.back}">Back</a></div>`; };

  function play(l, act) {
    if (!ACTS[act]) return go(`#/lesson/${l.n}`);
    const P = pools(l);
    const fn = { warmup: actWarmup, cards: actCards, storywords: actCards, memory: actMemory, rush: actRush, pop: actPop, listen: actListen, scramble: actScramble, build: actBuild, dictation: actDictation, gaps: actGaps, speak: actSpeak, story: actStory, tf: actTF }[act];
    fn(l, act, P);
  }

  /* ================= warm-up: grammar revision ================= */
  function actWarmup(l, act) {
    const W = WARM[l.n];
    const sh = shell(l, act, W.desc);
    sh.score('');
    sh.body.innerHTML = `<div class="card gram">${W.notes.map((n) => `<p class="gp"><b>${esc(n.head)}</b> ${esc(n.text)}</p>${n.ex.map((e) => `<p class="gp ex">${esc(e)}</p>`).join('')}`).join('')}</div>
      <button class="btn primary wide" data-go>Start the ${W.questions.length} questions</button>`;
    $('[data-go]', sh.body).onclick = () => quiz();
    function quiz() {
      const qs = W.questions; let qi = 0; let right = 0;
      const show = () => {
        if (qi >= qs.length) return result(sh, l, act, right / qs.length, `${right} of ${qs.length} correct.`);
        const q = qs[qi]; const ans = q.options[0];
        sh.progress(qi / qs.length); sh.score(`${qi + 1}/${qs.length}`);
        const listen = q.type === 'listen';
        sh.body.innerHTML = `${listen ? `<div class="row center" style="margin:6px 0 10px"><button class="btn primary" data-p style="min-width:150px;font-size:22px">🔊 Play</button><button class="btn ghost" data-s>🐢 Slowly</button></div>${hasTTS ? '' : `<p class="center">${esc(q.say)}</p>`}` : ''}
          <p class="prompt" style="font-size:22px">${esc(q.q).replace('___', '<span style="color:var(--blue)">___</span>')}</p>
          <div class="opts" style="margin-top:14px">${shuffle(q.options).map((o) => `<button class="opt" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div><div class="feedback"></div>`;
        if (listen) { $('[data-p]', sh.body).onclick = () => say(q.say); $('[data-s]', sh.body).onclick = () => say(q.say, true); later(() => say(q.say), 300); }
        let busy = false;
        $$('.opt', sh.body).forEach((b) => (b.onclick = () => {
          if (busy) return; busy = true;
          const ok = b.dataset.o === ans;
          b.classList.add(ok ? 'right' : 'wrong'); $$('.opt', sh.body).find((x) => x.dataset.o === ans).classList.add('right');
          if (ok) { right++; sndGood(); } else sndBad();
          const full = listen ? q.say : q.q.includes('___') ? q.q.replace('___', ans) : '';
          if (full && !listen) say(full);
          feedback($('.feedback', sh.body), ok, ok ? 'Correct!' : `The answer is: ${esc(ans)}`, [q.explain, listen ? `“${q.say}”` : ''].filter(Boolean).map(esc).join('<br>'));
          later(() => { qi++; show(); }, ok ? 1400 : 2800);
        }));
      };
      show();
    }
  }

  /* ================= words & flashcards ================= */
  function actCards(l, act, P) {
    const list = act === 'storywords' || l.story ? l.sw : [...l.words, ...l.phrs];
    let tab = 'list'; let filter = 'all';
    const sh = shell(l, act);
    function draw() {
      const shown = list.filter((c) => filter === 'all' || (filter === 'words' ? c.kind === 'word' : filter === 'phrases' ? c.kind === 'phrase' : status(c.id) !== 'known'));
      sh.progress(list.filter((c) => status(c.id) === 'known' || status(c.id) === 'review').length / list.length);
      sh.score(`📚 ${list.length}`);
      let topic = null;
      sh.body.innerHTML = `<div class="tabs"><button data-t="list" class="${tab === 'list' ? 'on' : ''}">📖 List</button><button data-t="cards" class="${tab === 'cards' ? 'on' : ''}">🃏 Flashcards</button></div>
        <div class="chips">${['all', 'words', 'phrases', 'todo'].filter((f) => act === 'cards' || f !== 'phrases').map((f) => `<button class="chip ${filter === f ? 'on' : ''}" data-f="${f}">${{ all: 'All', words: 'Words', phrases: 'Phrases', todo: "Not known yet" }[f]} (${list.filter((c) => f === 'all' || (f === 'words' ? c.kind === 'word' : f === 'phrases' ? c.kind === 'phrase' : status(c.id) !== 'known')).length})</button>`).join('')}</div>
        ${tab === 'list' ? `<div class="legend"><span><i class="dot"></i>new</span><span><i class="dot learning"></i>still learning</span><span><i class="dot review"></i>getting there</span><span><i class="dot known"></i>known</span></div>
          ${shown.map((c) => { const t = c.topic !== topic ? `<div class="wl-topic">${esc((topic = c.topic))}</div>` : ''; return `${t}<div class="witem"><i class="dot ${status(c.id)}" title="${STATUS_LABEL[status(c.id)]}"></i><div class="wt"><b>${esc(c.en)}</b><span>${esc(c.cz)}</span></div>${sayBtns(c.en)}</div>`; }).join('') || '<p class="muted center">Nothing here. Well done!</p>'}
          <button class="btn primary wide" data-start style="margin-top:12px">🃏 Practise these ${shown.length} as flashcards</button>`
          : `<div class="card center"><p style="margin-top:0"><b>${shown.length} cards</b> · ${directionLabel()}</p><p class="small muted">Turn each card and be honest: <b>I know it</b> or <b>Still learning</b>. The ones you don't know come back until you know them, and again in ${SKILLY()} Review on the next days.</p><button class="btn primary wide" data-start ${shown.length ? '' : 'disabled'}>Start</button></div>`}`;
      $$('[data-t]', sh.body).forEach((b) => (b.onclick = () => { tab = b.dataset.t; draw(); }));
      $$('[data-f]', sh.body).forEach((b) => (b.onclick = () => { filter = b.dataset.f; draw(); }));
      const st = $('[data-start]', sh.body);
      if (st) st.onclick = () => flashcards(sh, shown, (ratio, allKnown) => setStars(l, act, allKnown ? 3 : starsFor(ratio)), () => draw());
    }
    draw();
  }
  const directionLabel = () => ({ en: 'English → Czech', cz: 'Czech → English', mix: 'Mixed directions' }[S.settings.dir]);

  function flashcards(sh, items, onScore, onExit, opts = {}) {
    let queue = shuffle(items); let i = 0; let known = 0; let unknown = []; let pass = 1; let firstRatio = null;
    const total = items.length;
    function show() {
      if (i >= queue.length) return end();
      const c = queue[i];
      const d = S.settings.dir === 'mix' ? (Math.random() < 0.5 ? 'en' : 'cz') : S.settings.dir;
      const front = d === 'en' ? c.en : c.cz; const back = d === 'en' ? c.cz : c.en;
      sh.progress(i / queue.length); sh.score(`${i + 1}/${queue.length}`);
      const long = (t) => (t.length > 34 ? 'long' : '');
      sh.body.innerHTML = `${pass > 1 ? `<p class="center small muted" style="margin-top:0">🔁 Repeat round ${pass - 1}: cards you didn't know yet</p>` : ''}
        <div class="fc" tabindex="0" role="button" aria-label="Turn the card"><div class="fc-in">
          <div class="fc-face"><span class="fc-tag">${esc(opts.showLesson ? `Lesson ${c.lesson} · ${c.topic}` : c.topic)}</span><i class="dot ${status(c.id)} fc-status"></i><div class="fc-text ${long(front)}">${esc(front)}</div>${d === 'en' ? `<div class="row center">${sayBtns(c.en)}</div>` : ''}<span class="fc-hint">Tap to turn</span></div>
          <div class="fc-face fc-back"><div class="fc-text ${long(back)}">${esc(back)}</div><div class="fc-sub">${esc(front)}</div><div class="row center">${sayBtns(c.en)}</div></div>
        </div></div>
        <div class="fc-actions wait"><button class="btn bad" data-k="0">✗ Still learning</button><button class="btn good" data-k="1">✓ I know it</button></div>
        <p class="muted small center">Space: turn · ←: still learning · →: I know it</p>`;
      const fc = $('.fc', sh.body);
      let flipped = false;
      const flip = () => { flipped = !flipped; fc.classList.toggle('flipped', flipped); $('.fc-actions', sh.body).classList.remove('wait'); if (flipped && d === 'cz' && S.settings.autoplay) say(c.en); };
      fc.onclick = flip;
      if (d === 'en' && S.settings.autoplay) later(() => say(c.en), 250);
      $$('[data-k]', sh.body).forEach((b) => (b.onclick = () => answer(b.dataset.k === '1')));
      keyHandler = (e) => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
        else if (e.key === 'ArrowRight' && !$('.fc-actions', sh.body).classList.contains('wait')) answer(true);
        else if (e.key === 'ArrowLeft' && !$('.fc-actions', sh.body).classList.contains('wait')) answer(false);
      };
      function answer(k) { mark(c.id, k); if (k) { known++; sndGood(); } else { unknown.push(c); } i++; show(); }
    }
    let keyHandler = null;
    onKey((e) => keyHandler && keyHandler(e));
    function end() {
      keyHandler = null;
      if (firstRatio === null) firstRatio = known / total;
      const allKnown = unknown.length === 0;
      onScore && onScore(firstRatio, allKnown);
      sh.progress(1); sh.score('');
      if (allKnown) {
        sndWin(); confetti();
        sh.body.innerHTML = `<div class="result"><div class="rstars"><span class="on">★</span><span class="on">★</span><span class="on">★</span></div><h3>You know all ${plural(total, 'card')}!</h3>
          <p class="muted">${pass > 1 ? `It took ${plural(pass, 'round')}. That's how memory works!` : 'Perfect first time.'} They will come back in ${SKILLY()} Review in a few days to make them stick.</p>
          <div class="row"><button class="btn ghost" data-x>Back to the list</button><a class="btn primary" href="${sh.back}">Done</a></div></div>`;
      } else {
        sndGood();
        sh.body.innerHTML = `<div class="result"><h3>${pass === 1 ? `You know ${known} of ${total}` : `${known} more learned!`}</h3>
          <p class="muted">${plural(unknown.length, 'card')} to repeat. They are saved, so they will also come back in ${SKILLY()} Review.</p>
          <div class="missed card">${unknown.map((c) => `<div class="witem"><i class="dot learning"></i><div class="wt"><b>${esc(c.en)}</b><span>${esc(c.cz)}</span></div>${sayBtns(c.en, false)}</div>`).join('')}</div>
          <div class="row"><button class="btn ghost" data-x>Stop for now</button><button class="btn primary" data-rep>🔁 Repeat the ${plural(unknown.length, 'card')} I don't know yet</button></div></div>`;
        $('[data-rep]', sh.body).onclick = () => { queue = shuffle(unknown); unknown = []; known = 0; i = 0; pass++; show(); };
      }
      const x = $('[data-x]', sh.body); if (x) x.onclick = () => (onExit ? onExit() : go(sh.back));
    }
    show();
  }

  /* ================= memory ================= */
  function actMemory(l, act, P) {
    const sh = shell(l, act, 'Turn two cards. Find the English word and its Czech meaning.');
    const pool = P.words.filter((c) => c.en.length <= 26 && c.cz.length <= 30);
    if (pool.length < 4) return tooFew(sh, 'words');
    const picks = sample(pool, Math.min(6, pool.length));
    const tiles = shuffle(picks.flatMap((c) => [{ c, side: 'en', t: c.en }, { c, side: 'cz', t: c.cz }]));
    let open = []; let found = 0; let misses = 0; let lock = false;
    sh.score(`❌ 0`);
    sh.body.innerHTML = `<div class="mem">${tiles.map((t, i) => `<button class="tile ${t.side}" data-i="${i}">${esc(t.t)}</button>`).join('')}</div>`;
    $$('.tile', sh.body).forEach((b) => (b.onclick = () => {
      const t = tiles[b.dataset.i];
      if (lock || b.classList.contains('open') || b.classList.contains('done')) return;
      b.classList.add('open'); if (t.side === 'en') say(t.c.en);
      open.push([b, t]);
      if (open.length < 2) return;
      const [[b1, t1], [b2, t2]] = open; open = [];
      if (t1.c.id === t2.c.id) {
        b1.classList.add('done'); b2.classList.add('done'); found++; sndGood();
        sh.progress(found / picks.length);
        if (found === picks.length) later(() => result(sh, l, act, misses <= 3 ? 1 : misses <= 7 ? 0.75 : 0.5, `All pairs found with ${plural(misses, 'miss')}.`), 600);
      } else {
        misses++; sh.score(`❌ ${misses}`); lock = true; b1.classList.add('miss'); b2.classList.add('miss');
        later(() => { [b1, b2].forEach((x) => x.classList.remove('open', 'miss')); lock = false; }, 950);
      }
    }));
  }

  /* ================= word rush ================= */
  function actRush(l, act, P) {
    const sh = shell(l, act, 'Pick the English for the Czech. You have 60 seconds!');
    const pool = P.words.length >= 6 ? P.words : [...P.words, ...P.phrases];
    if (pool.length < 4) return tooFew(sh, 'words');
    let score = 0; let left = 60; let bag = []; let missed = []; let busy = false; let started = false;
    sh.body.innerHTML = `<div class="card center"><p style="font-size:42px;margin:0">⚡</p><p>Czech word → choose the English. Wrong answers go into your review cards.</p><button class="btn primary wide" data-go>Start</button></div>`;
    $('[data-go]', sh.body).onclick = start;
    function start() {
      started = true;
      const tick = setInterval(() => { left--; sh.progress((60 - left) / 60); sh.score(`⏱ ${left}s · ${score}`); if (left <= 0) { clearInterval(tick); stop(); } }, 1000);
      onCleanup(() => clearInterval(tick));
      sh.score(`⏱ 60s · 0`); next();
    }
    function next() {
      if (left <= 0) return;
      if (!bag.length) bag = shuffle(pool);
      const c = bag.pop(); const opts = choices(c, pool, P.extra, 'en'); busy = false;
      sh.body.innerHTML = `<p class="prompt">${esc(c.cz)}</p><p class="prompt-sub">${esc(c.topic)}</p><div class="opts">${opts.map((o) => `<button class="opt" data-id="${o.id}">${esc(o.en)}</button>`).join('')}</div>`;
      $$('.opt', sh.body).forEach((b) => (b.onclick = () => {
        if (busy) return; busy = true;
        if (b.dataset.id === c.id) { b.classList.add('right'); score++; sndGood(); sh.score(`⏱ ${left}s · ${score}`); later(next, 280); }
        else { b.classList.add('wrong', 'shake'); $(`.opt[data-id="${c.id}"]`, sh.body).classList.add('right'); sndBad(); mark(c.id, false); missed.push(c); later(next, 1100); }
      }));
    }
    function stop() {
      if (!started) return;
      result(sh, l, act, score >= 15 ? 1 : score >= 10 ? 0.75 : score >= 1 ? 0.5 : 0, `You got <b>${score}</b> in 60 seconds. ${score >= 15 ? '' : 'Get 15 for three stars.'}`, missed);
    }
  }

  /* ================= pop the word ================= */
  function actPop(l, act, P) {
    const sh = shell(l, act, 'Pop the balloon with the English for the Czech word. Catch 10!');
    const pool = P.words.filter((c) => c.en.length <= 24);
    if (pool.length < 4) return tooFew(sh, 'words');
    const GOAL = 10; let lives = 3; let score = 0; let round = 0; const missed = []; let bag = [];
    const hearts = () => '❤️'.repeat(lives) + '🤍'.repeat(3 - lives);
    sh.body.innerHTML = `<p class="prompt" id="pp">Ready?</p><p class="prompt-sub" id="ps">Balloons fly up. Tap the right one before it's gone.</p><div class="pop-area" id="pa"><div style="display:grid;place-items:center;height:100%"><button class="btn primary" data-go>Start</button></div></div>`;
    const area = $('#pa', sh.body);
    $('[data-go]', sh.body).onclick = () => { area.innerHTML = ''; sh.score(`<span class="lives">${hearts()}</span>`); wave(); };
    function wave() {
      if (score >= GOAL || lives <= 0) return end();
      if (!bag.length) bag = shuffle(pool);
      const c = bag.pop(); round++;
      $('#pp', sh.body).textContent = c.cz; $('#ps', sh.body).textContent = `${score}/${GOAL} caught`;
      const opts = choices(c, pool, P.extra, 'en', 4);
      const lanes = shuffle([1, 26, 51, 76]);
      const dur = Math.max(4.2, 7.5 - round * 0.25);
      area.innerHTML = ''; let done = false;
      opts.forEach((o, i) => {
        const b = document.createElement('button'); b.className = 'pbub'; b.textContent = o.en;
        b.style.left = `${lanes[i]}%`; b.style.animationDuration = dur + 's'; b.style.animationDelay = (i * 0.35 + Math.random() * 0.4) + 's';
        b.onclick = () => {
          if (done || b.classList.contains('burst')) return;
          if (o.id === c.id) { done = true; sndPop(); sndGood(); b.classList.add('burst'); score++; sh.progress(score / GOAL); say(c.en); later(wave, 650); }
          else { sndBad(); b.classList.add('bad', 'burst'); loseLife(c); }
        };
        if (o.id === c.id) b.addEventListener('animationend', (e) => { if (e.animationName === 'rise' && !done) { done = true; loseLife(c, true); } });
        area.appendChild(b);
      });
      function loseLife(t, escaped) {
        lives--; mark(t.id, false); missed.push(t); sh.score(`<span class="lives">${hearts()}</span>`);
        if (escaped || lives <= 0) {
          done = true; area.innerHTML = `<div style="display:grid;place-items:center;height:100%;text-align:center;padding:16px"><div><p class="muted" style="margin:0">${escaped ? 'It flew away! ' : ''}The answer was</p><p class="prompt">${esc(t.en)}</p></div></div>`;
          later(wave, 1500);
        }
      }
    }
    function end() {
      area.innerHTML = '';
      const won = score >= GOAL;
      result(sh, l, act, won ? lives / 3 : score >= 6 ? 0.5 : 0, won ? `You caught all ${GOAL} with ${plural(lives, 'life')} left.` : `You caught ${score} of ${GOAL}. Try again!`, missed);
    }
  }

  /* ================= listen & choose ================= */
  function actListen(l, act, P) {
    const sh = shell(l, act, 'Listen. What does it mean?');
    const pool = [...P.words, ...P.phrases];
    if (pool.length < 4) return tooFew(sh, 'words');
    const qs = sample(pool, Math.min(10, pool.length)); let qi = 0; let right = 0; const missed = [];
    function show() {
      if (qi >= qs.length) return result(sh, l, act, right / qs.length, `${right} of ${qs.length} correct.`, missed);
      const c = qs[qi]; sh.progress(qi / qs.length); sh.score(`${qi + 1}/${qs.length}`);
      const opts = choices(c, pool, P.extra, 'cz');
      sh.body.innerHTML = `<div class="row center" style="margin:6px 0 14px"><button class="btn primary" data-p style="min-width:150px;font-size:22px">🔊 Play</button><button class="btn ghost" data-s>🐢 Slowly</button></div>
        ${hasTTS ? '' : `<p class="prompt">${esc(c.en)}</p><p class="center small muted">(Your browser can't speak, so here is the text.)</p>`}
        <div class="opts">${opts.map((o) => `<button class="opt" data-id="${o.id}">${esc(o.cz)}</button>`).join('')}</div><div class="feedback"></div>`;
      $('[data-p]', sh.body).onclick = () => say(c.en); $('[data-s]', sh.body).onclick = () => say(c.en, true);
      later(() => say(c.en), 300);
      let busy = false;
      $$('.opt', sh.body).forEach((b) => (b.onclick = () => {
        if (busy) return; busy = true;
        const ok = b.dataset.id === c.id;
        b.classList.add(ok ? 'right' : 'wrong'); $(`.opt[data-id="${c.id}"]`, sh.body).classList.add('right');
        if (ok) { right++; sndGood(); } else { sndBad(); mark(c.id, false); missed.push(c); }
        feedback($('.feedback', sh.body), ok, ok ? 'Correct!' : 'Not this time.', `${esc(c.en)} = ${esc(c.cz)}`);
        later(() => { qi++; show(); }, ok ? 1100 : 2000);
      }));
    }
    show();
  }

  /* ================= unscramble ================= */
  function actScramble(l, act, P) {
    const sh = shell(l, act, 'Tap the letters to spell the English word.');
    const clean = (c) => accepted(c.en)[0];
    let pool = P.words.filter((c) => /^[a-z]{4,12}$/i.test(clean(c)));
    if (pool.length < 6) pool = [...pool, ...P.extra.filter((c) => /^[a-z]{4,12}$/i.test(clean(c)) && !pool.includes(c))];
    if (pool.length < 3) return tooFew(sh, 'single words');
    const qs = sample(pool, Math.min(8, pool.length)); let qi = 0; let points = 0; const missed = [];
    function show() {
      if (qi >= qs.length) return result(sh, l, act, points / qs.length, `${Math.round(points * 10) / 10} of ${qs.length} points.`, missed);
      const c = qs[qi]; const word = clean(c); let hints = 0; let lettersArr;
      do { lettersArr = shuffle(word.split('')); } while (lettersArr.join('') === word && word.length > 1 && new Set(word).size > 1);
      let picked = []; // indexes into lettersArr
      sh.progress(qi / qs.length); sh.score(`${qi + 1}/${qs.length}`);
      sh.body.innerHTML = `<p class="prompt">${esc(c.cz)}</p><p class="prompt-sub">${esc(c.topic)} · ${word.length} letters</p>
        <div class="slots" id="sl"></div><div class="bank" id="bk">${lettersArr.map((ch, i) => `<button class="ltile" data-i="${i}">${esc(ch.toLowerCase())}</button>`).join('')}</div>
        <div class="row center"><button class="btn ghost" data-h>💡 Hint</button><button class="btn ghost" data-c>⌫ Clear</button><button class="btn ghost" data-sk>Show answer</button></div><div class="feedback"></div>`;
      const sl = $('#sl', sh.body); let finished = false;
      const draw = () => {
        sl.innerHTML = picked.map((i, k) => `<button class="ltile" data-k="${k}">${esc(lettersArr[i].toLowerCase())}</button>`).join('');
        $$('#bk .ltile', sh.body).forEach((b) => b.classList.toggle('used', picked.includes(+b.dataset.i)));
        $$('.ltile', sl).forEach((b) => (b.onclick = () => { if (finished) return; picked = picked.slice(0, +b.dataset.k); sl.className = 'slots'; draw(); }));
        if (picked.length === word.length) check();
      };
      $$('#bk .ltile', sh.body).forEach((b) => (b.onclick = () => { if (finished || picked.includes(+b.dataset.i)) return; picked.push(+b.dataset.i); draw(); }));
      $('[data-c]', sh.body).onclick = () => { if (!finished) { picked = []; sl.className = 'slots'; draw(); } };
      $('[data-h]', sh.body).onclick = () => {
        if (finished) return;
        // keep the correct prefix, then add the next right letter
        let k = 0; while (k < picked.length && lettersArr[picked[k]].toLowerCase() === word[k].toLowerCase()) k++;
        picked = picked.slice(0, k);
        if (k < word.length) { const idx = lettersArr.findIndex((ch, i) => ch.toLowerCase() === word[k].toLowerCase() && !picked.includes(i)); if (idx >= 0) picked.push(idx); hints++; }
        sl.className = 'slots'; draw();
      };
      $('[data-sk]', sh.body).onclick = () => { if (finished) return; finished = true; sndBad(); mark(c.id, false); missed.push(c); sl.className = 'slots no'; sl.innerHTML = word.split('').map((ch) => `<span class="ltile" style="display:grid;place-items:center">${esc(ch)}</span>`).join(''); feedback($('.feedback', sh.body), false, 'The word is:', esc(c.en)); say(c.en); later(() => { qi++; show(); }, 2200); };
      function check() {
        const got = picked.map((i) => lettersArr[i]).join('').toLowerCase();
        if (got === word.toLowerCase()) {
          finished = true; sl.className = 'slots ok'; sndGood(); say(c.en);
          const p = hints === 0 ? 1 : hints <= 2 ? 0.5 : 0.25; points += p;
          feedback($('.feedback', sh.body), true, hints ? `Correct, with ${plural(hints, 'hint')}.` : 'Perfect!', esc(c.en));
          later(() => { qi++; show(); }, 1300);
        } else { sl.className = 'slots no shake'; sndBad(); }
      }
      draw();
    }
    show();
  }

  /* ================= build the sentence ================= */
  function actBuild(l, act, P) {
    const sh = shell(l, act, 'Tap the words in the right order.');
    const pool = P.phrases.filter((c) => c.en.split(' ').length >= 3);
    if (pool.length < 2) return tooFew(sh, 'phrases');
    const qs = sample(pool, Math.min(6, pool.length)); let qi = 0; let points = 0; const missed = [];
    function show() {
      if (qi >= qs.length) return result(sh, l, act, points / qs.length, `${Math.round(points * 10) / 10} of ${qs.length} sentences right.`, missed);
      const c = qs[qi]; const toks = c.en.split(/\s+/); let bank;
      do { bank = shuffle(toks.map((t, i) => ({ t, i }))); } while (toks.length > 2 && bank.map((b) => b.t).join(' ') === c.en);
      let picked = []; let tries = 0; let done = false;
      sh.progress(qi / qs.length); sh.score(`${qi + 1}/${qs.length}`);
      sh.body.innerHTML = `<p class="prompt" style="font-size:21px">${esc(c.cz)}</p><p class="prompt-sub">Say it in English</p>
        <div class="slots" id="sl"></div><div class="bank" id="bk">${bank.map((b, k) => `<button class="wtile" data-k="${k}">${esc(b.t)}</button>`).join('')}</div>
        <div class="row"><button class="btn ghost" data-c>⌫ Clear</button><span class="spacer"></span><button class="btn primary" data-ok disabled>Check</button></div><div class="feedback"></div>`;
      const sl = $('#sl', sh.body); const okBtn = $('[data-ok]', sh.body);
      const draw = () => {
        sl.innerHTML = picked.map((k, j) => `<button class="wtile" data-j="${j}">${esc(bank[k].t)}</button>`).join('');
        $$('#bk .wtile', sh.body).forEach((b) => b.classList.toggle('used', picked.includes(+b.dataset.k)));
        $$('.wtile', sl).forEach((b) => (b.onclick = () => { if (done) return; picked.splice(+b.dataset.j, 1); sl.className = 'slots'; draw(); }));
        okBtn.disabled = !done && picked.length !== toks.length;
      };
      $$('#bk .wtile', sh.body).forEach((b) => (b.onclick = () => { if (done || picked.includes(+b.dataset.k)) return; picked.push(+b.dataset.k); draw(); }));
      $('[data-c]', sh.body).onclick = () => { if (!done) { picked = []; sl.className = 'slots'; draw(); } };
      okBtn.onclick = () => {
        if (done) { qi++; return show(); }
        tries++;
        if (picked.map((k) => bank[k].t).join(' ') === c.en) {
          done = true; sl.className = 'slots ok'; sndGood(); say(c.en); points += tries === 1 ? 1 : 0.5;
          feedback($('.feedback', sh.body), true, tries === 1 ? 'Perfect!' : 'Correct!'); okBtn.textContent = 'Next →'; okBtn.disabled = false;
        } else if (tries < 2) { sl.className = 'slots no shake'; sndBad(); feedback($('.feedback', sh.body), false, 'Not quite. Tap a word to take it back and try again.'); }
        else { done = true; sl.className = 'slots no'; sndBad(); mark(c.id, false); missed.push(c); feedback($('.feedback', sh.body), false, 'The right order:', esc(c.en)); say(c.en); okBtn.textContent = 'Next →'; okBtn.disabled = false; }
      };
      draw();
    }
    show();
  }

  /* ================= dictation ================= */
  function actDictation(l, act, P) {
    const sh = shell(l, act, 'Listen and write what you hear.');
    const pool = P.phrases;
    if (pool.length < 2) return tooFew(sh, 'phrases');
    if (!hasTTS) { sh.body.innerHTML = `<div class="card center"><p>Your browser can't play speech, so dictation isn't available here. Try Chrome, Edge or Safari.</p><a class="btn primary" href="${sh.back}">Back</a></div>`; return; }
    const qs = sample(pool, Math.min(5, pool.length)); let qi = 0; let points = 0; const missed = [];
    function show() {
      if (qi >= qs.length) return result(sh, l, act, points / qs.length, `Accuracy: ${Math.round((points / qs.length) * 100)}%.`, missed);
      const c = qs[qi]; let done = false;
      sh.progress(qi / qs.length); sh.score(`${qi + 1}/${qs.length}`);
      sh.body.innerHTML = `<div class="row center" style="margin:6px 0 14px"><button class="btn primary" data-p style="min-width:150px;font-size:22px">🔊 Play</button><button class="btn ghost" data-s>🐢 Slowly</button></div>
        <textarea class="input" id="di" autocomplete="off" autocapitalize="sentences" spellcheck="false" placeholder="Write the sentence…"></textarea>
        <div class="row" style="margin-top:12px"><span class="small muted">Play it as often as you like.</span><span class="spacer"></span><button class="btn primary" data-ok>Check</button></div><div class="feedback"></div>`;
      $('[data-p]', sh.body).onclick = () => say(c.en); $('[data-s]', sh.body).onclick = () => say(c.en, true);
      later(() => say(c.en), 300);
      const inp = $('#di', sh.body); const okBtn = $('[data-ok]', sh.body);
      okBtn.onclick = () => {
        if (done) { qi++; return show(); }
        if (!inp.value.trim()) return;
        done = true;
        const target = c.en.split(/\s+/); const tw = target.map((w) => words(w).join(' '));
        const hit = lcsMatch(tw, words(inp.value).flatMap((w) => w.split(' ')));
        const acc = similarity(c.en, inp.value); points += acc;
        const diff = `<span class="diff">${target.map((w, i) => `<span class="${hit[i] ? 'hit' : 'miss'}">${esc(w)}</span>`).join(' ')}</span>`;
        if (acc >= 0.9) { sndGood(); feedback($('.feedback', sh.body), true, acc === 1 ? 'Perfect!' : 'Very good!', diff + `<br><span class="muted">${esc(c.cz)}</span>`); }
        else { sndBad(); mark(c.id, false); missed.push(c); feedback($('.feedback', sh.body), false, `${Math.round(acc * 100)}% right. Red words were missing or different:`, diff + `<br><span class="muted">${esc(c.cz)}</span>`); }
        okBtn.textContent = 'Next →';
      };
    }
    show();
  }

  /* ================= fill in the gaps (course exercise) ================= */
  function actGaps(l, act) {
    const g = l.gaps;
    const sh = shell(l, act, g.instr);
    const items = g.items; let qi = 0; let points = 0; const log = [];
    const used = new Set();
    function show() {
      if (qi >= items.length) {
        const list = `<ul class="summary-list">${log.map((x) => `<li class="${x.ok ? '' : 'x'}">${x.html}</li>`).join('')}</ul>`;
        return result(sh, l, act, points / items.length, `${Math.round(points * 10) / 10} of ${items.length} points.${list}`);
      }
      const it = items[qi]; let tries = 0; let done = false;
      const parts = it.text.split('___');
      sh.progress(qi / items.length); sh.score(`${qi + 1}/${items.length}`);
      sh.body.innerHTML = `${g.box.length ? `<div class="boxwords">${g.box.map((w) => `<button class="chip ${used.has(w) ? 'used' : ''}" data-w="${esc(w)}">${esc(w)}</button>`).join('')}</div>` : ''}
        <p class="gapsent">${esc(parts[0])}<input id="gi" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Missing word">${it.hint ? ` <span class="hint">(${esc(it.hint)})</span>` : ''}${esc(parts.slice(1).join('___'))}</p>
        <p class="center small muted">${it.hint ? 'Put the word in brackets in the right form.' : 'Tap a word in the box or type it.'}</p>
        <div class="row"><span class="spacer"></span><button class="btn primary" data-ok>Check</button></div><div class="feedback"></div>`;
      const inp = $('#gi', sh.body); const okBtn = $('[data-ok]', sh.body);
      if (!('ontouchstart' in window)) inp.focus();
      $$('[data-w]', sh.body).forEach((b) => (b.onclick = () => { if (!done) { inp.value = b.dataset.w; inp.focus(); } }));
      const full = (a) => esc(parts[0]) + `<b>${esc(a)}</b>` + esc(parts.slice(1).join('___'));
      const submit = () => {
        if (done) { qi++; return show(); }
        if (!inp.value.trim()) return;
        tries++;
        const match = it.answers.find((a) => same(inp.value, a));
        if (match) {
          done = true; sndGood(); points += tries === 1 ? 1 : 0.5; if (g.box.includes(match)) used.add(match);
          const sentence = (parts[0] + match + parts.slice(1).join('___')).replace(/\s+/g, ' ');
          say(sentence);
          feedback($('.feedback', sh.body), true, 'Correct!', full(match) + (it.answers.length > 1 ? `<br><span class="muted small">Also correct: ${esc(it.answers.filter((a) => a !== match).join(', '))}</span>` : ''));
          log.push({ ok: tries === 1, html: full(match) }); okBtn.textContent = 'Next →';
        } else if (tries < 2) { sndBad(); inp.classList.add('shake'); later(() => inp.classList.remove('shake'), 400); feedback($('.feedback', sh.body), false, 'Not quite. Try once more.'); }
        else {
          done = true; sndBad(); const a = it.answers[0]; if (g.box.includes(a)) used.add(a);
          feedback($('.feedback', sh.body), false, 'The answer is:', full(it.answers.join(' / ')) + `<br><span class="muted small">You wrote: ${esc(inp.value)}</span>`);
          log.push({ ok: false, html: full(it.answers.join(' / ')) }); okBtn.textContent = 'Next →';
        }
      };
      okBtn.onclick = submit; inp.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
    }
    show();
  }

  /* ================= speak ================= */
  function actSpeak(l, act, P) {
    const sh = shell(l, act, 'Listen, then say the phrase in English.');
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const pool = P.phrases;
    if (pool.length < 1) return tooFew(sh, 'phrases');
    const qs = sample(pool, Math.min(l.story ? 6 : 5, pool.length)); let qi = 0; let points = 0; const missed = [];
    let rec = null; onCleanup(() => { try { rec && rec.abort(); } catch (e) { /* ignore */ } });
    function show() {
      if (qi >= qs.length) return result(sh, l, act, points / qs.length, `${Math.round(points * 10) / 10} of ${qs.length} phrases.`, missed);
      const c = qs[qi]; let tries = 0; let done = false;
      sh.progress(qi / qs.length); sh.score(`${qi + 1}/${qs.length}`);
      sh.body.innerHTML = `<div class="card center"><p class="prompt" style="font-size:22px;margin-top:0">${esc(c.en)}</p><p class="muted" style="margin:0 0 10px">${esc(c.cz)}</p><div class="row center">${sayBtns(c.en)}</div></div>
        ${SR ? `<div class="center"><button class="btn primary" data-mic style="font-size:20px;min-width:220px">🎤 Tap and speak</button></div>`
          : `<p class="center muted small">Your browser can't check speech (try Chrome or Edge). Say the phrase out loud, then rate yourself.</p><div class="row center"><button class="btn ghost" data-self="0">Try again later</button><button class="btn good" data-self="1">I said it well 👍</button></div>`}
        <div class="feedback"></div><div class="row" style="margin-top:10px"><button class="btn ghost" data-skip>Skip</button><span class="spacer"></span><button class="btn primary hidden" data-next>Next →</button></div>`;
      const fb = $('.feedback', sh.body); const nextBtn = $('[data-next]', sh.body);
      const finish = (p, ok) => { done = true; points += p; if (!ok) { mark(c.id, false); missed.push(c); } nextBtn.classList.remove('hidden'); $('[data-skip]', sh.body).classList.add('hidden'); };
      nextBtn.onclick = () => { qi++; show(); };
      $('[data-skip]', sh.body).onclick = () => { if (!done) { mark(c.id, false); missed.push(c); } qi++; show(); };
      $$('[data-self]', sh.body).forEach((b) => (b.onclick = () => { if (done) return; const ok = b.dataset.self === '1'; ok ? sndGood() : sndBad(); feedback(fb, ok, ok ? 'Great!' : 'OK, it will come back in your review.'); finish(ok ? 1 : 0, ok); }));
      const mic = $('[data-mic]', sh.body);
      if (mic) mic.onclick = () => {
        if (done) return;
        if (hasTTS) speechSynthesis.cancel();
        rec = new SR(); rec.lang = S.settings.accent; rec.interimResults = false; rec.maxAlternatives = 4;
        mic.textContent = '👂 Listening…'; mic.disabled = true;
        let got = false;
        rec.onresult = (e) => {
          got = true;
          const alts = [...e.results[0]].map((a) => a.transcript);
          const best = alts.reduce((b, t) => { const s = similarity(c.en, t); return s > b.s ? { s, t } : b; }, { s: 0, t: alts[0] || '' });
          tries++;
          const hit = lcsMatch(words(c.en), words(best.t));
          const diff = `<span class="diff">${words(c.en).map((w, i) => `<span class="${hit[i] ? 'hit' : 'miss'}">${esc(w)}</span>`).join(' ')}</span>`;
          if (best.s >= 0.8) { sndGood(); feedback(fb, true, best.s === 1 ? 'Perfect! 🎉' : 'Very good!', `I heard: “${esc(best.t)}”`); finish(tries === 1 ? 1 : 0.7, true); }
          else if (tries < 3) { sndBad(); feedback(fb, false, `${Math.round(best.s * 100)}% — try again!`, `I heard: “${esc(best.t)}”<br>${diff}`); }
          else { sndBad(); feedback(fb, false, 'Keep practising this one.', `I heard: “${esc(best.t)}”<br>${diff}`); finish(best.s >= 0.5 ? 0.3 : 0, false); }
        };
        rec.onerror = (e) => {
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') feedback(fb, false, 'The microphone is blocked.', 'Allow microphone access for this page in your browser, then try again.');
          else if (e.error === 'no-speech') feedback(fb, false, "I didn't hear anything. Try again a bit louder.");
          else feedback(fb, false, 'Speech recognition had a problem.', esc(e.error));
        };
        rec.onend = () => { mic.disabled = false; mic.textContent = done ? '🎤 Say it again' : '🎤 Tap and speak'; if (!got && !fb.classList.contains('show')) feedback(fb, false, "I didn't catch that. Try again."); };
        try { rec.start(); } catch (err) { mic.disabled = false; mic.textContent = '🎤 Tap and speak'; }
      };
    }
    show();
  }

  /* ================= story ================= */
  function termsFor(l) {
    const P = pools(l); const list = [];
    const add = (c, isNew) => accepted(c.en).forEach((t) => {
      t = t.replace(/[.?!]+$/, '').trim();
      const forms = [t]; if (/^be \w/.test(t)) forms.push(t.slice(3)); // "be in charge of" also matches "is in charge of"
      forms.forEach((f) => { if (f.length >= 3 && !/^(the|and|for|you|are|was)$/i.test(f)) list.push({ t: f, c, isNew }); });
    });
    l.sw.forEach((c) => add(c, true));
    P.words.filter((c) => !l.sw.includes(c)).forEach((c) => add(c, false));
    const seen = new Set();
    return list.filter((x) => { const k = x.t.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => b.t.length - a.t.length);
  }
  function actStory(l, act) {
    const sh = shell(l, act, `${l.subtitle}. Tap the marked words for help.`);
    const terms = termsFor(l);
    const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = terms.length ? new RegExp(`\\b(${terms.map((x) => reEsc(x.t)).join('|')})\\b`, 'gi') : null;
    const byT = new Map(terms.map((x) => [x.t.toLowerCase(), x]));
    const mk = (p) => {
      if (!re) return esc(p);
      let out = ''; let last = 0; re.lastIndex = 0; let m;
      while ((m = re.exec(p))) { const x = byT.get(m[0].toLowerCase()); out += esc(p.slice(last, m.index)) + `<span class="term ${x.isNew ? 'new' : ''}" data-id="${x.c.id}">${esc(m[0])}</span>`; last = m.index + m[0].length; }
      return out + esc(p.slice(last));
    };
    sh.score(''); sh.progress(0);
    sh.body.innerHTML = `<div class="row" style="margin-bottom:12px"><button class="btn primary" data-all>▶ Read it to me</button><button class="btn ghost hidden" data-stop>⏹ Stop</button></div>
      <div class="legend"><span><span class="term new" style="border-bottom:2px solid var(--yellow);background:var(--yellow-soft)">new word</span></span><span><span style="border-bottom:2px dotted var(--blue)">word from lessons ${l.n - 4}–${l.n - 1}</span></span></div>
      <div class="card story">${l.text.map((p, i) => `<p data-p="${i}"><button class="say psay" data-say="${esc(p)}" aria-label="Listen to this paragraph">🔊</button>${mk(p)}</p>`).join('')}</div>
      <button class="btn good wide" data-done>✓ I've read the story</button>`;
    $$('.term', sh.body).forEach((s) => (s.onclick = (e) => {
      e.stopPropagation(); const c = CARDS[s.dataset.id];
      showPop(s, `<b>${esc(c.en)}</b><span>${esc(c.cz)}</span><span class="small muted">Lesson ${c.lesson} · ${esc(c.topic)}</span><div class="row">${sayBtns(c.en)}<button class="btn ghost" style="min-height:38px;padding:6px 10px;font-size:14px" data-learn>＋ Review card</button></div>`);
      $('[data-learn]', popEl).onclick = () => { mark(c.id, false); $('[data-learn]', popEl).textContent = '✓ Added'; };
    }));
    const paras = $$('.story p', sh.body); let reading = false;
    const stopBtn = $('[data-stop]', sh.body); const allBtn = $('[data-all]', sh.body);
    const readFrom = (i) => {
      paras.forEach((p) => p.classList.remove('reading'));
      if (!reading || i >= paras.length) { reading = false; stopBtn.classList.add('hidden'); allBtn.classList.remove('hidden'); return; }
      paras[i].classList.add('reading'); paras[i].scrollIntoView({ block: 'center', behavior: 'smooth' }); sh.progress((i + 1) / paras.length);
      say(l.text[i], false, () => later(() => readFrom(i + 1), 250));
    };
    allBtn.onclick = () => { if (!hasTTS) return; reading = true; allBtn.classList.add('hidden'); stopBtn.classList.remove('hidden'); readFrom(0); };
    stopBtn.onclick = () => { reading = false; speechSynthesis.cancel(); readFrom(paras.length); };
    onCleanup(() => { reading = false; });
    $('[data-done]', sh.body).onclick = () => { reading = false; result(sh, l, act, 1, `Story ${l.storyNo} read. Now check: True or false?`); };
  }
  function actTF(l, act) {
    const sh = shell(l, act, `Story ${l.storyNo}: ${l.title}`);
    let qi = 0; let right = 0; const log = [];
    function show() {
      if (qi >= l.tf.length) {
        const list = `<ul class="summary-list">${log.map((x) => `<li class="${x.ok ? '' : 'x'}">${esc(x.q)} <b>${x.a ? 'True' : 'False'}</b></li>`).join('')}</ul>`;
        return result(sh, l, act, right / l.tf.length, `${right} of ${l.tf.length} correct.${list}`);
      }
      const q = l.tf[qi]; sh.progress(qi / l.tf.length); sh.score(`${qi + 1}/${l.tf.length}`);
      sh.body.innerHTML = `<p class="prompt" style="font-size:22px">${esc(q.q)}</p><div class="fc-actions" style="margin-top:20px"><button class="btn good" data-a="1" style="font-size:19px">✓ True</button><button class="btn bad" data-a="0" style="font-size:19px">✗ False</button></div><div class="feedback"></div>
        <p class="center small"><a href="#/lesson/${l.n}/story">Read the story again</a></p>`;
      let busy = false;
      $$('[data-a]', sh.body).forEach((b) => (b.onclick = () => {
        if (busy) return; busy = true;
        const ok = (b.dataset.a === '1') === q.a; if (ok) { right++; sndGood(); } else sndBad();
        log.push({ q: q.q, a: q.a, ok });
        feedback($('.feedback', sh.body), ok, ok ? 'Correct!' : 'Not quite.', `The answer is <b>${q.a ? 'True' : 'False'}</b>.`);
        later(() => { qi++; show(); }, ok ? 1000 : 1900);
      }));
    }
    show();
  }

  /* ================= review ================= */
  function reviewLesson() {
    const ids = [...new Set([...learningIds(), ...dueIds()])];
    const cs = ids.map((id) => CARDS[id]);
    return { n: 0, custom: { words: cs.filter((c) => c.kind === 'word'), phrases: cs.filter((c) => c.kind === 'phrase'), extra: Object.values(CARDS).filter((c) => c.kind === 'word') }, title: 'Your review words', story: false, sw: [] };
  }
  function renderReview() {
    const due = dueIds(); const learning = learningIds(); const seen = Object.keys(S.cards).filter((id) => CARDS[id]);
    const rl = reviewLesson(); const nW = rl.custom.words.length; const nP = rl.custom.phrases.length;
    const games = [['memory', nW >= 4], ['rush', nW + nP >= 4], ['pop', nW >= 4], ['listen', nW + nP >= 4], ['build', nP >= 2]];
    app.innerHTML = `<div class="pagebar"><a class="icon-btn" href="#/" aria-label="Back">←</a><h2>${SKILLY()} Review</h2></div>
      <div class="card">
        ${due.length ? `<p style="margin-top:0"><b>${plural(due.length, 'card')}</b> ${due.length === 1 ? 'is' : 'are'} ready for review today${learning.length ? `, including <b>${learning.length}</b> you're still learning` : ''}.</p>
          <a class="btn primary wide" href="#/review/cards/due">Start review (${due.length})</a>`
        : `<p style="margin-top:0"><b>Nothing to review right now. 🎉</b></p><p class="muted small">Cards you mark as “Still learning” and words you get wrong in games come back here. Cards you know come back after 1, 3, 7, 14 and 30 days.</p>`}
        ${seen.length ? `<a class="btn ghost wide" href="#/review/cards/random" style="margin-top:10px">🎲 20 random cards I've seen</a>` : ''}
      </div>
      <div class="sec-title">Practise your review words with a game</div>
      ${nW + nP ? `<div class="acts">${games.map(([a, ok]) => ok ? `<a class="act" href="#/review/game/${a}"><span class="ai">${ACTS[a].icon}</span><span class="at"><b>${ACTS[a].name}</b><span>${ACTS[a].desc}</span></span></a>` : '').join('')}</div>`
        : '<p class="muted">No review words yet. Play some lessons first!</p>'}
      <p class="center" style="margin-top:20px"><a href="#/words">📚 See all my words</a></p>`;
  }
  function reviewCards(mode) {
    let ids = mode === 'random' ? sample(Object.keys(S.cards).filter((id) => CARDS[id]), 20) : dueIds();
    ids = ids.sort((a, b) => S.cards[a].b - S.cards[b].b).slice(0, 40);
    const fake = { n: 0, custom: {}, title: mode === 'random' ? 'Random cards' : 'Cards due today' };
    const sh = shell(fake, 'cards', fake.title);
    $('.ghead h2', app).innerHTML = `${SKILLY()} Review`;
    if (!ids.length) { sh.body.innerHTML = `<div class="card center"><p>Nothing to review right now. 🎉</p><a class="btn primary" href="#/review">Back</a></div>`; return; }
    flashcards(sh, ids.map((id) => CARDS[id]), null, () => go('#/review'), { showLesson: true });
  }

  /* ================= my words ================= */
  function renderWords() {
    const all = Object.values(CARDS);
    const count = (s) => all.filter((c) => status(c.id) === s).length;
    let filter = 'learning'; let q = '';
    app.innerHTML = `<div class="pagebar"><a class="icon-btn" href="#/" aria-label="Back">←</a><h2>📚 My words</h2></div>
      <div class="bars"><div><b style="color:var(--green)">${count('known')}</b><span>known</span></div><div><b style="color:var(--yellow)">${count('review')}</b><span>getting there</span></div><div><b style="color:var(--red)">${count('learning')}</b><span>learning</span></div><div><b>${count('new')}</b><span>new</span></div></div>
      <input class="input" id="wq" placeholder="Search English or Czech…" style="margin-bottom:10px">
      <div class="chips" id="wf">${['learning', 'review', 'known', 'new', 'all'].map((f) => `<button class="chip" data-f="${f}">${{ learning: 'Still learning', review: 'Getting there', known: 'Known', new: 'New', all: 'All' }[f]}</button>`).join('')}</div>
      <div id="wl"></div>`;
    const draw = () => {
      $$('#wf .chip').forEach((b) => b.classList.toggle('on', b.dataset.f === filter));
      const nq = norm(q);
      const shown = all.filter((c) => (filter === 'all' || status(c.id) === filter) && (!nq || norm(c.en).includes(nq) || norm(c.cz).includes(nq)));
      let les = null;
      $('#wl').innerHTML = shown.slice(0, 400).map((c) => { const h = c.lesson !== les ? `<div class="wl-topic">Lesson ${(les = c.lesson)} · ${esc(L[c.lesson].title)}</div>` : ''; return `${h}<div class="witem"><i class="dot ${status(c.id)}" title="${STATUS_LABEL[status(c.id)]}"></i><div class="wt"><b>${esc(c.en)}</b><span>${esc(c.cz)}</span></div>${sayBtns(c.en, false)}${status(c.id) !== 'learning' ? `<button class="say" data-learn="${c.id}" title="Add to review" aria-label="Add to review">＋</button>` : ''}</div>`; }).join('')
        + (shown.length > 400 ? `<p class="muted center">Showing 400 of ${shown.length}. Search to find more.</p>` : '') + (shown.length ? '' : '<p class="muted center">No words here yet.</p>');
      $$('[data-learn]').forEach((b) => (b.onclick = () => { mark(b.dataset.learn, false); draw(); }));
    };
    $$('#wf .chip').forEach((b) => (b.onclick = () => { filter = b.dataset.f; draw(); }));
    $('#wq').oninput = (e) => { q = e.target.value; if (q) filter = 'all'; draw(); };
    if (!count('learning')) filter = 'all';
    draw();
  }

  /* ================= people, about, settings ================= */
  function renderPeople() {
    app.innerHTML = `<div class="pagebar"><a class="icon-btn" href="#/" aria-label="Back">←</a><h2>👥 Meet Tarzan & co.</h2></div>
      <p class="muted">${esc(C.intro.find((p) => p.startsWith('The stories')) || '')}</p>
      <div class="people">${C.people.map((p) => `<div class="card person"><span class="avatar">${PEOPLE_ICONS[p.name] || '🙂'}</span><div><b>${esc(p.name)}</b><p style="margin:2px 0 0">${esc(p.who)}</p></div></div>`).join('')}</div>`;
  }
  function renderAbout() {
    app.innerHTML = `<div class="pagebar"><a class="icon-btn" href="#/" aria-label="Back">←</a><h2>About the course</h2></div>
      <div class="card center"><img src="img/logo.png" alt="Business English logo" style="width:180px;max-width:60%;border-radius:20px;background:#fff"><h2 style="margin-top:8px">Business English</h2><p class="muted">B1 → B2+ · ${C.lessons.length} lessons</p></div>
      <div class="card">${C.intro.filter((p) => !p.startsWith('The stories')).map((p) => `<p>${esc(p.replace(/Business English with Tarzan/g, 'Business English'))}</p>`).join('')}</div>
      <div class="card"><div class="tblwrap gram"><table><thead><tr><th>Lessons</th><th>Level</th><th>What you can do at the end</th></tr></thead><tbody>${C.levels.map((r) => `<tr><td>${esc(r.lessons)}</td><td><b>${esc(r.level)}</b></td><td>${esc(r.can)}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  function renderSettings() {
    const seg = (key, opts) => `<div class="seg" data-key="${key}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(S.settings[key]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    app.innerHTML = `<div class="pagebar"><a class="icon-btn" href="#/" aria-label="Back">←</a><h2>⚙️ Settings</h2></div>
      <div class="card">
        <div class="setrow"><b>Flashcards show first</b>${seg('dir', [['en', 'English'], ['cz', 'Czech'], ['mix', 'Mixed']])}</div>
        <div class="setrow"><b>Voice</b>${seg('accent', [['en-GB', '🇬🇧 British'], ['en-US', '🇺🇸 American']])}</div>
        <div class="setrow"><b>Speaking speed</b>${seg('rate', [[0.8, 'Slower'], [1, 'Normal'], [1.15, 'Faster']])}</div>
        <div class="setrow"><b>Read cards aloud</b>${seg('autoplay', [[true, 'On'], [false, 'Off']])}</div>
        <div class="setrow"><b>Sounds</b>${seg('sound', [[true, 'On'], [false, 'Off']])}</div>
        <div class="setrow"><b>Theme</b>${seg('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']])}</div>
        <div class="setrow"><span class="muted small">Test the voice</span><button class="btn ghost" data-test>🔊 Nice to meet you</button></div>
      </div>
      <div class="sec-title">Your progress</div>
      <div class="card"><p class="small muted" style="margin-top:0">Your progress is saved in this browser on this device. To move it to another device, save a backup here and load it there.</p>
        <div class="row"><button class="btn ghost" data-exp>⬇ Save backup</button><label class="btn ghost">⬆ Load backup<input type="file" accept=".json,application/json" data-imp hidden></label><span class="spacer"></span><button class="btn bad" data-reset>Reset</button></div><p class="small" id="msg"></p></div>
      <p class="footer">Business English · ${C.lessons.length} lessons · ${Object.keys(CARDS).length} cards</p>`;
    $$('.seg').forEach((sg) => $$('button', sg).forEach((b) => (b.onclick = () => {
      const k = sg.dataset.key; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false; else if (!isNaN(+v)) v = +v;
      S.settings[k] = v; save(); applyTheme(); $$('button', sg).forEach((x) => x.classList.toggle('on', x === b));
      if (k === 'accent' || k === 'rate') say('Nice to meet you.');
    })));
    $('[data-test]').onclick = () => say('Nice to meet you. I work for Bohemia Glass and Design.');
    $('[data-exp]').onclick = () => {
      const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `business-english-progress-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    $('[data-imp]').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then((t) => { const d = JSON.parse(t); if (!d || typeof d !== 'object' || !d.cards || !d.stars) throw new Error('bad'); S = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), d); S.settings = Object.assign({}, DEFAULTS.settings, d.settings || {}); save(); applyTheme(); $('#msg').textContent = '✓ Backup loaded.'; })
        .catch(() => { $('#msg').textContent = 'That file is not a Business English backup.'; });
    };
    $('[data-reset]').onclick = () => {
      if (!confirm('Delete all your stars and card progress on this device? This cannot be undone.')) return;
      const keep = S.settings; S = JSON.parse(JSON.stringify(DEFAULTS)); S.settings = keep; save(); $('#msg').textContent = 'Progress reset.';
    };
  }

  route();
})();
