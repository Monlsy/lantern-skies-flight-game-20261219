// The mail plane herself: a cream-and-crimson high-wing monoplane drawn as
// shaded vector shapes, seen from behind and slightly above in chase view.
// Everything is drawn relative to (cx, cy) with wingspan `w`, banked by `roll`
// and pitched by `pitchVis`, so she leans into turns like a real aircraft.

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawPlane(ctx, cx, cy, w, roll, pitchVis, time, throttle) {
  const u = w / 100; // one design unit
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll);
  ctx.scale(1, 1 - Math.abs(pitchVis) * 0.12);
  ctx.translate(0, pitchVis * 6 * u);

  const cream = '#f3e5c8';
  const creamShade = '#d9c49c';
  const crimson = '#b5342c';
  const crimsonDark = '#8c2721';
  const ink = '#26303e';

  // Tailplane and fin, furthest from the camera.
  poly(ctx, [[-21 * u, 13 * u], [21 * u, 13 * u], [17 * u, 17.5 * u], [-17 * u, 17.5 * u]], crimson);
  poly(ctx, [[-2.6 * u, 15 * u], [2.6 * u, 15 * u], [1.6 * u, 2 * u], [-1.6 * u, 2 * u]], crimsonDark);
  // Rudder flash with the lantern roundel.
  ctx.beginPath();
  ctx.arc(0, 8.5 * u, 2.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#ffc95e';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 8.5 * u, 1.2 * u, 0, Math.PI * 2);
  ctx.fillStyle = crimson;
  ctx.fill();

  // Rear fuselage tapering to the tail.
  poly(ctx, [[-4.6 * u, -2 * u], [4.6 * u, -2 * u], [2.8 * u, 15 * u], [-2.8 * u, 15 * u]], creamShade);

  // Main wing: broad, slightly swept, crimson tips and aileron lines.
  poly(ctx, [[-50 * u, -6.5 * u], [-8 * u, -10.5 * u], [8 * u, -10.5 * u], [50 * u, -6.5 * u],
             [50 * u, -1.5 * u], [8 * u, -3.5 * u], [-8 * u, -3.5 * u], [-50 * u, -1.5 * u]], cream);
  poly(ctx, [[-50 * u, -6.5 * u], [-39 * u, -7.6 * u], [-39 * u, -2.4 * u], [-50 * u, -1.5 * u]], crimson);
  poly(ctx, [[50 * u, -6.5 * u], [39 * u, -7.6 * u], [39 * u, -2.4 * u], [50 * u, -1.5 * u]], crimson);
  ctx.strokeStyle = 'rgba(38,48,62,0.35)';
  ctx.lineWidth = 1.1 * u;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 20 * u, -9.2 * u);
    ctx.lineTo(sx * 20 * u, -3.1 * u);
    ctx.moveTo(sx * 33 * u, -8.3 * u);
    ctx.lineTo(sx * 33 * u, -2.7 * u);
    ctx.stroke();
    // Wing struts down to the fuselage.
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5 * u;
    ctx.beginPath();
    ctx.moveTo(sx * 24 * u, -4.5 * u);
    ctx.lineTo(sx * 4.5 * u, 4.5 * u);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(38,48,62,0.35)';
    ctx.lineWidth = 1.1 * u;
  }

  // Navigation lights: red port, green starboard, white tail strobe.
  const blink = (time * 1.4) % 1 < 0.12;
  const glow = (x, y, colour, r) => {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    grad.addColorStop(0, colour);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r * 4, 0, Math.PI * 2);
    ctx.fill();
  };
  glow(-50 * u, -4 * u, 'rgba(255,70,60,0.85)', 1.6 * u);
  glow(50 * u, -4 * u, 'rgba(80,255,150,0.85)', 1.6 * u);
  if (blink) glow(0, 16.5 * u, 'rgba(255,255,255,0.95)', 1.8 * u);

  // Fuselage barrel and cheatline.
  const body = ctx.createLinearGradient(-6 * u, 0, 6 * u, 0);
  body.addColorStop(0, creamShade);
  body.addColorStop(0.5, '#fff6e0');
  body.addColorStop(1, creamShade);
  ctx.beginPath();
  ctx.ellipse(0, -4 * u, 6.2 * u, 11 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -4 * u, 6.2 * u, 11 * u, 0, Math.PI * 0.15, Math.PI * 0.85);
  ctx.strokeStyle = crimson;
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();

  // Canopy: deep blue glass with a dusk reflection streak.
  const glass = ctx.createLinearGradient(0, -14 * u, 0, -4 * u);
  glass.addColorStop(0, '#bfe3f2');
  glass.addColorStop(0.45, '#3d6f96');
  glass.addColorStop(1, '#1d3550');
  ctx.beginPath();
  ctx.ellipse(0, -9.5 * u, 4.4 * u, 5.6 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 0.9 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-1.6 * u, -11.5 * u, 1.1 * u, 2.6 * u, 0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,240,210,0.75)';
  ctx.fill();

  // Engine cowling and the spinning propeller disc ahead of the nose.
  ctx.beginPath();
  ctx.ellipse(0, -15.5 * u, 4.6 * u, 3.4 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = crimson;
  ctx.fill();
  const propAlpha = 0.1 + throttle * 0.16;
  ctx.beginPath();
  ctx.ellipse(0, -17.5 * u, 15 * u, 2.1 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(30,34,44,${propAlpha})`;
  ctx.fill();
  const bladeAngle = time * (14 + throttle * 46);
  ctx.save();
  ctx.translate(0, -17.5 * u);
  ctx.rotate(bladeAngle);
  ctx.fillStyle = `rgba(30,34,44,${0.35 + throttle * 0.3})`;
  ctx.fillRect(-15 * u, -0.8 * u, 30 * u, 1.6 * u);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, -17.5 * u, 1.7 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#e8b64c';
  ctx.fill();

  // Fixed gear with cream spats, visible under the fuselage.
  for (const sx of [-1, 1]) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.moveTo(sx * 3.5 * u, 2 * u);
    ctx.lineTo(sx * 7.5 * u, 9 * u);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(sx * 7.8 * u, 10.5 * u, 2.2 * u, 3.4 * u, 0, 0, Math.PI * 2);
    ctx.fillStyle = cream;
    ctx.fill();
    ctx.strokeStyle = crimson;
    ctx.lineWidth = 1 * u;
    ctx.stroke();
  }
  ctx.restore();
}

// Cockpit view: the nose, cowling and prop arc below the windscreen frame.
// The instrument panel itself is drawn by the HUD so its gauges stay live.
export function drawCockpitNose(ctx, w, h, time, throttle, roll) {
  ctx.save();
  ctx.translate(w / 2, h);
  ctx.rotate(roll * 0.35);
  const u = w / 100;
  // Cowling hump.
  const grad = ctx.createLinearGradient(0, -16 * u, 0, 0);
  grad.addColorStop(0, '#c8433a');
  grad.addColorStop(1, '#7e241e');
  ctx.beginPath();
  ctx.moveTo(-13 * u, 0);
  ctx.quadraticCurveTo(-10 * u, -13 * u, 0, -14.5 * u);
  ctx.quadraticCurveTo(10 * u, -13 * u, 13 * u, 0);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-13 * u, 0);
  ctx.quadraticCurveTo(-10 * u, -13 * u, 0, -14.5 * u);
  ctx.quadraticCurveTo(10 * u, -13 * u, 13 * u, 0);
  ctx.strokeStyle = 'rgba(20,16,12,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Propeller arc sweeping the top of the cowling.
  const a = time * (14 + throttle * 46);
  ctx.save();
  ctx.translate(0, -13.5 * u);
  ctx.rotate(a);
  ctx.fillStyle = 'rgba(24,28,38,0.4)';
  ctx.fillRect(-17 * u, -0.7 * u, 34 * u, 1.4 * u);
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(0, -13.5 * u, 17 * u, 3.4 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(24,28,38,${0.06 + throttle * 0.1})`;
  ctx.fill();
  ctx.restore();
  // Windscreen pillars.
  ctx.fillStyle = 'rgba(18,22,32,0.9)';
  poly(ctx, [[0, 0], [w * 0.045, 0], [w * 0.085, h], [0, h]], 'rgba(18,22,32,0.88)');
  poly(ctx, [[w, 0], [w * 0.955, 0], [w * 0.915, h], [w, h]], 'rgba(18,22,32,0.88)');
  ctx.fillRect(0, 0, w, h * 0.028);
}
