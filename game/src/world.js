// The game's rules and state, with no drawing and no browser in it: the turkey, the farmer,
// the obstacles, the distance and score, the stages, lives and the two endings. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.

import { ESCAPE_DISTANCE, FIELD, LIVES, METRES_PER_PIXEL, SCORE, STEP } from './config.js';
import { createTurkey } from './turkey.js';
import { createFarmer } from './farmer.js';
import {
  KIND_CORN,
  KIND_FEATHER,
  KIND_HAYSTACK,
  KIND_KNIFE,
  KIND_OVEN,
  KIND_PIE,
  createObstacles,
} from './obstacles.js';
import { stageFor } from './stages.js';

export const EVENT_CORN = 1;
export const EVENT_FEATHER = 2;
export const EVENT_HIT = 4;
export const EVENT_CAUGHT = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_STAGE = 32;
export const EVENT_HIDE = 64;
export const EVENT_LAND = 128;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const turkey = createTurkey();
  const farmer = createFarmer();
  const obstacles = createObstacles(random);
  const state = {
    turkey: turkey.body,
    farmer: farmer.body,
    items: obstacles.items,
    score: 0,
    corn: 0,
    feathers: 0,
    lives: LIVES,
    distance: 0,
    stageIndex: 0,
    stageName: 'Farmyard',
    speed: 340,
    elapsed: 0,
    over: null,
    hiding: false,
    /** Bonuses (dodges, stage clears, the escape) kept apart from the distance score. */
    bonus: 0,
  };

  function reset() {
    turkey.reset();
    farmer.reset();
    obstacles.reset();
    state.score = 0;
    state.corn = 0;
    state.feathers = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.stageIndex = 0;
    state.stageName = 'Farmyard';
    state.speed = 340;
    state.elapsed = 0;
    state.over = null;
    state.hiding = false;
    state.bonus = 0;
  }

  /** Jump the run to a distance (used by the screenshot scenes): real rules from there on. */
  function seekTo(distance) {
    reset();
    state.distance = distance;
    const found = stageFor(distance);
    state.stageIndex = found.index;
    state.stageName = found.stage.name;
    state.speed = found.stage.speed;
  }

  function speedNow(sprinting) {
    const found = stageFor(state.distance);
    return found.stage.speed * (sprinting ? 1.35 : 1);
  }

  /**
   * One fixed step. `control` is { direction, jump, slide, sprint }. With `harmless` set
   * (the title screen's backdrop) things scroll past but nothing touches the turkey and
   * nothing scores. Returns the EVENT_* flags for this step.
   */
  function step(dt, control, harmless) {
    if (state.over !== null) return 0;
    let events = 0;
    state.elapsed += dt;
    const sprinting = control.sprint && !state.hiding;
    state.speed = speedNow(sprinting);
    const found = stageFor(state.distance);
    if (found.index !== state.stageIndex) {
      state.stageIndex = found.index;
      state.stageName = found.stage.name;
      if (!harmless) {
        state.bonus += SCORE.stageBonus;
        events |= EVENT_STAGE;
      }
    }

    // Hiding: the turkey can only duck into a haystack it overlaps while sliding.
    let inHaystack = false;
    if (control.slide && turkey.body.onGround) {
      for (const item of obstacles.items) {
        if (item.active && item.kind === KIND_HAYSTACK && overlaps(turkey.box(), item)) {
          inHaystack = true;
          break;
        }
      }
    }
    if (inHaystack && !state.hiding) events |= EVENT_HIDE;
    state.hiding = inHaystack;
    turkey.body.hiding = inHaystack;

    const landed = turkey.step(dt, {
      direction: state.hiding ? 0 : control.direction,
      slide: control.slide,
      sprint: sprinting,
      speed: state.speed,
    });
    // A jump pressed on the frame the turkey lands counts: the jump is applied after
    // the step above has settled the landing, so a press between two obstacles is
    // never eaten by the landing frame.
    if (control.jump) turkey.jump();
    if (landed) events |= EVENT_LAND;

    if (!state.hiding) state.distance += state.speed * dt * METRES_PER_PIXEL;
    if (!harmless) {
      state.score = Math.floor(state.distance) + state.corn * SCORE.corn + state.feathers * SCORE.feather + state.bonus;
    }

    obstacles.step(dt, state.speed, state.stageIndex, found.stage.spawnGap, turkey.body.x);

    if (!harmless) {
      const box = turkey.box();
      for (const item of obstacles.items) {
        if (!item.active) continue;
        const itemBox = obstacles.hitBox(item);
        if (item.kind === KIND_CORN || item.kind === KIND_FEATHER || item.kind === KIND_PIE) {
          if (overlaps(box, itemBox)) {
            item.active = false;
            if (item.kind === KIND_CORN) {
              state.corn += 1;
              events |= EVENT_CORN;
            } else if (item.kind === KIND_FEATHER) {
              state.feathers += 1;
              turkey.body.shield = true;
              events |= EVENT_FEATHER;
            } else {
              state.lives = Math.min(LIVES, state.lives + 1);
              events |= EVENT_CORN;
            }
          }
          continue;
        }
        if (item.kind === KIND_HAYSTACK) continue;
        if (item.kind === KIND_KNIFE && item.state !== 'fall') continue;
        if (item.kind === KIND_OVEN && item.state !== 'jet') {
          // A cold oven is still a solid stove: jumping over it is the way past.
          if (overlaps(box, itemBox)) {
            item.passed = true;
            if (turkey.body.invulnerable === 0) {
              events |= hitTurkey();
              if (state.over !== null) break;
            }
          }
          continue;
        }
        if (!overlaps(box, itemBox)) {
          if (!item.passed && item.x + item.width < turkey.body.x) {
            item.passed = true;
            state.bonus += SCORE.dodge;
          }
          continue;
        }
        if (turkey.body.invulnerable > 0) continue;
        events |= hitTurkey();
        if (state.over !== null) break;
      }
    }

    if (farmer.step(dt, { hiding: state.hiding, sprinting, running: !harmless })) {
      state.over = 'caught';
      events |= EVENT_CAUGHT;
    }
    if (state.distance >= ESCAPE_DISTANCE) {
      state.over = 'escaped';
      state.bonus += SCORE.escapeBonus;
      state.score = Math.floor(state.distance) + state.corn * SCORE.corn + state.feathers * SCORE.feather + state.bonus;
      events |= EVENT_ESCAPED;
    }
    return events;

    function hitTurkey() {
      if (turkey.body.shield) {
        turkey.body.shield = false;
        turkey.body.invulnerable = 1.6;
        farmer.stumble();
        return EVENT_HIT;
      }
      turkey.body.invulnerable = 1.6;
      state.lives -= 1;
      farmer.stumble();
      if (state.lives <= 0) {
        state.over = 'caught';
        return EVENT_HIT | EVENT_CAUGHT;
      }
      return EVENT_HIT;
    }
  }

  reset();
  return { state, reset, step, seekTo, turkey, farmer, obstacles };
}

// Re-exported so the test script can drive the same step size the loop uses.
export { STEP, FIELD };
