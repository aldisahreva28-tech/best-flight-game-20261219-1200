// Heads-up display: big altitude / speed / heading readouts, compass tape, fuel and
// hull bars, wind, minimap, a lit instrument cluster in chase view, plus briefing,
// pause, help and results overlays. Text is sized to stay legible at thumbnail scale.
import { COLOURS, MOODS, clamp, headingDeg, toFeet, toKnots, wrapAngle } from './config.js';
import { drawRoundGauge, drawArtificialHorizon } from './plane.js';
import { CONTROLS_TEXT } from './input.js';
import { MISSIONS } from './missions.js';

function panel(ctx, x, y, w, h, fill) {
  ctx.beginPath();
  ctx.moveTo(x + 12, y); ctx.arcTo(x + w, y, x + w, y + h, 12); ctx.arcTo(x + w, y + h, x, y + h, 12);
  ctx.arcTo(x, y + h, x, y, 12); ctx.arcTo(x, y, x + w, y, 12); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,210,122,.45)'; ctx.stroke();
}
function text(ctx, str, x, y, size, colour, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}
function bar(ctx, x, y, w, frac, colour, label, value) {
  text(ctx, label, x, y - 11, 15, 'rgba(255,248,231,.85)');
  text(ctx, value, x + w, y - 11, 16, '#fff8e7', 'right');
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) { ctx.beginPath(); ctx.roundRect(x, y, Math.max(10, w * clamp(frac, 0, 1)), 13, 6); ctx.fill(); }
}

function drawCompassTape(ctx, state, mood) {
  const cx = 640, y = 92, w = 480;
  panel(ctx, cx - w / 2, y - 19, w, 38, mood.panel);
  const hdg = headingDeg(state.plane.heading);
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - w / 2 + 6, y - 17, w - 12, 34); ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (d - (hdg - Math.round(hdg / 5) * 5)) * 3.6;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? '#ffd27a' : 'rgba(255,248,231,.55)';
    ctx.lineWidth = major ? 2.6 : 1.4;
    ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x, y + (major ? -4 : 4)); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] || String(deg / 10).padStart(2, '0');
      text(ctx, label, x, y - 11, 16, deg === 0 ? '#ffc53d' : '#fff8e7', 'center');
    }
  }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(cx - 9, y - 24); ctx.lineTo(cx + 9, y - 24); ctx.lineTo(cx, y - 12);
  ctx.closePath(); ctx.fillStyle = COLOURS.orange; ctx.fill();
}

function drawMinimap(ctx, state, mood) {
  const cx = 116, cy = 662, r = 88, scale = r / 4600;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(7,42,58,.82)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,210,122,.55)'; ctx.stroke();
  ctx.clip();
  for (const isl of state.world.islands) {
    const x = cx + isl.x * scale, y = cy - isl.z * scale;
    if (Math.hypot(x - cx, y - cy) > r + 30) continue;
    ctx.beginPath(); ctx.arc(x, y, Math.max(2.5, isl.radius * scale), 0, Math.PI * 2);
    ctx.fillStyle = isl.kind === 'volcano' ? '#8a5a4a' : 'rgba(95,180,110,.85)'; ctx.fill();
  }
  ctx.strokeStyle = '#fff8e7'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, cy + 470 * scale); ctx.lineTo(cx, cy - 470 * scale); ctx.stroke();
  state.rings.forEach((ring, i) => {
    const x = cx + ring.x * scale, y = cy - ring.z * scale;
    ctx.beginPath(); ctx.arc(x, y, i === state.nextRing ? 7 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = ring.passed ? COLOURS.ok : i === state.nextRing ? COLOURS.gold : 'rgba(255,220,150,.7)';
    ctx.fill();
    if (i === state.nextRing) { ctx.lineWidth = 2; ctx.strokeStyle = '#fff8e7'; ctx.stroke(); }
  });
  const px = cx + state.plane.x * scale, py = cy - state.plane.z * scale;
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.plane.heading);
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fillStyle = COLOURS.orange; ctx.fill();
  ctx.lineWidth = 1.6; ctx.strokeStyle = '#fff8e7'; ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N', cx, cy - r - 13, 17, '#ffc53d', 'center');
  text(ctx, 'CHART', cx, cy + r + 14, 13, 'rgba(255,248,231,.75)', 'center', 700);
}

export function drawHud(ctx, state) {
  const p = state.plane, mood = MOODS[state.mission.mood];
  // Top strip: title, sortie, score / rings / clock.
  ctx.fillStyle = mood.panel; ctx.fillRect(0, 0, 1280, 62);
  ctx.fillStyle = COLOURS.orange; ctx.fillRect(0, 62, 1280, 3);
  text(ctx, '✈ KARST COURIER', 22, 32, 27, '#fff8e7');
  text(ctx, state.mission.name.toUpperCase(), 640, 32, 24, '#ffd27a', 'center');
  const mins = Math.floor(state.elapsed / 60), secs = Math.floor(state.elapsed % 60);
  text(ctx, `SCORE ${state.score}   RINGS ${state.ringsPassed}/${state.rings.length}   ${mins}:${String(secs).padStart(2, '0')}`,
    1258, 32, 23, '#fff8e7', 'right');
  drawCompassTape(ctx, state, mood);
  // Objective pill under the compass.
  const ring = state.rings[state.nextRing];
  let objective, bearing = null;
  if (ring) {
    const dist = Math.hypot(ring.x - p.x, ring.z - p.z);
    bearing = wrapAngle(Math.atan2(ring.x - p.x, ring.z - p.z) - p.heading);
    objective = `RING ${ring.index + 1} · ${dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'} · ${toFeet(ring.y)} ft`;
  } else objective = 'ALL RINGS FLOWN — LAND ON THE STRIP ↓';
  panel(ctx, 640 - 215, 122, 430, 40, mood.panel);
  if (bearing !== null) {
    ctx.save(); ctx.translate(452, 142); ctx.rotate(bearing);
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 9); ctx.lineTo(0, 4); ctx.lineTo(-9, 9);
    ctx.closePath(); ctx.fillStyle = COLOURS.gold; ctx.fill(); ctx.restore();
  }
  text(ctx, objective, 656, 143, 21, '#ffe9a8', 'center');
  // Left flight readouts: the three numbers every screenshot must show, large.
  const readouts = [
    ['ALT', `${toFeet(p.y)}`, 'ft'], ['SPD', `${toKnots(p.speed)}`, 'kt'],
    ['HDG', `${String(Math.round(headingDeg(p.heading))).padStart(3, '0')}°`, ''],
    ['V/S', `${p.vy >= 0 ? '+' : ''}${Math.round(p.vy * 197)}`, 'fpm'],
  ];
  if (state.view === 'chase') readouts.forEach(([label, value, unit], i) => {
    const y = 104 + i * 78;
    panel(ctx, 18, y, 168, 68, mood.panel);
    text(ctx, label, 34, y + 20, 16, '#ffd27a');
    text(ctx, value, 34, y + 47, 34, '#fff8e7');
    if (unit) text(ctx, unit, 170, y + 49, 16, 'rgba(255,248,231,.7)', 'right', 700);
  });
  if (p.stalled && Math.floor(state.time * 3) % 2 === 0) {
    panel(ctx, 640 - 150, 196, 300, 52, 'rgba(160,24,18,.88)');
    text(ctx, '⚠ STALL — NOSE DOWN', 640, 223, 25, '#fff8e7', 'center');
  } else if (p.fuel < 18 && !p.onGround) {
    panel(ctx, 640 - 170, 196, 340, 52, 'rgba(150,84,10,.88)');
    text(ctx, '⚠ LOW FUEL — LAND & REFUEL', 640, 223, 23, '#fff8e7', 'center');
  }
  // Right systems bars (chase view; the cockpit panel carries its own gauges).
  if (state.view === 'chase') {
  panel(ctx, 1078, 104, 184, 238, mood.panel);
  bar(ctx, 1096, 146, 148, p.fuel / 100, p.fuel < 22 ? COLOURS.danger : COLOURS.gold, 'FUEL', `${Math.round(p.fuel)}%`);
  bar(ctx, 1096, 196, 148, p.hull / 100, p.hull < 35 ? COLOURS.danger : COLOURS.ok, 'HULL', `${Math.round(p.hull)}%`);
  bar(ctx, 1096, 246, 148, p.throttle, COLOURS.orange, 'THROTTLE', `${Math.round(p.throttle * 100)}%`);
  bar(ctx, 1096, 296, 148, p.boost / 100, '#6fd3e7', 'BOOST', `${Math.round(p.boost)}%`);
  const windKt = Math.round(state.mission.wind * 1.94);
  text(ctx, `WIND ${windKt} kt`, 1096, 330, 16, 'rgba(255,248,231,.9)');
  ctx.save(); ctx.translate(1228, 330); ctx.rotate(wrapAngle(state.mission.windFrom + Math.PI - p.heading));
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fillStyle = '#6fd3e7'; ctx.fill(); ctx.restore();
  }
  if (state.view === 'chase') drawMinimap(ctx, state, mood);
  if (state.view === 'chase') {
    // Lit instrument cluster along the bottom, even from chase view.
    panel(ctx, 356, 694, 568, 96, mood.panel);
    const gy = 742, gr = 37;
    drawRoundGauge(ctx, 420, gy, gr, { label: 'SPD', frac: p.speed / 130, readout: String(toKnots(p.speed)), dangerFrom: 0.82 });
    drawArtificialHorizon(ctx, 528, gy, gr, p.pitch, p.bank);
    drawRoundGauge(ctx, 636, gy, gr, { label: 'ALT', frac: (p.y * 3.28) / 4000, readout: String(toFeet(p.y)) });
    drawRoundGauge(ctx, 744, gy, gr, { label: 'HDG', frac: headingDeg(p.heading) / 360, readout: String(Math.round(headingDeg(p.heading))).padStart(3, '0') });
    drawRoundGauge(ctx, 852, gy, gr, { label: 'FUEL', frac: p.fuel / 100, readout: String(Math.round(p.fuel)) });
  }
  if (state.view === 'chase') text(ctx, 'C cockpit · P pause · H help', 1262, 776, 15, 'rgba(255,248,231,.78)', 'right', 600);
  if (state.message && state.time < state.messageUntil) {
    ctx.save();
    ctx.font = '800 34px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(8,34,44,.85)';
    ctx.strokeText(state.message, 640, 300);
    ctx.fillStyle = '#ffe9a8'; ctx.fillText(state.message, 640, 300);
    ctx.restore();
  }
}

export function drawBriefing(ctx, state) {
  ctx.fillStyle = 'rgba(5,26,36,.55)'; ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 190, 66, 900, 668, 'rgba(8,36,48,.92)');
  text(ctx, 'KARST COURIER', 640, 138, 64, '#fff8e7', 'center');
  text(ctx, 'dawn mail flight over the limestone islands', 640, 186, 25, '#ffd27a', 'center', 600);
  text(ctx, 'Fly the golden rings in order, mind fuel and hull, then land gently on the home strip.', 640, 226, 20, 'rgba(255,248,231,.92)', 'center', 600);
  MISSIONS.forEach((m, i) => {
    const x = 232 + i * 284, y = 262, selected = state.selectedMission === i;
    const locked = i > state.unlocked;
    panel(ctx, x, y, 264, 196, selected ? 'rgba(242,118,46,.92)' : 'rgba(255,248,231,.10)');
    text(ctx, locked ? '🔒 ' + m.name : m.name, x + 132, y + 34, 20, '#fff8e7', 'center');
    ctx.font = '600 16px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,248,231,.92)';
    ctx.textAlign = 'center';
    const words = m.brief.split(' '); let line = '', ly = y + 72;
    for (const word of words) {
      if ((line + word).length > 30) { ctx.fillText(line, x + 132, ly); ly += 22; line = ''; }
      line += word + ' ';
    }
    ctx.fillText(line, x + 132, ly);
    text(ctx, `${m.rings.length} rings · fuel ${m.fuel}% · wind ${Math.round(m.wind * 1.94)} kt`, x + 132, y + 168, 15, '#ffe9a8', 'center', 700);
    text(ctx, `press ${i + 1}`, x + 132, y + 216, 15, 'rgba(255,248,231,.7)', 'center', 600);
  });
  CONTROLS_TEXT.forEach((line, i) => text(ctx, line, 640, 528 + i * 30, 19, 'rgba(255,248,231,.92)', 'center', 600));
  panel(ctx, 490, 656, 300, 54, COLOURS.orange);
  text(ctx, '▶  TAKE OFF  (Enter)', 640, 684, 25, '#fff8e7', 'center');
}

export function drawOverlay(ctx, state) {
  if (state.mode === 'briefing') { drawBriefing(ctx, state); return; }
  if (!['paused', 'help', 'crashed', 'complete', 'victory'].includes(state.mode)) return;
  ctx.fillStyle = 'rgba(5,26,36,.58)'; ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 330, 180, 620, 440, 'rgba(8,36,48,.94)');
  const titles = {
    paused: '⏸ PAUSED', help: 'HOW TO FLY', crashed: '💥 SORTIE LOST',
    complete: '✉ MAIL DELIVERED!', victory: '🏆 ALL SORTIES FLOWN',
  };
  text(ctx, titles[state.mode], 640, 248, 44, '#fff8e7', 'center');
  let lines = [];
  if (state.mode === 'paused') lines = ['The mail waits. Press P or Enter to keep flying.', '', ...CONTROLS_TEXT];
  if (state.mode === 'help') lines = [...CONTROLS_TEXT, '', 'Thread each golden ring in order, then land on the strip.', 'Gentle, aligned, slow touchdowns score best and refuel you.', 'Stall, crosswind and fuel burn punish a heavy throttle hand.'];
  if (state.mode === 'crashed') lines = [state.endReason || 'The little mail plane came down hard.', '', `Rings ${state.ringsPassed}/${state.rings.length} · score ${state.score}`, '', 'Press Enter to fly the sortie again.'];
  if (state.mode === 'complete' && state.result) {
    const r = state.result;
    lines = [
      `Rings ${state.ringsPassed}/${state.rings.length} — ${r.ringPoints} pts`,
      `Landing: ${state.landingGrade} — ${r.landingPoints} pts`,
      `Time bonus ${r.timeBonus} · care bonus ${r.careBonus}`,
      '', `SORTIE SCORE  ${r.total}`, `TOTAL  ${state.totalScore}`, '',
      state.missionIndex < 2 ? 'Press Enter for the next sortie.' : 'Press Enter to finish.',
    ];
  }
  if (state.mode === 'victory') lines = [`Final total score  ${state.totalScore}`, '', 'Every island got its mail before breakfast.', '', 'Press Enter to fly again from sortie 1.'];
  lines.forEach((line, i) => text(ctx, line, 640, 318 + i * 34, 21, 'rgba(255,248,231,.94)', 'center', 600));
}
