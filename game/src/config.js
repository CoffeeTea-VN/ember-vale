// Ember Vale — Lantern Roads: world constants, landmarks and quest data.
// One clear job: describe the world. Rendering and rules live elsewhere.

export const WORLD = { w: 3600, h: 2600 };
export const TILE = 60;

export const LANDMARKS = [
  { id: 'village',    name: 'Lantern Village',     x: 1500, y: 1380, icon: '⌂', color: '#ffb84d' },
  { id: 'windmill',   name: 'Windmill Hill',       x: 1050, y: 820,  icon: '✦', color: '#ffe9a8' },
  { id: 'shrine',     name: 'Ember Shrine',        x: 2050, y: 980,  icon: '♨', color: '#ff7a45' },
  { id: 'elder',      name: 'Elder Tree',          x: 520,  y: 1180, icon: '♣', color: '#7ee08a' },
  { id: 'lighthouse', name: 'Lighthouse Point',    x: 760,  y: 2180, icon: '☀', color: '#fff3b0' },
  { id: 'bridge',     name: 'Mirror Lake Bridge',  x: 1900, y: 1760, icon: '≈', color: '#7fd4ff' },
  { id: 'ruins',      name: 'Sunken Ruins',        x: 2520, y: 2050, icon: '♜', color: '#c9b8ff' },
  { id: 'observatory',name: 'Snow Observatory',    x: 2380, y: 360,  icon: '★', color: '#dff4ff' },
  { id: 'caravan',    name: 'Desert Caravanserai', x: 3120, y: 1280, icon: '☾', color: '#ffd28a' },
  { id: 'cave',       name: 'Crystal Cave',        x: 2920, y: 620,  icon: '◆', color: '#9be7ff' },
  { id: 'aurora',     name: 'Aurora Peak',         x: 820,  y: 300,  icon: '✧', color: '#a7f3d0' },
  { id: 'hollow',     name: 'Firefly Hollow',      x: 430,  y: 1720, icon: '✿', color: '#bef264' },
  { id: 'harbor',     name: 'Moonlit Harbor',      x: 1180, y: 2330, icon: '⚓', color: '#93c5fd' },
  { id: 'falls',      name: 'Emberfall Falls',     x: 2400, y: 1420, icon: '♒', color: '#fda4af' },
];

// Roads are polylines the terrain painter strokes; they are the routes a
// player can follow between landmarks instead of wandering blind.
export const ROADS = [
  [[1500,1380],[1280,1120],[1050,820],[760,560],[520,1180]],
  [[1500,1380],[1760,1180],[2050,980],[2380,620],[2380,360]],
  [[2050,980],[2520,760],[2920,620],[3120,980],[3120,1280]],
  [[1500,1380],[1700,1580],[1900,1760],[2220,1920],[2520,2050]],
  [[1500,1380],[1180,1660],[940,1960],[760,2180]],
  [[3120,1280],[2860,1660],[2520,2050]],
  [[520,1180],[760,1660],[760,2180]],
  [[1050,820],[900,560],[820,300]],
  [[520,1180],[430,1450],[430,1720],[620,2050],[760,2180]],
  [[1500,1380],[1380,1820],[1260,2100],[1180,2330]],
  [[1900,1760],[2160,1580],[2400,1420],[2760,1340],[3120,1280]],
  [[1180,2330],[1500,2280],[1900,2140],[2260,2100],[2520,2050]],
];

export const NPCS = [
  { id: 'mira',  name: 'Mira the Lantern Keeper', x: 1460, y: 1310, color: '#ffcf5c', hat: '#b84a39',
    lines: ['The festival lanterns went dark, traveller.', 'Gather 5 ember shards from the meadows — they glow at dusk.', 'Then carry them east to the Ember Shrine. Follow the gold route!'] },
  { id: 'tomas', name: 'Tomas the Miller', x: 1090, y: 860, color: '#8ecae6', hat: '#5b7c99',
    lines: ['Windmill Hill sees the whole vale.', 'Race my checkpoint flags and I will cheer loudest.', 'Your horse, Biscuit, loves the open road. Press E to ride.'] },
  { id: 'sana',  name: 'Sana the Star Watcher', x: 2420, y: 400, color: '#e0aaff', hat: '#3a2e5c',
    lines: ['From the Snow Observatory the vale looks like a map.', 'Light the three beacons and the night road will shine.', 'Press M any time to unfold your map.'] },
  { id: 'omar',  name: 'Omar the Caravan Master', x: 3080, y: 1330, color: '#f4a261', hat: '#7f4f24',
    lines: ['The desert road is long, but the caravanserai is warm.', 'Starfruit grows where the old routes bend.', 'Wolves fear a swung lantern — Space or click!'] },
  { id: 'wren',  name: 'Wren the Harbor Master', x: 1230, y: 2285, color: '#7dd3fc', hat: '#164e63',
    lines: ['Moonlit Harbor, at your service!', 'My sailboat Skimmer waits at the Mirror Lake dock, south shore.', 'Board her with E — she is faster than any horse on water.', 'Ring the harbor bell when the beacons burn, and every boat will answer.'] },
  { id: 'ivy',   name: 'Ivy the Firefly Keeper', x: 478, y: 1672, color: '#bef264', hat: '#365314',
    lines: ['Shh — the fireflies of the Hollow are waking.', 'Twenty-four ember relics sleep across the vale: peaks, falls, ruins, lake islets.', 'Gather eight for the festival, then hunt the rest for glory.', 'Relics glow violet. You cannot miss them at dusk.'] },
];

export const QUESTS = [
  { id: 'talk',    title: 'A Dark Festival',      goal: 'Talk to Mira in Lantern Village', target: 'village' },
  { id: 'shards',  title: 'Embers in the Meadow', goal: 'Collect ember shards', need: 5, target: 'windmill' },
  { id: 'shrine',  title: 'Carry the Light East', goal: 'Bring the shards to the Ember Shrine', target: 'shrine' },
  { id: 'race',    title: 'The Windmill Ride',    goal: 'Ride through the checkpoint flags', need: 4, target: 'windmill' },
  { id: 'beacons', title: 'Three Beacons',        goal: 'Light the beacons of the vale', need: 3, target: 'observatory' },
  { id: 'relics',  title: 'Relics of the Vale',   goal: 'Recover ember relics (24 hidden in all)', need: 8, target: 'cave' },
  { id: 'harbor',  title: 'The Harbor Bell',      goal: 'Sail Mirror Lake, then ring the Moonlit Harbor bell', target: 'harbor' },
  { id: 'return',  title: 'Festival of Lanterns', goal: 'Return to Lantern Village for the festival', target: 'village' },
  { id: 'free',    title: 'Free Roam',            goal: 'Explore Ember Vale — 14 landmarks, 24 relics, 12 starfruit', target: null },
];

export const BEACONS = [
  { id: 'b1', name: 'Lighthouse Beacon', x: 760, y: 2120 },
  { id: 'b2', name: 'Observatory Beacon', x: 2380, y: 300 },
  { id: 'b3', name: 'Caravan Beacon', x: 3120, y: 1210 },
];

export const CHECKPOINTS = [
  { x: 1280, y: 1120 }, { x: 1050, y: 820 }, { x: 760, y: 980 }, { x: 520, y: 1180 },
];

// Twenty-four named ember relics: the vale's great collectible hunt.
// Eight are needed for the festival quest; all twenty-four is the
// completionist prize. Spots favour landmarks, islets and road bends.
export const RELICS = [
  ['Aurora Crown', 820, 210], ['Windmill Cog', 980, 760], ['Elder Heartwood', 520, 1080],
  ['Hollow Lantern', 430, 1620], ['Lighthouse Lens', 760, 2070], ['Harbor Anchor', 1180, 2240],
  ['Village Bell', 1500, 1260], ['Meadow Sigil', 1660, 900], ['Shrine Ember', 2050, 900],
  ['Observatory Star', 2380, 280], ['Crystal Heart', 2920, 540], ['Caravan Coin', 3120, 1190],
  ['Falls Prism', 2400, 1330], ['Ruins Tablet', 2520, 1960], ['Bridge Pearl', 1900, 1680],
  ['Lake Islet Gem', 1780, 1880], ['Deepwater Opal', 2050, 1980], ['River Amber', 2220, 900],
  ['Autumn Acorn', 1280, 580], ['Marsh Firefly Jar', 900, 2260], ['Desert Sun Disc', 3260, 1560],
  ['Snow Fox Charm', 620, 380], ['Forest Owl Totem', 640, 1420], ['Festival Crown', 1500, 1520],
];

export const COLORS = {
  ink: '#1d2433', paper: '#fff6df', gold: '#ffb84d', ember: '#ff7a45',
  skyDay: '#bfe8ff', grass: '#79c25f', forest: '#3f8f4f', sand: '#eed29a',
  snow: '#f4fbff', water: '#3fa7d6', deepWater: '#2376a8',
};
