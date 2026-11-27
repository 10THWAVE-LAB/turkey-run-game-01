// Everything the turkey meets on the run: fences to jump, hay bales and pumpkins to clear,
// low branches to slide under, carving knives that drop from above, oven jets in the
// Kitchen, haystacks to hide in, and corn, golden feathers and pie to collect. The spawner
// picks kinds from the current stage's table, so the Farmyard teaches one danger at a time
// and the Kitchen throws them together. Items move with the scrolling world; a knife first
// hangs above its target with a shadow on the ground, then falls.

import { FIELD, POOL_SIZE } from './config.js';
import { stageSpawnTable } from './stages.js';

export const KIND_FENCE = 'fence';
export const KIND_BALE = 'bale';
export const KIND_BRANCH = 'branch';
export const KIND_KNIFE = 'knife';
export const KIND_OVEN = 'oven';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_HAYSTACK = 'haystack';
export const KIND_CORN = 'corn';
export const KIND_FEATHER = 'feather';
export const KIND_PIE = 'pie';

const GROUND_Y = FIELD.groundY;

/** The body of an obstacle on the ground: fences and bales are jumped, branches slid under. */
const GROUND_SHAPES = {
  [KIND_FENCE]: { width: 26, height: 64 },
  [KIND_BALE]: { width: 72, height: 62 },
  [KIND_BRANCH]: { width: 64, height: 24, y: GROUND_Y - 64 },
  [KIND_OVEN]: { width: 92, height: 56 },
  [KIND_PUMPKIN]: { width: 54, height: 50 },
  [KIND_HAYSTACK]: { width: 112, height: 98 },
  [KIND_CORN]: { width: 30, height: 30 },
  [KIND_FEATHER]: { width: 34, height: 30 },
  [KIND_PIE]: { width: 36, height: 26 },
};

function pickKind(table, random) {
  let total = 0;
  for (const kind of Object.keys(table)) total += table[kind];
  let roll = random() * total;
  for (const kind of Object.keys(table)) {
    roll -= table[kind];
    if (roll <= 0) return kind;
  }
  return KIND_FENCE;
}

export function createObstacles(random) {
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, vy: 0, phase: 0, timer: 0, passed: false, state: 'aim', spin: 0 });
  }
  let spawnTimer = 1.1;
  let treatTimer = 0.8;

  function reset() {
    for (const item of items) item.active = false;
    spawnTimer = 1.1;
    treatTimer = 0.8;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function place(item, kind, x) {
    const shape = GROUND_SHAPES[kind];
    item.active = true;
    item.kind = kind;
    item.width = shape.width;
    item.height = shape.height;
    item.x = x;
    item.y = shape.y !== undefined ? shape.y : GROUND_Y - shape.height;
    item.vy = 0;
    item.phase = random() * Math.PI * 2;
    item.timer = 0;
    item.passed = false;
    item.state = 'aim';
    item.spin = 0;
    return item;
  }

  function spawnObstacle(stageIndex, turkeyX) {
    const item = freeItem();
    if (item === null) return;
    const kind = pickKind(stageSpawnTable(stageIndex), random);
    if (kind === KIND_CORN || kind === KIND_FEATHER || kind === KIND_PIE) {
      spawnTreat(kind);
      return;
    }
    const x = FIELD.width + 40 + random() * 120;
    if (kind === KIND_KNIFE) {
      // A knife hangs above where the turkey is heading, then drops. It has no
      // ground shape, so it is placed directly instead of through place().
      item.active = true;
      item.kind = kind;
      item.width = 34;
      item.height = 96;
      item.x = Math.min(FIELD.width - 40, Math.max(200, turkeyX + 120 + random() * 160));
      item.y = 30;
      item.vy = 0;
      item.phase = random() * Math.PI * 2;
      item.timer = 0.55 + random() * 0.35;
      item.passed = false;
      item.state = 'aim';
      item.spin = 0;
      return;
    }
    place(item, kind, x);
    if (kind === KIND_OVEN) {
      item.timer = 0.4 + random() * 0.5;
    }
  }

  function spawnTreat(kind) {
    const item = freeItem();
    if (item === null) return;
    const x = FIELD.width + 40 + random() * 160;
    place(item, kind, x);
    // Corn sits on the ground or floats in the jump arc; feathers float high, pie on the ground.
    if (kind === KIND_CORN) item.y = random() < 0.5 ? GROUND_Y - 30 : GROUND_Y - 190 - random() * 60;
    else if (kind === KIND_FEATHER) item.y = GROUND_Y - 210 - random() * 50;
    else item.y = GROUND_Y - 26;
  }

  /** The box that can hurt or be collected this frame: an oven's is its flame while the jet is on. */
  function hitBox(item) {
    if (item.kind === KIND_OVEN && item.state === 'jet') {
      return { x: item.x + 6, y: GROUND_Y - 168, width: item.width - 12, height: 168 };
    }
    if (item.kind === KIND_KNIFE && item.state === 'fall') {
      return { x: item.x + 4, y: item.y, width: item.width - 8, height: item.height };
    }
    return { x: item.x, y: item.y, width: item.width, height: item.height };
  }

  /**
   * One fixed step: scroll everything left at the run speed, advance knives and oven jets,
   * and spawn the next danger or treat. `turkeyX` steers where knives aim.
   */
  function step(dt, speed, stageIndex, stageGap, turkeyX) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle(stageIndex, turkeyX);
      spawnTimer = stageGap * (0.75 + random() * 0.5);
    }
    treatTimer -= dt;
    if (treatTimer <= 0) {
      spawnTreat(random() < 0.72 ? KIND_CORN : random() < 0.7 ? KIND_FEATHER : KIND_PIE);
      treatTimer = 1.5 + random() * 1.1;
    }
    for (const item of items) {
      if (!item.active) continue;
      item.x -= speed * dt;
      if (item.kind === KIND_PUMPKIN) {
        item.x -= 60 * dt;
        item.spin += dt * 6;
      } else if (item.kind === KIND_KNIFE) {
        if (item.state === 'aim') {
          item.timer -= dt;
          item.x += Math.sin(item.phase + item.timer * 6) * 12 * dt;
          if (item.timer <= 0) {
            item.state = 'fall';
            item.vy = 900;
          }
        } else {
          item.y += item.vy * dt;
          if (item.y >= GROUND_Y - 20) {
            item.active = false;
          }
        }
      } else if (item.kind === KIND_OVEN) {
        item.timer -= dt;
        if (item.timer <= 0) {
          item.state = item.state === 'jet' ? 'cool' : 'jet';
          item.timer = item.state === 'jet' ? 0.7 : 0.9;
        }
      }
      if (item.x + item.width < -180) item.active = false;
    }
  }

  return { items, reset, step, hitBox };
}
