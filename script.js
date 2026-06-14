/* ══════════════════════════════════════════════════════════════
   CHRONOS — Desktop Stopwatch  |  script.js
   ══════════════════════════════════════════════════════════════ */

/* ── State ──────────────────────────────────────────────────── */
let elapsed   = 0;
let lapStart  = 0;
let startTime = 0;
let rafId     = null;
let running   = false;
let soundOn   = true;
let isDark    = true;
const laps    = [];
const sessions = [];

/* ── Canvas ─────────────────────────────────────────────────── */
const canvas = document.getElementById('clockCanvas');
const ctx    = canvas.getContext('2d');
const CX = canvas.width  / 2;  // 210
const CY = canvas.height / 2;  // 210
const R  = CX - 18;            // 192  — outer radius
const MR = 50;                  // mini sub-dial radius
const MCX = CX;
const MCY = CY + 68;

/* ── DOM ────────────────────────────────────────────────────── */
const elHMS     = document.getElementById('dHMS');
const elCS      = document.getElementById('dCS');
const elLapVal  = document.getElementById('lapVal');
const btnStart  = document.getElementById('btnStart');
const btnLap    = document.getElementById('btnLap');
const btnExport = document.getElementById('btnExport');
const lapTbody  = document.getElementById('lapTbody');
const emptyRow  = document.getElementById('emptyRow');
const sBest     = document.getElementById('sBest');
const sWorst    = document.getElementById('sWorst');
const sAvg      = document.getElementById('sAvg');
const sCount    = document.getElementById('sCount');
const icPlay    = document.getElementById('icPlay');
const icPause   = document.getElementById('icPause');
const icSoundOn = document.getElementById('icSoundOn');
const icSoundOff= document.getElementById('icSoundOff');
const soundLabel= document.getElementById('soundLabel');
const icSun     = document.getElementById('icSun');
const icMoon    = document.getElementById('icMoon');
const themeLabel= document.getElementById('themeLabel');

/* ── Helpers ────────────────────────────────────────────────── */
function pad2(n)  { return String(Math.floor(n)).padStart(2,'0'); }
function fmtMs(ms) {
  const m  = Math.floor(ms / 60000);
  const s  = Math.floor((ms % 60000) / 1000);
  const cs = Math.floor((ms % 1000) / 10);
  return `${pad2(m)}:${pad2(s)}.${pad2(cs)}`;
}
function fmtMsShort(ms) {
  const s  = Math.floor(ms / 1000);
  const cs = Math.floor((ms % 1000) / 10);
  return `${pad2(s)}.${pad2(cs)}s`;
}

/* ── Clock Drawing ──────────────────────────────────────────── */
function getColor(varName) {
  return getComputedStyle(document.body).getPropertyValue(varName).trim();
}

function drawClock(totalMs) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const dark   = document.body.classList.contains('dark');
  const faceC  = dark ? '#111114' : '#f5f5fa';
  const bezelC = dark ? '#222228' : '#d0d0dc';
  const tickMaj= dark ? '#666' : '#999';
  const tickMin= dark ? '#2e2e38' : '#d0d0d8';
  const numC   = dark ? '#888' : '#888';
  const glowC  = 'rgba(41,121,255,0.12)';

  /* outer ambient glow */
  const grad = ctx.createRadialGradient(CX, CY, R - 30, CX, CY, R + 8);
  grad.addColorStop(0, glowC);
  grad.addColorStop(1, 'rgba(41,121,255,0)');
  ctx.beginPath();
  ctx.arc(CX, CY, R + 8, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  /* bezel ring */
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.strokeStyle = bezelC;
  ctx.lineWidth   = 3;
  ctx.stroke();

  /* face */
  ctx.beginPath();
  ctx.arc(CX, CY, R - 2, 0, Math.PI * 2);
  ctx.fillStyle = faceC;
  ctx.fill();

  /* outer tick marks & labels */
  for (let i = 0; i < 60; i++) {
    const angle  = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isMaj  = i % 5 === 0;
    const outerR = R - 4;
    const innerR = outerR - (isMaj ? 18 : 9);
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(angle) * innerR, CY + Math.sin(angle) * innerR);
    ctx.lineTo(CX + Math.cos(angle) * outerR, CY + Math.sin(angle) * outerR);
    ctx.strokeStyle = isMaj ? tickMaj : tickMin;
    ctx.lineWidth   = isMaj ? 1.8 : 0.8;
    ctx.stroke();

    if (isMaj) {
      const num = i === 0 ? 0 : i;
      const lx  = CX + Math.cos(angle) * (innerR - 13);
      const ly  = CY + Math.sin(angle) * (innerR - 13);
      ctx.fillStyle      = numC;
      ctx.font           = '500 12px -apple-system, Arial, sans-serif';
      ctx.textAlign      = 'center';
      ctx.textBaseline   = 'middle';
      ctx.fillText(num, lx, ly);
    }
  }

  /* ── mini sub-dial ── */
  /* background */
  ctx.beginPath();
  ctx.arc(MCX, MCY, MR + 3, 0, Math.PI * 2);
  ctx.fillStyle = dark ? '#0d0d11' : '#e8e8f0';
  ctx.fill();
  ctx.strokeStyle = dark ? '#2a2a32' : '#c8c8d8';
  ctx.lineWidth   = 1.2;
  ctx.stroke();

  /* mini ticks 0–30 */
  for (let i = 0; i < 30; i++) {
    const angle  = (i / 30) * Math.PI * 2 - Math.PI / 2;
    const isMaj  = i % 5 === 0;
    const outerR = MR - 1;
    const innerR = outerR - (isMaj ? 10 : 5);
    ctx.beginPath();
    ctx.moveTo(MCX + Math.cos(angle) * innerR, MCY + Math.sin(angle) * innerR);
    ctx.lineTo(MCX + Math.cos(angle) * outerR, MCY + Math.sin(angle) * outerR);
    ctx.strokeStyle = isMaj ? (dark ? '#555' : '#aaa') : (dark ? '#2a2a32' : '#d5d5e2');
    ctx.lineWidth   = isMaj ? 1.2 : 0.6;
    ctx.stroke();
    if (isMaj) {
      const num = i === 0 ? 0 : i;
      const lx  = MCX + Math.cos(angle) * (innerR - 8);
      const ly  = MCY + Math.sin(angle) * (innerR - 8);
      ctx.fillStyle    = dark ? '#555' : '#aaa';
      ctx.font         = '9px -apple-system, Arial, sans-serif';
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(num, lx, ly);
    }
  }

  /* mini hand (minutes 0–30) */
  const minFrac  = (totalMs % 1800000) / 1800000;
  const minAngle = minFrac * Math.PI * 2;
  drawSimpleHand(MCX, MCY, minAngle, MR - 12, 1.8, dark ? '#ccc' : '#444');

  /* mini center dot */
  ctx.beginPath();
  ctx.arc(MCX, MCY, 4, 0, Math.PI * 2);
  ctx.fillStyle = dark ? '#ccc' : '#444';
  ctx.fill();

  /* ── main second hand ── */
  const secFrac  = (totalMs % 60000) / 60000;
  const secAngle = secFrac * Math.PI * 2;
  drawMainHand(CX, CY, secAngle, R - 36);

  /* ── center pivot ── */
  ctx.beginPath();
  ctx.arc(CX, CY, 10, 0, Math.PI * 2);
  ctx.fillStyle = dark ? '#181820' : '#e0e0ea';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CX, CY, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#2979ff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CX, CY, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
}

function drawSimpleHand(cx, cy, angle, len, width, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(0, -len);
  ctx.strokeStyle = color;
  ctx.lineWidth   = width;
  ctx.lineCap     = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawMainHand(cx, cy, angle, len) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  /* counterweight tail */
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(0, 0);
  ctx.strokeStyle = '#2979ff';
  ctx.lineWidth   = 2.5;
  ctx.lineCap     = 'round';
  ctx.stroke();
  /* glowing shaft */
  ctx.shadowColor  = '#2979ff';
  ctx.shadowBlur   = 14;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -len);
  ctx.strokeStyle = '#2979ff';
  ctx.lineWidth   = 2.5;
  ctx.stroke();
  /* tip circle */
  ctx.beginPath();
  ctx.arc(0, -len, 6, 0, Math.PI * 2);
  ctx.fillStyle  = '#2979ff';
  ctx.shadowBlur = 18;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

/* ── Render loop ────────────────────────────────────────────── */
function tick() {
  elapsed = Date.now() - startTime;
  renderDisplay(elapsed);
  drawClock(elapsed);
  rafId = requestAnimationFrame(tick);
}

function renderDisplay(ms) {
  const m  = Math.floor(ms / 60000);
  const s  = Math.floor((ms % 60000) / 1000);
  const cs = Math.floor((ms % 1000) / 10);
  elHMS.textContent = `${pad2(m)}:${pad2(s)}`;
  elCS.textContent  = pad2(cs);
  elLapVal.textContent = fmtMs(ms - lapStart >= 0 ? ms - lapStart : 0);
}

/* ── Start / Pause ──────────────────────────────────────────── */
function toggleStart() {
  if (!running) {
    startTime = Date.now() - elapsed;
    running   = true;
    rafId     = requestAnimationFrame(tick);
    icPlay.style.display  = 'none';
    icPause.style.display = 'block';
    btnLap.disabled       = false;
  } else {
    cancelAnimationFrame(rafId);
    running = false;
    icPlay.style.display  = 'block';
    icPause.style.display = 'none';
  }
}

/* ── Lap ────────────────────────────────────────────────────── */
function recordLap() {
  if (!running) return;
  const lapTime = elapsed - lapStart;
  lapStart      = elapsed;
  laps.unshift({ n: laps.length + 1, time: lapTime, total: elapsed });
  if (soundOn) beep();
  renderLaps();
  updateStats();
  refreshAnalytics();
}

/* ── Reset ──────────────────────────────────────────────────── */
function resetTimer() {
  /* save session */
  if (elapsed > 500 && laps.length > 0) {
    sessions.unshift({
      date:  new Date().toLocaleString(),
      total: elapsed,
      laps:  laps.length,
      best:  Math.min(...laps.map(l => l.time))
    });
    renderHistory();
  }
  cancelAnimationFrame(rafId);
  running   = false;
  elapsed   = 0;
  lapStart  = 0;
  laps.length = 0;
  icPlay.style.display  = 'block';
  icPause.style.display = 'none';
  btnLap.disabled       = true;
  btnExport.disabled    = true;
  elHMS.textContent     = '00:00';
  elCS.textContent      = '00';
  elLapVal.textContent  = '00:00.00';
  sBest.textContent = sWorst.textContent = sAvg.textContent = '—';
  sCount.textContent = '0';
  lapTbody.innerHTML = '';
  lapTbody.appendChild(emptyRow);
  drawClock(0);
  refreshAnalytics();
}

/* ── Render Laps ────────────────────────────────────────────── */
function renderLaps() {
  if (laps.length === 0) return;
  emptyRow.remove();
  btnExport.disabled = false;

  const times  = laps.map(l => l.time);
  const best   = Math.min(...times);
  const worst  = Math.max(...times);
  const avg    = times.reduce((a, b) => a + b, 0) / times.length;

  lapTbody.innerHTML = laps.map((lap, i) => {
    const isBest  = laps.length > 1 && lap.time === best;
    const isWorst = laps.length > 1 && lap.time === worst;
    const cls     = isBest ? 'best-row' : isWorst ? 'worst-row' : '';
    const diff    = lap.time - avg;
    const diffStr = (diff >= 0 ? '+' : '−') + fmtMs(Math.abs(diff));
    const diffCls = diff < -50 ? 'pos' : diff > 50 ? 'neg' : 'neut';
    const barPct  = Math.round((lap.time / worst) * 100);
    const num     = laps.length - i;
    return `<tr class="${cls}">
      <td>${pad2(num)}</td>
      <td class="mono">${fmtMs(lap.time)}</td>
      <td class="${diffCls}">${diffStr}</td>
      <td class="mono">${fmtMs(lap.total)}</td>
      <td><div class="bar-cell"><div class="bar-bg"><div class="bar-fg" style="width:${barPct}%"></div></div><span style="font-size:0.72rem;color:var(--text2);font-family:var(--mono);min-width:36px">${barPct}%</span></div></td>
    </tr>`;
  }).join('');
}

/* ── Stats ──────────────────────────────────────────────────── */
function updateStats() {
  if (laps.length === 0) return;
  const times = laps.map(l => l.time);
  const best  = Math.min(...times);
  const worst = Math.max(...times);
  const avg   = times.reduce((a, b) => a + b, 0) / times.length;
  sBest.textContent  = fmtMs(best);
  sWorst.textContent = fmtMs(worst);
  sAvg.textContent   = fmtMs(avg);
  sCount.textContent = laps.length;
}

/* ── Export CSV ─────────────────────────────────────────────── */
function exportCSV() {
  if (laps.length === 0) return;
  const header = 'Lap,Lap Time (ms),Lap Time,Total Time\n';
  const rows = [...laps].reverse().map(l =>
    `${l.n},${l.time},${fmtMs(l.time)},${fmtMs(l.total)}`
  ).join('\n');
  const blob = new Blob([header + rows], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `chronos_laps_${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ── History ────────────────────────────────────────────────── */
function renderHistory() {
  const el = document.getElementById('historyList');
  if (sessions.length === 0) {
    el.innerHTML = '<div class="empty-state">No sessions saved yet.</div>';
    return;
  }
  el.innerHTML = sessions.map(s => `
    <div class="history-card">
      <div>
        <div style="font-weight:500">${s.date}</div>
        <div class="hcard-meta">${s.laps} laps · best ${fmtMs(s.best)}</div>
      </div>
      <div class="hcard-time">${fmtMs(s.total)}</div>
    </div>`).join('');
}

/* ── Analytics ──────────────────────────────────────────────── */
function refreshAnalytics() {
  const barCanvas = document.getElementById('barChart');
  const chartEmpty = document.getElementById('chartEmpty');
  const statsEl   = document.getElementById('analyticsStats');

  if (laps.length < 2) {
    chartEmpty.style.display = 'flex';
    barCanvas.style.display  = 'none';
    statsEl.innerHTML        = '';
    return;
  }

  chartEmpty.style.display = 'none';
  barCanvas.style.display  = 'block';

  const bc    = barCanvas.getContext('2d');
  const times = [...laps].reverse().map(l => l.time);
  const nums  = [...laps].reverse().map((l, i) => i + 1);
  const maxT  = Math.max(...times);
  const W     = barCanvas.parentElement.offsetWidth - 40;
  const H     = 220;
  barCanvas.width  = W;
  barCanvas.height = H;

  bc.clearRect(0, 0, W, H);

  const dark    = document.body.classList.contains('dark');
  const barClr  = '#2979ff';
  const bestClr = '#00c87a';
  const worstC  = '#ff4d4d';
  const textC   = dark ? '#666' : '#aaa';

  const pad   = 32;
  const bW    = Math.max(8, (W - pad * 2) / times.length - 4);
  const best  = Math.min(...times);
  const worst = Math.max(...times);

  times.forEach((t, i) => {
    const bH   = ((t / maxT) * (H - pad - 20));
    const x    = pad + i * ((W - pad * 2) / times.length) + ((W - pad * 2) / times.length - bW) / 2;
    const y    = H - pad - bH;
    const isBest  = t === best;
    const isWorst = t === worst;
    bc.fillStyle = isBest ? bestClr : isWorst ? worstC : barClr;
    bc.beginPath();
    bc.roundRect(x, y, bW, bH, [4, 4, 0, 0]);
    bc.fill();
    bc.fillStyle = textC;
    bc.font      = '10px -apple-system, Arial, sans-serif';
    bc.textAlign = 'center';
    bc.fillText(nums[i], x + bW / 2, H - 10);
  });

  /* analytics summary */
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const std = Math.sqrt(times.map(t => (t - avg) ** 2).reduce((a, b) => a + b, 0) / times.length);
  statsEl.innerHTML = `
    <div class="an-card"><span class="an-label">median lap</span><span class="an-val">${fmtMs(times.slice().sort((a,b)=>a-b)[Math.floor(times.length/2)])}</span></div>
    <div class="an-card"><span class="an-label">std deviation</span><span class="an-val">${fmtMsShort(std)}</span></div>
    <div class="an-card"><span class="an-label">fastest / slowest ratio</span><span class="an-val">${(worst / best).toFixed(2)}×</span></div>`;
}

/* ── Sound ──────────────────────────────────────────────────── */
function beep() {
  try {
    const ac  = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ac.createOscillator();
    const gn  = ac.createGain();
    osc.connect(gn); gn.connect(ac.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(900, ac.currentTime);
    gn.gain.setValueAtTime(0.12, ac.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.15);
    osc.start(); osc.stop(ac.currentTime + 0.15);
  } catch(e) {}
}

/* ── Theme Toggle ───────────────────────────────────────────── */
document.getElementById('btnTheme').addEventListener('click', () => {
  isDark = !isDark;
  document.body.classList.toggle('dark',  isDark);
  document.body.classList.toggle('light', !isDark);
  icSun.style.display  = isDark  ? 'block' : 'none';
  icMoon.style.display = isDark  ? 'none'  : 'block';
  themeLabel.textContent = isDark ? 'Light' : 'Dark';
  drawClock(elapsed);
  refreshAnalytics();
});

/* ── Sound Toggle ───────────────────────────────────────────── */
document.getElementById('btnSound').addEventListener('click', () => {
  soundOn = !soundOn;
  icSoundOn.style.display  = soundOn ? 'block' : 'none';
  icSoundOff.style.display = soundOn ? 'none'  : 'block';
  soundLabel.textContent   = soundOn ? 'Sound' : 'Muted';
});

/* ── Tab Nav ────────────────────────────────────────────────── */
document.querySelectorAll('.snav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.snav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'analytics') refreshAnalytics();
    if (btn.dataset.tab === 'history')   renderHistory();
  });
});

/* ── Keyboard ───────────────────────────────────────────────── */
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code  === 'Space') { e.preventDefault(); toggleStart(); }
  if (e.key   === 'l' || e.key === 'L') recordLap();
  if (e.key   === 'r' || e.key === 'R') resetTimer();
  if (e.key   === 'e' || e.key === 'E') exportCSV();
});

/* ── Init ───────────────────────────────────────────────────── */
drawClock(0);