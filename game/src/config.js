// Volcano Cup — shared constants for the whole game.
// One place for every number that shapes the pitch, the teams and the match,
// so tuning the feel never means hunting through the other files.

export const PITCH_W = 960;
export const PITCH_H = 600;
export const GOAL_MOUTH = 150; // height of the goal opening, in pitch units
export const GOAL_DEPTH = 28; // how far the net sticks out past the line
export const MATCH_SECONDS = 120; // a full match lasts two minutes
export const PLAYER_RADIUS = 15;
export const BALL_RADIUS = 8;
export const MAX_SHOT_POWER = 920; // px/s at a fully charged shot

// The two clubs. Both are invented for this game: a volcano derby from
// Indonesia — Merapi's ember-reds against Rinjani's tide-teals.
export const TEAMS = {
  blaze: {
    id: 'blaze',
    name: 'Merapi Blaze',
    short: 'MER',
    shirt: '#e8491d',
    trim: '#ffd23f',
    shorts: '#7a1d05',
    attackDir: 1, // Blaze attacks the right-hand goal
    home: 'left',
  },
  tide: {
    id: 'tide',
    name: 'Rinjani Tide',
    short: 'RIN',
    shirt: '#0e7c86',
    trim: '#bfefff',
    shorts: '#083b40',
    attackDir: -1, // Tide attacks the left-hand goal
    home: 'right',
  },
};

// Starting shape for a 5-a-side side: goalkeeper, two defenders, two forwards.
// Spots are fractions of the pitch, measured from the side's own goal line.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.26 },
  { role: 'DF', x: 0.24, y: 0.74 },
  { role: 'FW', x: 0.46, y: 0.32 },
  { role: 'FW', x: 0.46, y: 0.68 },
];

export const PLAYER_NUMBERS = [1, 4, 5, 9, 11];

// Physics tuning.
export const BALL_FRICTION = 0.985; // per-frame velocity retention at 60fps
export const BALL_STOP = 12; // below this speed the ball is treated as still
export const PLAYER_ACCEL = 2600;
export const PLAYER_MAX_SPEED = 235;
export const SPRINT_MULTIPLIER = 1.45;
export const STAMINA_DRAIN = 34; // per second while sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting
export const KICK_RANGE = 26; // how close a player must be to touch the ball
export const DRIBBLE_PUSH = 340; // ball speed while being dribbled
export const PASS_SPEED = 520;
export const TACKLE_COOLDOWN = 0.45; // seconds between steals
