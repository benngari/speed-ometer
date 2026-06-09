/**
 * SpeedTrack — Speed & Compass
 * script.js
 *
 * Speed source: navigator.geolocation (speed field only — no coords stored/shown)
 * Compass source: DeviceOrientationEvent (webkitCompassHeading on iOS, alpha on Android)
 */

'use strict';

/* ── CONSTANTS ──────────────────────────────────────────── */
const MAX_SPEED_KMH = 220;
const UNIT_KEY      = 'speedtrack_unit';
const THEME_KEY     = 'speedtrack_theme';

/* ── UTILS ──────────────────────────────────────────────── */
const toMph = kmh => kmh * 0.621371;

function bearingToLabel(deg) {
  const dirs = ['N','NE','E','SE','S','SW','W','NW','N'];
  return dirs[Math.round(deg / 45) % 8];
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

/* ═══════════════════════════════════════════════════════════
   SPEEDOMETER GAUGE
═══════════════════════════════════════════════════════════ */
class Gauge {
  constructor() {
    this.$fill        = document.getElementById('gauge-fill');
    this.$needleGroup = document.getElementById('needle-group');
    this.$speedValue  = document.getElementById('speed-value');
    this.$speedUnit   = document.getElementById('speed-unit-label');
    this.$ticks       = document.getElementById('tick-marks');

    this.CX = 150; this.CY = 170; this.R = 120;
    this.SWEEP = 270; // degrees

    // Arc length for dasharray
    const arcLen = Math.PI * this.R * (this.SWEEP / 180);
    this._arcLen = arcLen;
    this.$fill.style.strokeDasharray = `0 ${arcLen}`;
    this.$fill.style.transition = 'stroke-dasharray .35s cubic-bezier(.4,0,.2,1)';

    this._buildTicks();
  }

  _buildTicks() {
    const ticks = [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220];
    const frag  = document.createDocumentFragment();

    ticks.forEach(v => {
      const pct = v / MAX_SPEED_KMH;
      const angleDeg = -135 + pct * 270;
      const rad = (angleDeg - 90) * Math.PI / 180;
      const inner = this.R - 10, outer = this.R + 4;
      const x1 = (this.CX + inner * Math.cos(rad)).toFixed(1);
      const y1 = (this.CY + inner * Math.sin(rad)).toFixed(1);
      const x2 = (this.CX + outer * Math.cos(rad)).toFixed(1);
      const y2 = (this.CY + outer * Math.sin(rad)).toFixed(1);

      const line = document.createElementNS('http://www.w3.org/2000/svg','line');
      line.setAttribute('x1',x1); line.setAttribute('y1',y1);
      line.setAttribute('x2',x2); line.setAttribute('y2',y2);
      line.setAttribute('stroke-width', v % 40 === 0 ? '2' : '1');
      frag.appendChild(line);

      if (v % 40 === 0) {
        const lr  = inner - 14;
        const tx  = (this.CX + lr * Math.cos(rad)).toFixed(1);
        const ty  = (this.CY + lr * Math.sin(rad)).toFixed(1);
        const txt = document.createElementNS('http://www.w3.org/2000/svg','text');
        txt.setAttribute('x', tx); txt.setAttribute('y', ty);
        txt.setAttribute('text-anchor','middle');
        txt.setAttribute('dominant-baseline','middle');
        txt.textContent = v;
        frag.appendChild(txt);
      }
    });
    this.$ticks.appendChild(frag);
  }

  update(speedKmh, unit) {
    const capped   = Math.min(speedKmh, MAX_SPEED_KMH);
    const pct      = capped / MAX_SPEED_KMH;
    const fillLen  = this._arcLen * pct;

    this.$fill.style.strokeDasharray = `${fillLen} ${this._arcLen - fillLen + 0.01}`;
    const needleAngle = -135 + pct * 270;
    this.$needleGroup.setAttribute('transform',
      `rotate(${needleAngle}, ${this.CX}, ${this.CY})`);

    const display = unit === 'mph' ? toMph(speedKmh) : speedKmh;
    this.$speedValue.textContent = Math.round(display);
    this.$speedUnit.textContent  = unit === 'mph' ? 'mph' : 'km/h';
  }
}

/* ═══════════════════════════════════════════════════════════
   COMPASS
═══════════════════════════════════════════════════════════ */
class Compass {
  constructor() {
    this.$wrap      = document.getElementById('compass-needle-wrap');
    this.$bearing   = document.getElementById('compass-bearing');
    this.$direction = document.getElementById('compass-direction');
    this._heading   = 0;
    this._listening = false;
    this._lastAlpha = null;
  }

  start() {
    if (this._listening) return;

    // iOS 13+ requires permission
    if (typeof DeviceOrientationEvent !== 'undefined' &&
        typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission()
        .then(state => {
          if (state === 'granted') this._attach();
        })
        .catch(console.warn);
    } else {
      this._attach();
    }
  }

  _attach() {
    window.addEventListener('deviceorientationabsolute', e => this._handle(e), true);
    window.addEventListener('deviceorientation',         e => this._handle(e), true);
    this._listening = true;
  }

  _handle(e) {
    let heading = null;

    // iOS: webkitCompassHeading is already magnetic north (0–360)
    if (e.webkitCompassHeading != null && e.webkitCompassHeading >= 0) {
      heading = e.webkitCompassHeading;
    }
    // Android absolute: alpha is clockwise from north when absolute=true
    else if (e.absolute && e.alpha != null) {
      heading = (360 - e.alpha) % 360;
    }
    // Android non-absolute fallback
    else if (e.alpha != null) {
      heading = (360 - e.alpha) % 360;
    }

    if (heading === null) return;

    // Smooth with simple low-pass filter
    const diff = ((heading - this._heading + 540) % 360) - 180;
    this._heading = (this._heading + diff * 0.3 + 360) % 360;

    this._render(this._heading);
  }

  _render(deg) {
    // Rotate the NEEDLE relative to the fixed rose labels
    // Needle points N; we rotate it opposite to heading so N always means north
    this.$wrap.style.transform = `rotate(${deg}deg)`;
    this.$bearing.textContent  = `${String(Math.round(deg)).padStart(3,'0')}°`;
    this.$direction.textContent = bearingToLabel(deg);
  }

  get hasSignal() { return this._listening; }
}

/* ═══════════════════════════════════════════════════════════
   SPEED TRACKER  (GPS speed field only)
═══════════════════════════════════════════════════════════ */
class SpeedTracker {
  constructor(onSpeed) {
    this.onSpeed  = onSpeed;  // (speedKmh) => void
    this._watchId = null;
    this._running = false;
  }

  start() {
    if (this._running) return;
    if (!('geolocation' in navigator)) {
      return false; // signal no GPS
    }
    this._running = true;
    this._watchId = navigator.geolocation.watchPosition(
      pos => {
        const ms  = pos.coords.speed;
        const kmh = (ms != null && ms >= 0) ? ms * 3.6 : 0;
        this.onSpeed(kmh);
      },
      err => console.warn('GPS speed error:', err.message),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 1000 }
    );
    return true;
  }

  stop() {
    if (this._watchId !== null) {
      navigator.geolocation.clearWatch(this._watchId);
      this._watchId = null;
    }
    this._running = false;
    this.onSpeed(0);
  }

  get running() { return this._running; }
}

/* ═══════════════════════════════════════════════════════════
   APP
═══════════════════════════════════════════════════════════ */
class App {
  constructor() {
    this.gauge   = new Gauge();
    this.compass = new Compass();
    this.tracker = new SpeedTracker(kmh => this._onSpeed(kmh));

    this.unit       = localStorage.getItem(UNIT_KEY) || 'kmh';
    this.state      = 'idle';   // idle | running | paused
    this.speedKmh   = 0;
    this.maxKmh     = 0;
    this.speedSamples = [];
    this.startTime  = null;
    this.pauseOffset = 0;
    this.pauseStart = null;
    this._timerInterval = null;
    this._hasGps    = 'geolocation' in navigator;

    this._initTheme();
    this._initUnit();
    this._bindEvents();
    this._checkiOSPermission();
    this._updateStatus('idle');
  }

  /* ── GPS speed callback ──────────────────────────────── */
  _onSpeed(kmh) {
    if (this.state !== 'running') return;
    this.speedKmh = kmh;
    if (kmh > this.maxKmh) this.maxKmh = kmh;
    this.speedSamples.push(kmh);
    this.gauge.update(kmh, this.unit);
    this._updateStatsDisplay();
  }

  /* ── Controls ────────────────────────────────────────── */
  _start() {
    if (this.state === 'idle') {
      // Fresh start
      this.maxKmh       = 0;
      this.speedSamples = [];
      this.startTime    = Date.now();
      this.pauseOffset  = 0;
      this.pauseStart   = null;
    } else if (this.state === 'paused') {
      // Resume
      this.pauseOffset += Date.now() - this.pauseStart;
      this.pauseStart   = null;
    }

    this.state = 'running';
    this.compass.start();

    const gpsOk = this.tracker.start();
    const note   = document.getElementById('source-note');
    note.textContent = gpsOk
      ? 'Speed via GPS · Compass via device sensor'
      : 'No GPS — speed unavailable · Compass via device sensor';

    this._startTimer();
    this._updateStatus('running');
    this._updateButtons();
  }

  _pause() {
    if (this.state !== 'running') return;
    this.state      = 'paused';
    this.pauseStart = Date.now();
    this.tracker.stop();
    this._stopTimer();
    this.speedKmh = 0;
    this.gauge.update(0, this.unit);
    this._updateStatus('paused');
    this._updateButtons();
    document.getElementById('source-note').textContent = 'Paused';
  }

  _reset() {
    this.state        = 'idle';
    this.speedKmh     = 0;
    this.maxKmh       = 0;
    this.speedSamples = [];
    this.startTime    = null;
    this.pauseOffset  = 0;
    this.pauseStart   = null;
    this.tracker.stop();
    this._stopTimer();
    this.gauge.update(0, this.unit);
    this._updateStatsDisplay();
    this._updateStatus('idle');
    this._updateButtons();
    document.getElementById('source-note').textContent = 'Tap Start to begin';
  }

  /* ── Timer ───────────────────────────────────────────── */
  _startTimer() {
    this._stopTimer();
    this._timerInterval = setInterval(() => this._updateStatsDisplay(), 1000);
  }
  _stopTimer() {
    if (this._timerInterval) { clearInterval(this._timerInterval); this._timerInterval = null; }
  }

  _elapsedSec() {
    if (!this.startTime) return 0;
    const now     = Date.now();
    const paused  = this.pauseOffset + (this.pauseStart ? now - this.pauseStart : 0);
    return Math.max(0, (now - this.startTime - paused) / 1000);
  }

  /* ── Display updates ─────────────────────────────────── */
  _updateStatsDisplay() {
    const avgKmh = this.speedSamples.length
      ? this.speedSamples.reduce((a,b) => a+b,0) / this.speedSamples.length
      : 0;

    const maxDisp = this.unit === 'mph' ? toMph(this.maxKmh) : this.maxKmh;
    const avgDisp = this.unit === 'mph' ? toMph(avgKmh)      : avgKmh;

    document.getElementById('stat-max').textContent      = Math.round(maxDisp);
    document.getElementById('stat-avg').textContent      = Math.round(avgDisp);
    document.getElementById('stat-duration').textContent = formatDuration(this._elapsedSec());
    document.getElementById('stat-max-unit').textContent = this.unit === 'mph' ? 'mph' : 'km/h';
    document.getElementById('stat-avg-unit').textContent = this.unit === 'mph' ? 'mph' : 'km/h';
  }

  _updateStatus(state) {
    const dot   = document.getElementById('status-dot');
    const label = document.getElementById('status-label');
    const map   = { idle:'', running:'active', paused:'paused', error:'error' };
    dot.className    = `status-dot ${map[state] || ''}`;
    label.textContent = { idle:'READY', running:'LIVE', paused:'PAUSED', error:'ERROR' }[state] || state.toUpperCase();
  }

  _updateButtons() {
    const s = this.state;
    const btnStart = document.getElementById('btn-start');
    const btnPause = document.getElementById('btn-pause');
    const btnReset = document.getElementById('btn-reset');

    btnStart.disabled = s === 'running';
    btnPause.disabled = s !== 'running';
    btnReset.disabled = s === 'idle';

    btnStart.innerHTML = s === 'paused'
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21"/></svg> Resume`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21"/></svg> Start`;
  }

  /* ── iOS 13 compass permission banner ───────────────── */
  _checkiOSPermission() {
    if (typeof DeviceOrientationEvent !== 'undefined' &&
        typeof DeviceOrientationEvent.requestPermission === 'function') {
      document.getElementById('permission-banner').hidden = false;
      document.getElementById('grant-orientation-btn').addEventListener('click', () => {
        DeviceOrientationEvent.requestPermission().then(state => {
          document.getElementById('permission-banner').hidden = true;
          if (state === 'granted') {
            this.compass._attach();
            this._toast('Compass enabled ✓');
          } else {
            this._toast('Compass permission denied.');
          }
        });
      });
    }
  }

  /* ── Theme ───────────────────────────────────────────── */
  _initTheme() {
    const saved = localStorage.getItem(THEME_KEY) ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', saved);
    document.getElementById('theme-color-meta') &&
      (document.getElementById('theme-color-meta').content = saved === 'dark' ? '#0a0e1a' : '#f0f4f8');
  }
  _toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    const nxt = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nxt);
    localStorage.setItem(THEME_KEY, nxt);
  }

  /* ── Unit ────────────────────────────────────────────── */
  _initUnit() {
    document.getElementById('unit-kmh').classList.toggle('active', this.unit === 'kmh');
    document.getElementById('unit-mph').classList.toggle('active', this.unit === 'mph');
    this.gauge.update(0, this.unit);
  }
  _setUnit(unit) {
    this.unit = unit;
    localStorage.setItem(UNIT_KEY, unit);
    document.getElementById('unit-kmh').classList.toggle('active', unit === 'kmh');
    document.getElementById('unit-mph').classList.toggle('active', unit === 'mph');
    this.gauge.update(this.speedKmh, unit);
    this._updateStatsDisplay();
  }

  /* ── Events ──────────────────────────────────────────── */
  _bindEvents() {
    document.getElementById('btn-start').addEventListener('click', () => this._start());
    document.getElementById('btn-pause').addEventListener('click', () => this._pause());
    document.getElementById('btn-reset').addEventListener('click', () => this._reset());
    document.getElementById('theme-toggle').addEventListener('click', () => this._toggleTheme());
    document.getElementById('unit-kmh').addEventListener('click', () => this._setUnit('kmh'));
    document.getElementById('unit-mph').addEventListener('click', () => this._setUnit('mph'));
  }

  /* ── Toast ───────────────────────────────────────────── */
  _toast(msg, ms = 2800) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), ms);
  }
}

/* ── Service Worker ─────────────────────────────────────── */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  });
}

/* ── Boot ───────────────────────────────────────────────── */
window.addEventListener('DOMContentLoaded', () => { window._app = new App(); });
