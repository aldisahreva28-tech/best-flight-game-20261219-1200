// Flight model: throttle, pitch and bank with lift, stall, drag, wind drift, fuel burn,
// terrain contact and graded landings. Pure state in, events out — no drawing here.
import { PLANE, clamp, wrapAngle } from './config.js';
import { heightAt, onRunway, RUNWAY } from './terrain.js';

export function createPlane(start, fuel) {
  return {
    x: start.x, z: start.z, y: start.y, heading: start.heading,
    pitch: 0, bank: 0, speed: start.speed, vy: 0,
    throttle: 0.68, fuel, hull: 100, boost: 100,
    onGround: false, stalled: false, gearDown: true, propAngle: 0,
    lastTouchdown: null,
  };
}

export function gradeLanding(sinkRate, headingError, speed, lateral) {
  const sink = Math.abs(sinkRate);
  if (sink > 7.5 || Math.abs(headingError) > 0.5 || speed > 78) return 'crash';
  if (sink <= 1.6 && Math.abs(headingError) < 0.09 && speed < 58 && Math.abs(lateral) < 14) return 'greased';
  if (sink <= 3.4 && Math.abs(headingError) < 0.22) return 'firm';
  return 'hard';
}

// input: {pitch -1..1 (nose up +), roll -1..1, throttleDelta, boost, brake, rudder}
export function stepFlight(plane, input, dt, world, mission, time) {
  const events = [];
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const boosting = input.boost && plane.boost > 0 && !plane.onGround;
  plane.boost = clamp(plane.boost + (boosting ? -26 : 7) * dt, 0, 100);

  // Controls bite harder with airspeed; a stalled wing answers mushily.
  const authority = clamp(plane.speed / PLANE.cruiseSpeed, 0.25, 1.25) * (plane.stalled ? 0.45 : 1);
  const targetBank = input.roll * 1.05;
  plane.bank += (targetBank - plane.bank) * Math.min(1, dt * 3.2 * authority);
  if (!plane.onGround) {
    plane.pitch = clamp(plane.pitch + input.pitch * dt * 0.85 * authority, -0.62, 0.55);
    plane.pitch += (0 - plane.pitch) * dt * 0.22; // gentle longitudinal stability
  } else {
    plane.pitch += (0 - plane.pitch) * Math.min(1, dt * 6);
    if (input.pitch > 0.25 && plane.speed > 42) { plane.onGround = false; events.push('liftoff'); }
  }
  // Coordinated turn from bank, plus a touch of rudder.
  if (!plane.onGround) {
    const turnRate = Math.tan(plane.bank) * 9.81 / Math.max(28, plane.speed);
    plane.heading = wrapAngle(plane.heading + (turnRate + input.rudder * 0.14) * dt);
  }

  // Energy: thrust, drag, gravity along the flight path, boost.
  const thrust = plane.fuel > 0 ? plane.throttle * 15.5 : 0;
  const drag = 0.0016 * plane.speed * plane.speed + Math.abs(plane.bank) * 1.1;
  let accel = thrust - drag - Math.sin(plane.pitch) * 9.4 + (boosting ? 7.5 : 0);
  if (plane.onGround) accel -= input.brake ? 9 : 1.6;
  plane.speed = clamp(plane.speed + accel * dt, 0, PLANE.maxSpeed);
  plane.fuel = Math.max(0, plane.fuel - plane.throttle * dt * 0.62 - (boosting ? dt * 0.8 : 0));

  // Lift and stall: below stall speed the nose drops and the sink builds.
  const wasStalled = plane.stalled;
  plane.stalled = !plane.onGround && plane.speed < PLANE.stallSpeed + Math.abs(plane.bank) * 7;
  if (plane.stalled && !wasStalled) events.push('stall');
  const liftSink = plane.stalled ? -(PLANE.stallSpeed - plane.speed) * 0.55 - 2.5 : 0;
  const climb = Math.sin(plane.pitch) * plane.speed * (plane.stalled ? 0.25 : 1);
  plane.vy = plane.onGround ? 0 : climb + liftSink;

  // Wind: steady push plus slow gusts, strongest in the crosswind sortie.
  const gust = 1 + 0.45 * Math.sin(time * 0.37) * Math.sin(time * 0.113 + 2);
  const windX = Math.sin(mission.windFrom) * mission.wind * gust;
  const windZ = Math.cos(mission.windFrom) * mission.wind * gust;
  const groundSpeed = plane.speed * Math.cos(plane.pitch);
  plane.x += (Math.sin(plane.heading) * groundSpeed + (plane.onGround ? 0 : windX)) * dt;
  plane.z += (Math.cos(plane.heading) * groundSpeed + (plane.onGround ? 0 : windZ)) * dt;
  plane.y = Math.min(PLANE.ceiling, plane.y + plane.vy * dt);
  plane.propAngle = (plane.propAngle + dt * (6 + plane.throttle * 46)) % (Math.PI * 2);

  // Terrain and water contact.
  const ground = heightAt(world, plane.x, plane.z);
  const floor = Math.max(ground, 0);
  if (!plane.onGround && plane.y <= floor + 1.6) {
    const overStrip = onRunway(plane.x, plane.z);
    const headingError = wrapAngle(plane.heading - RUNWAY.heading);
    if (overStrip && ground <= RUNWAY.elevation + 2) {
      const grade = gradeLanding(plane.vy, headingError, plane.speed, plane.x - RUNWAY.x);
      plane.lastTouchdown = { grade, sink: plane.vy, speed: plane.speed, lateral: plane.x - RUNWAY.x };
      if (grade === 'crash') { events.push('crash'); plane.hull = 0; }
      else {
        plane.onGround = true; plane.y = RUNWAY.elevation + 1.6; plane.vy = 0;
        plane.hull = Math.max(1, plane.hull - (grade === 'hard' ? 16 : grade === 'firm' ? 4 : 0));
        events.push('touchdown:' + grade);
      }
    } else if (ground <= 0.5) {
      events.push('ditch'); plane.hull = 0;
    } else {
      const gentle = plane.vy > -3 && plane.speed < 46 && Math.abs(plane.bank) < 0.25;
      if (gentle) {
        plane.onGround = true; plane.y = floor + 1.6; plane.vy = 0;
        plane.hull = Math.max(1, plane.hull - 22);
        events.push('rough-landing');
      } else { events.push('crash'); plane.hull = 0; }
    }
  }
  if (plane.onGround) {
    plane.y = Math.max(plane.y, heightAt(world, plane.x, plane.z) + 1.6);
    if (plane.speed < 1.2 && onRunway(plane.x, plane.z)) events.push('parked-on-strip');
  }
  return events;
}

export function refuelAndRepair(plane) {
  const fuelAdded = Math.round(100 - plane.fuel);
  plane.fuel = 100;
  plane.hull = Math.min(100, plane.hull + 45);
  return fuelAdded;
}
