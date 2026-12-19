# Karst Courier — dawn mail flight over the limestone islands

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/aldisahreva28-tech/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/aldisahreva28-tech/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A complete original flight game for desktop Chrome: pilot the little mail plane
**KC-07** over a turquoise archipelago of limestone karsts, rice terraces, fishing
villages and a smoking volcano. Thread the golden rings in order, manage throttle,
fuel and hull against stall and crosswind, then grease the landing on the home strip.

## Sorties

1. **Dawn Rings** — six rings over the karsts at first light, then home.
2. **Delta Crosswind** — eight rings to the river delta with a stiff crosswind and less fuel.
3. **Dusk Volcano** — eight rings around Mount Sela at last light; land by the runway lamps.

Scoring rewards rings, a gentle aligned touchdown, a quick sortie, and fuel and hull
brought home. Stopping on the strip mid-sortie refuels and patches the hull.

## Controls

| Input | Action |
|---|---|
| W / S or ↑ / ↓ | pitch |
| A / D or ← / → | bank and turn |
| Shift / Ctrl or R / F, mouse wheel | throttle |
| Hold mouse and move | steer |
| Q / E | rudder |
| Space | boost |
| B | wheel brake |
| C | cockpit / chase view |
| P / Esc | pause · H help · M mute · G gear |

## Run it

Static files, no build step, no network: serve `game/` with any static server, or

```sh
node serve.ts --port 8907   # then open http://127.0.0.1:8907
```

Deterministic screenshot presets: `?shot=cover|cockpit|landing|dusk&seed=karst-courier-1`
(see `shots.json`). The world is generated from the seed; the same seed always grows
the same archipelago.

## Layout

- `game/src/main.js` — state machine, fixed-timestep loop, ring and landing flow
- `game/src/flight.js` — flight model: lift, stall, drag, wind, fuel, landing grades
- `game/src/terrain.js` — seeded archipelago: karsts, volcano, delta, villages, boats
- `game/src/missions.js` — the three sorties and scoring
- `game/src/render.js` — painter's-algorithm 3D projection of sky, sea and terrain
- `game/src/plane.js` — chase-view aircraft and lit cockpit panel
- `game/src/hud.js` — readouts, compass tape, minimap, instrument cluster, overlays
- `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js`, `game/src/config.js`, `game/src/rng.js`
- `main.ts` — hands `game/` and `screenshots/` in with a dossier; `serve.ts` — local server

All art and sound are generated in code (canvas 2D + WebAudio); there are no assets.
MIT licensed.
