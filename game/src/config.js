// Gobble Dash — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The turkey runs left to right through four stages (Farmyard, Cornfield,
// Barn, Kitchen) and escapes at the Forest Gate, 1500 metres out.

export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How far, in metres, the turkey must run to reach the Forest Gate and escape. */
export const ESCAPE_DISTANCE = 1500;

/** Metres shown per pixel of ground scrolled: the run is 1500 m across the four stages. */
export const METRES_PER_PIXEL = 0.055;

export const TURKEY = {
  x: 260,
  minX: 130,
  maxX: 420,
  width: 66,
  height: 58,
  slideHeight: 34,
  moveSpeed: 430,
  jumpVelocity: 1020,
  gravity: 2700,
  invulnerable: 1.6,
};

export const FARMER = {
  /** Gap, in pixels behind the turkey, when a run starts. */
  startGap: 280,
  /** The gap the farmer never drifts further back than. */
  maxGap: 430,
  /** How many pixels the farmer closes in when the turkey stumbles. */
  closeInOnHit: 115,
  /** Pixels per second the gap grows while the turkey runs clean. */
  driftBack: 15,
  /** Pixels per second the gap shrinks while the turkey sprints. */
  sprintCost: 11,
  /** How long the farmer searches a haystack the turkey hides in. */
  searchSeconds: 1.3,
  /** Pixels the gap grows when the farmer gives up searching and loses the trail. */
  searchBonus: 160,
};

export const LIVES = 3;

export const SCORE = {
  corn: 10,
  feather: 25,
  pieLife: 0,
  dodge: 2,
  stageBonus: 100,
  escapeBonus: 250,
};

/** How many obstacles and treats can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 72;

export const PALETTE = {
  backdrop: '#241708',
  text: '#fff7e8',
  muted: '#e8cfa8',
  panel: '#3a2410',
  panelEdge: '#f7b267',
  hudBar: '#00000088',
  heart: '#e5534b',
  heartEmpty: '#5a3a28',
  corn: '#f2c94c',
  feather: '#ffd166',
  danger: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
