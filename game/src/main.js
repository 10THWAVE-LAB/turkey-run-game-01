// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, caught and escaped. The farmer is always
// behind the turkey, so the run ends two ways: caught, or through the Forest Gate.
//
// ?seed=N fixes the run's random pattern. ?shot=title|play|kitchen|escaped (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CAUGHT, EVENT_CORN, EVENT_ESCAPED, EVENT_FEATHER, EVENT_HIDE, EVENT_HIT, EVENT_LAND, EVENT_STAGE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSoundBoard } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const jumpButton = document.getElementById('btn-jump');
const slideButton = document.getElementById('btn-slide');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSoundBoard();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sound.unlock();
    sound.gobble();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. 3 lives. Outrun the farmer to the Forest Gate.');
  }

  function endGame(kind) {
    screen = kind === 'escaped' ? SCREEN_ESCAPED : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (kind === 'escaped') {
      sound.escaped();
      announce(`Escaped! Score ${world.state.score}. Best ${best}.`);
    } else {
      sound.caught();
      announce(`Caught. Score ${world.state.score}. Best ${best}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_ESCAPED)) {
      startGame();
      return;
    }
    // A jump press (Space, Up, a click) also starts from the title and end screens.
    if ((screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_ESCAPED) && input.takeJump()) {
      startGame();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { direction: 0, jump: false, slide: false, sprint: false }, true);
      return;
    }
    const control = {
      direction: input.direction(),
      jump: input.takeJump(),
      slide: input.slideHeld(),
      sprint: input.sprintHeld(),
    };
    const events = world.step(STEP, control, false);
    if (events & EVENT_CORN) sound.corn();
    if (events & EVENT_FEATHER) sound.feather();
    if (events & EVENT_LAND) sound.land();
    if (events & EVENT_HIT) {
      sound.hit();
      announce(world.state.lives === 1 ? 'Hit. 1 life left. The farmer is closing in.' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_HIDE) announce('Hidden in the haystack. The farmer is searching.');
    if (events & EVENT_STAGE) {
      sound.stage();
      announce(`Now entering the ${world.state.stageName}.`);
    }
    if (events & EVENT_ESCAPED) endGame('escaped');
    else if (events & EVENT_CAUGHT) endGame('caught');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // The on-screen buttons, for mouse and touch players.
  if (jumpButton) {
    jumpButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_ESCAPED) startGame();
      else input.pressButtonJump();
    });
  }
  if (slideButton) {
    slideButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      input.setButtonSlide(true);
    });
    slideButton.addEventListener('pointerup', () => input.setButtonSlide(false));
    slideButton.addEventListener('pointerleave', () => input.setButtonSlide(false));
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch up unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for local play-testing only: the test driver drives the same world.
  window.__game = { world, screen: () => screen, start: startGame };
  announce('Gobble Dash. Press Space or click to start the escape.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
