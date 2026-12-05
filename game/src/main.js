// Boot: build the seeded sector, wire input, HUD, audio and rendering, then run a fixed-step loop.
// With ?shot=, the same simulation is played to a scene and held for a screenshot instead.
import { CFG } from './config.js';
import { createRun, stepRun, launch } from './game.js';
import { render } from './render.js';
import { createHud, updateHud } from './hud.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
let viewW = window.innerWidth;
let viewH = window.innerHeight;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  viewW = Math.max(320, window.innerWidth);
  viewH = Math.max(240, window.innerHeight);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shotName = params.get('shot');
let run = createRun(seed);
if (shotName !== null) {
  const note = stageShot(shotName, run);
  console.info('STARWARD DRIFT shot:', note);
}

const input = createInput(canvas);
const audio = createAudio();
const hud = createHud();

hud.scanBtn.addEventListener('click', () => { audio.unlock(); input.requestScan(); });
hud.muteBtn.addEventListener('click', () => { audio.unlock(); audio.toggle(); });
document.getElementById('title').addEventListener('click', () => {
  audio.unlock();
  launch(run);
});

let last = performance.now();
let accumulator = 0;
let visualTime = 0;
let lastStatus = '';

function frame(now) {
  const realDt = Math.min(0.12, (now - last) / 1000);
  last = now;
  visualTime += realDt;

  if (shotName === null) {
    if (input.consumePress('KeyM')) { audio.unlock(); audio.toggle(); }
    if (run.screen === 'end' && input.consumePress('KeyR')) {
      audio.unlock();
      run = createRun(seed);
      run.screen = 'play';
      run.events.push({ type: 'launch' });
      accumulator = 0;
    }
    const click = input.consumeClick();
    if (click) {
      audio.unlock();
      if (run.screen === 'title') launch(run);
      else if (run.screen === 'play') {
        const wx = click.x - viewW / 2 + run.camera.x;
        const wy = click.y - viewH / 2 + run.camera.y;
        let chosen = null;
        let best = Infinity;
        for (const p of run.world.planets) {
          const d = Math.hypot(wx - p.x, wy - p.y);
          if (d < p.radius + 30 && d < best) { best = d; chosen = p; }
        }
        if (chosen) {
          run.selected = chosen;
          run.events.push({ type: 'select' });
        }
      }
    }

    const controls = {
      thrust: input.down('KeyW') || input.down('ArrowUp'),
      brake: input.down('KeyS') || input.down('ArrowDown'),
      turn: (input.down('KeyD') || input.down('ArrowRight') ? 1 : 0)
        - (input.down('KeyA') || input.down('ArrowLeft') ? 1 : 0),
      scan: input.down('KeyE') || input.consumeScanClick(),
    };
    accumulator += realDt;
    let guard = 0;
    while (accumulator >= CFG.step && guard < 8) {
      stepRun(run, controls, CFG.step);
      accumulator -= CFG.step;
      guard += 1;
    }
    for (const ev of run.events.splice(0)) audio.event(ev);
  }

  render(ctx, run, viewW, viewH, visualTime);
  updateHud(hud, run, audio.isMuted());
  const message = `Day ${run.day}. ${run.discoveries} of ${CFG.winTarget} discoveries. Fuel ${Math.ceil(run.fuel)}. Hull ${Math.ceil(run.hull)}.`;
  if (message !== lastStatus) { statusLine.textContent = message; lastStatus = message; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
