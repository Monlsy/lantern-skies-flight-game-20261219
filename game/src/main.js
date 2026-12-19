// Lantern Skies — The Dusk Mail Run.
// You fly the evening mail out of Port Lantern: take off north, thread eight
// glowing lantern rings around the archipelago before the light fails, then
// bring her home and land on the runway. Centred rings, a swift circuit and
// a gentle touchdown all earn points; the sea and the mountains do not forgive.

import { RINGS, RUNWAY, heightAt, isRunway } from './world.js';
import { Camera, drawSky, drawTerrain, drawRunway, drawRing, drawScenery, drawPlaneShadow, drawBirds } from './render.js';
import { drawPlane, drawCockpitNose } from './plane.js';
import { drawHud } from './hud.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new FlightAudio();

let W = 1280;
let H = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Ring gates face along the course: precompute each ring's travel direction
// from the previous point (the runway threshold for the first ring).
RINGS.forEach((ring, i) => {
  const prev = i === 0 ? { x: 0, z: 0 } : RINGS[i - 1];
  const dx = ring.x - prev.x;
  const dz = ring.z - prev.z;
  const len = Math.hypot(dx, dz) || 1;
  ring.dir = { x: dx / len, z: dz / len };
});

const STALL_SPEED = 23;
const ROTATE_SPEED = 31;

function freshPlane() {
  return {
    x: 0, y: RUNWAY.height + 1.6, z: -225,
    heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0, vspeed: 0,
    airborne: false, onGround: true,
  };
}

const game = {
  mode: 'title', // title | flying | paused | landed | crashed
  plane: freshPlane(),
  cockpit: false,
  score: 0,
  ringsDone: 0,
  elapsed: 0,
  message: '',
  messageKind: 'info',
  messageT: 0,
  warning: '',
  time: 0,
  titleOrbit: 0,
  verdict: '',
  verdictLines: [],
  particles: [],
  best: (() => { try { return Number(localStorage.getItem('lantern-skies-best') || 0); } catch { return 0; } })(),
};

function say(text, kind = 'info', seconds = 2.6) {
  game.message = text;
  game.messageKind = kind;
  game.messageT = seconds;
  statusEl.textContent = text;
}

function startRun() {
  game.plane = freshPlane();
  game.mode = 'flying';
  game.score = 0;
  game.ringsDone = 0;
  game.elapsed = 0;
  game.particles = [];
  game.verdict = '';
  say('Full throttle — rotate at 115 km/h', 'info', 3.4);
}

const keys = new Set();
const mouse = { x: 0, y: 0, active: false, down: false };

window.addEventListener('keydown', (e) => {
  audio.ensure();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'enter') {
    if (game.mode === 'title' || game.mode === 'landed' || game.mode === 'crashed') startRun();
  }
  if (k === 'r' && (game.mode === 'landed' || game.mode === 'crashed' || game.mode === 'flying')) startRun();
  if (k === 'p' || k === 'escape') {
    if (game.mode === 'flying') game.mode = 'paused';
    else if (game.mode === 'paused') game.mode = 'flying';
  }
  if (k === 'c') game.cockpit = !game.cockpit;
  if (k === 'm') say(audio.toggleMute() ? 'Sound off' : 'Sound on', 'info', 1.4);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX / W) * 2 - 1;
  mouse.y = (e.clientY / H) * 2 - 1;
  mouse.active = true;
});
canvas.addEventListener('mousedown', () => {
  audio.ensure();
  mouse.down = true;
  if (game.mode === 'title' || game.mode === 'landed' || game.mode === 'crashed') startRun();
});
window.addEventListener('mouseup', () => { mouse.down = false; });
canvas.addEventListener('mouseleave', () => { mouse.active = false; });

function burst(x, y, z, colour, count = 42) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const b = Math.acos(Math.random() * 2 - 1);
    const sp = 7 + Math.random() * 15;
    game.particles.push({
      x, y, z,
      vx: Math.sin(b) * Math.cos(a) * sp,
      vy: Math.cos(b) * sp + 4,
      vz: Math.sin(b) * Math.sin(a) * sp,
      life: 1.5 + Math.random() * 0.9,
      colour,
    });
  }
}

function finishRun(landed, reason) {
  game.mode = landed ? 'landed' : 'crashed';
  game.plane.throttle = 0;
  const minutes = Math.floor(game.elapsed / 60);
  const seconds = Math.floor(game.elapsed % 60);
  if (landed) {
    const timeBonus = Math.max(0, Math.round((300 - game.elapsed) * 6));
    game.score += timeBonus;
    game.verdict = 'The mail is home.';
    game.verdictLines = [
      reason,
      `Circuit time ${minutes}:${String(seconds).padStart(2, '0')} · time bonus +${timeBonus}`,
      `Final score ${Math.round(game.score)}`,
    ];
    audio.fanfare();
  } else {
    game.verdict = 'Down in the dusk.';
    game.verdictLines = [reason, `Rings threaded ${game.ringsDone} of ${RINGS.length}`, `Score ${Math.round(game.score)}`];
    audio.thud(true);
  }
  if (game.score > game.best) {
    game.best = Math.round(game.score);
    try { localStorage.setItem('lantern-skies-best', String(game.best)); } catch { /* private mode */ }
    game.verdictLines.push('A new best for Port Lantern!');
  }
  statusEl.textContent = game.verdict + ' ' + game.verdictLines.join('. ');
}

function checkRing() {
  const ring = RINGS[game.ringsDone];
  if (!ring) return;
  const p = game.plane;
  const dist = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
  if (dist < ring.r * 0.92) {
    const centred = dist < ring.r * 0.34;
    const points = centred ? 1500 : 1000;
    game.score += points;
    game.ringsDone += 1;
    burst(ring.x, ring.y, ring.z, centred ? '#ffc95e' : '#8fe6e0', centred ? 64 : 40);
    audio.ring(centred);
    if (game.ringsDone >= RINGS.length) {
      say('All mail delivered — bring her home to the runway', 'good', 4);
    } else {
      say(`${ring.name} threaded ${centred ? 'dead centre' : ''} +${points}`, 'good', 2.6);
    }
  }
}

function stepPhysics(dt) {
  const p = game.plane;
  game.elapsed += dt;

  // Throttle: W/S, or hold the mouse button to pour on power.
  if (keys.has('w') || keys.has('shift')) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (keys.has('s') || keys.has('control')) p.throttle = Math.max(0, p.throttle - dt * 0.7);
  if (mouse.down && game.mode === 'flying') p.throttle = Math.min(1, p.throttle + dt * 0.4);

  // Steering: keys bank and pitch; the mouse, when moved, flies her like a
  // stick — right to bank right, up to climb.
  let rollTarget = 0;
  if (keys.has('a') || keys.has('arrowleft')) rollTarget -= 0.85;
  if (keys.has('d') || keys.has('arrowright')) rollTarget += 0.85;
  let pitchInput = 0;
  if (keys.has('arrowup')) pitchInput += 1;
  if (keys.has('arrowdown')) pitchInput -= 1;
  if (mouse.active && Math.abs(mouse.x) > 0.07) rollTarget = mouse.x * 1.05;
  if (mouse.active && Math.abs(mouse.y) > 0.09) pitchInput = -mouse.y * 1.15;

  const groundY = Math.max(heightAt(p.x, p.z), 0);
  const heightAbove = p.y - groundY;

  if (!p.airborne) {
    // Ground roll: steering with rudder, gentle bumps, rotate to lift off.
    p.roll += (0 - p.roll) * Math.min(1, dt * 6);
    p.heading += rollTarget * dt * 0.22 * Math.min(1, p.speed / 22);
    const accel = p.throttle * 9.5 - p.speed * 0.055 - (keys.has(' ') ? 7 : 0);
    p.speed = Math.max(0, p.speed + accel * dt);
    p.pitch += ((pitchInput > 0.25 && p.speed > ROTATE_SPEED ? 0.17 : 0) - p.pitch) * Math.min(1, dt * 3.2);
    const fx = Math.sin(p.heading);
    const fz = Math.cos(p.heading);
    p.x += fx * p.speed * dt;
    p.z += fz * p.speed * dt;
    p.y = Math.max(heightAt(p.x, p.z), 0) + 1.6;
    p.vspeed = 0;
    if (p.speed > ROTATE_SPEED && pitchInput > 0.25) {
      p.airborne = true;
      p.onGround = false;
      say('Airborne — first ring over the harbour', 'good', 2.8);
    }
    if (!isRunway(p.x, p.z) && p.speed > 26 && heightAbove < 3 && Math.abs(p.z) > RUNWAY.halfLength + 60) {
      finishRun(false, 'You ran off the end of the field into the rough.');
    }
    return;
  }

  // Airborne flight model: bank turns her, pitch trades speed for height,
  // the engine fights drag, and below stall speed the wing lets go.
  p.roll += (rollTarget - p.roll) * Math.min(1, dt * 3.4);
  const pitchTarget = Math.max(-0.62, Math.min(0.55, pitchInput * 0.5));
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 2.4);
  const turnRate = Math.tan(p.roll) * 9.81 / Math.max(18, p.speed);
  p.heading += turnRate * dt;

  const thrust = p.throttle * 13.5;
  const drag = 0.0038 * p.speed * p.speed + Math.abs(p.roll) * 1.6;
  const gravityAlongPath = -Math.sin(p.pitch) * 9.81;
  p.speed = Math.max(6, Math.min(96, p.speed + (thrust - drag + gravityAlongPath) * dt));

  const stalled = p.speed < STALL_SPEED;
  let climb = Math.sin(p.pitch) * p.speed;
  if (stalled) climb -= (STALL_SPEED - p.speed) * 1.15;
  // A breath of evening wind off the sea, stronger over the high ground.
  const gust = Math.sin(game.time * 0.7 + p.z * 0.004) * (heightAbove > 120 ? 1.6 : 0.5);
  p.vspeed = climb;
  p.x += Math.sin(p.heading) * Math.cos(p.pitch) * p.speed * dt + gust * dt;
  p.z += Math.cos(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  p.y += climb * dt;
  p.y = Math.min(p.y, 720);

  game.warning = '';
  if (stalled) {
    game.warning = '⚠ STALL — nose down, add power';
    if (Math.floor(game.time * 2) !== Math.floor((game.time - dt) * 2)) audio.warning();
  } else if (heightAbove < 26 && p.vspeed < -4) {
    game.warning = '⚠ SINK RATE — pull up';
  } else if (heightAbove < 14 && p.speed > 40 && !isRunway(p.x, p.z)) {
    game.warning = '⚠ TERRAIN';
  }

  checkRing();

  // Touchdown: judge the landing the way the village would.
  if (p.y <= groundY + 1.6) {
    const onStrip = isRunway(p.x, p.z);
    const headingDeg = ((p.heading * 180) / Math.PI % 360 + 360) % 360;
    const aligned = headingDeg < 24 || headingDeg > 336 || (headingDeg > 156 && headingDeg < 204);
    if (groundY <= 0.5) {
      burst(p.x, 2, p.z, '#bfe3f2', 70);
      finishRun(false, 'You ditched in the strait. The mail is soggy, the pilot is fine.');
    } else if (onStrip && aligned && p.vspeed > -5.2 && p.speed < 58 && Math.abs(p.roll) < 0.3) {
      const gentle = p.vspeed > -2.2;
      const bonus = game.ringsDone >= RINGS.length ? (gentle ? 2000 : 1200) : 400;
      game.score += bonus;
      p.y = groundY + 1.6;
      p.airborne = false;
      audio.thud(false);
      if (game.ringsDone >= RINGS.length) {
        finishRun(true, gentle ? `A greaser of a landing (+${bonus}).` : `Firm, but home (+${bonus}).`);
      } else {
        say(`Touchdown +${bonus} — ${RINGS.length - game.ringsDone} rings still out there`, 'good', 3.4);
      }
    } else if (onStrip) {
      finishRun(false, p.vspeed <= -5.2 ? 'You arrived too fast and too steep; the gear folded.' : 'You touched down sideways and ground-looped off the strip.');
    } else {
      finishRun(false, heightAbove < 1 && p.vspeed > -3 ? 'A forced landing in the heather — she will fly again, but not tonight.' : 'You flew into the hillside. The lanterns saw it all.');
    }
  }
}

function objectiveText() {
  const p = game.plane;
  if (!p.airborne && game.ringsDone === 0) return 'Objective: take off north from Port Lantern';
  const ring = RINGS[game.ringsDone];
  if (ring) {
    const dist = Math.round(Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z));
    return `Objective: thread ${ring.name} · ${dist} m`;
  }
  const dist = Math.round(Math.hypot(p.x, p.z));
  return `Objective: land on the home runway · ${dist} m`;
}

// Arrow at the screen edge pointing to the next ring when it is off-frame.
function drawObjectiveMarker(cam) {
  const ring = RINGS[game.ringsDone];
  const target = ring || { x: 0, y: RUNWAY.height + 8, z: 0 };
  const p = cam.project(target.x, target.y, target.z);
  const margin = 64;
  let mx;
  let my;
  let offscreen = false;
  if (p && p.x > margin && p.x < W - margin && p.y > margin && p.y < H - 170) {
    mx = p.x;
    my = p.y - Math.max(46, ring ? ring.r * p.scale + 26 : 60);
  } else {
    offscreen = true;
    const dx = target.x - game.plane.x;
    const dz = target.z - game.plane.z;
    const bearing = Math.atan2(dx, dz);
    let rel = bearing - game.plane.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    mx = W / 2 + Math.sin(rel) * (W * 0.36);
    my = H * 0.42 - Math.cos(rel) * H * 0.1;
    mx = Math.max(margin, Math.min(W - margin, mx));
    my = Math.max(140, Math.min(H - 210, my));
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(rel);
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(10, 9);
    ctx.lineTo(0, 3);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.fillStyle = '#ffc95e';
    ctx.fill();
    ctx.restore();
  }
  const dist = Math.round(Math.hypot(game.plane.x - target.x, game.plane.y - target.y, game.plane.z - target.z));
  ctx.font = '700 13px "Avenir Next", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText(`${ring ? ring.name : 'HOME RUNWAY'} · ${dist} m`, mx, my + (offscreen ? 26 : 0));
  ctx.shadowBlur = 0;
}

function drawParticles(cam, dt) {
  for (const pt of game.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z += pt.vz * dt;
    pt.vy -= 6.5 * dt;
    const p = cam.project(pt.x, pt.y, pt.z);
    if (!p || pt.life <= 0) continue;
    ctx.globalAlpha = Math.min(1, pt.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1.4, 1.5 * p.scale), 0, Math.PI * 2);
    ctx.fillStyle = pt.colour;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  game.particles = game.particles.filter((pt) => pt.life > 0);
}

function centredText(text, y, size, colour, weight = 700) {
  ctx.font = `${weight} ${size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(8,10,24,0.75)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = colour;
  ctx.fillText(text, W / 2, y);
  ctx.shadowBlur = 0;
}

function drawTitle() {
  // A soft vignette so the lettering sits on the dusk scene, not over it.
  const grad = ctx.createRadialGradient(W / 2, H * 0.44, H * 0.2, W / 2, H * 0.5, H * 0.95);
  grad.addColorStop(0, 'rgba(10,14,34,0.05)');
  grad.addColorStop(1, 'rgba(10,14,34,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  centredText('✦  PORT LANTERN AIR MAIL  ✦', H * 0.16, 15, '#ffc95e', 700);
  centredText('LANTERN SKIES', H * 0.27, Math.min(92, W * 0.085), '#fff6e0', 800);
  centredText('The Dusk Mail Run', H * 0.27 + Math.min(64, W * 0.055), 30, '#ffd98c', 600);
  centredText('Take off into the sunset, thread eight lantern rings around the archipelago,', H * 0.52, 17.5, '#e8f0fa', 600);
  centredText('and bring the evening mail home before dark.', H * 0.52 + 27, 17.5, '#e8f0fa', 600);
  const pulse = 0.72 + 0.28 * Math.sin(game.time * 3);
  ctx.globalAlpha = pulse;
  centredText('Press ENTER or click to fly', H * 0.68, 22, '#ffffff', 800);
  ctx.globalAlpha = 1;
  centredText('W/S throttle · A/D bank · ↑/↓ pitch · mouse steers · C cockpit · M sound', H * 0.68 + 40, 14.5, 'rgba(232,240,250,0.85)', 600);
  if (game.best > 0) centredText(`Best score ${game.best}`, H * 0.68 + 72, 14.5, '#ffc95e', 700);
}

function drawVerdict() {
  ctx.fillStyle = 'rgba(8,12,28,0.45)';
  ctx.fillRect(0, 0, W, H);
  centredText(game.mode === 'landed' ? '✦' : '·', H * 0.3, 30, '#ffc95e');
  centredText(game.verdict, H * 0.4, 46, '#fff6e0', 800);
  game.verdictLines.forEach((line, i) => {
    centredText(line, H * 0.4 + 58 + i * 32, 18.5, i === game.verdictLines.length - 1 ? '#ffc95e' : '#e8f0fa', 600);
  });
  const pulse = 0.72 + 0.28 * Math.sin(game.time * 3);
  ctx.globalAlpha = pulse;
  centredText('Press ENTER to fly again', H * 0.4 + 58 + game.verdictLines.length * 32 + 44, 20, '#ffffff', 800);
  ctx.globalAlpha = 1;
}

function render(dt) {
  const cam = new Camera(W, H);
  const p = game.plane;
  if (game.mode === 'title') {
    // Attract mode: a slow orbit over the harbour with the plane parked on
    // the strip, lanterns lit, village windows glowing below.
    game.titleOrbit += dt * 0.045;
    const a = game.titleOrbit + 2.5;
    const orbitPlane = {
      x: Math.sin(a) * 620, y: 210, z: 420 + Math.cos(a) * 620,
      heading: a + Math.PI, pitch: -0.14, roll: 0.18,
    };
    cam.follow(orbitPlane, false);
    cam.pos = { x: orbitPlane.x, y: orbitPlane.y, z: orbitPlane.z };
    drawSky(ctx, W, H, cam, game.time);
    drawTerrain(ctx, cam);
    drawRunway(ctx, cam, game.time);
    RINGS.forEach((ring, i) => drawRing(ctx, cam, ring, i === 0 ? 'next' : 'waiting', game.time));
    drawScenery(ctx, cam, game.time);
    drawBirds(ctx, cam, game.time);
    drawTitle();
    return;
  }

  cam.follow(p, game.cockpit);
  drawSky(ctx, W, H, cam, game.time);
  drawTerrain(ctx, cam);
  drawRunway(ctx, cam, game.time);
  // Rings far to near so nearer hoops overlap correctly.
  const ringOrder = RINGS.map((ring, i) => ({ ring, i, d: Math.hypot(p.x - ring.x, p.z - ring.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { ring, i } of ringOrder) {
    drawRing(ctx, cam, ring, i < game.ringsDone ? 'done' : i === game.ringsDone ? 'next' : 'waiting', game.time);
  }
  drawScenery(ctx, cam, game.time);
  drawBirds(ctx, cam, game.time);
  drawParticles(cam, dt);
  if (!game.cockpit) {
    drawPlaneShadow(ctx, cam, p);
    // The plane sits low-centre in chase view, banking with the turn.
    const planeW = Math.min(430, W * 0.36);
    drawPlane(ctx, W / 2, H * 0.72, planeW, p.roll * 0.82, p.pitch, game.time, p.throttle);
  } else {
    drawCockpitNose(ctx, W, H, game.time, p.throttle, p.roll);
  }
  drawHud(ctx, W, H, {
    plane: p,
    score: game.score,
    ringsDone: game.ringsDone,
    objective: game.mode === 'flying' || game.mode === 'paused' ? objectiveText() : '',
    message: game.messageT > 0 ? game.message : '',
    messageKind: game.messageKind,
    messageT: game.messageT,
    warning: game.mode === 'flying' ? game.warning : '',
    time: game.time,
  });
  if (game.mode === 'flying') drawObjectiveMarker(cam);
  if (game.mode === 'paused') {
    ctx.fillStyle = 'rgba(8,12,28,0.45)';
    ctx.fillRect(0, 0, W, H);
    centredText('Paused', H * 0.42, 44, '#fff6e0', 800);
    centredText('P to resume · R to restart the run', H * 0.42 + 52, 17, '#e8f0fa', 600);
  }
  if (game.mode === 'landed' || game.mode === 'crashed') drawVerdict();
}

// Screenshot staging (?shot=cover|valley|landing|title): the real game,
// posed at its best moments so screenshots are honest renders of play.
function stageShot(name) {
  const p = game.plane;
  if (name === 'title') {
    game.mode = 'title';
    game.titleOrbit = 0.4;
    game.time = 12;
    return;
  }
  game.mode = 'flying';
  game.time = 12;
  if (name === 'cover') {
    Object.assign(p, { x: -36, y: 88, z: 268, heading: 0.1, pitch: 0.03, roll: -0.14, speed: 47, throttle: 0.82, vspeed: 1.4, airborne: true });
    game.ringsDone = 0;
    game.score = 0;
    say('Harbour Gate ahead', 'info', 99);
  } else if (name === 'valley') {
    Object.assign(p, { x: 140, y: 190, z: 1660, heading: 0.5, pitch: 0.04, roll: 0.42, speed: 54, throttle: 0.9, vspeed: 3.2, airborne: true });
    game.ringsDone = 3;
    game.score = 4250;
    say('The High Post threaded dead centre +1500', 'good', 99);
  } else if (name === 'landing') {
    Object.assign(p, { x: 8, y: 44, z: -445, heading: -0.015, pitch: -0.05, roll: 0.04, speed: 36, throttle: 0.34, vspeed: -1.8, airborne: true });
    game.ringsDone = RINGS.length;
    game.score = 11800;
    say('All mail delivered — bring her home', 'good', 99);
  }
  game.messageT = 99;
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) game.time += dt;
  if (game.messageT > 0 && !shot) game.messageT -= dt;
  if (game.mode === 'flying' && !shot) stepPhysics(dt);
  audio.update(game.plane.throttle, game.plane.speed, game.mode === 'flying');
  render(shot ? 0 : dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
