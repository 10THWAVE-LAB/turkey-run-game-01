// The screenshot scenes behind ?shot=title|play|kitchen|escaped. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (jump what is coming, slide under branches, sidestep falling knives, hide in a
// haystack when the farmer is close, chase the nearest corn when that is safe), so the
// frame is what a short game really looks like and the same seed always gives the same
// frame. The kitchen scene jumps the run to the Kitchen stage first; the escaped scene
// jumps it near the Forest Gate and plays until the turkey gets through.

import { STEP } from './config.js';
import { EVENT_CAUGHT, EVENT_ESCAPED } from './world.js';
import { KIND_BRANCH, KIND_HAYSTACK } from './obstacles.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const PLAY_SECONDS = 22;
const KITCHEN_SECONDS = 10;
const LIMIT_SECONDS = 90;

/** The nearest active item ahead of the turkey, of any kind. */
function nearestAhead(state) {
  let found = null;
  for (const item of state.items) {
    if (!item.active) continue;
    if (item.x + item.width < state.turkey.x) continue;
    if (found === null || item.x < found.x) found = item;
  }
  return found;
}

/** The nearest thing that can hurt the turkey, ahead of it (a fence, bale, branch, pumpkin, oven or knife). */
function nearestThreat(state) {
  let found = null;
  for (const item of state.items) {
    if (!item.active) continue;
    if (item.kind === 'corn' || item.kind === 'feather' || item.kind === 'pie' || item.kind === 'haystack') continue;
    if (item.x + item.width < state.turkey.x) continue;
    if (found === null || item.x < found.x) found = item;
  }
  return found;
}

/** A falling knife whose blade would land on the turkey, or an aiming one about to. */
function threateningKnife(state) {
  const centre = state.turkey.x + 33;
  for (const item of state.items) {
    if (!item.active || item.kind !== 'knife') continue;
    if (item.state === 'fall') {
      if (item.x < centre + 40 && item.x + item.width > centre - 40) return item;
    } else {
      // An aiming knife keeps scrolling left while it hangs: where it will land.
      const landingX = item.x - state.speed * item.timer + item.width / 2;
      if (Math.abs(landingX - centre) < 80) return item;
    }
  }
  return null;
}

/**
 * One step of control for the autopilot: { direction, jump, slide, sprint }.
 * Threats always come first: it sidesteps knives, jumps fences, bales, pumpkins and
 * cold ovens, slides under branches, and only chases corn when nothing dangerous is
 * near — the nearest harmless thing must never hide a fence behind it. It hides in a
 * haystack when the farmer is nearly on top of it, and drifts back to the middle of
 * its lane when there is nothing to do.
 */
export function autopilotControl(state) {
  const turkey = state.turkey;
  const control = { direction: 0, jump: false, slide: false, sprint: false };
  const knife = threateningKnife(state);
  if (knife !== null) {
    const knifeCentre = knife.x + knife.width / 2;
    const turkeyCentre = turkey.x + turkey.width / 2;
    control.direction = knifeCentre > turkeyCentre ? -1 : 1;
    return control;
  }
  const threat = nearestThreat(state);
  if (threat !== null) {
    const gap = threat.x - (turkey.x + turkey.width);
    if (gap < 320) {
      // The window stays open until the whole item has passed the turkey: a branch
      // 64 wide takes a dozen frames to clear it, and standing up one frame early
      // is a hit. -140 covers the widest item plus the turkey's own width.
      if (threat.kind === KIND_BRANCH) {
        if (gap < 220 && gap > -140) control.slide = true;
        return control;
      }
      if (threat.kind === 'oven') {
        // Jump a cold oven; a jetting one is waited out — the flame blocks the arc.
        // The jump must start late enough that the oven has cleared before the
        // turkey comes down: the later the jump, the shorter the crossing, so the
        // window is computed from the oven's width and the run speed.
        const latest = 0.687 * state.speed - (threat.width + 54);
        if (threat.state !== 'jet' && gap < latest && gap > -140 && turkey.onGround) control.jump = true;
        return control;
      }
      // Same width-aware window for fences, bales and pumpkins: jump late, clear
      // the whole crossing while high, and land after the item has passed.
      const latest = 0.687 * state.speed - (threat.width + 54);
      if (gap < latest && gap > -140 && turkey.onGround) control.jump = true;
      return control;
    }
  }
  if (state.farmer.gap < 90) {
    for (const item of state.items) {
      if (item.active && item.kind === KIND_HAYSTACK && item.x < turkey.x + 120 && item.x + item.width > turkey.x - 40) {
        control.slide = true;
        return control;
      }
    }
  }
  const next = nearestAhead(state);
  if (next !== null && (next.kind === 'corn' || next.kind === 'feather' || next.kind === 'pie')) {
    const target = next.x + next.width / 2;
    const centre = turkey.x + turkey.width / 2;
    if (target > centre + 14) control.direction = 1;
    else if (target < centre - 14) control.direction = -1;
    const gap = next.x - (turkey.x + turkey.width);
    if (next.y < 612 - 120 && gap < 170 && gap > 0 && turkey.onGround) control.jump = true;
    return control;
  }
  // Nothing to do: drift back to the middle of the lane, where the next danger
  // arrives with the most warning.
  const centre = turkey.x + turkey.width / 2;
  if (centre > 320) control.direction = -1;
  else if (centre < 280) control.direction = 1;
  return control;
}

function playFor(world, seconds) {
  let events = 0;
  for (let index = 0; index < seconds / STEP; index += 1) {
    events = world.step(STEP, autopilotControl(world.state), false);
    if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Unknown names stage the title, like the starter's start scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    playFor(world, PLAY_SECONDS);
    const over = world.state.over !== null;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'kitchen') {
    world.seekTo(1100);
    playFor(world, KITCHEN_SECONDS);
    const over = world.state.over !== null;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'escaped') {
    world.seekTo(1420);
    playFor(world, LIMIT_SECONDS);
    if (world.state.over === 'escaped') return { screen: SCREEN_ESCAPED, best: world.state.score };
    if (world.state.over === 'caught') return { screen: SCREEN_OVER, best: world.state.score };
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
    world.step(STEP, { direction: 0, jump: false, slide: false, sprint: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
