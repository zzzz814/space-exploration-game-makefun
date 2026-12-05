// STARWARD DRIFT — all tuning numbers in one place. No other module hard-codes balance values.
export const CFG = {
  world: { width: 3200, height: 2400, margin: 150 },
  planetCount: 14,
  planetNames: [
    'Virelia', 'Ost-Kavan', 'Merrow Deep', 'Calyx IX', 'Thal Vorr', 'Ilyra', 'Neth Sable',
    'Orrun Gate', 'Pellucid', 'Ashkar', "Morrow's Anvil", 'Sable Quill', 'Umbral Reef', 'Zionne',
  ],
  gasSlots: [2, 7, 11], // world-generation slots that become refuelling gas giants
  step: 1 / 60,
  daySeconds: 14,
  winTarget: 10,
  fuelMax: 100,
  hullMax: 100,
  thrustFuelPerSecond: 1.35,
  scanFuel: 3.2,
  scanRange: 190,       // distance from a planet's surface at which E works
  scanDuration: 1.2,
  refuelHold: 2.0,      // seconds inside a gas giant's ring band before fuel flows
  refuelRate: 26,       // fuel units per second while held in the band
  refuelBandInner: 1.25,
  refuelBandOuter: 2.35,
  fuelCacheAmount: 20,
  repairCacheAmount: 34,
  ship: {
    accel: 235,
    turnRate: 3.15,
    brakeRate: 2.9,
    drag: 0.4,
    maxSpeed: 330,
    radius: 12,
  },
  asteroidCount: 24,
  fuelCacheCount: 4,
  repairCacheCount: 2,
  bannerSeconds: 4.2,
  scanTrailSeconds: 0.75,
};

export const TYPE_LABEL = {
  ember: 'EMBER WORLD',
  ocean: 'OCEAN WORLD',
  verdant: 'VERDANT WORLD',
  crystal: 'CRYSTAL WORLD',
  barren: 'BARREN WORLD',
  gas: 'GAS GIANT',
};

export const RATING_TIERS = [
  { min: 260, label: 'LEGENDARY PATHFINDER' },
  { min: 210, label: 'MASTER CARTOGRAPHER' },
  { min: 160, label: 'SENIOR SURVEYOR' },
  { min: 110, label: 'FIELD EXPLORER' },
  { min: 0, label: 'JUNIOR NAVIGATOR' },
];
