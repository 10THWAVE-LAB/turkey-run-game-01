// The four stages of the escape, in order: the Farmyard, the Cornfield, the Barn and the
// Kitchen, then the Forest Gate. Each stage sets the run speed, the sky and ground colours,
// what the scenery shows, and which dangers and treats the spawner may use. Difficulty
// grows with the stages: the turkey runs faster and the gaps between safe ground shrink.

export const STAGES = [
  {
    name: 'Farmyard',
    until: 350,
    speed: 340,
    skyTop: '#ffd9a0',
    skyBottom: '#f7b267',
    ground: '#9c6b3c',
    groundDark: '#7a4e28',
    scenery: 'farm',
    spawnGap: 1.15,
  },
  {
    name: 'Cornfield',
    until: 750,
    speed: 385,
    skyTop: '#ffe3a3',
    skyBottom: '#f0a35e',
    ground: '#a87c2f',
    groundDark: '#865f22',
    scenery: 'corn',
    spawnGap: 1.0,
  },
  {
    name: 'Barn',
    until: 1100,
    speed: 425,
    skyTop: '#e8b48a',
    skyBottom: '#c97e4e',
    ground: '#8a5a33',
    groundDark: '#6b4224',
    scenery: 'barn',
    spawnGap: 0.88,
  },
  {
    name: 'Kitchen',
    until: 1500,
    speed: 465,
    skyTop: '#f2c14e',
    skyBottom: '#d96f32',
    ground: '#7d4a2d',
    groundDark: '#5f3520',
    scenery: 'kitchen',
    spawnGap: 0.78,
  },
];

/** The stage the turkey is in at `distance` metres, and its index. */
export function stageFor(distance) {
  for (let index = 0; index < STAGES.length; index += 1) {
    if (distance < STAGES[index].until) return { stage: STAGES[index], index };
  }
  return { stage: STAGES[STAGES.length - 1], index: STAGES.length - 1 };
}

/**
 * Which obstacle kinds a stage may spawn, with weights. Early stages teach one danger at
 * a time; the Kitchen throws knives and oven jets together and hides the haystacks.
 */
export function stageSpawnTable(index) {
  const tables = [
    { fence: 5, bale: 3, branch: 2, pumpkin: 0, knife: 0, oven: 0, haystack: 2, corn: 6, feather: 1, pie: 0 },
    { fence: 4, bale: 3, branch: 3, pumpkin: 3, knife: 1, oven: 0, haystack: 2, corn: 6, feather: 1, pie: 1 },
    { fence: 4, bale: 3, branch: 3, pumpkin: 3, knife: 3, oven: 0, haystack: 3, corn: 6, feather: 1, pie: 1 },
    { fence: 3, bale: 2, branch: 3, pumpkin: 2, knife: 4, oven: 4, haystack: 1, corn: 5, feather: 2, pie: 1 },
  ];
  return tables[Math.min(index, tables.length - 1)];
}
