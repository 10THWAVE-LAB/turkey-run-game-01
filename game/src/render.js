// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is flat canvas art drawn from the game's own code — a running turkey
// with a fanned tail, a farmer with a net closing in, fences, hay bales, falling carving
// knives, oven jets and the four stages from farmyard to kitchen — plus the HUD (score,
// distance, stage, lives, corn and the farmer gap) and the title, pause and end panels.
// Text that holds a number is rebuilt only when the number changes.

import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { STAGES } from './stages.js';
import {
  KIND_BALE,
  KIND_BRANCH,
  KIND_CORN,
  KIND_FEATHER,
  KIND_FENCE,
  KIND_HAYSTACK,
  KIND_KNIFE,
  KIND_OVEN,
  KIND_PIE,
  KIND_PUMPKIN,
} from './obstacles.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };
const HEART_SIZE = 20;
const HEART_GAP = 8;

function cachedLabel(prefix, suffix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next + (suffix || '');
    }
    return text;
  };
}

/** The farmer gap as a 0..1 bar: 1 is as far behind as he ever drifts, 0 is caught. */
function gapRatioFor(state) {
  return Math.max(0, Math.min(1, state.farmer.gap / 430));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const distanceLabel = cachedLabel('', ' m');
  const cornLabel = cachedLabel('Corn ', '');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function textPlain(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** The turkey: a plump brown body, a fan of autumn tail feathers, a red wattle, and legs that run. */
  function drawTurkey(turkey, state) {
    const body = turkey;
    if (body.hiding) return;
    const cx = body.x + body.width / 2;
    const base = body.y + body.height;
    const sliding = body.sliding;
    const squash = sliding ? 0.62 : 1;
    // Tail fan, fanned out behind (to the left: the turkey runs right).
    const tailColours = ['#b5541e', '#d2691e', '#e8a33c', '#c97e4e', '#8a5230'];
    for (let index = 0; index < tailColours.length; index += 1) {
      const angle = Math.PI + (index - 2) * 0.32;
      const tx = cx - 18 + Math.cos(angle) * 30;
      const ty = base - 34 * squash - Math.sin(angle) * 26;
      context.fillStyle = tailColours[index];
      context.beginPath();
      context.ellipse(tx, ty, 12, 26 * squash, angle - Math.PI / 2, 0, Math.PI * 2);
      context.fill();
    }
    // Body.
    context.fillStyle = '#8a5230';
    context.beginPath();
    context.ellipse(cx, base - 24 * squash, 34, 26 * squash, 0, 0, Math.PI * 2);
    context.fill();
    // Wing.
    context.fillStyle = '#6b3d22';
    context.beginPath();
    context.ellipse(cx - 4, base - 24 * squash, 18, 12 * squash, -0.4, 0, Math.PI * 2);
    context.fill();
    // Head and beak, at the front.
    const headX = cx + 26;
    const headY = base - 52 * squash;
    context.fillStyle = '#c9d2e3';
    context.beginPath();
    context.arc(headX, headY, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f2a541';
    context.beginPath();
    context.moveTo(headX + 10, headY - 2);
    context.lineTo(headX + 24, headY + 3);
    context.lineTo(headX + 10, headY + 7);
    context.closePath();
    context.fill();
    context.fillStyle = '#1d1d1d';
    context.beginPath();
    context.arc(headX + 4, headY - 4, 2.5, 0, Math.PI * 2);
    context.fill();
    // Wattle and snood.
    context.fillStyle = '#e5534b';
    context.beginPath();
    context.ellipse(headX + 8, headY + 12, 5, 8, 0.2, 0, Math.PI * 2);
    context.fill();
    // Legs: two strokes alternating with the run phase, or tucked while sliding.
    context.strokeStyle = '#f2a541';
    context.lineWidth = 4;
    context.lineCap = 'round';
    if (!sliding && body.onGround) {
      const swing = Math.sin(body.runPhase * 6) * 10;
      context.beginPath();
      context.moveTo(cx - 8, base - 6);
      context.lineTo(cx - 8 + swing, base + 8);
      context.moveTo(cx + 8, base - 6);
      context.lineTo(cx + 8 - swing, base + 8);
      context.stroke();
    } else if (body.onGround) {
      context.beginPath();
      context.moveTo(cx - 10, base - 4);
      context.lineTo(cx - 22, base + 6);
      context.moveTo(cx + 10, base - 4);
      context.lineTo(cx + 22, base + 6);
      context.stroke();
    }
    // A golden ring while a feather's shield holds.
    if (body.shield) {
      context.strokeStyle = '#ffd166';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(cx, base - 26, 46, 0, Math.PI * 2);
      context.stroke();
    }
  }

  /** The farmer, chasing from behind with a net: overalls, a straw hat, and a temper. */
  function drawFarmer(farmer, turkeyX, state) {
    const x = turkeyX - farmer.gap - farmer.width;
    const base = FIELD.groundY;
    if (x + farmer.width < -40) return;
    const cx = x + farmer.width / 2;
    const bob = Math.sin(state.elapsed * 14) * 3;
    // Legs pumping.
    context.strokeStyle = '#2b3a67';
    context.lineWidth = 7;
    context.lineCap = 'round';
    const swing = Math.sin(state.elapsed * 14) * 12;
    context.beginPath();
    context.moveTo(cx - 8, base - 44 + bob);
    context.lineTo(cx - 8 + swing, base);
    context.moveTo(cx + 8, base - 44 + bob);
    context.lineTo(cx + 8 - swing, base);
    context.stroke();
    // Overalls and shirt.
    context.fillStyle = '#2b3a67';
    context.fillRect(cx - 18, base - 78 + bob, 36, 36);
    context.fillStyle = '#c94f43';
    context.fillRect(cx - 18, base - 96 + bob, 36, 22);
    // Head, nose and moustache.
    context.fillStyle = '#e8b98a';
    context.beginPath();
    context.arc(cx, base - 104 + bob, 14, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7a4a26';
    context.fillRect(cx - 10, base - 100 + bob, 20, 5);
    // Straw hat.
    context.fillStyle = '#e8c33c';
    context.beginPath();
    context.ellipse(cx, base - 114 + bob, 24, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(cx - 12, base - 126 + bob, 24, 12);
    // The net, held out in front.
    context.strokeStyle = '#8a6d3b';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(cx + 16, base - 84 + bob);
    context.lineTo(cx + 44, base - 96 + bob);
    context.stroke();
    context.strokeStyle = '#d8d8d8';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx + 50, base - 100 + bob, 14, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(cx + 38, base - 100 + bob);
    context.lineTo(cx + 62, base - 100 + bob);
    context.moveTo(cx + 50, base - 112 + bob);
    context.lineTo(cx + 50, base - 88 + bob);
    context.stroke();
    // A shout mark when he is close, a question when he is searching a haystack.
    if (farmer.mode === 'search') text('?', cx, base - 140 + bob, 34, '#fff7e8', 'center');
    else if (farmer.gap < 110) text('!', cx + 30, base - 140 + bob, 34, '#ff5a4e', 'center');
  }

  function drawKnife(item) {
    // A shadow on the ground telegraphs where it will land while it hangs.
    if (item.state === 'aim') {
      context.fillStyle = '#00000044';
      context.beginPath();
      context.ellipse(item.x + item.width / 2, FIELD.groundY + 6, 26, 7, 0, 0, Math.PI * 2);
      context.fill();
    }
    const handle = item.height * 0.28;
    context.fillStyle = '#7a4a26';
    context.fillRect(item.x + item.width * 0.38, item.y, item.width * 0.24, handle);
    context.fillStyle = '#dfe5ee';
    context.beginPath();
    context.moveTo(item.x, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.closePath();
    context.fill();
    context.fillStyle = '#ffffff88';
    context.fillRect(item.x + item.width * 0.3, item.y + handle + 6, 3, item.height * 0.4);
  }

  function drawItem(item, state) {
    const x = item.x;
    const y = item.y;
    if (item.kind === KIND_FENCE) {
      context.fillStyle = '#6b4224';
      context.fillRect(x, y, 6, item.height);
      context.fillRect(x + item.width - 6, y, 6, item.height);
      context.fillRect(x - 4, y + 12, item.width + 8, 7);
      context.fillRect(x - 4, y + 34, item.width + 8, 7);
      return;
    }
    if (item.kind === KIND_BALE) {
      context.fillStyle = '#e8b93c';
      context.beginPath();
      context.arc(x + item.width / 2, y + item.height / 2, item.width / 2, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#b8892a';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x + item.width / 2, y + item.height / 2, item.width / 3, 0, Math.PI * 2);
      context.stroke();
      return;
    }
    if (item.kind === KIND_BRANCH) {
      context.fillStyle = '#5a3a22';
      context.fillRect(x - 6, y + 8, item.width + 12, 8);
      context.fillStyle = '#4e7a2e';
      for (let leaf = 0; leaf < 4; leaf += 1) {
        context.beginPath();
        context.ellipse(x + 8 + leaf * 16, y + 4, 10, 6, -0.4, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    if (item.kind === KIND_KNIFE) {
      drawKnife(item);
      return;
    }
    if (item.kind === KIND_OVEN) {
      context.fillStyle = '#5a5f6b';
      context.fillRect(x, y, item.width, item.height);
      context.fillStyle = '#2f333d';
      context.fillRect(x + 10, y + 10, item.width - 20, item.height - 18);
      context.fillStyle = item.state === 'jet' ? '#ff9a3c' : '#3a3f4a';
      context.beginPath();
      context.arc(x + 18, y + 8, 4, 0, Math.PI * 2);
      context.arc(x + 34, y + 8, 4, 0, Math.PI * 2);
      context.fill();
      if (item.state === 'jet') {
        const flicker = Math.sin(state.elapsed * 31 + item.phase) * 8;
        context.fillStyle = '#ff7a1a';
        context.beginPath();
        context.moveTo(x + 8, y);
        context.lineTo(x + item.width / 2 + flicker, y - 150);
        context.lineTo(x + item.width - 8, y);
        context.closePath();
        context.fill();
        context.fillStyle = '#ffd166';
        context.beginPath();
        context.moveTo(x + 22, y);
        context.lineTo(x + item.width / 2 - flicker, y - 96);
        context.lineTo(x + item.width - 22, y);
        context.closePath();
        context.fill();
      }
      return;
    }
    if (item.kind === KIND_PUMPKIN) {
      context.save();
      context.translate(x + item.width / 2, y + item.height / 2);
      context.rotate(item.spin * 0.15);
      context.fillStyle = '#e8722a';
      context.beginPath();
      context.ellipse(0, 0, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#b8541a';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(0, 0, item.width / 4, item.height / 2, 0, 0, Math.PI * 2);
      context.stroke();
      context.restore();
      context.fillStyle = '#4e7a2e';
      context.fillRect(x + item.width / 2 - 3, y - 8, 6, 10);
      return;
    }
    if (item.kind === KIND_HAYSTACK) {
      context.fillStyle = '#e8c33c';
      context.beginPath();
      context.moveTo(x, y + item.height);
      context.quadraticCurveTo(x + item.width / 2, y - 26, x + item.width, y + item.height);
      context.closePath();
      context.fill();
      context.strokeStyle = '#b8892a';
      context.lineWidth = 3;
      for (let stroke = 0; stroke < 4; stroke += 1) {
        const sx = x + 16 + stroke * 22;
        context.beginPath();
        context.moveTo(sx, y + item.height - 8);
        context.lineTo(sx + 8, y + 34 + stroke * 6);
        context.stroke();
      }
      return;
    }
    if (item.kind === KIND_CORN) {
      context.fillStyle = '#f2c94c';
      context.beginPath();
      context.ellipse(x + item.width / 2, y + item.height / 2, 11, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#4e7a2e';
      context.beginPath();
      context.moveTo(x + 4, y + item.height - 6);
      context.lineTo(x + item.width / 2, y + item.height + 6);
      context.lineTo(x + item.width - 4, y + item.height - 6);
      context.closePath();
      context.fill();
      return;
    }
    if (item.kind === KIND_FEATHER) {
      context.fillStyle = '#ffd166';
      context.beginPath();
      context.ellipse(x + item.width / 2, y + item.height / 2, 9, 15, 0.5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#b8892a';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x + item.width / 2, y + item.height / 2 - 14);
      context.lineTo(x + item.width / 2, y + item.height / 2 + 16);
      context.stroke();
      return;
    }
    if (item.kind === KIND_PIE) {
      context.fillStyle = '#d98a2b';
      context.beginPath();
      context.moveTo(x, y + item.height);
      context.lineTo(x + item.width, y + item.height);
      context.lineTo(x + item.width / 2, y);
      context.closePath();
      context.fill();
      context.fillStyle = '#f7e8c9';
      context.beginPath();
      context.ellipse(x + item.width / 2, y + item.height - 6, 12, 5, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** Parallax scenery behind the run, by stage: fences, corn rows, barn walls, kitchen tiles. */
  function drawScenery(stage, scroll) {
    const width = FIELD.width;
    const groundY = FIELD.groundY;
    if (stage.scenery === 'farm') {
      // A red barn and a fence line in the distance.
      context.fillStyle = '#a83c2a';
      context.fillRect(880 - (scroll * 0.3 % 1280), 380, 220, 232);
      context.fillStyle = '#7e2a1d';
      context.beginPath();
      context.moveTo(860 - (scroll * 0.3 % 1280), 380);
      context.lineTo(990 - (scroll * 0.3 % 1280), 300);
      context.lineTo(1120 - (scroll * 0.3 % 1280), 380);
      context.closePath();
      context.fill();
      context.fillStyle = '#6b4224';
      for (let post = 0; post < 14; post += 1) {
        const px = ((post * 110 - scroll * 0.6) % (width + 120) + width + 120) % (width + 120) - 60;
        context.fillRect(px, groundY - 46, 8, 46);
      }
      context.fillRect(0, groundY - 34, width, 6);
    } else if (stage.scenery === 'corn') {
      context.fillStyle = '#4e7a2e';
      for (let stalk = 0; stalk < 18; stalk += 1) {
        const px = ((stalk * 84 - scroll * 0.5) % (width + 100) + width + 100) % (width + 100) - 50;
        context.fillRect(px, groundY - 150, 7, 150);
        context.beginPath();
        context.ellipse(px + 16, groundY - 110, 16, 7, -0.5, 0, Math.PI * 2);
        context.ellipse(px - 12, groundY - 80, 14, 6, 0.5, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#f2c94c';
        context.beginPath();
        context.ellipse(px + 4, groundY - 60, 7, 13, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#4e7a2e';
      }
    } else if (stage.scenery === 'barn') {
      context.fillStyle = '#8a5a33';
      context.fillRect(0, 220, width, groundY - 220);
      context.strokeStyle = '#6b4224';
      context.lineWidth = 5;
      for (let plank = 0; plank < 9; plank += 1) {
        const py = 240 + plank * 46;
        context.beginPath();
        context.moveTo(0, py);
        context.lineTo(width, py);
        context.stroke();
      }
      context.fillStyle = '#f7e8c9';
      context.beginPath();
      context.arc(1080, 300, 46, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#2b2b2b';
      context.beginPath();
      context.arc(1080, 300, 34, 0, Math.PI * 2);
      context.fill();
    } else {
      // Kitchen: checkered tiles, a window with the farm outside, and a table line.
      context.fillStyle = '#e8ddc9';
      for (let row = 0; row < 6; row += 1) {
        for (let col = 0; col < 16; col += 1) {
          if ((row + col) % 2 === 0) {
            context.fillStyle = '#d8cbb2';
            context.fillRect(col * 80, 200 + row * 68, 80, 68);
            context.fillStyle = '#e8ddc9';
          }
        }
      }
      context.fillStyle = '#7fb3d5';
      context.fillRect(90, 240, 190, 150);
      context.fillStyle = '#ffd166';
      context.beginPath();
      context.arc(240, 290, 26, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#8a5a33';
      context.lineWidth = 8;
      context.strokeRect(90, 240, 190, 150);
      context.beginPath();
      context.moveTo(185, 240);
      context.lineTo(185, 390);
      context.moveTo(90, 315);
      context.lineTo(280, 315);
      context.stroke();
      context.fillStyle = '#6b4224';
      context.fillRect(0, groundY - 58, width, 58);
    }
  }

  function drawField(state) {
    const stage = STAGES[state.stageIndex];
    const scroll = state.distance / 0.055;
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, stage.skyTop);
    sky.addColorStop(1, stage.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // The sun, high and warm over the farm.
    context.fillStyle = '#fff3c9';
    context.beginPath();
    context.arc(1120, 96, 42, 0, Math.PI * 2);
    context.fill();
    // A few drifting clouds.
    context.fillStyle = '#ffffff99';
    for (let cloud = 0; cloud < 3; cloud += 1) {
      const cx = ((cloud * 520 + 140 - scroll * 0.12) % 1500 + 1500) % 1500 - 110;
      context.beginPath();
      context.ellipse(cx, 84 + cloud * 42, 62, 18, 0, 0, Math.PI * 2);
      context.ellipse(cx + 40, 92 + cloud * 42, 44, 14, 0, 0, Math.PI * 2);
      context.fill();
    }
    drawScenery(stage, scroll);
    // The ground, with scrolling tufts and the Forest Gate marker near the end.
    context.fillStyle = stage.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = stage.groundDark;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    context.fillStyle = stage.groundDark;
    for (let tuft = 0; tuft < 16; tuft += 1) {
      const tx = ((tuft * 92 - scroll) % (FIELD.width + 100) + FIELD.width + 100) % (FIELD.width + 100) - 50;
      context.fillRect(tx, FIELD.groundY + 26, 14, 5);
      context.fillRect(tx + 4, FIELD.groundY + 44, 10, 5);
    }
    if (state.distance > 1420) {
      const gateX = FIELD.width - (state.distance - 1420) * 18;
      context.fillStyle = '#4e7a2e';
      context.fillRect(gateX, FIELD.groundY - 190, 14, 190);
      context.fillRect(gateX + 150, FIELD.groundY - 190, 14, 190);
      context.fillRect(gateX - 10, FIELD.groundY - 196, 194, 16);
      text('FOREST GATE', gateX + 82, FIELD.groundY - 206, 22, '#2e5a1e', 'center');
    }

    const farmer = state.farmer;
    drawFarmer(farmer, state.turkey.x, state);
    for (const item of state.items) {
      if (item.active) drawItem(item, state);
    }
    const turkey = state.turkey;
    if (turkey.invulnerable === 0 || Math.floor(turkey.invulnerable * 10) % 2 === 1) drawTurkey(turkey, state);
    // The haystack the turkey hides in is drawn over it.
    if (state.hiding) {
      for (const item of state.items) {
        if (item.active && item.kind === KIND_HAYSTACK) drawItem(item, state);
      }
    }
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.hudBar;
    context.fillRect(0, 0, FIELD.width, 64);
    text(scoreLabel(state.score), 24, 42, 28, PALETTE.text, 'left');
    text(distanceLabel(Math.floor(state.distance)), FIELD.width / 2 - 130, 42, 28, PALETTE.text, 'left');
    text(state.stageName, FIELD.width / 2 + 40, 42, 28, PALETTE.corn, 'left');
    text(cornLabel(state.corn), FIELD.width - 250, 42, 28, PALETTE.corn, 'left');
    const firstHeart = FIELD.width - 24 - LIVES * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    for (let life = 0; life < LIVES; life += 1) {
      context.fillStyle = life < state.lives ? PALETTE.heart : PALETTE.heartEmpty;
      context.beginPath();
      const hx = firstHeart + life * (HEART_SIZE + HEART_GAP) + HEART_SIZE / 2;
      const hy = 32;
      context.arc(hx - 5, hy - 3, 6, 0, Math.PI * 2);
      context.arc(hx + 5, hy - 3, 6, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(hx - 10, hy - 1);
      context.lineTo(hx + 10, hy - 1);
      context.lineTo(hx, hy + 11);
      context.closePath();
      context.fill();
    }
    // The farmer gap, centred along the bottom (clear of the SLIDE / JUMP pads in the
    // corners): a bar that shrinks as he closes in, with a word on how close he is.
    const barWidth = 260;
    const barX = (FIELD.width - (76 + barWidth)) / 2;
    const barY = FIELD.height - 34;
    context.fillStyle = '#00000088';
    context.fillRect(barX - 10, barY - 30, 76 + barWidth + 20, 52);
    context.fillStyle = '#fff7e8';
    context.font = `bold 15px ${FONT}`;
    context.textAlign = 'left';
    context.fillText(state.farmer.mode === 'search' ? 'Searching the haystack…' : gapRatioFor(state) <= 0.2 ? "HE'S RIGHT BEHIND YOU!" : 'How far behind is he?', barX, barY - 12);
    text('FARMER', barX, barY + 12, 16, PALETTE.text, 'left');
    const gapRatio = gapRatioFor(state);
    context.fillStyle = gapRatio > 0.45 ? '#7ac74f' : gapRatio > 0.2 ? '#f2c94c' : '#ff5a4e';
    context.fillRect(barX + 76, barY, barWidth * gapRatio, 14);
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = '#00000055';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      textPlain(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming — and you are the dinner.',
    'Outrun the farmer from the Farmyard to the Kitchen',
    'and slip through the Forest Gate. Jump fences, slide',
    'under branches, dodge the carving knives, and never',
    'let the oven catch you. Hide in a haystack when he',
    'gets too close — but mind the gap behind you.',
    '',
    'Move: ← → or A D · Jump: Space / ↑ / W · Slide: ↓ / S',
    'Sprint: Shift · Pause: P · Mute: M · Click also jumps',
    '',
  ];
  const PAUSED_LINES = ['The farmer is catching his breath too.'];
  const CAUGHT_LINES = ['', '', ''];
  const ESCAPED_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[9] = bestLabel(best);
      drawPanel('GOBBLE DASH', TITLE_LINES, 'Press Space or click to start the escape');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to keep running');
    else if (screen === SCREEN_OVER) {
      CAUGHT_LINES[0] = finalLabel(state.score);
      CAUGHT_LINES[1] = bestLabel(best);
      CAUGHT_LINES[2] = state.lives === 0 ? 'Three strikes — the farmer finally got his turkey.' : 'The farmer caught up. Dinner is served.';
      drawPanel('CAUGHT!', CAUGHT_LINES, 'Press Space or click to run again');
    } else if (screen === SCREEN_ESCAPED) {
      ESCAPED_LINES[0] = finalLabel(state.score);
      ESCAPED_LINES[1] = bestLabel(best);
      ESCAPED_LINES[2] = 'Free at last — 1500 metres from farmyard to forest!';
      drawPanel('ESCAPED!', ESCAPED_LINES, 'Press Space or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
