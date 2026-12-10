/* Rendering, interaction and polish for Data Edge TMS. */

import {
  createGame, loadGame, saveGame, clearSave as wipeSave, hasSave, teach, collect, service,
  marketing, complianceSweep, buyVehicle, hire, buyUpgrade, advanceDay,
  finalReport, targetStatus, paymentOdds, collectionOdds, instructorAvailable,
  instructorSlots, vehicleAvailable, hasEffect, maxAp, driverCapacity, vehicleCapacity, money
} from './engine.js';
import {
  MAX_DAYS, WEEKDAYS, VEHICLE_CATALOG, UPGRADES, TARGETS, SERVICE_COST
} from './data.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

let state = null;
let currentModal = null;
let lastCash = null;
let audio = null;
let toastTimer = null;

const ESC = (value) => String(value).replace(/[&<>"']/g, (ch) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[ch]));

const icon = (name, cls = '') => `<svg class="${cls}"><use href="#i-${name}"/></svg>`;
const fmt = (value) => `${money(value)}`;

const MAP = {
  'Bonabéri': [104, 58],
  'Deïdo': [194, 64],
  'Akwa': [290, 72],
  'Cité des Palmiers': [398, 66],
  'Bonanjo': [302, 112],
  'Bonapriso': [232, 120],
  'Bépanda': [136, 104],
  'Makepe': [210, 152],
  'Bonamoussadi': [268, 176],
  'Nylon': [386, 128],
  'Logbessou': [342, 172],
  'Kotto': [452, 156]
};

function hash(value) {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function dayName(day) {
  return WEEKDAYS[(day - 1) % 7];
}

/* ---------------- sound ---------------- */

function ensureAudio() {
  if (audio) {
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (Ctx) audio = new Ctx();
}

function tone(freq, duration = 0.12, type = 'sine', gain = 0.035, delay = 0) {
  if (!audio || (state && state.muted)) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp).connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function sfx(kind) {
  if (state && state.muted) return;
  switch (kind) {
    case 'click': tone(220, 0.05, 'triangle', 0.018); break;
    case 'cash': tone(760, 0.1, 'sine', 0.03); tone(1080, 0.16, 'sine', 0.025, 0.07); break;
    case 'teach': tone(420, 0.08, 'triangle', 0.022); tone(560, 0.1, 'triangle', 0.018, 0.06); break;
    case 'bad': tone(170, 0.18, 'sawtooth', 0.022); break;
    case 'grad': [620, 780, 980, 1240].forEach((f, i) => tone(f, 0.2, 'sine', 0.03, i * 0.085)); break;
    case 'day': tone(300, 0.1, 'sine', 0.025); tone(400, 0.16, 'sine', 0.02, 0.09); break;
    case 'buy': tone(500, 0.08, 'square', 0.018); tone(700, 0.12, 'square', 0.015, 0.06); break;
    default: break;
  }
}

/* ---------------- toasts & floats ---------------- */

function toast(title, sub = '', tone = 'info', ms = 3400) {
  const root = $('#toast-root');
  const iconName = tone === 'good' ? 'check' : tone === 'bad' ? 'x' : tone === 'money' ? 'cash' : 'spark';
  const el = document.createElement('div');
  el.className = `toast ${tone}`;
  el.innerHTML = `<span class="t-icon">${icon(iconName)}</span><span><b>${ESC(title)}</b>${sub ? `<small>${ESC(sub)}</small>` : ''}</span>`;
  root.appendChild(el);
  while (root.children.length > 4) root.firstElementChild.remove();
  window.setTimeout(() => {
    el.classList.add('out');
    window.setTimeout(() => el.remove(), 260);
  }, ms);
}

function floatCash(delta) {
  if (!delta) return;
  const target = $('#stat-cash');
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const el = document.createElement('span');
  el.className = `float-cash ${delta < 0 ? 'neg' : ''}`;
  el.textContent = `${delta > 0 ? '+' : '−'}${money(Math.abs(delta))} FCFA`;
  el.style.left = `${Math.max(12, rect.left + rect.width / 2 - 40)}px`;
  el.style.top = `${rect.top + 4}px`;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 1400);
}

/* ---------------- confetti ---------------- */

const canvas = $('#confetti');
const ctx = canvas.getContext('2d');
let particles = [];
let raf = 0;
const COLORS = ['#f4b942', '#e4673f', '#5ec2ad', '#83a9d6', '#f6eddf', '#e37786'];

function sizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function confettiBurst(x = window.innerWidth / 2, y = window.innerHeight * 0.35, count = 90) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  sizeCanvas();
  for (let i = 0; i < count; i += 1) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 9,
      vy: -Math.random() * 9 - 2,
      g: 0.22 + Math.random() * 0.1,
      w: 4 + Math.random() * 5,
      h: 5 + Math.random() * 7,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.28,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      life: 1
    });
  }
  if (!raf) tick();
}

function tick() {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  particles.forEach((p) => {
    p.vy += p.g;
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.992;
    p.rot += p.vr;
    p.life -= 0.006;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  });
  particles = particles.filter((p) => p.life > 0 && p.y < window.innerHeight + 30);
  if (particles.length) {
    raf = requestAnimationFrame(tick);
  } else {
    raf = 0;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}

function clearConfetti() {
  particles = [];
  if (raf) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
}

/* ---------------- render: HUD ---------------- */

function renderHud() {
  $('#hud-day').textContent = state.day;
  $('#hud-weekday').textContent = dayName(state.day);
  $('#hud-day-bar').style.width = `${Math.min(100, (state.day / MAX_DAYS) * 100)}%`;

  if (lastCash !== null && lastCash !== state.cash) {
    const delta = state.cash - lastCash;
    $('#stat-cash').classList.remove('bump');
    void $('#stat-cash').offsetWidth;
    $('#stat-cash').classList.add('bump');
    floatCash(delta);
  }
  lastCash = state.cash;

  $('#hud-cash').textContent = money(state.cash);

  const rep = Math.round(state.rep);
  const comp = Math.round(state.compliance);
  $('#hud-rep').textContent = rep;
  $('#hud-comp').textContent = comp;
  $('#hud-rep').closest('.stat').classList.toggle('danger', rep < 25);
  $('#hud-comp').closest('.stat').classList.toggle('danger', comp < 30);

  const pips = $('#hud-ap');
  const total = maxAp(state);
  pips.innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i < state.ap ? 'on' : ''}"></i>`).join('');

  const soundBtn = $('#btn-sound');
  soundBtn.innerHTML = icon(state.muted ? 'mute' : 'sound');
  soundBtn.classList.toggle('muted', state.muted);
  soundBtn.setAttribute('aria-pressed', String(!state.muted));

  $$('.btn-end').forEach((btn) => {
    btn.disabled = Boolean(state.ended);
  });
}

function renderEffects() {
  const bar = $('#effect-bar');
  if (!state.effects.length) {
    bar.hidden = true;
    bar.innerHTML = '';
    return;
  }
  bar.hidden = false;
  bar.innerHTML = state.effects.map((effect) => (
    `<span class="effect ${effect.tone === 'good' ? 'good' : effect.tone === 'bad' ? 'bad' : ''}">
      ${icon(effect.id === 'rain' ? 'road' : effect.id === 'fuel' ? 'bolt' : effect.id === 'momo' ? 'phone' : effect.id === 'competitor' ? 'mega' : 'spark')}
      <span>${ESC(effect.label)}</span><b>· ${effect.daysLeft}d</b>
    </span>`
  )).join('');
}

/* ---------------- render: board ---------------- */

function classLabel(cls) {
  return cls === 'truck' ? 'Permis C' : 'Permis B';
}

function bestClassFee(cls) {
  const fees = state.vehicles.filter((v) => v.cls === cls).map((v) => v.fee);
  return fees.length ? Math.max(...fees) : (cls === 'truck' ? 68000 : 30000);
}

function renderRoster() {
  const roster = $('#roster');
  const sorted = [...state.students].sort((a, b) => a.patience - b.patience || a.satisfaction - b.satisfaction);

  if (!sorted.length) {
    roster.innerHTML = '';
    $('#roster-empty').hidden = false;
    return;
  }
  $('#roster-empty').hidden = true;

  const coach = state.lessons === 0
    ? `<div class="coach">
        <span class="coach-icon">${icon('wheel')}</span>
        <div><b>Start here.</b> Pick a student and book their first lesson. Every lesson earns cash and moves them one step closer to the licence.</div>
        <button class="coach-cta" data-book="${sorted[0].id}">Book the first lesson ${icon('arrow')}</button>
      </div>`
    : '';

  roster.innerHTML = coach + sorted.map((s) => {
    const pct = Math.min(100, s.progress);
    const done = Math.round((s.lessons / 4) * 100);
    const urgent = s.patience <= 2;
    const mood = s.satisfaction >= 66 ? 'good' : s.satisfaction >= 45 ? 'ok' : 'low';
    const moodColor = mood === 'good' ? 'var(--green)' : mood === 'ok' ? 'var(--gold)' : 'var(--rose)';
    return `<article class="student-card ${urgent ? 'urgent' : ''}">
      <div class="avatar" style="--ac:${s.accent}">${ESC(initials(s.name))}</div>
      <div class="student-main">
        <div class="student-head">
          <h4>${ESC(s.name)}</h4>
          <span class="class-badge ${s.cls}">${classLabel(s.cls)}</span>
        </div>
        <div class="student-sub">${icon('pin')} ${ESC(s.district)} · ${s.lessons}/4 lessons${s.prepaid ? ' · prepaid' : ''}</div>
        <div class="lesson-dots">
          ${[0, 1, 2, 3].map((i) => `<i class="${i < s.lessons ? 'done' : ''}"></i>`).join('')}
          <span>${pct}%</span>
        </div>
        <div class="student-meta">
          <span class="chip ${urgent ? 'warn' : ''}">${icon('calendar')} ${s.patience} day${s.patience === 1 ? '' : 's'}</span>
          ${s.receivable > 0 ? `<span class="chip owed">${icon('phone')} ${fmt(s.receivable)} due</span>` : ''}
          <span class="chip mood"><i class="mood-dot" style="background:${moodColor}"></i> Morale ${s.satisfaction}</span>
        </div>
      </div>
      <button class="book-btn" data-book="${s.id}">
        <span>Book lesson <span class="est">from ${money(bestClassFee(s.cls))}</span></span>
        ${icon('arrow')}
      </button>
    </article>`;
  }).join('');
}

function initials(name) {
  const parts = name.replace(/[^A-Za-zÀ-ÿ' -]/g, '').split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || '?';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return `${first}${last}`.toUpperCase();
}

function renderMap() {
  const svg = $('#map-svg');
  if (!svg) return;

  const counts = {};
  state.students.forEach((s) => { counts[s.district] = (counts[s.district] || 0) + 1; });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

  const districtNodes = Object.entries(MAP).map(([name, [x, y]]) => (
    `<circle class="district-node" cx="${x}" cy="${y + 3}" r="1.5"/>` +
    `<text class="district-label" x="${x}" y="${y - 5}" text-anchor="middle">${ESC(name)}</text>`
  )).join('');

  const pins = state.students.map((s) => {
    const [bx, by] = MAP[s.district] || [260, 100];
    const angle = (hash(s.id) % 360) * (Math.PI / 180);
    const radius = 6 + (hash(s.id) % 5);
    const x = bx + Math.cos(angle) * radius;
    const y = by + 4 + Math.sin(angle) * radius;
    const color = s.cls === 'truck' ? '#5ec2ad' : '#e8b25a';
    const label = `${s.name} · ${s.district} · ${s.lessons}/4 lessons`;
    return `<g class="map-pin" data-book="${s.id}" role="button" aria-label="Book lesson for ${ESC(s.name)}">
      <title>${ESC(label)}</title>
      <circle class="pin-halo" cx="${x}" cy="${y}" r="10.5" fill="${color}"/>
      <circle class="pin-core" cx="${x}" cy="${y}" r="5.5" fill="${color}"/>
    </g>`;
  }).join('');

  const fleet = state.vehicles.slice(0, 6).map((v, i) => (
    `<rect x="${318 + (i % 3) * 11}" y="${126 + Math.floor(i / 3) * 7}" width="8" height="4.5" rx="1.4" fill="${v.accent}" opacity=".95">
      <title>${ESC(v.name)}</title>
    </rect>`
  )).join('');

  svg.innerHTML = `<defs>
      <radialGradient id="mapGlow" cx="68%" cy="18%" r="85%">
        <stop offset="0" stop-color="#2b2119"/><stop offset="1" stop-color="#17120e"/>
      </radialGradient>
      <linearGradient id="mapRiver" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#204347"/><stop offset="1" stop-color="#183336"/>
      </linearGradient>
    </defs>
    <rect width="520" height="196" fill="url(#mapGlow)"/>
    <path d="M44 -12 C70 30 38 70 58 104 C74 136 46 168 34 208" stroke="url(#mapRiver)" stroke-width="27" fill="none" stroke-linecap="round"/>
    <path d="M50 -8 C74 31 45 71 63 105 C78 135 52 167 41 204" stroke="#2e5d60" stroke-width="1.2" fill="none" opacity=".55"/>
    <text class="district-label" x="34" y="106" text-anchor="middle" transform="rotate(-78 34 106)">WOURI</text>
    <path d="M-10 142 C110 132 190 118 286 102 S430 68 530 78" stroke="#433326" stroke-width="8" fill="none"/>
    <path d="M-10 142 C110 132 190 118 286 102 S430 68 530 78" stroke="#8b6b42" stroke-width="1.1" fill="none" stroke-dasharray="6 8" opacity=".7"/>
    <path d="M57 97 L106 84 L194 64 L290 72 L398 66 L500 74" stroke="#3b2e24" stroke-width="3.2" fill="none"/>
    <path d="M106 84 L136 104 L210 152 L268 176 L342 172 L452 158" stroke="#3b2e24" stroke-width="2.4" fill="none"/>
    <path d="M194 64 L232 120 L302 112 L386 128 L452 156" stroke="#3b2e24" stroke-width="2.4" fill="none"/>
    <path d="M136 104 L210 152 M232 120 L302 112 L342 172 M290 72 L302 112 M386 128 L398 66" stroke="#30251d" stroke-width="1.4" fill="none"/>
    ${districtNodes}
    <g class="hq">
      <circle cx="302" cy="112" r="9" fill="none" stroke="#f4b942" stroke-width="1.6" opacity=".9"/>
      <circle cx="302" cy="112" r="2.4" fill="#f4b942"/>
      <text class="district-label" x="302" y="101" text-anchor="middle" style="fill:#f4b942;font-weight:750">DES HQ</text>
    </g>
    ${fleet}
    ${pins}`;

  $('#map-chip').textContent = `${state.students.length} active pin${state.students.length === 1 ? '' : 's'}`;
  $('#map-demand').textContent = top ? `Top: ${top[0]} ×${top[1]}` : 'No active demand';
}

function renderFleet() {  const list = $('#fleet-list');
  list.innerHTML = state.vehicles.map((v) => {
    const cond = Math.round(v.condition);
    const color = cond < 30 ? 'var(--rose)' : cond < 60 ? 'var(--gold)' : 'var(--teal)';
    const urgent = cond < 30;
    return `<div class="vehicle-card ${urgent ? 'urgent' : ''}">
      <div class="vehicle-top">
        <div class="vehicle-icon" style="--vc:${v.accent}">${icon(v.icon)}</div>
        <div class="vehicle-name">
          <h4>${ESC(v.name)}</h4>
          <p>${v.cls === 'truck' ? 'C-licence' : 'B-licence'} · ${v.lessonsToday}/4 today</p>
        </div>
        <div class="vehicle-fee">${money(v.fee / 1000)}k</div>
      </div>
      <div class="vehicle-meta">
        <div class="meter"><i style="width:${cond}%;background:${color}"></i></div>
        <small>${cond}%</small>
        <button class="service-btn" data-service-vehicle="${v.id}" title="Service · 22,000 FCFA" aria-label="Service ${ESC(v.name)}">${icon('wrench')}</button>
      </div>
    </div>`;
  }).join('');
}

function renderStaff() {
  const list = $('#staff-list');
  list.innerHTML = state.instructors.map((i) => {
    const tired = i.energy < 30;
    const pct = Math.round(i.energy);
    const color = tired ? 'var(--rose)' : pct < 60 ? 'var(--gold)' : 'var(--teal)';
    return `<div class="staff-card ${tired ? 'tired' : ''}">
      <div class="avatar" style="--ac:${i.accent}">${ESC(initials(i.name))}</div>
      <div class="staff-info">
        <h4>${ESC(i.name)}</h4>
        <p><span class="stars">${'★'.repeat(i.skill)}${'☆'.repeat(Math.max(0, 5 - i.skill))}</span> · ${money(i.salary)}/d</p>
      </div>
      <div class="staff-energy">
        <div class="meter"><i style="width:${pct}%;background:${color}"></i></div>
        <small>${tired ? 'resting' : `${i.lessonsToday}/3 today`}</small>
      </div>
    </div>`;
  }).join('');
}

function renderToday() {
  const net = state.dayRev - state.daySpend;
  const netEl = $('#today-net');
  netEl.textContent = `${net >= 0 ? '+' : '−'}${money(Math.abs(net))}`;
  netEl.classList.toggle('neg', net < 0);
  $('#today-rev').textContent = money(state.dayRev);
  $('#today-spend').textContent = money(state.daySpend);
  $('#today-lessons').textContent = state.dayLessons;
  $('#today-grads').textContent = state.dayGrads;
  $('#today-cash').textContent = `${money(state.cash)} FCFA`;
}

function renderTargets() {  const status = targetStatus(state);
  $('#target-list').innerHTML = TARGETS.map((t) => {
    const item = status[t.key];
    return `<li class="target ${item.done ? 'done' : ''}">
      <span class="check">${icon('check')}</span>
      <span>${t.label}</span>
      <b>${item.value}</b>
    </li>`;
  }).join('');
  const count = Object.values(status).filter((t) => t.done).length;
  $('#target-ring').textContent = `${count}/4`;

  const hint = $('#goal-hint');
  if (hint) {
    const unmet = TARGETS.filter((t) => !status[t.key].done);
    const daysLeft = MAX_DAYS - state.day + 1;
    if (!unmet.length) {
      hint.textContent = 'All four targets cleared. Bring the month home to claim the licence.';
    } else if (daysLeft <= 5) {
      hint.textContent = `${daysLeft} day${daysLeft === 1 ? '' : 's'} left · still need ${unmet.map((t) => t.short).join(' · ')}.`;
      hint.classList.add('urgent');
    } else {
      hint.textContent = 'Clear all four by day 30 to earn the city licence.';
      hint.classList.remove('urgent');
    }
  }
}

function renderUpgrades() {
  const installed = Object.keys(state.flags).length;
  $('#upgrade-count').textContent = `${installed}/6`;
  $('#upgrade-list').innerHTML = UPGRADES.map((u) => {
    const owned = Boolean(state.flags[u.key]);
    const locked = !owned && state.cash < u.price;
    return `<button class="upgrade ${owned ? 'owned' : ''} ${locked ? 'locked' : ''}" data-upgrade="${u.key}" aria-label="${ESC(u.name)}">
      <span class="upgrade-icon">${icon(owned ? 'check' : u.icon)}</span>
      <span class="upgrade-copy"><b>${ESC(u.name)}</b><small>${ESC(u.effect)}</small></span>
      <span class="upgrade-price">${owned ? 'Installed' : `${money(u.price / 1000)}k`}</span>
    </button>`;
  }).join('');
}

function renderFeed() {
  const feed = $('#feed');
  if (!state.log.length) {
    feed.innerHTML = '<div class="feed-empty">The day is quiet. Make a move.</div>';
    return;
  }
  feed.innerHTML = state.log.slice(0, 30).map((entry) => (
    `<div class="feed-item ${entry.tone}"><span class="feed-dot"></span><div>${ESC(entry.text)}<time>D${entry.day}</time></div></div>`
  )).join('');
}

function renderCapacity() {
  const canTeach = Math.min(state.ap, driverCapacity(state), vehicleCapacity(state));
  const drivers = state.instructors.filter((i) => i.energy >= 30).length;
  const cars = state.vehicles.filter((v) => v.condition >= 15).length;
  const chip = $('#capacity-chip');
  if (state.ap <= 0) {
    chip.innerHTML = '<b>0</b> actions left<br/>End the day to refresh';
  } else if (canTeach < state.ap && state.instructors.length < 5) {
    chip.innerHTML = `<b>${Math.max(0, canTeach)}</b> lesson${canTeach === 1 ? '' : 's'} possible<br/>Hire more instructors to use all ${state.ap} actions`;
  } else {
    chip.innerHTML = `<b>${Math.max(0, canTeach)}</b> lesson${canTeach === 1 ? '' : 's'} possible<br/>${drivers} instructors · ${cars} roadworthy`;
  }
}

function renderActions() {
  $$('[data-action]').forEach((btn) => {
    let disabled = !state || state.ap <= 0 || Boolean(state.ended);
    btn.classList.toggle('is-disabled', disabled);
    btn.setAttribute('aria-disabled', String(disabled));
  });
}

function render() {
  if (!state) return;
  renderHud();
  renderEffects();
  renderRoster();
  renderMap();
  renderFleet();
  renderStaff();
  renderToday();
  renderTargets();
  renderUpgrades();
  renderFeed();
  renderCapacity();
  renderActions();
}

function persist() {
  if (state) saveGame(state);
}

/* ---------------- modal shell ---------------- */

function closeModal() {
  if (!currentModal) return;
  currentModal.remove();
  currentModal = null;
  document.body.classList.remove('modal-open');
}

function openModal({ kicker = '', title, body = '', footer = '', wide = false, dismissible = true }) {
  closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${ESC(title)}">
    <header class="modal-head">
      <div>${kicker ? `<span class="eyebrow">${ESC(kicker)}</span>` : ''}<h3>${ESC(title)}</h3></div>
      ${dismissible ? `<button class="modal-x" data-close-modal aria-label="Close">${icon('x')}</button>` : ''}
    </header>
    <div class="modal-body">${body}</div>
    ${footer ? `<footer class="modal-foot">${footer}</footer>` : ''}
  </div>`;
  $('#modal-root').appendChild(overlay);
  document.body.classList.add('modal-open');
  currentModal = overlay;
  overlay.addEventListener('mousedown', (event) => {
    if (event.target === overlay && dismissible) closeModal();
  });
  return overlay;
}

/* ---------------- lesson flow ---------------- */

function openLessonModal(preselectId = null) {
  if (state.ap <= 0) {
    toast('No actions left', 'End the day to refresh your action points.', 'bad');
    return;
  }
  if (!state.students.length) {
    toast('Nobody to teach', 'New students arrive each morning. Try running ads.', 'bad');
    return;
  }

  const students = [...state.students].sort((a, b) => a.patience - b.patience);
  let student = students.find((s) => s.id === preselectId) || students[0];
  let instructor = state.instructors.find((i) => instructorAvailable(i)) || state.instructors[0];
  let vehicle = state.vehicles.find((v) => v.cls === student.cls && vehicleAvailable(v, student.cls)) || null;

  const overlay = openModal({
    kicker: 'Dispatch',
    title: 'Book a lesson',
    wide: true,
    footer: `<span class="hint" id="lesson-hint">−1 action point</span>
      <div class="foot-actions">
        <button class="btn btn-ghost" data-close-modal>Cancel</button>
        <button class="btn btn-gold" id="confirm-teach">Teach lesson ${icon('arrow')}</button>
      </div>`
  });

  const body = overlay.querySelector('.modal-body');

  function valid() {
    return Boolean(student && instructor && vehicle
      && instructorAvailable(instructor)
      && vehicleAvailable(vehicle, student.cls));
  }

  function quote() {
    if (!student) return '';
    const rain = hasEffect(state, 'rain');
    const fee = Math.round((vehicle ? vehicle.fee * (rain ? 0.8 : 1) : 0) / 500) * 500;
    const odds = paymentOdds(state, student);
    const showOdds = Boolean(state.flags.analytics);
    const risk = odds >= 0.78 ? 'Low' : odds >= 0.55 ? 'Medium' : 'High';
    const riskColor = odds >= 0.78 ? 'var(--green)' : odds >= 0.55 ? 'var(--gold)' : 'var(--rose)';
    return `<div class="quote">
      <div class="quote-row"><span>Lesson fee</span><b>${student.prepaid ? 'Prepaid' : `${fmt(fee)} FCFA`}</b></div>
      <div class="quote-row"><span>Payment risk</span><b style="color:${riskColor}">${showOdds ? `${Math.round(odds * 100)}% clear` : risk}</b></div>
      <div class="quote-row"><span>Progress</span><b>${student.progress}% → ${Math.min(100, student.progress + Math.max(25, 22 + (instructor ? instructor.skill * 2 : 0)))}%</b></div>
      <div class="quote-row total"><span>You collect now</span><b>${student.prepaid ? '0' : `${fmt(Math.round(fee * odds / 500) * 500)} est.`}</b></div>
      <p class="quote-note">${student.prepaid ? 'Course paid up front. No mobile-money risk on this lesson.' : rain ? 'Rain is suppressing today\'s lesson fees by 20%.' : 'If MoMo fails, the fee moves to receivables. Chase it with a reminder.'}</p>
    </div>`;
  }

  function paint() {
    const matchingVehicles = state.vehicles.filter((v) => v.cls === student.cls);
    if (!matchingVehicles.includes(vehicle)) {
      vehicle = matchingVehicles.find((v) => vehicleAvailable(v, student.cls)) || null;
    }
    if (!instructor || !instructorAvailable(instructor)) {
      instructor = state.instructors.find((i) => instructorAvailable(i)) || instructor;
    }

    body.innerHTML = `<div class="picker-grid">
      <div class="picker-col">
        <h4>Student <span>${students.length} waiting</span></h4>
        <div class="pick-list">
          ${students.map((s) => `<button class="pick ${s.id === student.id ? 'selected' : ''}" data-pick-student="${s.id}">
            <span class="avatar" style="--ac:${s.accent}">${ESC(initials(s.name))}</span>
            <span class="pick-copy"><b>${ESC(s.name)}</b><small>${classLabel(s.cls)} · ${s.patience}d patience · ${s.progress}%</small></span>
            ${s.receivable > 0 ? `<span class="pick-tag muted">${money(s.receivable)} due</span>` : ''}
          </button>`).join('')}
        </div>
      </div>
      <div>
        <div class="picker-col">
          <h4>Instructor <span>${driverCapacity(state)} lessons left</span></h4>
          <div class="pick-list">
            ${state.instructors.map((i) => {
              const free = instructorAvailable(i);
              const slots = instructorSlots(i);
              return `<button class="pick ${instructor && i.id === instructor.id ? 'selected' : ''} ${free ? '' : 'is-out'}" data-pick-instructor="${i.id}">
                <span class="avatar" style="--ac:${i.accent}">${ESC(initials(i.name))}</span>
                <span class="pick-copy"><b>${ESC(i.name)}</b><small>Skill ${i.skill}/5 · ${free ? `${Math.round(i.energy)}% energy` : 'resting'}</small></span>
                <span class="pick-tag ${free ? '' : 'muted'}">${free ? `${slots} left` : 'tired'}</span>
              </button>`;
            }).join('')}
          </div>
        </div>
        <div class="picker-col" style="margin-top:12px">
          <h4>Vehicle <span>${matchingVehicles.filter((v) => vehicleAvailable(v, student.cls)).length} ready</span></h4>
          <div class="pick-list">
            ${matchingVehicles.length ? matchingVehicles.map((v) => {
              const ready = vehicleAvailable(v, student.cls);
              return `<button class="pick ${vehicle && v.id === vehicle.id ? 'selected' : ''} ${ready ? '' : 'is-out'}" data-pick-vehicle="${v.id}">
                <span class="vehicle-icon" style="--vc:${v.accent};width:29px;height:29px;flex-basis:29px">${icon(v.icon)}</span>
                <span class="pick-copy"><b>${ESC(v.name)}</b><small>${Math.round(v.condition)}% condition · ${money(v.fee)} fee</small></span>
                <span class="pick-tag ${ready ? '' : 'muted'}">${ready ? 'ready' : 'needs service'}</span>
              </button>`;
            }).join('') : `<div class="pick-empty">No ${student.cls === 'truck' ? 'truck' : 'car'} in the fleet. Buy one or switch the student's class.</div>`}
          </div>
        </div>
      </div>
    </div>
    ${quote()}`;

    const confirm = overlay.querySelector('#confirm-teach');
    confirm.disabled = !valid();
    overlay.querySelector('#lesson-hint').textContent = valid()
      ? '−1 action point · payment risk applies'
      : 'Pick a free instructor and a roadworthy vehicle';
  }

  overlay.addEventListener('click', (event) => {
    const studentPick = event.target.closest('[data-pick-student]');
    if (studentPick) {
      student = state.students.find((s) => s.id === studentPick.dataset.pickStudent);
      vehicle = state.vehicles.find((v) => v.cls === student.cls && vehicleAvailable(v, student.cls)) || null;
      paint();
      sfx('click');
      return;
    }
    const instructorPick = event.target.closest('[data-pick-instructor]');
    if (instructorPick) {
      const candidate = state.instructors.find((i) => i.id === instructorPick.dataset.pickInstructor);
      if (!instructorAvailable(candidate)) {
        toast('Instructor needs rest', 'They are below 30% energy. Pick someone else or end the day.', 'bad');
        return;
      }
      instructor = candidate;
      paint();
      sfx('click');
      return;
    }
    const vehiclePick = event.target.closest('[data-pick-vehicle]');
    if (vehiclePick) {
      const candidate = state.vehicles.find((v) => v.id === vehiclePick.dataset.pickVehicle);
      if (!vehicleAvailable(candidate, student.cls)) {
        toast('Vehicle unavailable', 'Service it or pick another vehicle.', 'bad');
        return;
      }
      vehicle = candidate;
      paint();
      sfx('click');
      return;
    }
    if (event.target.closest('#confirm-teach')) {
      if (!valid()) return;
      const result = teach(state, { studentId: student.id, instructorId: instructor.id, vehicleId: vehicle.id });
      if (!result.ok) {
        toast('Lesson could not start', result.error, 'bad');
        return;
      }
      closeModal();
      persist();
      render();
      if (result.collected > 0) {
        toast(`Lesson taught · +${fmt(result.collected)} FCFA`, `${result.instructorName} took ${result.studentName} out on the road.`, 'money');
        sfx('cash');
      } else if (result.prepaid) {
        toast('Lesson taught · prepaid', `${result.studentName}'s course is already paid for.`, 'good');
        sfx('teach');
      } else {
        toast('Lesson taught · MoMo pending', `${result.studentName}'s fee is now in receivables.`, 'info');
        sfx('teach');
      }
      if (result.graduated) {
        toast(`Licence earned! ${result.studentName}`, '+25,000 FCFA bonus · +3 reputation', 'good', 4600);
        sfx('grad');
        confettiBurst(window.innerWidth / 2, window.innerHeight * 0.4, 110);
      }
    }
  });

  paint();
}

/* ---------------- fees, service, market ---------------- */

function openCollectModal() {
  const debtors = state.students.filter((s) => s.receivable > 0)
    .sort((a, b) => b.receivable - a.receivable);
  if (!debtors.length) {
    toast('Fees are current', 'Nobody owes you a franc right now.', 'good');
    return;
  }

  const overlay = openModal({
    kicker: 'Mobile money',
    title: 'Chase outstanding fees',
    footer: `<span class="hint">One reminder costs 1 action point</span>
      <div class="foot-actions"><button class="btn btn-ghost" data-close-modal>Close</button></div>`,
    body: `<p class="modal-lede">Every reminder is a shot at clearing a pending MoMo payment. Failures dent morale and patience.</p>
      <div class="list-rows">${debtors.map((s) => {
        const odds = collectionOdds(state, s);
        const label = state.flags.analytics ? `${Math.round(odds * 100)}% clear chance` : odds > 0.75 ? 'Good odds' : odds > 0.5 ? 'Fair odds' : 'Tough odds';
        return `<div class="row-card">
          <span class="avatar" style="--ac:${s.accent}">${ESC(initials(s.name))}</span>
          <div class="grow"><b>${ESC(s.name)}</b><small>${s.patience} days left · ${label}</small></div>
          <span class="amount">${fmt(s.receivable)}</span>
          <button class="btn ${odds > 0.7 ? 'btn-gold' : ''}" data-collect="${s.id}">${icon('phone')} Remind</button>
        </div>`;
      }).join('')}</div>`
  });

  overlay.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-collect]');
    if (!btn) return;
    const result = collect(state, btn.dataset.collect);
    if (!result.ok) {
      toast('Could not send reminder', result.error, 'bad');
      return;
    }
    closeModal();
    persist();
    render();
    if (result.success) {
      toast(`Payment cleared · +${fmt(result.amount)} FCFA`, `${result.studentName} paid after the MoMo reminder.`, 'money');
      sfx('cash');
    } else {
      toast('Still pending', `${result.studentName} ignored the reminder. Morale dropped.`, 'bad');
      sfx('bad');
    }
  });
}

function openServiceModal(vehicleId = null) {
  const vehicles = [...state.vehicles].sort((a, b) => a.condition - b.condition);
  if (!vehicles.length) return;

  const overlay = openModal({
    kicker: 'Fleet',
    title: 'Service the fleet',
    footer: `<span class="hint">${fmt(SERVICE_COST)} FCFA + 1 action point per service</span>
      <div class="foot-actions"><button class="btn btn-ghost" data-close-modal>Close</button></div>`,
    body: `<p class="modal-lede">A service restores <b>+40 condition</b>. Cars below 15% cannot teach, and neglected vehicles break down on the road.</p>
      <div class="list-rows">${vehicles.map((v) => {
        const pct = Math.round(v.condition);
        const color = pct < 30 ? 'var(--rose)' : pct < 60 ? 'var(--gold)' : 'var(--teal)';
        const can = pct < 100 && state.cash >= SERVICE_COST;
        return `<div class="row-card ${vehicleId === v.id ? 'highlight' : ''}">
          <span class="vehicle-icon" style="--vc:${v.accent}">${icon(v.icon)}</span>
          <div class="grow"><b>${ESC(v.name)}</b><small>${pct}% condition · ${v.lessonsToday}/4 lessons today</small>
            <div class="meter" style="margin-top:5px"><i style="width:${pct}%;background:${color}"></i></div>
          </div>
          <button class="btn btn-gold" data-service="${v.id}" ${can ? '' : 'disabled'}>${icon('wrench')} ${pct >= 100 ? 'Perfect' : `${money(SERVICE_COST / 1000)}k`}</button>
        </div>`;
      }).join('')}</div>`
  });

  overlay.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-service]');
    if (!btn) return;
    const result = service(state, btn.dataset.service);
    if (!result.ok) {
      toast('Service failed', result.error, 'bad');
      return;
    }
    closeModal();
    persist();
    render();
    toast(`${result.vehicleName} serviced`, `Condition restored to ${result.condition}%.`, 'good');
    sfx('buy');
  });
}

function doMarketing() {
  const result = marketing(state);
  if (!result.ok) {
    toast('Ad push failed', result.error, 'bad');
    return;
  }
  persist();
  render();
  toast('Ad push live', 'Radio and Facebook booked. +2 leads expected tomorrow.', 'good');
  sfx('buy');
}

function doCompliance() {
  const result = complianceSweep(state);
  if (!result.ok) {
    toast('Compliance sweep failed', result.error, 'bad');
    return;
  }
  persist();
  render();
  toast('Compliance sweep complete', `Consent records and ROPA updated. Compliance is now ${Math.round(result.compliance)}%.`, 'good');
  sfx('buy');
}

function openBuyVehicleModal() {
  const overlay = openModal({
    kicker: 'Capital',
    title: 'Expand the fleet',
    wide: true,
    footer: `<span class="hint">Cash on hand: ${fmt(state.cash)} FCFA</span>
      <div class="foot-actions"><button class="btn btn-ghost" data-close-modal>Close</button></div>`,
    body: `<p class="modal-lede">Every car adds up to four lessons per day. Trucks unlock C-licence students and the richest fees in the city.</p>
      <div class="buy-grid">${VEHICLE_CATALOG.map((v) => {
        const owned = state.vehicles.filter((x) => x.key === v.key).length;
        const can = state.cash >= v.price;
        return `<div class="buy-card">
          <div class="vc-icon" style="--vc:${v.accent}">${icon(v.icon)}</div>
          <div><h4>${ESC(v.name)}</h4><p>${ESC(v.blurb)}</p></div>
          <div class="buy-stats">
            <span class="chip">${v.cls === 'truck' ? 'Permis C' : 'Permis B'}</span>
            <span class="chip">${money(v.fee)} / lesson</span>
            <span class="chip">${money(v.upkeep)} / day</span>
            ${owned ? `<span class="chip">${owned} owned</span>` : ''}
          </div>
          <div class="buy-price"><b>${money(v.price)}</b><small>FCFA</small></div>
          <button class="btn ${can ? 'btn-gold' : ''}" data-buy-vehicle="${v.key}" ${can ? '' : 'disabled'}>${can ? 'Buy vehicle' : 'Not enough cash'}</button>
        </div>`;
      }).join('')}</div>`
  });

  overlay.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-buy-vehicle]');
    if (!btn) return;
    const result = buyVehicle(state, btn.dataset.buyVehicle);
    if (!result.ok) {
      toast('Purchase failed', result.error, 'bad');
      return;
    }
    closeModal();
    persist();
    render();
    toast(`${result.vehicle} delivered`, `−${fmt(result.price)} FCFA. It is road-ready now.`, 'good');
    sfx('buy');
  });
}

function openHireModal() {
  const overlay = openModal({
    kicker: 'Recruiting',
    title: 'Hire an instructor',
    footer: `<span class="hint">Candidates refresh every morning</span>
      <div class="foot-actions"><button class="btn btn-ghost" data-close-modal>Close</button></div>`,
    body: `<p class="modal-lede">Skill drives student progress and morale. Daily salary is paid automatically at the end of each day.</p>
      <div class="list-rows">${state.candidates.length ? state.candidates.map((c) => {
        const can = state.cash >= c.fee;
        return `<div class="row-card">
          <span class="avatar" style="--ac:${c.accent}">${ESC(initials(c.name))}</span>
          <div class="grow"><b>${ESC(c.name)}</b><small><span class="stars">${'★'.repeat(c.skill)}${'☆'.repeat(5 - c.skill)}</span> · ${money(c.salary)} FCFA/day · ${money(c.fee)} signing fee</small></div>
          <button class="btn ${can ? 'btn-gold' : ''}" data-hire="${c.id}" ${can ? '' : 'disabled'}>${can ? 'Hire' : 'Too costly'}</button>
        </div>`;
      }).join('') : '<div class="pick-empty">No candidates today. Check again after the next day rolls over.</div>'}</div>`
  });

  overlay.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-hire]');
    if (!btn) return;
    const result = hire(state, btn.dataset.hire);
    if (!result.ok) {
      toast('Hiring failed', result.error, 'bad');
      return;
    }
    closeModal();
    persist();
    render();
    toast(`${result.name} joins the team`, 'They are ready to take a lesson today.', 'good');
    sfx('buy');
  });
}

function openUpgradeModal(key) {
  const upgrade = UPGRADES.find((u) => u.key === key);
  if (!upgrade) return;
  const owned = Boolean(state.flags[key]);
  const can = !owned && state.cash >= upgrade.price;

  const overlay = openModal({
    kicker: 'DES platform',
    title: upgrade.name,
    footer: `<span class="hint">${owned ? 'Installed and running' : `${fmt(upgrade.price)} FCFA one-off`}</span>
      <div class="foot-actions">
        <button class="btn btn-ghost" data-close-modal>Close</button>
        <button class="btn ${can ? 'btn-gold' : ''}" id="buy-upgrade" ${can ? '' : 'disabled'}>${owned ? 'Installed' : can ? 'Install upgrade' : 'Not enough cash'}</button>
      </div>`,
    body: `<div class="upgrade-detail">
        <div class="big-icon">${icon(owned ? 'check' : upgrade.icon)}</div>
        <div><p>${ESC(upgrade.blurb)}</p>
          <div class="perks">${upgrade.perks.map((p) => `<div class="perk">${icon('check')}<span>${ESC(p)}</span></div>`).join('')}</div>
        </div>
      </div>`
  });

  overlay.querySelector('#buy-upgrade')?.addEventListener('click', () => {
    const result = buyUpgrade(state, key);
    if (!result.ok) {
      toast('Upgrade failed', result.error, 'bad');
      return;
    }
    closeModal();
    persist();
    render();
    toast(`${upgrade.name} is live`, 'The platform just got stronger.', 'good');
    sfx('buy');
    confettiBurst(window.innerWidth / 2, 120, 45);
  });
}

/* ---------------- help & restart ---------------- */

function openHelpModal() {
  openModal({
    kicker: 'Field manual',
    title: 'How to run the month',
    wide: true,
    footer: `<span class="hint">Progress saves automatically</span>
      <div class="foot-actions">
        <button class="btn btn-ghost" data-close-modal>Close</button>
        <button class="btn btn-danger" id="btn-restart">Restart month</button>
      </div>`,
    body: `<div class="help-grid">
      <div class="help-card"><h4>${icon('wheel')} Teach lessons</h4><p>Pick a waiting student, a free instructor and a matching vehicle. Each lesson earns the vehicle fee, unless MoMo fails and the fee lands in receivables.</p></div>
      <div class="help-card"><h4>${icon('phone')} Chase fees</h4><p>Send MoMo reminders to clear receivables. Failures dent morale and patience, so time your reminders well.</p></div>
      <div class="help-card"><h4>${icon('wrench')} Keep the fleet alive</h4><p>Cars below 15% condition cannot teach. Service them for ${money(SERVICE_COST)} FCFA before they break down.</p></div>
      <div class="help-card"><h4>${icon('shield')} Protect compliance</h4><p>Compliance decays every day. Sweep the paperwork to stay near the 70 target, or risk fines and a revoked licence.</p></div>
      <div class="help-card"><h4>${icon('users')} Grow reputation</h4><p>Graduations raise reputation, dropouts and ignored parents sink it. Reputation controls how many new students walk in each morning.</p></div>
      <div class="help-card"><h4>${icon('user')} Hire for capacity</h4><p>Instructors tire after a few lessons. Check the dispatch chip: when fewer lessons are possible than actions left, hire another instructor.</p></div>
      <div class="help-card"><h4>${icon('calendar')} Plan the month</h4><p>Ending the day refreshes actions, pays rent and salaries, rests the team and brings new learners. The final audit lands after day 30.</p></div>
      <div class="help-card"><h4>${icon('spark')} Install upgrades</h4><p>Spend profit on platform features: SMS reminders, offline mode, analytics, compliance vault, annual prepay and referrals.</p></div>
    </div>
    <div class="help-foot"><b>Goal:</b> by day 30, graduate 12 students, bank 800,000 FCFA, reach 55 reputation and keep compliance at 70. Shortcuts: <span class="kbd">T</span> teach, <span class="kbd">C</span> fees, <span class="kbd">S</span> service, <span class="kbd">M</span> ads, <span class="kbd">K</span> compliance, <span class="kbd">N</span> end day.<br/><button class="sound-toggle" id="help-sound">${icon(state.muted ? 'mute' : 'sound')} Sound: ${state.muted ? 'off' : 'on'}</button></div>`
  });

  $('#help-sound')?.addEventListener('click', (event) => {
    toggleSound();
    const btn = event.currentTarget;
    btn.innerHTML = `${icon(state.muted ? 'mute' : 'sound')} Sound: ${state.muted ? 'off' : 'on'}`;
  });

  $('#btn-restart')?.addEventListener('click', () => {
    closeModal();
    const overlay = openModal({
      kicker: 'Danger',
      title: 'Restart the month?',
      footer: `<span class="hint">This wipes the current save</span>
        <div class="foot-actions"><button class="btn btn-ghost" data-close-modal>Keep playing</button><button class="btn btn-danger" id="confirm-restart">Restart</button></div>`,
      body: `<p class="modal-lede">You will lose this month's ledger, graduates and installed upgrades. The city will give you a clean slate.</p>`
    });
    overlay.querySelector('#confirm-restart')?.addEventListener('click', () => {
      closeModal();
      clearConfetti();
      wipeSave();
      state = createGame();
      lastCash = null;
      persist();
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      toast('A fresh month begins', 'Day 1. Three learners are waiting.', 'info');
    });
  });
}

/* ---------------- day summary & end ---------------- */

function endDay() {
  if (!state || state.ended || currentModal) return;
  const summary = advanceDay(state);
  if (!summary) return;
  persist();
  render();
  sfx('day');
  showSummary(summary);
}

function showSummary(summary) {
  const totalCosts = summary.costs + summary.dailyCosts;
  const net = summary.revenue + (summary.prepaidCash || 0) - totalCosts;
  const eventIcon = summary.event
    ? ['rain', 'fuel', 'momo', 'inspection'].includes(summary.event.icon) ? 'road'
      : ['viral', 'dpa'].includes(summary.event.icon) ? 'spark' : 'spark'
    : 'spark';

  const overlay = openModal({
    kicker: summary.ended ? 'Month closed' : `Day ${summary.day} complete`,
    title: summary.ended ? 'The ledger is closed' : `Day ${summary.nextDay} is waiting`,
    dismissible: !summary.ended,
    footer: `<span class="hint">Cash on hand: <b style="color:var(--gold)">${fmt(summary.cashAfter)} FCFA</b></span>
      <div class="foot-actions">
        <button class="btn btn-gold" id="summary-next">${summary.ended ? 'See month results' : `Start day ${summary.nextDay}`} ${icon('arrow')}</button>
      </div>`,
    body: `<div class="summary-hero">
      <div class="summary-day"><small>DAY</small><b>${summary.day}</b></div>
      <div>
        <h4>${summary.grads > 0 ? `${summary.grads} learner${summary.grads === 1 ? '' : 's'} graduated today` : net >= 0 ? 'The books are in the black' : 'A costly day in Douala'}</h4>
        <p>${summary.lessons} lesson${summary.lessons === 1 ? '' : 's'} taught · ${summary.arrivals.length} new learner${summary.arrivals.length === 1 ? '' : 's'} on the board</p>
      </div>
    </div>
    <div class="ledger">
      <div class="ledger-row"><span>Lesson & fee revenue</span><b class="pos">+${fmt(summary.revenue)}</b></div>
      ${summary.prepaidCash ? `<div class="ledger-row"><span>Prepaid enrolments</span><b class="pos">+${fmt(summary.prepaidCash)}</b></div>` : ''}
      <div class="ledger-row"><span>Daily overheads</span><b class="neg">−${fmt(summary.dailyCosts)}</b></div>
      ${summary.costs > 0 ? `<div class="ledger-row"><span>Actions & purchases</span><b class="neg">−${fmt(summary.costs)}</b></div>` : ''}
      <div class="ledger-row total"><span>Net for the day</span><b style="color:${net >= 0 ? 'var(--green)' : 'var(--rose)'}">${net >= 0 ? '+' : '−'}${fmt(Math.abs(net))} FCFA</b></div>
    </div>
    <div class="summary-grid">
      <div class="summary-stat"><b>${summary.lessons}</b><span>Lessons</span></div>
      <div class="summary-stat"><b>${summary.grads}</b><span>Graduates</span></div>
      <div class="summary-stat"><b>${summary.arrivals.length}</b><span>New leads</span></div>
      <div class="summary-stat"><b>${summary.churn.length}</b><span>Dropouts</span></div>
    </div>
    ${summary.event ? `<div class="event-card ${summary.event.tone === 'good' ? 'good' : summary.event.tone === 'info' ? 'info' : ''}">
      <span class="ev-icon">${icon(eventIcon)}</span>
      <div><b>${ESC(summary.event.title)}</b><p>${ESC(summary.event.text)}</p></div>
    </div>` : ''}
    ${summary.arrivals.length ? `<p class="arrivals"><b>New on the board:</b> ${summary.arrivals.map(ESC).join(', ')}.</p>` : ''}
    ${summary.churn.length ? `<p class="arrivals" style="color:var(--rose)"><b>Left waiting:</b> ${summary.churn.map(ESC).join(', ')}.</p>` : ''}
    ${summary.missed ? `<p class="arrivals" style="color:var(--rose)"><b>${summary.missed} enquiries missed</b> — the board was full or demand outstripped capacity.</p>` : ''}`
  });

  overlay.querySelector('#summary-next')?.addEventListener('click', () => {
    closeModal();
    if (summary.ended) {
      openEndScreen();
    } else {
      toast(`Day ${summary.nextDay}`, `${maxAp(state)} actions available. Make them count.`, 'info', 2600);
      render();
    }
  });
}

function openEndScreen() {
  if (!state) return;
  clearConfetti();
  const report = finalReport(state);
  const reason = state.ended === 'bankrupt' ? 'You ran out of cash. The bank has closed the account.'
    : state.ended === 'license' ? 'Compliance hit zero. The ministry revoked your operating licence.'
      : state.ended === 'boycott' ? 'Reputation collapsed. Parents organised a boycott.'
        : report.passed ? 'All four targets cleared. Douala knows your name.'
          : 'The month ended short of the targets. The city expects more next time.';

  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `<div class="end-screen" role="dialog" aria-modal="true" aria-label="Month results">
    <div class="grade-wrap">
      <div class="grade">${report.grade}</div>
      <div class="end-copy">
        <span class="eyebrow">Month one · final report</span>
        <h2>${report.passed ? 'The city licence is yours.' : state.ended === 'complete' ? 'Not quite there.' : 'The month ends early.'}</h2>
        <p>${reason}</p>
        <div class="end-score"><b>${money(report.score)}</b><span>final score</span></div>
      </div>
    </div>
    <div class="end-grid">
      <div class="summary-stat"><b>${state.grads}${state.grads < 12 ? '<small style="font-size:10px;color:var(--dim)">/12</small>' : ''}</b><span>Graduates</span></div>
      <div class="summary-stat"><b>${money(state.cash)}</b><span>Cash</span></div>
      <div class="summary-stat"><b>${Math.round(state.rep)}</b><span>Reputation</span></div>
      <div class="summary-stat"><b>${Math.round(state.compliance)}</b><span>Compliance</span></div>
    </div>
    <div class="breakdown">
      ${report.breakdown.map((row) => `<div class="ledger-row"><span>${ESC(row.label)}</span><b class="${row.value >= 0 ? 'pos' : 'neg'}">${row.value >= 0 ? '+' : '−'}${fmt(Math.abs(row.value))}</b></div>`).join('')}
    </div>
    <div class="end-actions">
      <button class="btn btn-gold" id="play-again">${icon('refresh')} Run it back</button>
      <button class="btn btn-ghost" id="share-result">${icon('spark')} Copy result</button>
    </div>
    <p class="end-note">Targets: 12 graduates · 800,000 FCFA · 55 reputation · 70 compliance. Grades reward cash, graduates, reputation, compliance and lessons taught; dropouts cost you. Built by Data Edge Systems — FCFA, Douala, always.

${report.passed ? 'Thank you for keeping the roads safer.' : 'Every operator loses a month before they win one.'}</p>
  </div>`;
  $('#modal-root').appendChild(overlay);
  document.body.classList.add('modal-open');
  currentModal = overlay;

  if (report.passed) {
    sfx('grad');
    confettiBurst(window.innerWidth / 2, window.innerHeight * 0.28, 160);
    window.setTimeout(() => confettiBurst(window.innerWidth * 0.25, window.innerHeight * 0.3, 80), 280);
    window.setTimeout(() => confettiBurst(window.innerWidth * 0.75, window.innerHeight * 0.3, 80), 460);
  } else {
    sfx('bad');
  }

  overlay.querySelector('#play-again')?.addEventListener('click', () => {
    closeModal();
    clearConfetti();
    wipeSave();
    state = createGame();
    lastCash = null;
    persist();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('A fresh month begins', 'Three learners are waiting. Make day one count.', 'info');
  });

  overlay.querySelector('#share-result')?.addEventListener('click', async () => {
    const text = `Data Edge TMS — Driving School Tycoon\nGrade ${report.grade} · ${money(report.score)} pts\n${state.grads} graduates · ${money(state.cash)} FCFA · ${Math.round(state.rep)} rep · ${Math.round(state.compliance)} compliance`;
    try {
      await navigator.clipboard.writeText(text);
      toast('Result copied', 'Paste it anywhere you like.', 'good');
    } catch {
      toast('Could not copy', 'Your browser blocked clipboard access.', 'bad');
    }
  });
}

/* ---------------- actions router ---------------- */

function handleAction(action) {
  if (!state || state.ended) return;
  if (state.ap <= 0) {
    toast('No actions left today', 'End the day to refresh your action points.', 'bad');
    return;
  }
  switch (action) {
    case 'teach': openLessonModal(); break;
    case 'collect': openCollectModal(); break;
    case 'service': openServiceModal(); break;
    case 'marketing': doMarketing(); break;
    case 'compliance': doCompliance(); break;
    default: break;
  }
}

/* ---------------- start / boot ---------------- */

function beginGame(fresh = true) {
  ensureAudio();
  clearConfetti();
  if (fresh) {
    wipeSave();
    state = createGame();
  } else {
    state = loadGame() || createGame();
  }
  lastCash = null;
  $('#start-screen').classList.add('is-hidden');
  $('#game').classList.remove('is-hidden');
  document.body.classList.remove('modal-open');
  render();
  persist();
  if (fresh) {
    sfx('day');
    toast('Day 1 · Douala', 'Three learners are waiting. Book your first lesson.', 'info', 4200);
    window.setTimeout(() => {
      if (state && state.lessons === 0) {
        toast('Tip', 'Book lessons to earn cash, then end the day to bring in new leads.', 'info', 4800);
      }
    }, 1600);
  } else if (state.ended) {
    openEndScreen();
  }
}

function toggleSound() {
  ensureAudio();
  state.muted = !state.muted;
  persist();
  renderHud();
  if (!state.muted) sfx('click');
}

function openStart() {
  $('#start-screen').classList.remove('is-hidden');
  $('#game').classList.add('is-hidden');
  const cont = $('#btn-continue');
  cont.hidden = !hasSave();
}

function boot() {
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);
  document.addEventListener('pointerdown', ensureAudio, { once: true });

  $('#btn-start').addEventListener('click', () => beginGame(true));
  $('#btn-continue').addEventListener('click', () => beginGame(false));

  $('#btn-sound').addEventListener('click', toggleSound);
  $('#btn-help').addEventListener('click', openHelpModal);
  $('#btn-end-day').addEventListener('click', endDay);
  $('#btn-end-day-mobile').addEventListener('click', endDay);

  document.addEventListener('click', (event) => {
    const book = event.target.closest('[data-book]');
    if (book) { openLessonModal(book.dataset.book); return; }

    const serviceBtn = event.target.closest('[data-service-vehicle]');
    if (serviceBtn) { openServiceModal(serviceBtn.dataset.serviceVehicle); return; }

    const upgrade = event.target.closest('[data-upgrade]');
    if (upgrade) { openUpgradeModal(upgrade.dataset.upgrade); return; }

    const action = event.target.closest('[data-action]');
    if (action) { handleAction(action.dataset.action); return; }

    const open = event.target.closest('[data-open]');
    if (open) {
      if (open.dataset.open === 'buy-vehicle') openBuyVehicleModal();
      if (open.dataset.open === 'hire') openHireModal();
      return;
    }

    const close = event.target.closest('[data-close-modal]');
    if (close) { closeModal(); return; }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (currentModal && currentModal.querySelector('.modal-x')) {
        closeModal();
        event.preventDefault();
      }
      return;
    }
    if (!state || state.ended || currentModal) return;
    if (event.target.matches('input, textarea, select')) return;
    const key = event.key.toLowerCase();
    if (key === 't') { event.preventDefault(); handleAction('teach'); }
    if (key === 'c') { event.preventDefault(); handleAction('collect'); }
    if (key === 's') { event.preventDefault(); handleAction('service'); }
    if (key === 'm') { event.preventDefault(); handleAction('marketing'); }
    if (key === 'k') { event.preventDefault(); handleAction('compliance'); }
    if (key === 'n') { event.preventDefault(); endDay(); }
  });

  const cont = $('#btn-continue');
  cont.hidden = !hasSave();

  // A saved game from a previous visit is resumable, but never auto-started.
  // This keeps the title screen stable for capture and first-time players.
}

boot();
