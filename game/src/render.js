// The renderer: a small hand-rolled 3D projector on a 2D canvas. Terrain is
// a height-field mesh of flat-shaded triangles with distance fog; the runway,
// lantern rings, village, forest and lighthouse are projected the same way,
// so the whole dusk archipelago reads as one coherent place.

import { heightAt, terrainColour, TREES, HOUSES, BOATS, LIGHTHOUSE, RUNWAY } from './world.js';

export class Camera {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.focal = h * 1.05;
    this.pos = { x: 0, y: 60, z: -120 };
    this.fwd = { x: 0, y: 0, z: 1 };
    this.right = { x: 1, y: 0, z: 0 };
    this.up = { x: 0, y: 1, z: 0 };
  }

  // Chase camera: behind and above the plane, looking past her to the horizon.
  follow(plane, cockpit) {
    const { heading, pitch, roll } = plane;
    const cp = Math.cos(pitch);
    const f = { x: Math.sin(heading) * cp, y: Math.sin(pitch), z: Math.cos(heading) * cp };
    // Level right vector, then roll the camera a fraction of the plane's bank
    // so turns feel dynamic without making the horizon spin.
    let r = { x: Math.cos(heading), y: 0, z: -Math.sin(heading) };
    let u = cross(f, r);
    const bank = cockpit ? roll : roll * 0.55;
    const cb = Math.cos(bank);
    const sb = Math.sin(bank);
    const r2 = add(scale(r, cb), scale(u, sb));
    const u2 = add(scale(u, cb), scale(r, -sb));
    r = r2;
    u = u2;
    this.fwd = f;
    this.right = r;
    this.up = u;
    if (cockpit) {
      this.pos = {
        x: plane.x + f.x * 2,
        y: plane.y + 2.2,
        z: plane.z + f.z * 2,
      };
    } else {
      const back = 34;
      const lift = 10.5;
      this.pos = {
        x: plane.x - f.x * back + u.x * lift,
        y: Math.max(plane.y - f.y * back + lift, heightAt(plane.x, plane.z) + 4),
        z: plane.z - f.z * back + u.z * lift,
      };
    }
    this.plane = plane;
  }

  // Project a world point; returns null when behind the camera.
  project(x, y, z) {
    const dx = x - this.pos.x;
    const dy = y - this.pos.y;
    const dz = z - this.pos.z;
    const depth = dx * this.fwd.x + dy * this.fwd.y + dz * this.fwd.z;
    if (depth < 2.5) return null;
    const sx = dx * this.right.x + dy * this.right.y + dz * this.right.z;
    const sy = dx * this.up.x + dy * this.up.y + dz * this.up.z;
    return {
      x: this.w / 2 + (sx / depth) * this.focal,
      y: this.h / 2 - (sy / depth) * this.focal,
      depth,
      scale: this.focal / depth,
    };
  }
}

function cross(a, b) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}
function scale(a, k) {
  return { x: a.x * k, y: a.y * k, z: a.z * k };
}
function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

// Fog colour the terrain melts into; matched to the sky at the horizon.
const FOG = [246, 178, 128];
function fogged(rgb, depth) {
  const t = Math.min(1, Math.max(0, (depth - 700) / 2400));
  const k = t * t * 0.92;
  const r = Math.round(rgb[0] + (FOG[0] - rgb[0]) * k);
  const g = Math.round(rgb[1] + (FOG[1] - rgb[1]) * k);
  const b = Math.round(rgb[2] + (FOG[2] - rgb[2]) * k);
  return `rgb(${r},${g},${b})`;
}

export function drawSky(ctx, w, h, cam, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1b2450');
  grad.addColorStop(0.34, '#4a3f78');
  grad.addColorStop(0.55, '#b45a6e');
  grad.addColorStop(0.72, '#f0915c');
  grad.addColorStop(0.86, '#f7b87e');
  grad.addColorStop(1, '#f9cd96');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Early stars in the indigo band, fixed to the sky so they drift with turns.
  ctx.fillStyle = 'rgba(255,246,220,0.8)';
  const headingShift = cam.plane ? cam.plane.heading * 140 : 0;
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 173.3 - headingShift) % (w + 40) + w + 40) % (w + 40) - 20;
    const sy = ((i * 97.7) % (h * 0.34));
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i * 1.7));
    ctx.globalAlpha = tw * (1 - sy / (h * 0.4));
    ctx.fillRect(sx, sy, 1.8, 1.8);
  }
  ctx.globalAlpha = 1;

  // The low sun, west-northwest: a warm disc with a wide halo.
  const sun = cam.project(cam.pos.x - 2600, 240, cam.pos.z + 1500);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, h * 0.55);
    halo.addColorStop(0, 'rgba(255,214,150,0.85)');
    halo.addColorStop(0.18, 'rgba(255,170,105,0.45)');
    halo.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, h * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe9bd';
    ctx.fill();
  }

  // Layered dusk clouds: flat-bottomed ellipses tinted rose and violet.
  for (let i = 0; i < 14; i++) {
    const a = i * 2.399; // golden-angle scatter around the compass
    const dist = 2400 + (i % 4) * 260;
    const cxp = cam.pos.x + Math.sin(a) * dist;
    const czp = cam.pos.z + Math.cos(a) * dist;
    const p = cam.project(cxp, 430 + (i % 5) * 70, czp);
    if (!p) continue;
    const cw = 340 + (i % 3) * 150;
    ctx.fillStyle = i % 2 ? 'rgba(122,84,128,0.34)' : 'rgba(255,178,140,0.3)';
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.ellipse(p.x + (j - 1.5) * cw * 0.24, p.y + Math.sin(i + j) * 9, cw * (0.3 - j * 0.035), 17 - j * 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Terrain mesh centred on the plane, snapped to the grid so it does not swim.
export function drawTerrain(ctx, cam) {
  const cell = 58;
  const n = 54; // 54x54 cells ≈ 3.1 km across
  const cx = Math.round(cam.plane.x / cell) * cell;
  const cz = Math.round(cam.plane.z / cell) * cell;
  const x0 = cx - (n / 2) * cell;
  const z0 = cz - (n / 2) * cell;
  const heights = new Float32Array((n + 1) * (n + 1));
  const points = new Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * cell;
      const z = z0 + j * cell;
      const h = Math.max(heightAt(x, z), -1.5);
      heights[j * (n + 1) + i] = h;
      points[j * (n + 1) + i] = cam.project(x, h, z);
    }
  }
  const tris = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      const b = a + 1;
      const c = a + n + 1;
      const d = c + 1;
      for (const tri of [[a, b, c], [b, d, c]]) {
        const pa = points[tri[0]];
        const pb = points[tri[1]];
        const pc = points[tri[2]];
        if (!pa || !pb || !pc) continue;
        const depth = (pa.depth + pb.depth + pc.depth) / 3;
        if (depth > 3300) continue;
        const hAvg = (heights[tri[0]] + heights[tri[1]] + heights[tri[2]]) / 3;
        const slope = Math.min(1, (Math.max(heights[tri[0]], heights[tri[1]], heights[tri[2]]) -
          Math.min(heights[tri[0]], heights[tri[1]], heights[tri[2]])) / cell);
        // West-facing slopes catch the sunset.
        const sunFace = (heights[tri[0]] - heights[tri[1]]) / cell;
        tris.push({ pa, pb, pc, depth, colour: fogged(terrainColour(hAvg, slope, sunFace), depth) });
      }
    }
  }
  tris.sort((p, q) => q.depth - p.depth);
  for (const t of tris) {
    ctx.beginPath();
    ctx.moveTo(t.pa.x, t.pa.y);
    ctx.lineTo(t.pb.x, t.pb.y);
    ctx.lineTo(t.pc.x, t.pc.y);
    ctx.closePath();
    ctx.fillStyle = t.colour;
    ctx.fill();
    // Hairline stroke in the same colour hides seams between triangles.
    ctx.strokeStyle = t.colour;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function quad(ctx, cam, corners, fill) {
  const pts = corners.map(([x, y, z]) => cam.project(x, y, z));
  if (pts.some((p) => !p)) return null;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  return pts;
}

// The home runway: asphalt strip, threshold bars, centreline dashes, big
// white numerals and a double row of amber edge lanterns.
export function drawRunway(ctx, cam, time) {
  const hw = RUNWAY.halfWidth;
  const hl = RUNWAY.halfLength;
  const y = RUNWAY.height + 0.25;
  quad(ctx, cam, [[-hw - 7, y - 0.1, -hl - 26], [hw + 7, y - 0.1, -hl - 26], [hw + 7, y - 0.1, hl + 26], [-hw - 7, y - 0.1, hl + 26]], '#8a7a5c');
  quad(ctx, cam, [[-hw, y, -hl], [hw, y, -hl], [hw, y, hl], [-hw, y, hl]], '#333a44');
  // Centreline dashes.
  for (let z = -hl + 24; z < hl - 20; z += 44) {
    quad(ctx, cam, [[-0.8, y + 0.05, z], [0.8, y + 0.05, z], [0.8, y + 0.05, z + 22], [-0.8, y + 0.05, z + 22]], 'rgba(245,242,230,0.92)');
  }
  // Threshold piano keys at both ends.
  for (const endZ of [-hl + 4, hl - 30]) {
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      quad(ctx, cam, [[i * 4.4 - 1.3, y + 0.05, endZ], [i * 4.4 + 1.3, y + 0.05, endZ],
                      [i * 4.4 + 1.3, y + 0.05, endZ + 26], [i * 4.4 - 1.3, y + 0.05, endZ + 26]], 'rgba(245,242,230,0.9)');
    }
  }
  // Edge lanterns: warm dots that bloom as dusk deepens.
  for (let z = -hl; z <= hl; z += 45) {
    for (const sx of [-1, 1]) {
      const p = cam.project(sx * (hw + 3.5), y + 1.1, z);
      if (!p || p.depth > 2200) continue;
      const r = Math.max(1.4, 1.5 * p.scale);
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4.5);
      halo.addColorStop(0, 'rgba(255,196,92,0.9)');
      halo.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd98c';
      ctx.fill();
    }
  }
  // Approach lanterns guiding the pilot home over the south shore.
  for (let i = 1; i <= 5; i++) {
    const p = cam.project(0, y + 1.4, -hl - i * 55);
    if (!p) continue;
    const flash = (time * 1.6 - i * 0.16) % 1;
    const on = flash > 0 && flash < 0.14;
    const r = Math.max(1.6, 1.7 * p.scale);
    ctx.beginPath();
    ctx.arc(p.x, p.y, on ? r * 1.9 : r, 0, Math.PI * 2);
    ctx.fillStyle = on ? '#fff3cf' : '#c9a35c';
    ctx.fill();
  }
}

// One lantern ring: a glowing hoop with hanging paper lanterns, drawn as a
// projected 3D circle facing the course direction.
export function drawRing(ctx, cam, ring, state, time) {
  const next = state === 'next';
  const done = state === 'done';
  const pulse = next ? 1 + Math.sin(time * 3.2) * 0.025 : 1;
  const r = ring.r * pulse;
  // The hoop faces along the course; approximate its plane from the stored
  // travel direction so it reads as a gate, not a billboard.
  const dir = ring.dir || { x: 0, z: 1 };
  const side = { x: dir.z, z: -dir.x };
  const pts = [];
  for (let i = 0; i <= 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const ox = side.x * Math.cos(a) * r;
    const oz = side.z * Math.cos(a) * r;
    const oy = Math.sin(a) * r;
    pts.push(cam.project(ring.x + ox, ring.y + oy, ring.z + oz));
  }
  if (pts.some((p) => !p)) return null;
  const centre = cam.project(ring.x, ring.y, ring.z);
  const colour = done ? 'rgba(120,230,160,' : next ? 'rgba(255,201,94,' : 'rgba(110,220,216,';
  const width = Math.max(2, (next ? 2.6 : 1.7) * centre.scale);
  for (const [wMul, alpha] of [[3.4, 0.16], [1.8, 0.35], [1, 0.95]]) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = colour + (alpha * (done ? 0.55 : 1)) + ')';
    ctx.lineWidth = width * wMul;
    ctx.stroke();
  }
  // Paper lanterns strung around the hoop.
  for (let i = 0; i < 12; i++) {
    const p = pts[Math.floor((i / 12) * 44)];
    const lr = Math.max(1.6, 1.9 * centre.scale);
    const flicker = 0.82 + 0.18 * Math.sin(time * 5 + i * 2.3);
    const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, lr * 3.6);
    halo.addColorStop(0, colour + (0.75 * flicker) + ')');
    halo.addColorStop(1, colour + '0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, lr * 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, lr * 0.82, lr, 0, 0, Math.PI * 2);
    ctx.fillStyle = done ? '#b8f2c8' : next ? '#ffe3a1' : '#c8f4ef';
    ctx.fill();
  }
  // A soft pillar of light so the next gate is findable from far away.
  if (next) {
    const top = cam.project(ring.x, ring.y + 150, ring.z);
    const bottom = cam.project(ring.x, Math.max(2, ring.y - 130), ring.z);
    if (top && bottom) {
      const grad = ctx.createLinearGradient(0, top.y, 0, bottom.y);
      grad.addColorStop(0, 'rgba(255,201,94,0)');
      grad.addColorStop(0.5, 'rgba(255,201,94,0.13)');
      grad.addColorStop(1, 'rgba(255,201,94,0)');
      ctx.fillStyle = grad;
      const halfW = Math.max(3, 7 * centre.scale);
      ctx.fillRect(centre.x - halfW, top.y, halfW * 2, bottom.y - top.y);
    }
  }
  return centre;
}

// Forest, village, lighthouse and boats — the details that make it a place.
export function drawScenery(ctx, cam, time) {
  const items = [];
  for (const tree of TREES) {
    const dx = tree.x - cam.pos.x;
    const dz = tree.z - cam.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 1500 * 1500) continue;
    const p = cam.project(tree.x, tree.y, tree.z);
    if (p) items.push({ kind: 'tree', p, tree });
  }
  for (const house of HOUSES) {
    const p = cam.project(house.x, house.y, house.z);
    if (p && p.depth < 2400) items.push({ kind: 'house', p, house });
  }
  const lh = cam.project(LIGHTHOUSE.x, LIGHTHOUSE.y, LIGHTHOUSE.z);
  if (lh && lh.depth < 3200) items.push({ kind: 'lighthouse', p: lh });
  for (const boat of BOATS) {
    const bob = Math.sin(time * 0.9 + boat.x) * 0.5;
    const p = cam.project(boat.x, 1 + bob, boat.z);
    if (p && p.depth < 2600) items.push({ kind: 'boat', p, boat });
  }
  items.sort((a, b) => b.p.depth - a.p.depth);

  for (const item of items) {
    const { p } = item;
    if (item.kind === 'tree') {
      const s = item.tree.s * p.scale;
      if (s < 0.7) continue;
      const trunkH = 3.2 * s;
      const crownH = 11 * s;
      const crownW = 4.6 * s;
      ctx.fillStyle = '#4a3626';
      ctx.fillRect(p.x - 0.5 * s, p.y - trunkH, s, trunkH);
      const tone = item.tree.tone;
      ctx.fillStyle = tone > 0.82 ? '#7d8f3e' : tone > 0.4 ? '#2e5d3a' : '#22492e';
      for (let tier = 0; tier < 3; tier++) {
        const ty = p.y - trunkH - tier * crownH * 0.3;
        const tw = crownW * (1 - tier * 0.26);
        ctx.beginPath();
        ctx.moveTo(p.x - tw, ty);
        ctx.lineTo(p.x + tw, ty);
        ctx.lineTo(p.x, ty - crownH * 0.52);
        ctx.closePath();
        ctx.fill();
      }
    } else if (item.kind === 'house') {
      const hs = item.house;
      const s = p.scale;
      const w = hs.w * s;
      const hgt = hs.h * s;
      if (w < 2) continue;
      ctx.fillStyle = hs.warm > 0.5 ? '#e8dcc4' : '#ddd2ba';
      ctx.fillRect(p.x - w / 2, p.y - hgt, w, hgt);
      ctx.fillStyle = '#9c4438';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - hgt);
      ctx.lineTo(p.x + w * 0.62, p.y - hgt);
      ctx.lineTo(p.x, p.y - hgt - hs.d * 0.42 * s);
      ctx.closePath();
      ctx.fill();
      // Lit windows: the village is awake and waiting for its mail.
      ctx.fillStyle = 'rgba(255,205,110,0.95)';
      const win = Math.max(1, 1.1 * s);
      ctx.fillRect(p.x - w * 0.3, p.y - hgt * 0.62, win, win * 1.3);
      ctx.fillRect(p.x + w * 0.16, p.y - hgt * 0.62, win, win * 1.3);
      if (hs.warm > 0.35) ctx.fillRect(p.x - w * 0.07, p.y - hgt * 0.3, win, win * 1.3);
    } else if (item.kind === 'lighthouse') {
      const s = p.scale;
      const towerH = 42 * s;
      const towerW = 7 * s;
      for (let band = 0; band < 5; band++) {
        ctx.fillStyle = band % 2 ? '#b5342c' : '#f2ead8';
        const by = p.y - (band * towerH) / 5;
        const bw = towerW * (1 - band * 0.09);
        ctx.fillRect(p.x - bw / 2, by - towerH / 5, bw, towerH / 5 + 1);
      }
      ctx.fillStyle = '#26303e';
      ctx.fillRect(p.x - towerW * 0.34, p.y - towerH - 4.6 * s, towerW * 0.68, 4.6 * s);
      // The rotating beam sweeps the strait.
      const beamA = time * 0.45;
      const lampY = p.y - towerH - 2.4 * s;
      const beamLen = 190 * s;
      const grad = ctx.createLinearGradient(p.x, lampY, p.x + Math.cos(beamA) * beamLen, lampY + Math.sin(beamA) * beamLen * 0.24);
      grad.addColorStop(0, 'rgba(255,240,190,0.5)');
      grad.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(p.x, lampY);
      ctx.lineTo(p.x + Math.cos(beamA) * beamLen, lampY + Math.sin(beamA) * beamLen * 0.24 - 9 * s);
      ctx.lineTo(p.x + Math.cos(beamA) * beamLen, lampY + Math.sin(beamA) * beamLen * 0.24 + 9 * s);
      ctx.closePath();
      ctx.fill();
      const halo = ctx.createRadialGradient(p.x, lampY, 0, p.x, lampY, 16 * s);
      halo.addColorStop(0, 'rgba(255,244,200,0.95)');
      halo.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, lampY, 16 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'boat') {
      const s = p.scale;
      if (s < 0.25) continue;
      ctx.fillStyle = '#5c4033';
      ctx.beginPath();
      ctx.moveTo(p.x - 9 * s, p.y);
      ctx.lineTo(p.x + 9 * s, p.y);
      ctx.lineTo(p.x + 6 * s, p.y + 2.6 * s);
      ctx.lineTo(p.x - 6 * s, p.y + 2.6 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e8dcc4';
      ctx.lineWidth = Math.max(1, 0.5 * s);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y - 13 * s);
      ctx.stroke();
      ctx.fillStyle = 'rgba(250,244,228,0.92)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 13 * s);
      ctx.lineTo(p.x, p.y - 1 * s);
      ctx.lineTo(p.x + 7.5 * s, p.y - 1 * s);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// Soft blob shadow that grounds the plane over the terrain.
export function drawPlaneShadow(ctx, cam, plane) {
  const groundY = Math.max(heightAt(plane.x, plane.z), 0);
  const height = plane.y - groundY;
  if (height > 240) return;
  const p = cam.project(plane.x + height * 0.35, groundY + 0.4, plane.z - height * 0.12);
  if (!p) return;
  const r = Math.min(90, Math.max(4, 13 * p.scale));
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(18,26,34,${Math.max(0.05, 0.34 - height * 0.0012)})`;
  ctx.fill();
}

// Gulls wheeling over the harbour: two flapping arcs each.
export function drawBirds(ctx, cam, time) {
  ctx.strokeStyle = 'rgba(38,42,58,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const a = time * 0.14 + i * 0.9;
    const bx = 160 + Math.cos(a) * (150 + i * 26);
    const bz = 480 + Math.sin(a) * (150 + i * 26);
    const by = 105 + Math.sin(time * 0.8 + i * 2.1) * 9;
    const p = cam.project(bx, by, bz);
    if (!p || p.depth > 1400) continue;
    const s = Math.max(2.5, 3.4 * p.scale);
    const flap = Math.sin(time * 7 + i * 1.9) * s * 0.55;
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - flap);
    ctx.quadraticCurveTo(p.x - s * 0.4, p.y + s * 0.22, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.4, p.y + s * 0.22, p.x + s, p.y - flap);
    ctx.stroke();
  }
}
