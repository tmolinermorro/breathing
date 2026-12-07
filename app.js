'use strict';

/* ================== Datos ================== */

// Fases: [inspiración, apnea tras inspirar, espiración, apnea tras espirar] en segundos
const PRESETS = [
  {
    id: 'res55', name: 'Resonancia 5:5', badge: 'Más evidencia',
    desc: 'Inspira 5 s · espira 5 s', phases: [5, 0, 5, 0],
  },
  {
    id: 'res5555', name: 'Resonancia 5,5:5,5',
    desc: 'Inspira 5,5 s · espira 5,5 s', phases: [5.5, 0, 5.5, 0],
  },
  {
    id: 'larga46', name: 'Espiración larga 4:6',
    desc: 'Inspira 4 s · espira 6 s', phases: [4, 0, 6, 0],
  },
  {
    id: 'cuadrada', name: 'Cuadrada', badge: 'Extra', alt: true,
    desc: 'Inspira 4 · mantén 4 · espira 4 · mantén 4', phases: [4, 4, 4, 4],
  },
  {
    id: '478', name: '4-7-8', badge: 'Extra', alt: true,
    desc: 'Inspira 4 · mantén 7 · espira 8', phases: [4, 7, 8, 0],
  },
];

const PHASES = [
  { key: 'in', label: 'Inspira', color: '--inhale', tone: 440 },
  { key: 'hold1', label: 'Mantén', color: '--hold', tone: 392 },
  { key: 'out', label: 'Espira', color: '--exhale', tone: 330 },
  { key: 'hold2', label: 'Mantén', color: '--hold', tone: 392 },
];

const CUSTOM_FIELDS = [
  { name: 'Inspiración', min: 1 },
  { name: 'Apnea (llenos)', min: 0 },
  { name: 'Espiración', min: 1 },
  { name: 'Apnea (vacíos)', min: 0 },
];

const MIN_SCALE = 0.45;
const MAX_SCALE = 1;

/* ================== Almacenamiento ================== */

const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem('respira:' + key);
      return v === null ? fallback : JSON.parse(v);
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('respira:' + key, JSON.stringify(value)); } catch { /* sin almacenamiento */ }
  },
};

const settings = Object.assign({ minutes: 10, sound: true, vibrate: true, vibLevel: 2 }, store.get('settings', {}));
let custom = store.get('custom', [4, 2, 6, 2]);

/* ================== Utilidades ================== */

const $ = (sel) => document.querySelector(sel);
const fmtNum = (n) => (Math.round(n * 10) / 10).toLocaleString('es-ES');
const rpm = (phases) => 60 / phases.reduce((a, b) => a + b, 0);
const fmtTime = (s) => {
  s = Math.max(0, Math.ceil(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const patternText = (p) => {
  const parts = [fmtNum(p[0])];
  if (p[1]) parts.push(fmtNum(p[1]));
  parts.push(fmtNum(p[2]));
  if (p[3]) parts.push(fmtNum(p[3]));
  return parts.join(p[1] || p[3] ? '-' : ':');
};
const ease = (f) => 0.5 - Math.cos(Math.PI * f) / 2;

/* ================== Vistas ================== */

const viewStack = [];
function show(id, push = true) {
  const current = document.querySelector('.view.active');
  if (push && current) viewStack.push(current.id);
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === id));
  window.scrollTo(0, 0);
}
function back() { show(viewStack.pop() || 'view-home', false); }
document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', back));

/* ================== Inicio ================== */

function renderPresets() {
  const wrap = $('#presets');
  wrap.innerHTML = '';
  PRESETS.forEach((p) => {
    const btn = document.createElement('button');
    btn.className = 'preset';
    btn.innerHTML = `
      <div class="txt">
        <h2>${p.name}${p.badge ? `<span class="badge${p.alt ? ' alt' : ''}">${p.badge}</span>` : ''}</h2>
        <p class="meta">${p.desc} · ${fmtNum(rpm(p.phases))} resp/min</p>
      </div>
      <span class="play" aria-hidden="true">▶</span>`;
    btn.addEventListener('click', () => startSession(p.name, p.phases));
    wrap.appendChild(btn);
  });
}

function renderSettings() {
  document.querySelectorAll('#durations button').forEach((b) => {
    b.classList.toggle('on', Number(b.dataset.min) === settings.minutes);
  });
  $('#opt-sound').checked = settings.sound;
  $('#opt-vibrate').checked = settings.vibrate && canVibrate;
  $('#vib-level').value = settings.vibLevel;
  $('#vib-level-row').hidden = !(settings.vibrate && canVibrate);
  if (!canVibrate) {
    $('#opt-vibrate').disabled = true;
    $('#opt-vibrate').nextElementSibling.textContent = 'Vibración (no disponible aquí)';
  }
}

document.querySelectorAll('#durations button').forEach((b) => {
  b.addEventListener('click', () => {
    settings.minutes = Number(b.dataset.min);
    store.set('settings', settings);
    renderSettings();
  });
});
$('#opt-sound').addEventListener('change', (e) => { settings.sound = e.target.checked; store.set('settings', settings); });
$('#opt-vibrate').addEventListener('change', (e) => {
  settings.vibrate = e.target.checked;
  store.set('settings', settings);
  $('#vib-level-row').hidden = !(settings.vibrate && canVibrate);
});
$('#vib-level').addEventListener('input', (e) => {
  settings.vibLevel = Number(e.target.value);
  store.set('settings', settings);
});
// Al soltar el control, una muestra: una inspiración y una espiración de 1,5 s.
$('#vib-level').addEventListener('change', () => {
  playVibration([...vibPulses(1500, true), 500, ...vibPulses(1500, false)]);
});

function renderCustom() {
  const wrap = $('#custom-steppers');
  wrap.innerHTML = '';
  CUSTOM_FIELDS.forEach((f, i) => {
    const el = document.createElement('div');
    el.className = 'stepper';
    el.innerHTML = `
      <div class="name"><span class="dot"></span>${f.name}</div>
      <div class="ctrl">
        <button aria-label="Restar medio segundo a ${f.name}">−</button>
        <span class="val">${fmtNum(custom[i])}<small> s</small></span>
        <button aria-label="Sumar medio segundo a ${f.name}">+</button>
      </div>`;
    el.querySelector('.dot').style.background = `var(${PHASES[i].color})`; // CSSOM: permitido por la CSP
    const [minus, plus] = el.querySelectorAll('button');
    minus.addEventListener('click', () => changeCustom(i, -0.5));
    plus.addEventListener('click', () => changeCustom(i, 0.5));
    wrap.appendChild(el);
  });
  $('#custom-meta').textContent = `${patternText(custom)} · ${fmtNum(rpm(custom))} resp/min`;
}

function changeCustom(i, delta) {
  const next = Math.min(30, Math.max(CUSTOM_FIELDS[i].min, custom[i] + delta));
  custom[i] = Math.round(next * 2) / 2;
  store.set('custom', custom);
  renderCustom();
}

$('#custom-play').addEventListener('click', () => startSession('Personalizada', custom.slice()));
$('#go-info').addEventListener('click', () => show('view-info'));
$('#go-history').addEventListener('click', () => { renderHistory(); show('view-history'); });

/* ================== Audio, vibración y pantalla ================== */

let audioCtx = null;
function ensureAudio() {
  if (!settings.sound) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { audioCtx = null; }
}

function tone(freq, duration = 0.45, delay = 0, volume = 0.18) {
  if (!settings.sound || !audioCtx) return;
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

const canVibrate = typeof navigator.vibrate === 'function';

/*
 * Vibración suave.
 * La API de vibración solo enciende o apaga el motor; no permite elegir la fuerza.
 * Para que sea suave se vibra a pulsos muy cortos (cada 40 ms, el motor solo está
 * encendido una fracción del tiempo): cuanto menor es esa fracción, más suave se nota.
 * El "sentido" se marca cambiando esa fracción a lo largo de la fase:
 *   inspirar → crece poco a poco (de casi nada a suave)
 *   espirar  → se apaga poco a poco (de suave a casi nada)
 */
const VIB_PERIOD = 40;          // ms por pulso
const VIB_CHUNK = 98;           // Chrome admite como mucho 99 valores por llamada
const VIB_MIN_DUTY = 0.08;      // al principio de inspirar / final de espirar
const vibMaxDuty = () => 0.14 + 0.07 * settings.vibLevel; // nivel 1..5 → 21 %..49 %
let vibTimer = null;

function vibPulses(ms, rising, skipMs = 0) {
  const n = Math.floor(ms / VIB_PERIOD);
  const maxDuty = vibMaxDuty();
  const out = [];
  for (let k = Math.floor(skipMs / VIB_PERIOD); k < n; k++) {
    const e = ease(n > 1 ? k / (n - 1) : 1);
    const duty = rising ? VIB_MIN_DUTY + (maxDuty - VIB_MIN_DUTY) * e : maxDuty - (maxDuty - VIB_MIN_DUTY) * e;
    const on = Math.max(1, Math.round(VIB_PERIOD * duty));
    out.push(on, VIB_PERIOD - on);
  }
  return out;
}

function softPulse(ms) {
  const on = Math.round(VIB_PERIOD * vibMaxDuty());
  const out = [];
  for (let k = 0; k < Math.floor(ms / VIB_PERIOD); k++) out.push(on, VIB_PERIOD - on);
  return out;
}

// Reproduce un patrón largo en tramos de 98 valores, encadenados con temporizadores.
function playVibration(pattern) {
  stopVibration();
  if (!settings.vibrate || !canVibrate || !pattern.length) return;
  let i = 0;
  const step = () => {
    if (i >= pattern.length) { vibTimer = null; return; }
    const chunk = pattern.slice(i, i + VIB_CHUNK);
    i += VIB_CHUNK;
    navigator.vibrate(chunk);
    vibTimer = setTimeout(step, chunk.reduce((a, b) => a + b, 0));
  };
  step();
}

function stopVibration() {
  clearTimeout(vibTimer);
  vibTimer = null;
  if (canVibrate) navigator.vibrate(0);
}

let wakeLock = null;
async function lockScreen() {
  try {
    if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
  } catch { wakeLock = null; }
}
function releaseScreen() {
  try { wakeLock && wakeLock.release(); } catch { /* ignorar */ }
  wakeLock = null;
}
document.addEventListener('visibilitychange', () => {
  if (!session || session.paused) return;
  if (document.visibilityState === 'visible') {
    lockScreen();
    session.lastPhase = -1; // al volver, retoma la vibración de la fase en curso
  } else {
    stopVibration();
  }
});

/* ================== Sesión ================== */

let session = null;
const COUNTDOWN = 3;

function startSession(name, phases) {
  ensureAudio();
  const cycle = phases.reduce((a, b) => a + b, 0);
  const cycles = Math.max(1, Math.round((settings.minutes * 60) / cycle));
  session = {
    name, phases, cycle, cycles,
    total: cycles * cycle,
    start: performance.now(),
    pausedAt: null,
    pausedTotal: 0,
    paused: false,
    lastPhase: -1,
    lastCount: null,
    raf: 0,
  };
  $('#session-name').textContent = name;
  $('#session-pattern').textContent = `${patternText(phases)} · ${fmtNum(60 / cycle)} resp/min`;
  $('#pause-btn').textContent = 'Pausa';
  setPhaseColor('--inhale');
  $('#bubble').style.transform = `scale(${MIN_SCALE})`;
  show('view-session');
  lockScreen();
  session.raf = requestAnimationFrame(tick);
}

function setPhaseColor(varName) {
  const color = getComputedStyle(document.documentElement).getPropertyValue(varName);
  document.documentElement.style.setProperty('--phase', color);
  $('#progress-bar').style.background = color;
}

function elapsedSeconds() {
  const now = session.paused ? session.pausedAt : performance.now();
  return (now - session.start - session.pausedTotal) / 1000 - COUNTDOWN;
}

function tick() {
  if (!session) return;
  const t = elapsedSeconds();

  // Cuenta atrás inicial
  if (t < 0) {
    const n = Math.ceil(-t);
    $('#phase-label').textContent = 'Prepárate';
    $('#phase-count').textContent = n;
    if (session.lastCount !== n) { session.lastCount = n; tone(523, 0.12, 0, 0.08); }
    $('#time-left').textContent = fmtTime(session.total);
    $('#cycles').textContent = `0 / ${session.cycles} ciclos`;
    session.raf = requestAnimationFrame(tick);
    return;
  }

  if (t >= session.total) { finishSession(true); return; }

  const inCycle = t % session.cycle;
  let acc = 0, idx = -1, lastIdx = 0;
  for (let i = 0; i < 4; i++) {
    if (session.phases[i] <= 0) continue;
    lastIdx = i;
    if (inCycle < acc + session.phases[i]) { idx = i; break; }
    acc += session.phases[i];
  }
  if (idx < 0) { idx = lastIdx; acc = session.cycle - session.phases[idx]; } // redondeo al final del ciclo
  const dur = session.phases[idx];
  const f = Math.min(1, (inCycle - acc) / dur);

  let scale;
  if (idx === 0) scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * ease(f);
  else if (idx === 1) scale = MAX_SCALE;
  else if (idx === 2) scale = MAX_SCALE - (MAX_SCALE - MIN_SCALE) * ease(f);
  else scale = MIN_SCALE;
  $('#bubble').style.transform = `scale(${scale.toFixed(4)})`;

  const phaseId = Math.floor(t / session.cycle) * 4 + idx;
  if (phaseId !== session.lastPhase) {
    session.lastPhase = phaseId;
    const ph = PHASES[idx];
    $('#phase-label').textContent = ph.label;
    setPhaseColor(ph.color);
    tone(ph.tone);
    // Inspirar y espirar: vibración suave durante toda la fase, creciente al inspirar
    // y decreciente al espirar. Apneas: sin vibración.
    // Sin apnea entre medias, se deja 0,5 s de silencio al final de la fase.
    if (idx === 0 || idx === 2) {
      const nextIdx = [1, 2, 3, 0, 1, 2, 3].slice(idx).find((j) => session.phases[j] > 0);
      const gapMs = nextIdx === 0 || nextIdx === 2 ? 500 : 60;
      const vibMs = dur * 1000 - gapMs;
      playVibration(vibPulses(vibMs, idx === 0, (inCycle - acc) * 1000));
    } else {
      stopVibration();
    }
  }
  $('#phase-count').textContent = Math.ceil(dur - (inCycle - acc));

  $('#time-left').textContent = fmtTime(session.total - t);
  $('#cycles').textContent = `${Math.min(session.cycles, Math.floor(t / session.cycle) + 1)} / ${session.cycles} ciclos`;
  $('#progress-bar').style.width = `${(t / session.total) * 100}%`;

  session.raf = requestAnimationFrame(tick);
}

function togglePause() {
  if (!session) return;
  if (session.paused) {
    session.pausedTotal += performance.now() - session.pausedAt;
    session.paused = false;
    session.pausedAt = null;
    $('#pause-btn').textContent = 'Pausa';
    session.lastPhase = -1; // retoma sonido y vibración de la fase en curso
    ensureAudio();
    lockScreen();
    session.raf = requestAnimationFrame(tick);
  } else {
    session.paused = true;
    session.pausedAt = performance.now();
    cancelAnimationFrame(session.raf);
    $('#pause-btn').textContent = 'Continuar';
    $('#phase-label').textContent = 'En pausa';
    $('#phase-count').textContent = '';
    stopVibration();
    releaseScreen();
  }
}

function finishSession(completed) {
  if (!session) return;
  cancelAnimationFrame(session.raf);
  const practiced = Math.max(0, Math.min(session.total, elapsedSeconds()));
  const s = session;
  session = null;
  stopVibration();
  releaseScreen();

  if (practiced >= 30) {
    const history = store.get('history', []);
    history.unshift({ date: new Date().toISOString(), name: s.name, pattern: patternText(s.phases), seconds: Math.round(practiced) });
    store.set('history', history.slice(0, 500));
  }

  if (completed) {
    tone(523, 0.6, 0); tone(659, 0.6, 0.18); tone(784, 0.9, 0.36);
    playVibration([...softPulse(240), 220, ...softPulse(240), 220, ...softPulse(400)]);
    $('#done-summary').textContent = `${s.name} · ${Math.round(practiced / 60)} min · ${s.cycles} ciclos`;
    viewStack.length = 0;
    viewStack.push('view-home');
    show('view-done', false);
  } else {
    viewStack.length = 0;
    show('view-home', false);
  }
}

$('#pause-btn').addEventListener('click', togglePause);
$('#session-close').addEventListener('click', () => finishSession(false));
$('#done-back').addEventListener('click', () => { viewStack.length = 0; show('view-home', false); });

/* ================== Historial ================== */

function renderHistory() {
  const history = store.get('history', []);
  const list = $('#history-list');
  list.innerHTML = '';
  if (!history.length) {
    list.innerHTML = '<li class="empty">Aún no hay sesiones guardadas.</li>';
  }
  history.slice(0, 100).forEach((h) => {
    const d = new Date(h.date);
    const li = document.createElement('li');
    li.innerHTML = `
      <div><div>${h.name}</div><div class="when">${d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })} · ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · ${h.pattern}</div></div>
      <div>${Math.round(h.seconds / 60)} min</div>`;
    list.appendChild(li);
  });

  const weekAgo = Date.now() - 7 * 864e5;
  const week = history.filter((h) => new Date(h.date).getTime() >= weekAgo);
  const minsWeek = Math.round(week.reduce((a, h) => a + h.seconds, 0) / 60);
  const minsTotal = Math.round(history.reduce((a, h) => a + h.seconds, 0) / 60);

  // Racha de días consecutivos (hasta hoy o ayer)
  const days = new Set(history.map((h) => new Date(h.date).toDateString()));
  let streak = 0;
  const d = new Date();
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
  while (days.has(d.toDateString())) { streak++; d.setDate(d.getDate() - 1); }

  $('#stats').innerHTML = `
    <div class="stat"><b>${minsWeek}</b><span>min esta semana</span></div>
    <div class="stat"><b>${streak}</b><span>días seguidos</span></div>
    <div class="stat"><b>${minsTotal}</b><span>min en total</span></div>`;
}

$('#clear-history').addEventListener('click', () => {
  if (confirm('¿Borrar todo el historial?')) { store.set('history', []); renderHistory(); }
});

/* ================== Instalación ================== */

let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  $('#install-btn').hidden = false;
});
$('#install-btn').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $('#install-btn').hidden = true;
});

const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (isIOS && !standalone) $('#ios-hint').hidden = false;

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/* ================== Arranque ================== */

renderSettings();
renderPresets();
renderCustom();
