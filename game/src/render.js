// Painter's-algorithm 3D renderer on canvas 2D: dawn sky, turquoise sea, limestone
// karsts with green caps, terraces, villages, boats, the home runway and golden rings.
// Everything is projected from world metres; nothing is an image asset.
import { VIEW, MOODS, clamp, wrapAngle } from './config.js';
import { cellNoise } from './rng.js';
import { heightAt, RUNWAY } from './terrain.js';

const W = VIEW.width, H = VIEW.height, CX = W / 2;

export function makeCamera(state) {
  const p = state.plane;
  return {
    x: p.x, z: p.z, y: p.y + (state.view === 'cockpit' ? 2.2 : 7),
    heading: p.heading, pitch: p.pitch, bank: p.bank,
    horizonY: VIEW.horizon + p.pitch * VIEW.focal * 0.85,
    sinH: Math.sin(p.heading), cosH: Math.cos(p.heading),
  };
}
export function project(cam, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const depth = dx * cam.sinH + dz * cam.cosH;
  if (depth < 6) return null;
  const side = dx * cam.cosH - dz * cam.sinH;
  return {
    x: CX + (side / depth) * VIEW.focal,
    y: cam.horizonY - ((y - cam.y) / depth) * VIEW.focal,
    depth, scale: VIEW.focal / depth,
  };
}
function poly(ctx, points, fill) {
  ctx.beginPath();
  points.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

function drawSky(ctx, cam, mood, moodName, time) {
  const grad = ctx.createLinearGradient(0, -160, 0, cam.horizonY + 60);
  grad.addColorStop(0, mood.skyTop); grad.addColorStop(0.55, mood.skyMid); grad.addColorStop(1, mood.skyLow);
  ctx.fillStyle = grad; ctx.fillRect(-260, -260, W + 520, cam.horizonY + 320);
  const sunAz = moodName === 'dusk' ? -1.28 : moodName === 'day' ? 2.55 : 1.12;
  const sunEl = moodName === 'day' ? 0.62 : moodName === 'dusk' ? 0.045 : 0.13;
  const rel = wrapAngle(sunAz - cam.heading);
  if (Math.abs(rel) < 1.25) {
    const sx = CX + Math.tan(rel) * VIEW.focal;
    const sy = cam.horizonY - Math.tan(sunEl + cam.pitch) * VIEW.focal;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 330);
    glow.addColorStop(0, mood.sunGlow); glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow; ctx.fillRect(sx - 340, sy - 340, 680, 680);
    ctx.beginPath(); ctx.arc(sx, sy, moodName === 'day' ? 34 : 46, 0, Math.PI * 2);
    ctx.fillStyle = mood.sun; ctx.fill();
  }
  if (mood.night) { // early stars over the dusk sortie
    ctx.fillStyle = 'rgba(255,255,240,.85)';
    for (let i = 0; i < 130; i++) {
      const sx = cellNoise(i, 7, 3) * (W + 300) - 150;
      const sy = cellNoise(i, 11, 5) * Math.max(60, cam.horizonY - 130) - 60;
      const tw = 0.5 + 0.5 * Math.sin(time * 2 + i);
      ctx.globalAlpha = 0.25 + 0.6 * tw * (1 - sy / Math.max(1, cam.horizonY));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  return { sunAz };
}

function drawSea(ctx, cam, mood, world, sunAz, time) {
  const grad = ctx.createLinearGradient(0, cam.horizonY, 0, H + 200);
  grad.addColorStop(0, mood.seaFar); grad.addColorStop(1, mood.seaNear);
  ctx.fillStyle = grad; ctx.fillRect(-260, cam.horizonY, W + 520, H - cam.horizonY + 300);
  // Wave flecks on a world grid, so the sea moves correctly under the wing.
  const cell = 230, range = 3600;
  const gx0 = Math.floor((cam.x - range) / cell), gx1 = Math.floor((cam.x + range) / cell);
  const gz0 = Math.floor((cam.z - range) / cell), gz1 = Math.floor((cam.z + range) / cell);
  ctx.lineCap = 'round';
  for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
    const wx = gx * cell + cellNoise(gx, gz, 1) * cell;
    const wz = gz * cell + cellNoise(gx, gz, 2) * cell;
    const pt = project(cam, wx, 0, wz);
    if (!pt || pt.x < -80 || pt.x > W + 80 || pt.y < cam.horizonY - 4 || pt.y > H + 40) continue;
    if (heightAt(world, wx, wz) > 2) continue;
    const len = clamp(26 * pt.scale, 2, 42);
    ctx.strokeStyle = `rgba(235,250,252,${clamp(0.34 - pt.depth / 14000, 0.05, 0.3)})`;
    ctx.lineWidth = clamp(2.4 * pt.scale, 1, 3.4);
    ctx.beginPath(); ctx.moveTo(pt.x - len / 2, pt.y); ctx.lineTo(pt.x + len / 2, pt.y); ctx.stroke();
  }
  // Sun glitter path when the sun is ahead.
  const rel = wrapAngle(sunAz - cam.heading);
  if (Math.abs(rel) < 0.9) {
    const sx = CX + Math.tan(rel) * VIEW.focal;
    for (let i = 0; i < 90; i++) {
      const t = i / 90;
      const y = cam.horizonY + 8 + Math.pow(t, 1.7) * (H - cam.horizonY);
      const spread = 14 + t * 190;
      const x = sx + (cellNoise(i, Math.floor(time * 2), 9) - 0.5) * 2 * spread;
      ctx.strokeStyle = `rgba(255,214,140,${0.5 - t * 0.32})`;
      ctx.lineWidth = 2 + t * 3;
      ctx.beginPath(); ctx.moveTo(x - 8 - t * 26, y); ctx.lineTo(x + 8 + t * 26, y); ctx.stroke();
    }
  }
}

function drawIsland(ctx, cam, mood, isl, index, time) {
  const centre = project(cam, isl.x, 0, isl.z);
  const dist = Math.hypot(isl.x - cam.x, isl.z - cam.z);
  if (dist > 12500) return;
  const seg = isl.wobble.length;
  const base = [], beach = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const r = isl.radius * isl.wobble[i];
    base.push(project(cam, isl.x + Math.sin(a) * r, 0, isl.z + Math.cos(a) * r));
    beach.push(project(cam, isl.x + Math.sin(a) * r * 1.07, 0, isl.z + Math.cos(a) * r * 1.07));
  }
  if (beach.every(Boolean)) poly(ctx, beach, mood.sand);
  // Foam collar, breathing slowly.
  if (beach.every(Boolean) && dist < 5200) {
    ctx.beginPath();
    beach.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.closePath();
    ctx.strokeStyle = `rgba(255,255,255,${0.34 + 0.14 * Math.sin(time * 1.3 + index)})`;
    ctx.lineWidth = clamp(900 / Math.max(300, dist), 1, 4); ctx.stroke();
  }
  const peak = project(cam, isl.x + isl.peakDx, isl.height, isl.z + isl.peakDz);
  if (!peak) return;
  const low = isl.kind === 'home' || isl.kind === 'delta';
  for (let i = 0; i < seg; i++) {
    const a = base[i], b = base[(i + 1) % seg];
    if (!a || !b) continue;
    const facing = 0.72 + 0.5 * cellNoise(index, i, 4);
    poly(ctx, [a, b, peak], low ? shade(mood.green, facing) : shade(mood.rock, facing));
    if (!low) { // green cap on the upper cone
      const t = isl.kind === 'volcano' ? 0.68 : 0.52;
      const a2 = { x: a.x + (peak.x - a.x) * t, y: a.y + (peak.y - a.y) * t };
      const b2 = { x: b.x + (peak.x - b.x) * t, y: b.y + (peak.y - b.y) * t };
      poly(ctx, [a2, b2, peak], shade(isl.kind === 'volcano' ? mood.rockDark : mood.green, 0.8 + 0.45 * cellNoise(index, i, 6)));
    }
  }
  if (isl.kind === 'volcano') {
    const craterW = clamp(isl.radius * 0.075 * peak.scale, 3, 44);
    ctx.beginPath(); ctx.ellipse(peak.x, peak.y, craterW, craterW * 0.32, 0, 0, Math.PI * 2);
    ctx.fillStyle = mood.night ? '#ff7a33' : '#4a3a34'; ctx.fill();
    if (mood.night) { // crater glow + smoke at dusk
      const glow = ctx.createRadialGradient(peak.x, peak.y, 2, peak.x, peak.y, craterW * 3.4);
      glow.addColorStop(0, 'rgba(255,120,50,.55)'); glow.addColorStop(1, 'rgba(255,120,50,0)');
      ctx.fillStyle = glow; ctx.fillRect(peak.x - craterW * 3.4, peak.y - craterW * 3.4, craterW * 6.8, craterW * 6.8);
    }
    for (let i = 0; i < 5; i++) {
      const rise = ((time * 14 + i * 47) % 220);
      const puff = project(cam, isl.x + isl.peakDx + rise * 0.35, isl.height + 26 + rise, isl.z + isl.peakDz);
      if (!puff) continue;
      ctx.beginPath();
      ctx.ellipse(puff.x, puff.y, clamp((26 + rise * 0.22) * puff.scale, 2, 70), clamp((15 + rise * 0.12) * puff.scale, 1, 40), 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(240,235,230,${0.34 - rise / 800})`; ctx.fill();
    }
  }
  // Tree speckle on near slopes.
  if (dist < 4200 && centre) {
    ctx.fillStyle = mood.greenDark;
    for (let i = 0; i < isl.trees; i++) {
      const a = cellNoise(index, i, 21) * Math.PI * 2;
      const frac = 0.25 + cellNoise(index, i, 22) * 0.62;
      const wx = isl.x + Math.sin(a) * isl.radius * frac + isl.peakDx * (1 - frac);
      const wz = isl.z + Math.cos(a) * isl.radius * frac + isl.peakDz * (1 - frac);
      const wy = isl.height * Math.pow(1 - frac, low ? 0.55 : 1.35);
      const pt = project(cam, wx, wy, wz);
      if (!pt) continue;
      const r = clamp(11 * pt.scale, 1.2, 9);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawTerracesAndVillages(ctx, cam, mood, world) {
  for (const t of world.terraces) {
    const corners = [
      project(cam, t.x - t.w / 2, 16, t.z - t.d / 2), project(cam, t.x + t.w / 2, 16, t.z - t.d / 2),
      project(cam, t.x + t.w / 2, 16, t.z + t.d / 2), project(cam, t.x - t.w / 2, 16, t.z + t.d / 2),
    ];
    if (corners.every(Boolean)) { poly(ctx, corners, t.tone); }
  }
  for (const v of world.villages) {
    const groundY = Math.max(6, heightAt(world, v.x, v.z));
    const pt = project(cam, v.x, groundY, v.z);
    if (!pt || pt.depth > 4600) continue;
    const s = clamp(v.size * pt.scale, 1.5, 26);
    ctx.fillStyle = v.hue; ctx.fillRect(pt.x - s / 2, pt.y - s * 0.62, s, s * 0.62);
    ctx.beginPath();
    ctx.moveTo(pt.x - s * 0.62, pt.y - s * 0.62); ctx.lineTo(pt.x, pt.y - s * 1.05); ctx.lineTo(pt.x + s * 0.62, pt.y - s * 0.62);
    ctx.closePath(); ctx.fillStyle = v.roof; ctx.fill();
    if (mood.night && s > 5) { ctx.fillStyle = '#ffd27a'; ctx.fillRect(pt.x - s * 0.12, pt.y - s * 0.42, s * 0.24, s * 0.24); }
  }
  for (const b of world.boats) {
    const pt = project(cam, b.x, 0, b.z);
    if (!pt || pt.depth > 5200) continue;
    const s = clamp(30 * pt.scale, 2, 44);
    ctx.fillStyle = b.hull;
    ctx.beginPath();
    ctx.moveTo(pt.x - s / 2, pt.y); ctx.lineTo(pt.x + s / 2, pt.y); ctx.lineTo(pt.x + s * 0.32, pt.y + s * 0.2); ctx.lineTo(pt.x - s * 0.32, pt.y + s * 0.2);
    ctx.closePath(); ctx.fill();
    if (b.sail) {
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x, pt.y - s * 0.95); ctx.lineTo(pt.x + s * 0.42, pt.y - s * 0.08);
      ctx.closePath(); ctx.fillStyle = 'rgba(255,250,238,.95)'; ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(pt.x - s * 0.7, pt.y + s * 0.24); ctx.lineTo(pt.x + s * 0.7, pt.y + s * 0.24); ctx.stroke();
  }
}

function drawRunway(ctx, cam, mood, time) {
  const r = RUNWAY, hw = r.width / 2, hl = r.length / 2, y = r.elevation + 1;
  const corners = [
    project(cam, r.x - hw, y, r.z - hl), project(cam, r.x + hw, y, r.z - hl),
    project(cam, r.x + hw, y, r.z + hl), project(cam, r.x - hw, y, r.z + hl),
  ];
  if (!corners.every(Boolean)) return;
  poly(ctx, corners, mood.night ? '#232a36' : '#3c4652');
  // Apron + hangar beside the strip.
  const apron = [project(cam, 70, y, -120), project(cam, 230, y, -120), project(cam, 230, y, 160), project(cam, 70, y, 160)];
  if (apron.every(Boolean)) poly(ctx, apron, mood.night ? '#2c333f' : '#59636e');
  const hangar = project(cam, 155, y, 30);
  if (hangar && hangar.depth < 3600) {
    const s = clamp(52 * hangar.scale, 3, 82);
    ctx.fillStyle = '#8a4a2b'; ctx.fillRect(hangar.x - s / 2, hangar.y - s * 0.52, s, s * 0.52);
    ctx.beginPath(); ctx.arc(hangar.x, hangar.y - s * 0.52, s / 2, Math.PI, 0); ctx.fillStyle = '#b5522f'; ctx.fill();
    if (mood.night) { ctx.fillStyle = '#ffd27a'; ctx.fillRect(hangar.x - s * 0.3, hangar.y - s * 0.4, s * 0.6, s * 0.3); }
  }
  const stripe = (x0, z0, x1, z1, fill) => {
    const pts = [project(cam, x0, y + 0.4, z0), project(cam, x1, y + 0.4, z0), project(cam, x1, y + 0.4, z1), project(cam, x0, y + 0.4, z1)];
    if (pts.every(Boolean)) poly(ctx, pts, fill);
  };
  for (let i = 0; i < 6; i++) { // threshold piano keys, both ends
    const x = -hw + 7 + i * ((r.width - 14) / 6);
    stripe(x, -hl + 8, x + 6, -hl + 74, '#f4f6f2');
    stripe(x, hl - 74, x + 6, hl - 8, '#f4f6f2');
  }
  for (let z = -hl + 110; z < hl - 100; z += 86) stripe(-2.4, z, 2.4, z + 44, '#f4f6f2');
  stripe(-hw + 2, -hl, -hw + 5, hl, '#dfe6ea'); stripe(hw - 5, -hl, hw - 2, hl, '#dfe6ea');
  // Edge + approach lights: amber jewels, brighter at dusk, sequenced flash on final.
  const lampR = mood.night ? 4.6 : 2.6;
  for (let z = -hl; z <= hl; z += 78) {
    for (const x of [-hw - 5, hw + 5]) {
      const pt = project(cam, x, y + 1.5, z);
      if (!pt) continue;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, clamp(lampR * pt.scale * 1.5, 1.2, 5), 0, Math.PI * 2);
      ctx.fillStyle = mood.lamp; ctx.fill();
    }
  }
  for (let i = 1; i <= 7; i++) {
    const pt = project(cam, 0, y + 1.5, -hl - i * 62);
    if (!pt) continue;
    const flash = mood.night && Math.floor(time * 2.2) % 7 === (7 - i);
    ctx.beginPath(); ctx.arc(pt.x, pt.y, clamp((flash ? 8 : 4.4) * pt.scale * 2.2, 1.6, 10), 0, Math.PI * 2);
    ctx.fillStyle = flash ? '#ffffff' : mood.lamp; ctx.fill();
  }
}

function drawRings(ctx, cam, state, time) {
  const rings = state.rings.map((ring) => ({ ring, pt: project(cam, ring.x, ring.y, ring.z) }))
    .filter((e) => e.pt).sort((a, b) => b.pt.depth - a.pt.depth);
  for (const { ring, pt } of rings) {
    const isNext = ring.index === state.nextRing;
    const radius = clamp(46 * pt.scale, 5, 420);
    if (pt.x < -radius || pt.x > W + radius || pt.y < -radius || pt.y > H + radius) continue;
    ctx.save();
    if (ring.passed) {
      if (pt.depth > 1100 || pt.depth < 320 || radius > 150) { ctx.restore(); continue; }
      ctx.strokeStyle = 'rgba(61,220,132,.4)'; ctx.lineWidth = Math.max(2, radius * 0.07);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2); ctx.stroke();
    } else if (isNext) {
      const pulse = 1 + 0.035 * Math.sin(time * 4);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, radius * pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,197,61,.13)'; ctx.fill();
      ctx.strokeStyle = '#ffc53d'; ctx.lineWidth = Math.max(5, radius * 0.15);
      ctx.shadowColor = 'rgba(255,170,40,.85)'; ctx.shadowBlur = 22;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, radius * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,246,214,.95)'; ctx.lineWidth = Math.max(2, radius * 0.045);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, radius * pulse * 0.9, -2.4, -0.7); ctx.stroke();
      // Number badge + distance, readable at thumbnail size.
      const badgeR = clamp(radius * 0.34, 17, 40);
      ctx.beginPath(); ctx.arc(pt.x, pt.y - radius * pulse, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = '#f2762e'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff3d6'; ctx.stroke();
      ctx.fillStyle = '#fff8e7'; ctx.font = `800 ${badgeR * 1.05}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(ring.index + 1), pt.x, pt.y - radius * pulse + 1);
      const dist = Math.hypot(ring.x - state.plane.x, ring.z - state.plane.z);
      ctx.font = '800 25px system-ui, sans-serif';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,34,44,.8)';
      const label = `RING ${ring.index + 1} · ${dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'}`;
      ctx.strokeText(label, pt.x, pt.y + radius * pulse + 26);
      ctx.fillStyle = '#ffe9a8'; ctx.fillText(label, pt.x, pt.y + radius * pulse + 26);
    } else {
      ctx.strokeStyle = 'rgba(255,220,150,.5)'; ctx.lineWidth = Math.max(2.5, radius * 0.09);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,243,214,.85)'; ctx.font = `700 ${clamp(radius * 0.4, 12, 30)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(ring.index + 1), pt.x, pt.y - radius - 12);
    }
    ctx.restore();
  }
}

function drawCloudsAndBirds(ctx, cam, mood, world, time) {
  const clouds = world.clouds.map((c) => ({ c, pt: project(cam, c.x, c.y, c.z) }))
    .filter((e) => e.pt && e.pt.depth < 11000).sort((a, b) => b.pt.depth - a.pt.depth);
  for (const { c, pt } of clouds) {
    const s = clamp(c.scale * pt.scale, 8, 340);
    if (pt.x < -s * 2 || pt.x > W + s * 2 || pt.y < -s || pt.y > H) continue;
    for (let i = 0; i < c.puffs; i++) {
      const ox = (cellNoise(c.seed, i, 31) - 0.5) * s * 1.7;
      const oy = (cellNoise(c.seed, i, 32) - 0.5) * s * 0.34;
      const r = s * (0.3 + cellNoise(c.seed, i, 33) * 0.3);
      ctx.beginPath(); ctx.ellipse(pt.x + ox, pt.y + oy + r * 0.18, r, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fillStyle = mood.cloudShade; ctx.fill();
      ctx.beginPath(); ctx.ellipse(pt.x + ox, pt.y + oy, r, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fillStyle = mood.cloud; ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(20,40,52,.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = time * 0.11 + i * 0.9;
    const bx = Math.sin(a) * 1500 + (i - 4) * 90, bz = 1400 + Math.cos(a) * 700;
    const pt = project(cam, bx, 330 + Math.sin(time * 1.7 + i) * 12, bz);
    if (!pt || pt.depth > 3400) continue;
    const s = clamp(15 * pt.scale, 3, 17), flap = Math.sin(time * 9 + i * 1.7) * s * 0.45;
    ctx.beginPath();
    ctx.moveTo(pt.x - s, pt.y + flap); ctx.quadraticCurveTo(pt.x - s * 0.4, pt.y - s * 0.4, pt.x, pt.y);
    ctx.quadraticCurveTo(pt.x + s * 0.4, pt.y - s * 0.4, pt.x + s, pt.y + flap);
    ctx.stroke();
  }
}

export function drawWorld(ctx, state) {
  const mood = MOODS[state.mission.mood];
  const cam = makeCamera(state);
  ctx.save();
  // The world rolls gently against the bank so turns read in the horizon.
  ctx.translate(CX, H * 0.52); ctx.rotate(-state.plane.bank * 0.42); ctx.translate(-CX, -H * 0.52);
  const { sunAz } = drawSky(ctx, cam, mood, state.mission.mood, state.time);
  drawSea(ctx, cam, mood, state.world, sunAz, state.time);
  const sorted = state.world.islands
    .map((isl, index) => ({ isl, index, d: Math.hypot(isl.x - cam.x, isl.z - cam.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { isl, index } of sorted) drawIsland(ctx, cam, mood, isl, index, state.time);
  drawTerracesAndVillages(ctx, cam, mood, state.world);
  drawRunway(ctx, cam, mood, state.time);
  drawRings(ctx, cam, state, state.time);
  drawCloudsAndBirds(ctx, cam, mood, state.world, state.time);
  // Warm haze band at the horizon knits sea and sky together.
  const haze = ctx.createLinearGradient(0, cam.horizonY - 90, 0, cam.horizonY + 70);
  haze.addColorStop(0, 'rgba(255,220,170,0)'); haze.addColorStop(0.55, mood.haze); haze.addColorStop(1, 'rgba(255,220,170,0)');
  ctx.fillStyle = haze; ctx.fillRect(-260, cam.horizonY - 90, W + 520, 160);
  ctx.restore();
  // Soft vignette for a finished, photographic frame.
  const vig = ctx.createRadialGradient(CX, H / 2, H * 0.42, CX, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(4,18,26,.30)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  return cam;
}
