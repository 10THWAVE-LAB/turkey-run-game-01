// The turkey itself: where it is, how high it jumps, when it slides, and the little
// running animation the renderer reads. The turkey holds a fixed x on screen (the world
// scrolls past it) but can shuffle left and right a little to dodge falling knives.
// It never knows about obstacles or the farmer — the world asks it to move and to jump.

import { FIELD, TURKEY } from './config.js';

export function createTurkey() {
  const body = {
    x: TURKEY.x,
    y: FIELD.groundY - TURKEY.height,
    width: TURKEY.width,
    height: TURKEY.height,
    vy: 0,
    onGround: true,
    sliding: false,
    hiding: false,
    shield: false,
    invulnerable: 0,
    runPhase: 0,
    wasAirborne: false,
  };

  function reset() {
    body.x = TURKEY.x;
    body.y = FIELD.groundY - TURKEY.height;
    body.vy = 0;
    body.onGround = true;
    body.sliding = false;
    body.hiding = false;
    body.shield = false;
    body.invulnerable = 0;
    body.runPhase = 0;
    body.wasAirborne = false;
  }

  function heightNow() {
    return body.sliding ? TURKEY.slideHeight : TURKEY.height;
  }

  return {
    body,
    reset,
    /** The collision box the world tests, which shrinks while sliding. */
    box() {
      const height = heightNow();
      return { x: body.x + 6, y: body.y + (TURKEY.height - height), width: body.width - 12, height };
    },
    jump() {
      if (!body.onGround || body.hiding) return false;
      body.vy = -TURKEY.jumpVelocity;
      body.onGround = false;
      body.sliding = false;
      return true;
    },
    /**
     * One fixed step. `control` is { direction, slide, sprint, speed }: the run speed
     * drives the legs, direction shuffles the turkey sideways, slide crouches it.
     * Returns true on the frame it lands.
     */
    step(dt, control) {
      body.x = Math.min(
        TURKEY.maxX,
        Math.max(TURKEY.minX, body.x + control.direction * TURKEY.moveSpeed * dt),
      );
      body.runPhase += dt * (control.speed / 28) * (control.sprint ? 1.35 : 1);
      if (body.invulnerable > 0) body.invulnerable = Math.max(0, body.invulnerable - dt);
      let landed = false;
      if (!body.onGround) {
        body.vy += TURKEY.gravity * dt;
        body.y += body.vy * dt;
        if (body.y >= FIELD.groundY - TURKEY.height) {
          body.y = FIELD.groundY - TURKEY.height;
          body.vy = 0;
          body.onGround = true;
          landed = true;
        }
      }
      // Sliding is decided after the landing above, so a turkey that touches down
      // under a branch slides on the very frame it lands instead of standing into it.
      body.sliding = control.slide && body.onGround && !body.hiding;
      return landed;
    },
  };
}
