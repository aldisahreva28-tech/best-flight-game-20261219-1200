// Shared constants: canvas geometry, flight envelope, palettes for each time of day.
export const VIEW = { width: 1280, height: 800, focal: 900, horizon: 372 };
export const STEP = 1 / 60;
export const PLANE = {
  stallSpeed: 34,          // m/s, below this the wing lets go
  cruiseSpeed: 62,
  maxSpeed: 112,
  ringRadius: 46,          // metres, generous gate for a mail plane
  ceiling: 1150,
};
export const COLOURS = {
  cream: '#fff3d6', teal: '#0e7c86', deepTeal: '#084c61', orange: '#f2762e',
  gold: '#ffc53d', ink: '#10222b', paper: '#fff8e7', danger: '#ff5147', ok: '#3ddc84',
};
// Sky / sea / light recipe per sortie mood. Render reads only this table.
export const MOODS = {
  dawn: {
    skyTop: '#2b5f8a', skyMid: '#7fb2c9', skyLow: '#ffd9a0', sun: '#fff0bd', sunGlow: 'rgba(255,190,90,.55)',
    seaFar: '#2e7f96', seaNear: '#0d4a63', rock: '#8a7f72', rockDark: '#5d554c', green: '#3f8f4f',
    greenDark: '#27633a', sand: '#eed9a4', cloud: 'rgba(255,244,224,.92)', cloudShade: 'rgba(214,178,160,.55)',
    haze: 'rgba(255,214,160,.20)', panel: 'rgba(8,34,44,.78)', lamp: '#ffd27a', night: 0,
  },
  day: {
    skyTop: '#1f6fb4', skyMid: '#6fc3e7', skyLow: '#dff3f2', sun: '#fffbe8', sunGlow: 'rgba(255,240,180,.45)',
    seaFar: '#2b9db8', seaNear: '#0b5e7d', rock: '#978a78', rockDark: '#6a5f52', green: '#46a35a',
    greenDark: '#2c7040', sand: '#f4e2ac', cloud: 'rgba(255,255,255,.95)', cloudShade: 'rgba(180,205,225,.55)',
    haze: 'rgba(220,245,250,.16)', panel: 'rgba(8,34,44,.74)', lamp: '#ffe2a0', night: 0,
  },
  dusk: {
    skyTop: '#1b2348', skyMid: '#5b3a6e', skyLow: '#ff9a5c', sun: '#ffb36b', sunGlow: 'rgba(255,130,70,.60)',
    seaFar: '#274b6e', seaNear: '#0a2438', rock: '#5c5468', rockDark: '#3b3648', green: '#2c5f46',
    greenDark: '#1c4030', sand: '#c9a878', cloud: 'rgba(255,190,160,.80)', cloudShade: 'rgba(90,60,110,.55)',
    haze: 'rgba(255,150,90,.18)', panel: 'rgba(10,16,34,.82)', lamp: '#ffb84d', night: 1,
  },
};
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const headingDeg = (h) => ((h * 180 / Math.PI) % 360 + 360) % 360;
export const toFeet = (m) => Math.round(m * 3.28084);
export const toKnots = (ms) => Math.round(ms * 1.94384);
