// Kampung Cup — the screenshot scenes behind ?shot=start|play|goal|end. Each one
// plays the real match forward from a fresh world with the autopilot running
// both teams, so the frame is what a real game looks like and the same seed
// always gives the same frame. One job: stage a scene, never fake one.

import { STEP } from './config.js';
import { PHASE_GOAL, PHASE_OVER, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 600;

/**
 * Run the match forward with nobody at the keyboard: the world's AI runs both
 * teams, so the autopilot is the game playing itself, not a scripted replay.
 * `playSeconds` counts only time the ball is actually in play (goal
 * celebrations pause it). Stops early on a goal when `stopOnGoal` is set, or on
 * the final whistle when the match ends.
 */
function playForward(world, playSeconds, stopOnGoal) {
  let played = 0;
  const steps = Math.floor(900 / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.phase === PHASE_PLAY) played += STEP;
    world.step(STEP, null);
    if (stopOnGoal && world.state.phase === PHASE_GOAL) break;
    if (world.state.phase === PHASE_OVER) break;
    if (played >= playSeconds) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title scene.
 */
export function stageShot(name, world) {
  world.reset(1);
  if (name === 'play') {
    world.state.phase = PHASE_PLAY;
    playForward(world, PLAY_SECONDS, false);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    world.state.phase = PHASE_PLAY;
    playForward(world, GOAL_LIMIT_SECONDS, true);
    if (world.state.phase !== PHASE_GOAL) {
      // No goal fell in open play: set one up through the real shooting rules
      // and let the physics finish it, so the frame is still the game's own.
      world.stageGoal();
      playForward(world, 3, true);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    world.state.phase = PHASE_PLAY;
    playForward(world, END_LIMIT_SECONDS, false);
    return { screen: world.state.phase === PHASE_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  // Any other name stages the title scene: the teams lined up for kick-off.
  return { screen: SCREEN_TITLE };
}
