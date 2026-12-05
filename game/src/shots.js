// The four ?shot= scenes. Each one is reached by playing the real simulation forward with a simple
// autopilot: fly to the nearest useful world, brake, scan, and refuel at gas giants when low.
// No scene paints fake state over the game.
import { CFG } from './config.js';
import { stepRun } from './game.js';
import { shipSpeed } from './ship.js';
import { selectPlanet } from './actions.js';
import { clamp } from './random.js';

const MAX_STEPS = 140000; // about 39 simulated minutes; plenty for a full ten-discovery route
const LOW_FUEL = 42;

function angleDiff(a, b) {
  let d = (a - b + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  return d - Math.PI;
}

function nearestOf(run, filter) {
  let best = null;
  let bestD = Infinity;
  for (const p of run.world.planets) {
    if (!filter(p)) continue;
    const d = Math.hypot(run.ship.x - p.x, run.ship.y - p.y) - p.radius;
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

/** Controls for one step: choose a target, steer toward a stand-off distance, brake, scan. */
export function autopilot(run) {
  const ship = run.ship;
  const lowFuel = run.fuel < LOW_FUEL;
  const target = lowFuel
    ? nearestOf(run, (p) => p.type === 'gas')
    : nearestOf(run, (p) => p.type !== 'gas' && !p.scanned);
  if (!target) return { thrust: false, brake: true, turn: 0, scan: false };

  const goal = lowFuel ? target.radius * 1.75 : target.radius + 125;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = shipSpeed(ship);
  let wanted = Math.atan2(dy, dx);
  let thrust = false;
  let brake = false;

  if (dist < goal - 14) {
    // Too close: back out along the radius before the hull meets the surface.
    wanted += Math.PI;
    thrust = speed < 70;
  } else if (dist > goal + 22) {
    thrust = speed < (dist > 500 ? 265 : 170) && Math.abs(angleDiff(wanted, ship.angle)) < 0.5;
  } else {
    brake = speed > 16;
  }
  const diff = angleDiff(wanted, ship.angle);
  const turn = diff > 0.055 ? 1 : diff < -0.055 ? -1 : 0;

  let scan = false;
  if (!lowFuel) {
    const surface = dist - target.radius;
    if (surface < CFG.scanRange - 30) {
      if (run.selected !== target) selectPlanet(run, target);
      scan = !run.scan;
    }
  }
  return { thrust, brake, turn, scan };
}

function settleCamera(run) {
  run.camera.x = clamp(run.ship.x, 640, run.world.width - 640);
  run.camera.y = clamp(run.ship.y, 400, run.world.height - 400);
}

/**
 * Put `run` into the named scene: cover, chart, scan or end. Returns a one-line note about how far
 * the autopilot got, useful for checking that the end frame really is a win screen.
 */
export function stageShot(name, run) {
  run.screen = 'title';
  if (name === 'cover') {
    settleCamera(run);
    return 'cover: idle ship over a live sector';
  }

  run.screen = 'play';
  let note = '';
  if (name === 'chart') {
    for (let i = 0; i < MAX_STEPS && run.discoveries < 5 && run.screen === 'play'; i += 1) {
      stepRun(run, autopilot(run), CFG.step);
    }
    const empty = { thrust: false, brake: false, turn: 0, scan: false };
    for (let i = 0; i < 280; i += 1) stepRun(run, empty, CFG.step);
    note = `chart: ${run.discoveries} discoveries, day ${run.day}, fuel ${Math.round(run.fuel)}`;
  } else if (name === 'scan') {
    for (let i = 0; i < MAX_STEPS && run.screen === 'play'; i += 1) {
      const completed = stepRun(run, autopilot(run), CFG.step);
      if (completed && run.discoveries >= 3) break;
    }
    note = `scan: ${run.discoveries} discoveries, banner ${run.banner ? run.banner.title : 'none'}`;
  } else {
    for (let i = 0; i < MAX_STEPS && run.screen === 'play'; i += 1) {
      stepRun(run, autopilot(run), CFG.step);
    }
    note = `end: ${run.status} after ${run.day} days with ${run.discoveries} discoveries and ${run.samples} samples`;
  }
  settleCamera(run);
  return note;
}
