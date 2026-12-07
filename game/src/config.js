// Kampung Cup — shared constants: pitch geometry, teams, physics and match rules.
// One job: every number the rest of the game agrees on lives here.

export const VIEW = { width: 1280, height: 720 };
export const HUD = { height: 64 };

/** The pitch rectangle in canvas pixels. Goals sit on its left and right edges. */
export const PITCH = { x: 60, y: 96, w: 1160, h: 560 };
export const GOAL = { depth: 34, mouth: 170 };
export const MATCH_SECONDS = 120;
export const STEP = 1 / 60;

export const BALL = { radius: 8, friction: 0.55, maxSpeed: 980, dribbleGap: 20 };
export const PLAYER = {
  radius: 13,
  walkSpeed: 215,
  sprintSpeed: 305,
  accel: 2400,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 15,
  tackleRange: 30,
  tackleCooldown: 0.9,
  passCooldown: 0.45,
  shootCooldown: 0.7,
};

export const TEAMS = [
  {
    name: 'Macan Merah',
    short: 'MAC',
    kit: '#e23b3b',
    kitDark: '#8f1d1d',
    trim: '#ffd23f',
    attacksRight: true,
  },
  {
    name: 'Garuda Biru',
    short: 'GAR',
    kit: '#2f6fe0',
    kitDark: '#173f8f',
    trim: '#ffffff',
    attacksRight: false,
  },
];

/** Formation slots as fractions of the pitch, from the team's own goal outward. */
export const FORMATION = [
  { role: 'GK', fx: 0.04, fy: 0.5 },
  { role: 'DF', fx: 0.24, fy: 0.28 },
  { role: 'DF', fx: 0.24, fy: 0.72 },
  { role: 'MF', fx: 0.46, fy: 0.5 },
  { role: 'FW', fx: 0.66, fy: 0.3 },
  { role: 'FW', fx: 0.66, fy: 0.7 },
];

export const TEAM_SIZE = 6;
export const BEST_KEY = 'kampung-cup-best';
