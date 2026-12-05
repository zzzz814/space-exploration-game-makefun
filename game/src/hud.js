// DOM overlay: crisp bars, counters, discovery log, selected-world card, fading banners and screens.
import { CFG, TYPE_LABEL } from './config.js';

const $ = (id) => document.getElementById(id);
let logSignature = '';
let endShown = false;

export function createHud() {
  return {
    status: $('status-panel'),
    fuelBar: $('fuel-bar'), fuelNum: $('fuel-num'),
    hullBar: $('hull-bar'), hullNum: $('hull-num'),
    samples: $('samples'), discoveries: $('discoveries'), day: $('day'),
    logList: $('log-list'),
    info: $('info-panel'),
    infoName: $('info-name'), infoType: $('info-type'), infoDist: $('info-dist'),
    infoStatus: $('info-status'), infoNote: $('info-note'),
    banner: $('banner'), bannerPlanet: $('banner-planet'),
    bannerTitle: $('banner-title'), bannerDetail: $('banner-detail'),
    toast: $('toast'),
    scanBtn: $('scan-btn'), muteBtn: $('mute-btn'), hint: $('hint'),
    title: $('title'), end: $('end'),
    endTitle: $('end-title'), endSub: $('end-sub'), endStats: $('end-stats'), endRating: $('end-rating'),
  };
}

function rebuildLog(hud, run) {
  const sig = run.log.map((l) => l.title).join('|');
  if (sig === logSignature) return;
  logSignature = sig;
  hud.logList.replaceChildren();
  if (run.log.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No samples logged yet.';
    hud.logList.appendChild(li);
    return;
  }
  for (const entry of run.log.slice(0, 7)) {
    const li = document.createElement('li');
    const head = document.createElement('div');
    head.className = 'log-head';
    const title = document.createElement('strong');
    title.textContent = entry.title;
    const val = document.createElement('span');
    val.textContent = `D${entry.day}`;
    head.append(title, val);
    const sub = document.createElement('div');
    sub.className = 'log-sub';
    sub.textContent = `${entry.planetName} · ${entry.detail}`;
    li.append(head, sub);
    hud.logList.appendChild(li);
  }
}

function updateEnd(hud, run) {
  if (run.screen !== 'end') { endShown = false; return; }
  if (endShown) return;
  endShown = true;
  const won = run.status === 'charted';
  hud.endTitle.textContent = won ? 'SECTOR CHARTED' : 'ADRIFT';
  hud.endTitle.className = won ? 'win' : 'lose';
  hud.endSub.textContent = won
    ? 'The Vesper Reach has a name now. Lantern returns with a full catalogue.'
    : 'The Lantern is silent. The Reach keeps its secrets a little longer.';
  hud.endStats.textContent = `DAY ${run.day}   ·   ${run.discoveries}/${CFG.winTarget} DISCOVERIES   ·   ${run.samples} SAMPLES   ·   FUEL ${Math.round(run.fuel)}   ·   HULL ${Math.round(run.hull)}`;
  hud.endRating.textContent = won ? `${run.result.label}  ·  RATING ${run.result.score}` : 'EXPEDITION INCOMPLETE';
}

export function updateHud(hud, run, muted) {
  const fuelPct = (run.fuel / CFG.fuelMax) * 100;
  const hullPct = (run.hull / CFG.hullMax) * 100;
  hud.fuelBar.style.width = `${fuelPct}%`;
  hud.fuelBar.style.background = fuelPct < 20 ? '#ff6a62' : fuelPct < 45 ? '#ffbf5c' : '#6fe5ff';
  hud.hullBar.style.width = `${hullPct}%`;
  hud.hullBar.style.background = hullPct < 25 ? '#ff6a62' : hullPct < 50 ? '#ffbf5c' : '#8bf2b4';
  hud.fuelNum.textContent = String(Math.ceil(run.fuel));
  hud.hullNum.textContent = String(Math.ceil(run.hull));
  hud.samples.textContent = String(run.samples);
  hud.discoveries.textContent = `${run.discoveries}/${CFG.winTarget}`;
  hud.day.textContent = String(run.day);
  rebuildLog(hud, run);

  const p = run.selected;
  if (p) {
    hud.info.classList.remove('hidden');
    hud.infoName.textContent = p.name.toUpperCase();
    hud.infoType.textContent = TYPE_LABEL[p.type];
    const d = Math.round(Math.hypot(run.ship.x - p.x, run.ship.y - p.y));
    hud.infoDist.textContent = `${d} km from Lantern`;
    hud.infoStatus.textContent = p.type === 'gas' ? 'REFUELLING STOP' : p.scanned ? 'CATALOGUED' : 'UNSURVEYED';
    hud.infoNote.textContent = p.type === 'gas'
      ? 'Hold in the ring band for 2s to draw fuel.'
      : p.scanned ? `${p.discovery.title} — ${p.discovery.detail}` : `Press E within ${CFG.scanRange} km of the surface to scan.`;
  } else {
    hud.info.classList.add('hidden');
  }

  if (run.banner) {
    hud.banner.classList.add('show');
    hud.banner.style.opacity = String(Math.min(1, run.banner.t / 0.7));
    hud.bannerPlanet.textContent = `${run.banner.planet} · ${run.banner.rare ? 'RARE SAMPLE' : 'SAMPLE +' + run.banner.value}`;
    hud.bannerTitle.textContent = run.banner.title;
    hud.bannerDetail.textContent = run.banner.detail;
  } else {
    hud.banner.classList.remove('show');
    hud.banner.style.opacity = '0';
  }

  if (run.toast) {
    hud.toast.textContent = run.toast;
    hud.toast.classList.add('show');
  } else {
    hud.toast.classList.remove('show');
  }

  const near = p && p.type !== 'gas' && !p.scanned
    && Math.hypot(run.ship.x - p.x, run.ship.y - p.y) - p.radius <= CFG.scanRange;
  hud.scanBtn.classList.toggle('ready', !!near);
  hud.scanBtn.textContent = run.scan ? 'SCANNING…' : '[E] SCAN';
  hud.muteBtn.textContent = muted ? '[M] SOUND OFF' : '[M] SOUND ON';
  if (run.refuelPlanet) {
    hud.hint.textContent = run.refuelTimer < CFG.refuelHold
      ? `HOLD THE RING — ${(CFG.refuelHold - run.refuelTimer).toFixed(1)}s`
      : 'REFUELLING — STAY IN THE BAND';
    hud.hint.classList.add('active');
  } else {
    hud.hint.textContent = run.fuel < 25 ? 'LOW FUEL — FIND A GAS GIANT' : 'W/↑ THRUST   A/D TURN   S BRAKE   E SCAN   CLICK TO SELECT';
    hud.hint.classList.remove('active');
  }

  hud.title.classList.toggle('hidden', run.screen !== 'title');
  hud.end.classList.toggle('hidden', run.screen !== 'end');
  updateEnd(hud, run);
}
