// The aircraft itself: a cream-and-teal mail plane drawn from chase view (wings, canopy
// with pilot, spinning prop, nav lights, gear) and from the cockpit (lit gauge panel,
// yoke, throttle quadrant). All vector drawing, animated from live flight state.
import { COLOURS, clamp, headingDeg, toFeet, toKnots } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// One lit round instrument: bezel, ticks, needle, digital readout under the hub.
export function drawRoundGauge(ctx, x, y, r, { label, frac, readout, dangerFrom = null, lamp = '#ffd27a' }) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#10181f'; ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.09); ctx.strokeStyle = '#3d4a55'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, Math.PI * 2);
  const face = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 0.9);
  face.addColorStop(0, '#26343f'); face.addColorStop(1, '#0d141b');
  ctx.fillStyle = face; ctx.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  if (dangerFrom !== null) {
    ctx.beginPath(); ctx.arc(x, y, r * 0.74, a0 + (a1 - a0) * dangerFrom, a1);
    ctx.strokeStyle = COLOURS.danger; ctx.lineWidth = r * 0.1; ctx.stroke();
  }
  ctx.strokeStyle = lamp; ctx.fillStyle = lamp;
  for (let i = 0; i <= 10; i++) {
    const a = a0 + (a1 - a0) * (i / 10);
    const inner = i % 5 === 0 ? 0.62 : 0.72;
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * inner, y + Math.sin(a) * r * inner);
    ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    ctx.stroke();
  }
  const na = a0 + (a1 - a0) * clamp(frac, 0, 1);
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = Math.max(2.4, r * 0.07); ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255,170,60,.8)'; ctx.shadowBlur = 7;
  ctx.beginPath(); ctx.moveTo(x - Math.cos(na) * r * 0.18, y - Math.sin(na) * r * 0.18);
  ctx.lineTo(x + Math.cos(na) * r * 0.72, y + Math.sin(na) * r * 0.72); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(x, y, r * 0.11, 0, Math.PI * 2); ctx.fillStyle = '#e8e2d0'; ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(10, r * 0.24)}px system-ui, sans-serif`; ctx.fillStyle = lamp;
  ctx.fillText(label, x, y - r * 0.42);
  ctx.font = `800 ${Math.max(11, r * 0.3)}px system-ui, sans-serif`; ctx.fillStyle = '#fff8e7';
  ctx.fillText(readout, x, y + r * 0.48);
  ctx.restore();
}

export function drawArtificialHorizon(ctx, x, y, r, pitch, bank) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-bank);
  const horizon = clamp(pitch * r * 1.5, -r, r);
  ctx.fillStyle = '#3f8fc2'; ctx.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 1.4 + horizon);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-r * 1.4, horizon, r * 2.8, r * 1.4);
  ctx.fillStyle = '#fff8e7'; ctx.fillRect(-r * 1.4, horizon - 1.4, r * 2.8, 2.8);
  ctx.strokeStyle = 'rgba(255,248,231,.8)'; ctx.lineWidth = 1.6;
  for (const d of [-0.45, -0.22, 0.22, 0.45]) {
    ctx.beginPath(); ctx.moveTo(-r * 0.32, horizon + d * r); ctx.lineTo(r * 0.32, horizon + d * r); ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(2, r * 0.09); ctx.strokeStyle = '#3d4a55'; ctx.stroke();
  ctx.strokeStyle = '#ffc53d'; ctx.lineWidth = Math.max(2.6, r * 0.08); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x, y + r * 0.14);
  ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.62, y); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.07, 0, Math.PI * 2); ctx.fillStyle = '#ffc53d'; ctx.fill();
  ctx.restore();
}

export function drawChasePlane(ctx, state) {
  const p = state.plane, time = state.time;
  const cx = 640, cy = 528 - p.pitch * 46 + Math.sin(time * 2.1) * 2.2;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(p.bank * 0.82);
  // Exhaust wisps trailing from the cowling.
  for (let i = 0; i < 6; i++) {
    const t = ((time * 1.6 + i / 6) % 1);
    ctx.beginPath();
    ctx.ellipse((i % 2 ? 26 : -26) + Math.sin(time * 7 + i) * 4, -118 + t * 210, 5 + t * 17, 4 + t * 11, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(245,242,235,${0.20 * (1 - t)})`; ctx.fill();
  }
  // Main wing with dihedral, teal tips, aileron and flap lines, roundels.
  for (const side of [-1, 1]) {
    const tipX = side * 292, tipY = -58;
    const grad = ctx.createLinearGradient(0, -30, tipX, tipY);
    grad.addColorStop(0, COLOURS.cream); grad.addColorStop(0.78, '#f2dfae'); grad.addColorStop(1, COLOURS.teal);
    ctx.beginPath();
    ctx.moveTo(side * 30, -34); ctx.lineTo(tipX, tipY); ctx.quadraticCurveTo(side * 306, tipY + 12, tipX, tipY + 30);
    ctx.lineTo(side * 34, 26); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(16,34,43,.45)'; ctx.stroke();
    ctx.strokeStyle = 'rgba(16,34,43,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * 150, -44); ctx.lineTo(side * 152, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 228, -52); ctx.lineTo(side * 230, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 36, 8); ctx.lineTo(tipX - side * 8, tipY + 24); ctx.stroke();
    // Orange cheatline + roundel.
    ctx.beginPath(); ctx.moveTo(side * 60, -26); ctx.lineTo(side * 238, -50); ctx.lineTo(side * 238, -38); ctx.lineTo(side * 60, -12);
    ctx.closePath(); ctx.fillStyle = COLOURS.orange; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 196, -26, 19, 0, Math.PI * 2); ctx.fillStyle = COLOURS.teal; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 196, -26, 11, 0, Math.PI * 2); ctx.fillStyle = COLOURS.gold; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 196, -26, 4.5, 0, Math.PI * 2); ctx.fillStyle = COLOURS.orange; ctx.fill();
    // Strut down to the fuselage, gear leg and wheel.
    ctx.strokeStyle = '#5d6a72'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(side * 128, -6); ctx.lineTo(side * 34, 58); ctx.stroke();
    ctx.strokeStyle = '#39454e'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(side * 58, 26); ctx.lineTo(side * 74, 84); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(side * 76, 94, 13, 17, 0, 0, Math.PI * 2); ctx.fillStyle = '#151c22'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(side * 76, 94, 6, 8, 0, 0, Math.PI * 2); ctx.fillStyle = '#c8cfd4'; ctx.fill();
    // Navigation light: red port, green starboard, strobing.
    const strobe = 0.55 + 0.45 * Math.sin(time * 6 + (side < 0 ? 0 : Math.PI));
    ctx.beginPath(); ctx.arc(tipX, tipY + 14, 7, 0, Math.PI * 2);
    ctx.fillStyle = side < 0 ? '#ff3b30' : '#2ee66b';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 16 * strobe; ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.fillStyle = 'rgba(16,34,43,.75)'; ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('KC-07', -196, 24);
  // Tailplane and fin with the courier sun badge.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, 104); ctx.lineTo(side * 118, 92); ctx.lineTo(side * 118, 116); ctx.lineTo(side * 16, 128);
    ctx.closePath(); ctx.fillStyle = '#f2dfae'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(16,34,43,.4)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 70, 98); ctx.lineTo(side * 70, 122); ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-7, 128); ctx.quadraticCurveTo(-10, 52, 0, 34); ctx.quadraticCurveTo(12, 52, 9, 128);
  ctx.closePath(); ctx.fillStyle = COLOURS.teal; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 84, 13, 0, Math.PI * 2); ctx.fillStyle = COLOURS.gold; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 84, 6, 0, Math.PI * 2); ctx.fillStyle = COLOURS.orange; ctx.fill();
  // Fuselage: tapered body, cheatlines, rivet rows, mail satchel.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#e8d5a8'); body.addColorStop(0.5, '#fff6dd'); body.addColorStop(1, '#dcc491');
  ctx.beginPath();
  ctx.moveTo(0, -152);
  ctx.bezierCurveTo(38, -140, 48, -84, 44, -18);
  ctx.bezierCurveTo(40, 52, 26, 104, 13, 132);
  ctx.lineTo(-13, 132);
  ctx.bezierCurveTo(-26, 104, -40, 52, -44, -18);
  ctx.bezierCurveTo(-48, -84, -38, -140, 0, -152);
  ctx.closePath(); ctx.fillStyle = body; ctx.fill();
  ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(16,34,43,.45)'; ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 41, -70); ctx.quadraticCurveTo(side * 44, 10, side * 24, 96);
    ctx.lineTo(side * 15, 96); ctx.quadraticCurveTo(side * 33, 8, side * 31, -70);
    ctx.closePath(); ctx.fillStyle = COLOURS.teal; ctx.fill();
    ctx.fillStyle = 'rgba(16,34,43,.4)';
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(side * 36, -96 + i * 26, 1.8, 0, Math.PI * 2); ctx.fill(); }
  }
  roundRect(ctx, 30, 34, 34, 42, 6); ctx.fillStyle = '#8a5a33'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#5d3c20'; ctx.stroke();
  ctx.fillStyle = '#fff8e7'; ctx.fillRect(38, 46, 18, 12);
  ctx.beginPath(); ctx.moveTo(38, 46); ctx.lineTo(47, 53); ctx.lineTo(56, 46); ctx.strokeStyle = COLOURS.orange; ctx.stroke();
  // Canopy: glass, pilot silhouette, lit instrument glow at its front edge.
  const glass = ctx.createLinearGradient(-34, -120, 34, -30);
  glass.addColorStop(0, 'rgba(150,220,235,.92)'); glass.addColorStop(0.55, 'rgba(46,110,140,.94)'); glass.addColorStop(1, 'rgba(18,52,72,.96)');
  ctx.beginPath(); ctx.ellipse(0, -78, 33, 56, 0, 0, Math.PI * 2); ctx.fillStyle = glass; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#274b5c'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -66, 13, 0, Math.PI * 2); ctx.fillStyle = '#20303a'; ctx.fill(); // pilot head + headset
  ctx.beginPath(); ctx.ellipse(0, -38, 19, 13, 0, Math.PI, 0); ctx.fillStyle = '#37506b'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-20, -118); ctx.quadraticCurveTo(-28, -82, -18, -52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -134); ctx.lineTo(0, -24); ctx.strokeStyle = 'rgba(16,34,43,.55)'; ctx.lineWidth = 2.4; ctx.stroke();
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(-16 + i * 8, -118, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = i === 2 ? '#ff5147' : '#ffd27a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowBlur = 0;
  }
  // Cowling and spinning propeller disc.
  ctx.beginPath(); ctx.ellipse(0, -146, 30, 20, 0, 0, Math.PI * 2); ctx.fillStyle = COLOURS.deepTeal; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -158, 96, 21, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(240,244,246,.20)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(240,244,246,.45)'; ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = p.propAngle + (i * Math.PI * 2) / 3;
    ctx.save(); ctx.translate(0, -158); ctx.rotate(a); ctx.scale(1, 0.24);
    roundRect(ctx, -7, -92, 14, 92, 7); ctx.fillStyle = 'rgba(38,30,24,.88)'; ctx.fill();
    ctx.fillStyle = COLOURS.gold; ctx.fillRect(-7, -92, 14, 15);
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, -158, 11, 0, Math.PI * 2); ctx.fillStyle = COLOURS.orange; ctx.fill();
  ctx.beginPath(); ctx.arc(-3, -161, 4, 0, Math.PI * 2); ctx.fillStyle = '#ffd9a8'; ctx.fill();
  // Beacon on the tail, pulsing red.
  const beacon = 0.5 + 0.5 * Math.sin(time * 5.2);
  ctx.beginPath(); ctx.arc(0, 130, 5.5, 0, Math.PI * 2); ctx.fillStyle = '#ff3b30';
  ctx.shadowColor = '#ff3b30'; ctx.shadowBlur = 14 * beacon; ctx.fill(); ctx.shadowBlur = 0;
  ctx.restore();
}

export function drawCockpit(ctx, state) {
  const p = state.plane, time = state.time;
  // Windscreen frame: pillars and header over the world view.
  ctx.save();
  ctx.fillStyle = '#17242e';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(96, 520); ctx.lineTo(0, 800); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1280, 0); ctx.lineTo(1130, 0); ctx.lineTo(1184, 520); ctx.lineTo(1280, 800); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, 1280, 54);
  ctx.strokeStyle = 'rgba(255,210,122,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(150, 54); ctx.lineTo(96, 520); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1130, 54); ctx.lineTo(1184, 520); ctx.stroke();
  // Centre post + compass ball.
  ctx.fillStyle = '#17242e'; ctx.fillRect(632, 54, 16, 150);
  ctx.beginPath(); ctx.arc(640, 238, 34, 0, Math.PI * 2); ctx.fillStyle = '#10181f'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#3d4a55'; ctx.stroke();
  ctx.fillStyle = '#ffd27a'; ctx.font = '800 22px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(headingDeg(p.heading))).padStart(3, '0') + '°', 640, 232);
  ctx.font = '700 11px system-ui, sans-serif'; ctx.fillText('HEADING', 640, 254);
  // Glareshield and panel.
  const panelGrad = ctx.createLinearGradient(0, 470, 0, 800);
  panelGrad.addColorStop(0, '#24333f'); panelGrad.addColorStop(0.16, '#18242e'); panelGrad.addColorStop(1, '#0d151d');
  ctx.beginPath();
  ctx.moveTo(60, 800); ctx.lineTo(84, 548); ctx.quadraticCurveTo(640, 452, 1196, 548); ctx.lineTo(1220, 800);
  ctx.closePath(); ctx.fillStyle = panelGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,122,.4)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(84, 548); ctx.quadraticCurveTo(640, 452, 1196, 548); ctx.stroke();
  // Warning lamps row.
  const lamps = [
    ['STALL', p.stalled, '#ff5147'], ['LOW FUEL', p.fuel < 22, '#ffb84d'],
    ['GEAR', p.gearDown, '#3ddc84'], ['BOOST', p.boost > 30, '#6fd3e7'],
  ];
  lamps.forEach(([label, on, colour], i) => {
    const x = 468 + i * 116, y = 532;
    roundRect(ctx, x - 50, y - 17, 100, 34, 7);
    ctx.fillStyle = on ? colour : 'rgba(255,255,255,.08)'; ctx.fill();
    if (on) { ctx.shadowColor = colour; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0; }
    ctx.fillStyle = on ? '#14202a' : 'rgba(255,248,231,.4)';
    ctx.font = '800 16px system-ui, sans-serif'; ctx.fillText(label, x, y + 1);
  });
  // Six-pack of lit gauges.
  const gy = 648, gr = 62;
  drawRoundGauge(ctx, 238, gy, gr, { label: 'SPEED kt', frac: p.speed / 130, readout: String(toKnots(p.speed)), dangerFrom: 0.82 });
  drawArtificialHorizon(ctx, 408, gy, gr, p.pitch, p.bank);
  ctx.fillStyle = '#ffd27a'; ctx.font = '700 13px system-ui, sans-serif'; ctx.fillText('ATTITUDE', 408, gy - 40);
  drawRoundGauge(ctx, 578, gy, gr, { label: 'ALT ft', frac: (p.y * 3.28) / 4000, readout: String(toFeet(p.y)) });
  drawRoundGauge(ctx, 748, gy, gr, { label: 'HDG °', frac: headingDeg(p.heading) / 360, readout: String(Math.round(headingDeg(p.heading))).padStart(3, '0') });
  drawRoundGauge(ctx, 918, gy, gr, { label: 'V/S fpm', frac: 0.5 + clamp(p.vy * 197, -2000, 2000) / 4000, readout: String(Math.round(p.vy * 197)) });
  drawRoundGauge(ctx, 1088, gy, gr, { label: 'FUEL %', frac: p.fuel / 100, readout: String(Math.round(p.fuel)), dangerFrom: null });
  // Yoke, turned with the bank.
  ctx.save(); ctx.translate(640, 842); ctx.rotate(p.bank * 0.7);
  ctx.fillStyle = '#0d141b'; ctx.fillRect(-13, -96, 26, 110);
  ctx.strokeStyle = '#0d141b'; ctx.lineWidth = 21; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-104, -104); ctx.quadraticCurveTo(0, -66, 104, -104); ctx.stroke();
  ctx.strokeStyle = '#2c3d49'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-104, -108); ctx.quadraticCurveTo(0, -70, 104, -108); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -84, 21, 0, Math.PI * 2); ctx.fillStyle = '#f2762e'; ctx.fill();
  ctx.fillStyle = '#fff8e7'; ctx.font = '800 13px system-ui, sans-serif'; ctx.fillText('KC', 0, -83);
  ctx.restore();
  // Throttle quadrant with lever at live throttle, mixture + prop knobs.
  roundRect(ctx, 118, 724, 190, 58, 10); ctx.fillStyle = '#10181f'; ctx.fill();
  ctx.strokeStyle = '#3d4a55'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd27a'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('THROTTLE', 132, 742);
  ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(132, 756, 128, 9);
  ctx.fillStyle = COLOURS.orange; ctx.fillRect(132, 756, 128 * p.throttle, 9);
  ctx.beginPath(); ctx.arc(132 + 128 * p.throttle, 760, 11, 0, Math.PI * 2); ctx.fillStyle = '#fff3d6'; ctx.fill();
  ctx.textAlign = 'center';
  // Placard and switch row.
  roundRect(ctx, 972, 726, 196, 52, 8); ctx.fillStyle = '#f2dfae'; ctx.fill();
  ctx.fillStyle = '#5d3c20'; ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('KARST COURIER · KC-07', 1070, 746);
  ctx.font = '700 12px system-ui, sans-serif'; ctx.fillText('MAIL · 2 SOULS · NO STEP', 1070, 765);
  for (let i = 0; i < 8; i++) {
    const x = 470 + i * 48, on = Math.sin(time * 0.7 + i * 2.1) > -0.6;
    ctx.beginPath(); ctx.arc(x, 764, 7, 0, Math.PI * 2);
    ctx.fillStyle = on ? '#ffd27a' : '#39454e';
    if (on) { ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = 8; }
    ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.restore();
}
