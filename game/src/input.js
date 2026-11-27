// Keyboard, mouse and touch input for a runner. Held keys steer (left/right, slide, sprint);
// one-shot presses (jump, start, restart, pause, mute) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never counted twice.
// Clicking the canvas jumps; the two on-screen buttons (wired by main.js through the same
// object) slide and jump for mouse-only players.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const SLIDE = new Set(['ArrowDown', 'KeyS']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let left = false;
  let right = false;
  let slide = false;
  let sprint = false;
  let jumpQueued = false;
  let actions = 0;
  let buttonSlide = false;

  function pressJump() {
    jumpQueued = true;
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) pressJump();
    } else if (SLIDE.has(event.code)) slide = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SLIDE.has(event.code)) slide = false;
    else if (SPRINT.has(event.code)) sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    slide = false;
    sprint = false;
    buttonSlide = false;
  });
  // Clicking the canvas jumps (and confirms on the title and end screens, via main.js).
  target.addEventListener('pointerdown', (event) => {
    if (event.target === target) pressJump();
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    slideHeld() {
      return slide || buttonSlide;
    },
    sprintHeld() {
      return sprint;
    },
    /** True once for each jump press since the last call. */
    takeJump() {
      const taken = jumpQueued;
      jumpQueued = false;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The on-screen SLIDE button holds this while pressed. */
    setButtonSlide(held) {
      buttonSlide = held;
    },
    /** The on-screen JUMP button presses this. */
    pressButtonJump() {
      pressJump();
    },
    /** Confirm (start / restart) from a click on the canvas or a button. */
    confirm() {
      actions |= ACTION_CONFIRM;
    },
  };
}
