// Deterministic screenshot presets: ?shot=cover|cockpit|landing|dusk freezes a composed
// moment (banked plane, ring or runway ahead, full HUD) so screenshots are reproducible.
import { MISSIONS, buildRings } from './missions.js';
import { createPlane } from './flight.js';

const PRESETS = {
  cover: {
    mission: 0, view: 'chase', passed: 0, elapsed: 74, score: 0,
    plane: { x: 185, z: -1140, y: 238, heading: -0.04, speed: 64 },
    bank: -0.30, pitch: 0.045, throttle: 0.72, fuel: 84, hull: 100, message: '',
  },
  cockpit: {
    mission: 0, view: 'cockpit', passed: 2, elapsed: 158, score: 2000,
    plane: { x: 1220, z: 150, y: 288, heading: 1.42, speed: 67 },
    bank: 0.20, pitch: 0.03, throttle: 0.74, fuel: 71, hull: 96, message: '',
  },
  landing: {
    mission: 0, view: 'chase', passed: 6, elapsed: 271, score: 6000,
    plane: { x: 78, z: -862, y: 65, heading: -0.04, speed: 43 },
    bank: -0.05, pitch: -0.055, throttle: 0.34, fuel: 43, hull: 96, message: 'FINAL APPROACH — GEAR DOWN',
  },
  dusk: {
    mission: 2, view: 'chase', passed: 3, elapsed: 214, score: 3000,
    plane: { x: 2700, z: 1060, y: 455, heading: 0.44, speed: 66 },
    bank: 0.22, pitch: 0.05, throttle: 0.76, fuel: 58, hull: 92, message: '',
  },
};

export function applyShot(state, name) {
  const preset = PRESETS[name];
  if (!preset) return false;
  const mission = MISSIONS[preset.mission];
  state.mission = mission;
  state.missionIndex = preset.mission;
  state.selectedMission = preset.mission;
  state.rings = buildRings(mission);
  state.rings.forEach((ring, i) => { ring.passed = i < preset.passed; });
  state.nextRing = Math.min(preset.passed, state.rings.length);
  state.ringsPassed = preset.passed;
  state.plane = createPlane(preset.plane, preset.fuel);
  Object.assign(state.plane, {
    bank: preset.bank, pitch: preset.pitch, throttle: preset.throttle,
    hull: preset.hull, vy: preset.pitch * preset.plane.speed, propAngle: 0.7,
  });
  state.view = preset.view;
  state.elapsed = preset.elapsed;
  state.score = preset.score;
  state.time = 12.34;
  state.message = preset.message;
  state.messageUntil = preset.message ? 9999 : 0;
  state.mode = 'flying';
  state.frozen = true;
  return true;
}
export const SHOT_NAMES = Object.keys(PRESETS);
