// The lit instrument panel and flight HUD. Everything a judge must read at a
// glance is here: altitude, airspeed and heading on glowing gauges and tapes,
// a compass ribbon, an artificial horizon, throttle, objective and minimap.

import { RINGS, heightAt } from './world.js';

const AMBER = '#ffc95e';
const GREEN = '#8fe6a8';
const INK = 'rgba(10,16,28,0.72)';
const LINE = 'rgba(255,201,94,0.55)';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 12, colour = '#ffe9bd', align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

// One round steam gauge with tick marks, a needle and a digital readout.
function gauge(ctx, cx, cy, r, frac, title, value, unit, colour = AMBER) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const face = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
  face.addColorStop(0, '#2c3850');
  face.addColorStop(1, '#131c2e');
  ctx.fillStyle = face;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,94,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  for (let i = 0; i <= 10; i++) {
    const a = start + (i / 10) * sweep;
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
    ctx.strokeStyle = 'rgba(255,233,189,0.75)';
    ctx.lineWidth = i % 5 === 0 ? 2.2 : 1.2;
    ctx.stroke();
  }
  const na = start + Math.min(1, Math.max(0, frac)) * sweep;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(na) * r * 0.16, cy - Math.sin(na) * r * 0.16);
  ctx.lineTo(cx + Math.cos(na) * r * 0.78, cy + Math.sin(na) * r * 0.78);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
  label(ctx, title, cx, cy - r * 0.44, Math.max(9, r * 0.24), '#cfe0f2');
  label(ctx, value, cx, cy + r * 0.52, Math.max(12, r * 0.36), '#ffffff');
  label(ctx, unit, cx, cy + r * 0.78, Math.max(8, r * 0.2), '#9fb4cc', 'center', 600);
}

// Artificial horizon: sky/ground split that rolls and pitches with the plane.
function horizon(ctx, cx, cy, r, roll, pitch) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-roll);
  const dy = pitch * r * 1.5;
  ctx.fillStyle = '#3d7ab8';
  ctx.fillRect(-r * 1.6, -r * 1.6 + dy, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-r * 1.6, dy, r * 3.2, r * 1.6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r * 1.6, dy - 1.2, r * 3.2, 2.4);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.4;
  for (const k of [-2, -1, 1, 2]) {
    const wLine = r * (k % 2 === 0 ? 0.5 : 0.32);
    ctx.beginPath();
    ctx.moveTo(-wLine, dy + k * r * 0.26);
    ctx.lineTo(wLine, dy + k * r * 0.26);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,201,94,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy);
  ctx.lineTo(cx - r * 0.2, cy);
  ctx.lineTo(cx - r * 0.2, cy + r * 0.14);
  ctx.moveTo(cx + r * 0.62, cy);
  ctx.lineTo(cx + r * 0.2, cy);
  ctx.lineTo(cx + r * 0.2, cy + r * 0.14);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();
}

// Vertical tape (airspeed left, altitude right) with a boxed current value.
function tape(ctx, x, y, w, h, value, step, title, unit, colour) {
  panel(ctx, x, y, w, h, 10);
  label(ctx, title, x + w / 2, y + 15, 10.5, '#cfe0f2');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 26, w - 6, h - 58, 7);
  ctx.clip();
  const midY = y + h / 2 + 4;
  const pxPerUnit = (h - 70) / (step * 6);
  const base = Math.round(value / step) * step;
  for (let k = -4; k <= 4; k++) {
    const v = base + k * step;
    if (v < 0) continue;
    const ty = midY - (v - value) * pxPerUnit;
    ctx.strokeStyle = 'rgba(255,233,189,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + w - 16, ty);
    ctx.lineTo(x + w - 6, ty);
    ctx.stroke();
    if (Math.abs(ty - midY) > 21) label(ctx, String(v), x + w / 2 - 5, ty, 12, '#e8f0fa', 'center', 600);
  }
  ctx.restore();
  // Current-value box with a pointer.
  ctx.beginPath();
  ctx.roundRect(x + 4, midY - 16, w - 8, 32, 7);
  ctx.fillStyle = 'rgba(255,201,94,0.16)';
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  label(ctx, String(Math.round(value)), x + w / 2, midY + 1, 19, '#ffffff');
  label(ctx, unit, x + w / 2, y + h - 13, 10, '#9fb4cc', 'center', 600);
}

function compass(ctx, w, headingDeg) {
  const cw = Math.min(430, w * 0.42);
  const x = w / 2 - cw / 2;
  const y = 14;
  panel(ctx, x, y, cw, 40, 10);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, cw - 8, 32, 8);
  ctx.clip();
  const pxPerDeg = cw / 90;
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const offset = ((deg - headingDeg + 540) % 360) - 180;
    const tx = w / 2 + offset * pxPerDeg;
    if (tx < x + 8 || tx > x + cw - 8) continue;
    if (deg % 45 === 0) {
      label(ctx, names[deg], tx, y + 20, 15, deg === 0 ? AMBER : '#ffffff');
    } else if (deg % 30 === 0) {
      label(ctx, String(deg / 10), tx, y + 20, 11.5, '#cfe0f2', 'center', 600);
    } else {
      ctx.fillStyle = 'rgba(207,224,242,0.55)';
      ctx.fillRect(tx - 0.7, y + 24, 1.4, 8);
    }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, y + 2);
  ctx.lineTo(w / 2 + 7, y + 2);
  ctx.lineTo(w / 2, y + 12);
  ctx.closePath();
  ctx.fillStyle = AMBER;
  ctx.fill();
  label(ctx, String(Math.round(headingDeg)).padStart(3, '0') + '°', w / 2, y + 58, 15, '#ffffff');
}

// Minimap: island silhouette sampled from the height field, course and plane.
let mapCache = null;
function minimap(ctx, x, y, size, plane, nextRing) {
  panel(ctx, x, y, size, size + 24, 12);
  label(ctx, 'PORT LANTERN', x + size / 2, y + 13, 10, '#cfe0f2');
  const mx = x + 8;
  const my = y + 22;
  const ms = size - 16;
  if (!mapCache) {
    mapCache = document.createElement('canvas');
    mapCache.width = 72;
    mapCache.height = 72;
    const mctx = mapCache.getContext('2d');
    for (let j = 0; j < 72; j++) {
      for (let i = 0; i < 72; i++) {
        const wx = (i / 71 - 0.5) * 3600;
        const wz = (0.5 - j / 71) * 3600 + 500;
        const h = heightAt(wx, wz);
        mctx.fillStyle = h < 0 ? '#1d4e63' : h < 8 ? '#c9b183' : h < 70 ? '#4d7d4a' : h < 165 ? '#6d7a5e' : '#e8e4da';
        mctx.fillRect(i, j, 1, 1);
      }
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mx, my, ms, ms, 8);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(mapCache, mx, my, ms, ms);
  const toMap = (wx, wz) => [mx + (wx / 3600 + 0.5) * ms, my + (0.5 - (wz - 500) / 3600) * ms];
  // Runway.
  const [rx, ry] = toMap(0, 0);
  ctx.fillStyle = '#f5f2e6';
  ctx.fillRect(rx - 1.6, ry - 9, 3.2, 18);
  // Course rings.
  RINGS.forEach((ring, i) => {
    const [px, py] = toMap(ring.x, ring.z);
    ctx.beginPath();
    ctx.arc(px, py, i === nextRing ? 5 : 3.4, 0, Math.PI * 2);
    ctx.strokeStyle = i < nextRing ? GREEN : i === nextRing ? AMBER : 'rgba(140,230,224,0.85)';
    ctx.lineWidth = i === nextRing ? 2.6 : 1.8;
    ctx.stroke();
  });
  // Plane arrow.
  const [px, py] = toMap(plane.x, plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(plane.heading);
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(4.6, 5);
  ctx.lineTo(0, 2.4);
  ctx.lineTo(-4.6, 5);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#b5342c';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

export function drawHud(ctx, w, h, state) {
  const { plane, score, ringsDone, objective, message, messageKind, time } = state;
  const speedKmh = plane.speed * 3.6;
  const altM = Math.max(0, plane.y);
  const headingDeg = ((plane.heading * 180) / Math.PI % 360 + 360) % 360;
  const vspeed = plane.vspeed || 0;

  compass(ctx, w, headingDeg);

  // Score and mail status, top left.
  panel(ctx, 16, 14, 196, 104, 12);
  label(ctx, 'MAIL RUN SCORE', 114, 32, 10.5, '#cfe0f2');
  label(ctx, String(Math.round(score)).padStart(6, '0'), 114, 58, 27, '#ffffff');
  label(ctx, `RINGS  ${ringsDone} / ${RINGS.length}`, 114, 82, 12.5, AMBER);
  // Ring pips.
  for (let i = 0; i < RINGS.length; i++) {
    ctx.beginPath();
    ctx.arc(53 + i * 17.5, 100, 5.4, 0, Math.PI * 2);
    ctx.strokeStyle = i < ringsDone ? GREEN : 'rgba(207,224,242,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (i < ringsDone) {
      ctx.fillStyle = GREEN;
      ctx.fill();
    }
  }

  minimap(ctx, w - 176, 14, 160, plane, ringsDone);

  // Objective banner under the compass.
  if (objective) {
    const tw = Math.min(w * 0.62, 560);
    panel(ctx, w / 2 - tw / 2, 84, tw, 36, 18);
    label(ctx, objective, w / 2, 102, 15.5, '#ffe9bd');
  }

  // Speed and altitude tapes flanking the view.
  tape(ctx, 18, h * 0.3, 76, h * 0.34, speedKmh, 20, 'SPEED', 'km/h', plane.speed < 24 && plane.airborne ? '#ff7a6b' : AMBER);
  tape(ctx, w - 94, h * 0.3, 76, h * 0.34, altM, 50, 'ALTITUDE', 'metres', AMBER);

  // Centre reticle with flight-path marker.
  const cx = w / 2;
  const cy = h / 2;
  ctx.strokeStyle = 'rgba(255,233,189,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.lineTo(cx - 22, cy);
  ctx.moveTo(cx + 22, cy);
  ctx.lineTo(cx + 34, cy);
  ctx.moveTo(cx, cy - 30);
  ctx.lineTo(cx, cy - 22);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();

  // Bottom instrument panel: four lit gauges and the throttle quadrant.
  const panelW = Math.min(680, w * 0.72);
  const panelH = 118;
  const px = w / 2 - panelW / 2;
  const py = h - panelH - 12;
  const grad = ctx.createLinearGradient(0, py, 0, py + panelH);
  grad.addColorStop(0, 'rgba(26,34,52,0.92)');
  grad.addColorStop(1, 'rgba(12,18,30,0.94)');
  ctx.beginPath();
  ctx.roundRect(px, py, panelW, panelH, 16);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Panel screws and a brass nameplate.
  for (const [sx, sy] of [[px + 12, py + 12], [px + panelW - 12, py + 12], [px + 12, py + panelH - 12], [px + panelW - 12, py + panelH - 12]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#8a97a8';
    ctx.fill();
  }
  label(ctx, 'LANTERN SKIES · MAIL PLANE No. 7', w / 2, py + 13, 9.5, 'rgba(255,201,94,0.75)');

  const gr = 42;
  const gy = py + panelH / 2 + 9;
  const slots = [0.13, 0.335, 0.545, 0.75];
  gauge(ctx, px + panelW * slots[0], gy, gr, speedKmh / 320, 'SPEED', String(Math.round(speedKmh)), 'km/h',
    plane.speed < 24 && plane.airborne ? '#ff7a6b' : AMBER);
  horizon(ctx, px + panelW * slots[1], gy, gr, plane.roll, plane.pitch);
  label(ctx, 'ATTITUDE', px + panelW * slots[1], gy - gr - 9, 9.5, '#cfe0f2');
  gauge(ctx, px + panelW * slots[2], gy, gr, altM / 600, 'ALTITUDE', String(Math.round(altM)), 'metres');
  gauge(ctx, px + panelW * slots[3], gy, gr, (vspeed + 15) / 30, 'CLIMB', (vspeed >= 0 ? '+' : '') + vspeed.toFixed(1), 'm/s',
    vspeed < -6 ? '#ff7a6b' : GREEN);

  // Throttle quadrant at the panel's right end.
  const tx = px + panelW * 0.905;
  const tTop = py + 30;
  const tBot = py + panelH - 26;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(tx - 7, tTop, 14, tBot - tTop, 7);
  ctx.fill();
  const leverY = tBot - plane.throttle * (tBot - tTop);
  ctx.fillStyle = 'rgba(255,201,94,0.35)';
  ctx.fillRect(tx - 7, leverY, 14, tBot - leverY);
  ctx.beginPath();
  ctx.arc(tx, leverY, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#b5342c';
  ctx.fill();
  ctx.strokeStyle = '#ffe9bd';
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, 'THR', tx, py + 18, 10, '#cfe0f2');
  label(ctx, Math.round(plane.throttle * 100) + '%', tx, py + panelH - 12, 11, '#ffffff');

  // Transient centre message (ring scored, warnings, landing verdict).
  if (message) {
    const alpha = Math.min(1, state.messageT * 2);
    ctx.globalAlpha = alpha;
    const colour = messageKind === 'warn' ? '#ff9a8a' : messageKind === 'good' ? GREEN : '#ffe9bd';
    ctx.font = '800 30px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = colour;
    ctx.fillText(message, w / 2, h * 0.3);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // Stall / terrain warnings blink above the panel.
  if (state.warning && Math.floor(time * 2.4) % 2 === 0) {
    panel(ctx, w / 2 - 130, py - 52, 260, 38, 10);
    label(ctx, state.warning, w / 2, py - 33, 17, '#ff9a8a');
  }

  // Controls hint, bottom left, small and out of the way.
  label(ctx, 'W/S throttle · A/D bank · ↑/↓ pitch · mouse steers · C camera · P pause',
    18, h - 18, 11.5, 'rgba(232,240,250,0.72)', 'left', 600);
}
