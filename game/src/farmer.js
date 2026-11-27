// The farmer: the chase that makes the run tense. He starts a few steps behind the turkey
// and the gap between them is the run's real health bar. Running clean lets the turkey pull
// away; every stumble lets the farmer close in; sprinting is faster but costs ground to him.
// When the turkey hides in a haystack the farmer stops at it and searches, then loses the
// trail and falls back — if he searches the wrong stack. When the gap closes to nothing,
// the turkey is caught.

import { FARMER, TURKEY } from './config.js';

export const FARMER_CHASE = 'chase';
export const FARMER_SEARCH = 'search';

export function createFarmer() {
  const body = { gap: FARMER.startGap, mode: FARMER_CHASE, searchTimer: 0, width: 62, height: 96 };

  function reset() {
    body.gap = FARMER.startGap;
    body.mode = FARMER_CHASE;
    body.searchTimer = 0;
  }

  return {
    body,
    reset,
    /** The farmer's screen x, from the gap behind the turkey's x. */
    x(turkeyX) {
      return turkeyX - body.gap - body.width;
    },
    /** A stumble: the farmer lunges that much closer at once. */
    stumble() {
      if (body.mode === FARMER_SEARCH) return;
      body.gap = Math.max(0, body.gap - FARMER.closeInOnHit);
    },
    /**
     * One fixed step. `situation` is { hiding, sprinting, running }: hiding freezes the
     * chase while the farmer searches, sprinting costs gap, clean running wins it back.
     * Returns true when the farmer catches the turkey this step.
     */
    step(dt, situation) {
      if (body.mode === FARMER_SEARCH) {
        body.searchTimer -= dt;
        if (body.searchTimer <= 0) {
          body.mode = FARMER_CHASE;
          body.gap = Math.min(FARMER.maxGap, body.gap + FARMER.searchBonus);
        }
        return false;
      }
      if (situation.hiding) {
        body.mode = FARMER_SEARCH;
        body.searchTimer = FARMER.searchSeconds;
        return false;
      }
      // A stumble that closed the gap to nothing catches the turkey at once:
      // the drift back below must never rescue a gap that already hit zero.
      if (body.gap <= 0) return true;
      if (situation.sprinting) body.gap -= FARMER.sprintCost * dt;
      else if (situation.running) body.gap = Math.min(FARMER.maxGap, body.gap + FARMER.driftBack * dt);
      return body.gap <= 0;
    },
  };
}
