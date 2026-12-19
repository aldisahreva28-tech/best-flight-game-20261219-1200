// Karst Courier — dawn mail flight over the limestone islands.
// Glue: state machine (briefing → flying → paused / crashed / complete → victory),
// fixed-timestep loop, ring detection, landing flow, scoring and rendering order.
import { STEP, PLANE, clamp } from './config.js';
import { generateWorld, updateBoats, onRunway } from './terrain.js';
import { MISSIONS, buildRings, missionScore } from './missions.js';
import { createPlane, stepFlight, refuelAndRepair } from './flight.js';
import { Input } from './input.js';
import { FlightAudio } from './audio.js';
import { drawWorld } from './render.js';
import { drawChasePlane, drawCockpit } from './plane.js';
import { drawHud, drawOverlay } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
if (!ctx) document.body.classList.add('no-canvas');

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'karst-courier-1';
const input = new Input(canvas);
const audio = new FlightAudio();

const state = {
  world: generateWorld(seed),
  mission: MISSIONS[0], missionIndex: 0, selectedMission: 0, unlocked: 2,
  rings: buildRings(MISSIONS[0]), nextRing: 0, ringsPassed: 0,
  plane: createPlane(MISSIONS[0].start, MISSIONS[0].fuel),
  mode: 'briefing', view: 'chase', time: 0, elapsed: 0,
  score: 0, totalScore: 0, landingGrade: 'none', result: null, endReason: '',
  message: '', messageUntil: 0, frozen: false, servicedOnStrip: false,
};

function toast(message, seconds = 2.6) {
  state.message = message;
  state.messageUntil = state.time + seconds;
}
function startMission(index) {
  state.missionIndex = index;
  state.selectedMission = index;
  state.mission = MISSIONS[index];
  state.rings = buildRings(state.mission);
  state.nextRing = 0; state.ringsPassed = 0;
  state.plane = createPlane(state.mission.start, state.mission.fuel);
  state.elapsed = 0; state.score = 0; state.landingGrade = 'none';
  state.result = null; state.endReason = ''; state.servicedOnStrip = false;
  state.mode = 'flying';
  toast(state.mission.name.toUpperCase() + ' — GOOD FLYING!', 3);
  audio.ensure();
}
function finishMission() {
  state.result = missionScore({
    ringsPassed: state.ringsPassed, ringTotal: state.rings.length,
    landingGrade: state.landingGrade, seconds: state.elapsed,
    par: state.mission.par, fuelLeft: state.plane.fuel, hull: state.plane.hull,
  });
  state.score = state.result.total;
  state.totalScore += state.result.total;
  state.unlocked = Math.max(state.unlocked, Math.min(2, state.missionIndex + 1));
  state.mode = 'complete';
  audio.fanfare();
}
function crash(reason) {
  state.endReason = reason;
  state.mode = 'crashed';
  audio.crash();
}

function checkRing() {
  const ring = state.rings[state.nextRing];
  if (!ring) return;
  const p = state.plane;
  const dist = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
  if (dist <= PLANE.ringRadius) {
    ring.passed = true;
    state.ringsPassed++;
    state.nextRing++;
    state.score += 1000;
    audio.ring();
    toast(state.nextRing >= state.rings.length
      ? 'ALL RINGS FLOWN — LAND ON THE STRIP!'
      : `RING ${ring.index + 1} ✓  +1000`, 2.8);
  }
}

function handleEvents(events) {
  for (const event of events) {
    if (event === 'stall') toast('⚠ STALL — LOWER THE NOSE', 1.8);
    else if (event.startsWith('touchdown:')) {
      const grade = event.split(':')[1];
      state.landingGrade = grade;
      audio.touchdown(grade);
      const words = { greased: 'GREASED IT! BUTTER-SMOOTH TOUCHDOWN', firm: 'FIRM TOUCHDOWN — MAIL SAFE', hard: 'HARD ARRIVAL — HULL DENTED' };
      toast(words[grade] + (state.nextRing >= state.rings.length ? '' : ' · BRAKE TO STOP FOR FUEL'), 3.4);
      state.servicedOnStrip = false;
    } else if (event === 'rough-landing') {
      toast('ROUGH FIELD LANDING — TAKE OFF CAREFULLY', 3);
    } else if (event === 'parked-on-strip' && !state.servicedOnStrip) {
      state.servicedOnStrip = true;
      if (state.nextRing >= state.rings.length && state.landingGrade !== 'none') {
        finishMission();
      } else {
        const added = refuelAndRepair(state.plane);
        toast(`REFUELLED +${added}% · HULL PATCHED — THROTTLE UP TO DEPART`, 3.6);
        audio.ring();
      }
    } else if (event === 'liftoff') {
      toast('AIRBORNE', 1.4);
    } else if (event === 'ditch') {
      crash('You ditched in the lagoon. The mail is soggy, the pilot is fine.');
    } else if (event === 'crash') {
      crash('The little mail plane came down hard among the karsts.');
    }
  }
}

function handleActions() {
  for (const action of input.takeActions()) {
    if (action.startsWith('click:')) {
      audio.ensure();
      const [, fx, fy] = action.split(':').map(Number);
      if (state.mode === 'briefing') {
        if (fy > 0.79 && fy < 0.9 && fx > 0.37 && fx < 0.63) startMission(state.selectedMission);
        else if (fy > 0.31 && fy < 0.59) {
          const idx = clamp(Math.floor((fx - 0.17) / 0.22), 0, 2);
          if (idx <= state.unlocked) state.selectedMission = idx;
        }
      } else if (['crashed', 'complete', 'victory', 'paused'].includes(state.mode)) advance();
      continue;
    }
    if (action === 'm') { audio.ensure(); toast(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1.4); continue; }
    if (state.mode === 'briefing') {
      if (['1', '2', '3'].includes(action)) {
        const idx = Number(action) - 1;
        if (idx <= state.unlocked) state.selectedMission = idx;
      } else if (action === 'enter' || action === ' ') startMission(state.selectedMission);
      continue;
    }
    if (action === 'c' && state.mode === 'flying') {
      state.view = state.view === 'chase' ? 'cockpit' : 'chase';
      toast(state.view === 'cockpit' ? 'COCKPIT VIEW' : 'CHASE VIEW', 1.3);
    } else if (action === 'p' || action === 'escape') {
      if (state.mode === 'flying') state.mode = 'paused';
      else if (state.mode === 'paused' || state.mode === 'help') state.mode = 'flying';
    } else if (action === 'h') {
      if (state.mode === 'flying') state.mode = 'help';
      else if (state.mode === 'help') state.mode = 'flying';
    } else if (action === 'enter' && ['paused', 'crashed', 'complete', 'victory'].includes(state.mode)) {
      advance();
    } else if (action === 'g' && state.mode === 'flying') {
      state.plane.gearDown = !state.plane.gearDown;
      toast(state.plane.gearDown ? 'GEAR DOWN' : 'GEAR UP — REMEMBER BEFORE LANDING!', 1.8);
    }
  }
}
function advance() {
  if (state.mode === 'paused') state.mode = 'flying';
  else if (state.mode === 'crashed') startMission(state.missionIndex);
  else if (state.mode === 'complete') {
    if (state.missionIndex < 2) startMission(state.missionIndex + 1);
    else state.mode = 'victory';
  } else if (state.mode === 'victory') {
    state.totalScore = 0;
    state.mode = 'briefing';
  }
}

function step(dt) {
  handleActions();
  if (state.mode !== 'flying' || state.frozen) return;
  state.time += dt;
  state.elapsed += dt;
  const events = stepFlight(state.plane, input.sample(), dt, state.world, state.mission, state.time);
  updateBoats(state.world, dt);
  checkRing();
  handleEvents(events);
  if (state.plane.fuel <= 0 && state.plane.onGround && !onRunway(state.plane.x, state.plane.z)) {
    crash('Out of fuel in a field. The karsts keep the mail tonight.');
  }
  audio.update(state.plane.throttle, state.plane.speed, state.plane.stalled, state.mode === 'flying');
}

function render() {
  drawWorld(ctx, state);
  if (state.view === 'cockpit') drawCockpit(ctx, state);
  else drawChasePlane(ctx, state);
  drawHud(ctx, state);
  drawOverlay(ctx, state);
}

// Screenshot presets freeze a composed frame; normal play starts at the briefing.
const shot = params.get('shot');
if (shot && applyShot(state, shot)) {
  render();
} else {
  let last = performance.now(), accumulator = 0;
  const frame = (now) => {
    accumulator += Math.min(0.12, (now - last) / 1000);
    last = now;
    while (accumulator >= STEP) { step(STEP); accumulator -= STEP; }
    if (state.mode === 'briefing') state.time += STEP; // living backdrop behind the briefing
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
// Exposed for headless playtests: state, ring and landing logic without a pilot.
window.__karstCourier = { state, startMission, checkRing, step, render };
