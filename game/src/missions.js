// Three mail sorties over the same archipelago: dawn rings, a crosswind delta run,
// and a dusk volcano circuit where the lit instruments and runway lights earn their keep.
export const MISSIONS = [
  {
    id: 'dawn-rings', name: 'Sortie 1 · Dawn Rings', mood: 'dawn',
    brief: 'Six golden rings over the karsts, then bring the mail home to the strip.',
    fuel: 100, wind: 2.2, windFrom: 0.7, par: 300,
    start: { x: 0, z: -1750, y: 235, heading: 0, speed: 63 },
    rings: [
      [0, -520, 215], [880, 420, 255], [1850, 260, 305],
      [2050, -880, 265], [1050, -1850, 225], [0, -2350, 195],
    ],
  },
  {
    id: 'delta-crosswind', name: 'Sortie 2 · Delta Crosswind', mood: 'day',
    brief: 'Eight rings to the river delta and back. A stiff crosswind will push you off line.',
    fuel: 78, wind: 7.5, windFrom: -1.2, par: 420,
    start: { x: 0, z: -1750, y: 250, heading: 0, speed: 64 },
    rings: [
      [-700, -500, 240], [-1550, 350, 300], [-2350, 1400, 330], [-3050, 2350, 290],
      [-2200, 3050, 340], [-900, 2900, 300], [350, 1900, 260], [250, -700, 220],
    ],
  },
  {
    id: 'dusk-volcano', name: 'Sortie 3 · Dusk Volcano', mood: 'dusk',
    brief: 'Eight rings around Mount Sela at last light. Follow the lit rings, land by the lamps.',
    fuel: 86, wind: 4.5, windFrom: 2.1, par: 460,
    start: { x: 0, z: -1750, y: 255, heading: 0, speed: 64 },
    rings: [
      [750, -650, 250], [1750, 150, 320], [2550, 950, 390], [3300, 1750, 470],
      [3950, 950, 420], [3300, -250, 350], [1950, -1250, 290], [500, -1900, 230],
    ],
  },
];

export function buildRings(mission) {
  return mission.rings.map(([x, z, y], i) => ({ x, z, y, index: i, passed: false }));
}

export function missionScore({ ringsPassed, ringTotal, landingGrade, seconds, par, fuelLeft, hull }) {
  const ringPoints = ringsPassed * 1000;
  const landingPoints = { greased: 1500, firm: 900, hard: 350, none: 0 }[landingGrade] || 0;
  const timeBonus = Math.max(0, Math.round((par - seconds) * 4));
  const careBonus = Math.round(fuelLeft * 6 + hull * 5);
  const complete = ringsPassed === ringTotal && landingGrade !== 'none';
  return {
    ringPoints, landingPoints, timeBonus, careBonus, complete,
    total: ringPoints + landingPoints + (complete ? timeBonus + careBonus : 0),
  };
}
