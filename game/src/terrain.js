// The archipelago: limestone karsts, a runway island, a volcano, delta terraces,
// villages and boats — generated once from the seed, then treated as fixed geography.
// World axes: x east, z north, y up, all in metres. Sea level is y = 0.
import { Rng } from './rng.js';

export const RUNWAY = { x: 0, z: 0, length: 940, width: 64, heading: 0, elevation: 14 };

function island(x, z, radius, height, kind, rng) {
  return {
    x, z, radius, height, kind,
    peakDx: rng.range(-0.22, 0.22) * radius,
    peakDz: rng.range(-0.22, 0.22) * radius,
    wobble: Array.from({ length: 14 }, () => rng.range(0.78, 1.14)),
    trees: Math.round(radius / 26),
  };
}

export function generateWorld(seedText) {
  const rng = new Rng('karst-' + seedText);
  const islands = [];
  // Hand-placed landmarks so every sortie has recognisable geography to navigate by.
  islands.push(island(0, 0, 980, 26, 'home', rng));            // runway island, low and green
  islands.push(island(-1500, 900, 430, 300, 'karst', rng));    // the Twins, west
  islands.push(island(-2050, 1500, 360, 360, 'karst', rng));
  islands.push(island(1500, 1300, 470, 330, 'karst', rng));    // east gate karst
  islands.push(island(2450, -300, 520, 390, 'karst', rng));
  islands.push(island(-1700, -1500, 460, 280, 'karst', rng));
  islands.push(island(1300, -2100, 400, 250, 'karst', rng));
  islands.push(island(3600, 1900, 900, 620, 'volcano', rng));  // Mount Sela, far east
  islands.push(island(-3300, 2600, 700, 210, 'delta', rng));   // river delta, north-west
  islands.push(island(-600, 3300, 520, 300, 'karst', rng));
  islands.push(island(900, 3600, 430, 260, 'karst', rng));
  islands.push(island(3200, -1900, 560, 320, 'karst', rng));
  islands.push(island(-3100, -600, 480, 240, 'karst', rng));
  // Seeded filler islets out to the horizon, kept clear of the home circuit.
  for (let i = 0; i < 46; i++) {
    const ang = rng.range(0, Math.PI * 2);
    const dist = rng.range(2600, 9800);
    const x = Math.sin(ang) * dist, z = Math.cos(ang) * dist;
    if (islands.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + 700)) continue;
    islands.push(island(x, z, rng.range(240, 720), rng.range(90, 430), rng.chance(0.75) ? 'karst' : 'delta', rng));
  }
  // Villages hug the shore of the bigger islands; boats work the channels between them.
  const villages = [];
  for (const isl of islands.slice(0, 10)) {
    const houses = isl.kind === 'home' ? 26 : rng.int(7, 14);
    const baseAng = rng.range(0, Math.PI * 2);
    for (let i = 0; i < houses; i++) {
      const a = baseAng + rng.range(-0.55, 0.55);
      const r = isl.radius * rng.range(0.62, 0.86);
      villages.push({
        x: isl.x + Math.sin(a) * r, z: isl.z + Math.cos(a) * r,
        size: rng.range(9, 16), hue: rng.pick(['#f6e3c2', '#f2c99a', '#e8f0e2', '#f7d7d7']),
        roof: rng.pick(['#b5522f', '#8a4a2b', '#5d7a68']),
      });
    }
  }
  const boats = [];
  for (let i = 0; i < 22; i++) {
    boats.push({
      x: rng.range(-4200, 4200), z: rng.range(-4200, 4200),
      heading: rng.range(0, Math.PI * 2), speed: rng.range(2.5, 5.5),
      sail: rng.chance(0.6), hull: rng.pick(['#c8552e', '#0e7c86', '#e8e2d0', '#37506b']),
    });
  }
  const clouds = [];
  for (let i = 0; i < 60; i++) {
    clouds.push({
      x: rng.range(-9000, 9000), z: rng.range(-9000, 9000),
      y: rng.range(620, 1050), scale: rng.range(180, 520), puffs: rng.int(4, 7), seed: rng.int(1, 9999),
    });
  }
  // Rice-terrace patches on the home island and the delta: flat coloured steps.
  const terraces = [];
  for (let i = 0; i < 44; i++) {
    const onHome = i < 30;
    const side = rng.chance(0.5) ? -1 : 1;
    terraces.push({
      x: (onHome ? side * rng.range(210, 830) : -3300 + rng.range(-520, 520)),
      z: (onHome ? rng.range(-800, 800) : 2600 + rng.range(-480, 480)),
      w: rng.range(130, 320), d: rng.range(80, 190),
      tone: rng.pick(['#7fc95e', '#a8d86a', '#5fb877', '#cfe08a', '#8fd0c0', '#e3cf8a']),
    });
  }
  return { islands, villages, boats, clouds, terraces, runway: RUNWAY };
}

// Ground height under a point: cone profile per island, flattened on the home strip.
export function heightAt(world, x, z) {
  let best = 0;
  for (const isl of world.islands) {
    const dx = x - isl.x, dz = z - isl.z;
    const dist = Math.hypot(dx, dz);
    if (dist > isl.radius) continue;
    const t = 1 - dist / isl.radius;
    const profile = isl.kind === 'home' || isl.kind === 'delta'
      ? Math.pow(t, 0.55) : Math.pow(t, 1.35);
    best = Math.max(best, isl.height * profile);
  }
  if (Math.abs(x - RUNWAY.x) < 150 && Math.abs(z - RUNWAY.z) < RUNWAY.length / 2 + 160) {
    best = Math.min(best, RUNWAY.elevation);
  }
  return best;
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + 6 &&
    Math.abs(z - RUNWAY.z) <= RUNWAY.length / 2;
}

export function updateBoats(world, dt) {
  for (const b of world.boats) {
    b.x += Math.sin(b.heading) * b.speed * dt;
    b.z += Math.cos(b.heading) * b.speed * dt;
    if (Math.hypot(b.x, b.z) > 5200) b.heading += Math.PI;
  }
}
