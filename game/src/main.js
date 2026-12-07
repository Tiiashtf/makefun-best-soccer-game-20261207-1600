// Kampung Cup — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. The
// game moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PHASE_GOAL, PHASE_OVER, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = 0;
  try {
    best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    best = 0;
  }
  let accumulator = 0;
  let last = performance.now();

  function announce() {
    const s = world.state;
    const score = `${s.score[0]} : ${s.score[1]}`;
    status.textContent =
      screen === SCREEN_TITLE
        ? 'Kampung Cup. Macan Merah against Garuda Biru. Press Enter to kick off.'
        : screen === SCREEN_OVER
          ? `Full time. Macan Merah ${score} Garuda Biru. Press R to play again.`
          : `Macan Merah ${score} Garuda Biru.`;
  }

  function restart() {
    world.reset(seed);
    screen = SCREEN_TITLE;
    announce();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const pressed = input.consume();
    if (pressed.confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      if (screen === SCREEN_TITLE) {
        audio.unlock();
        audio.jingle();
        world.startMatch();
        screen = SCREEN_PLAY;
      } else {
        restart();
      }
      announce();
    }
    if (pressed.restart && screen !== SCREEN_TITLE) restart();
    if (pressed.pause && screen !== SCREEN_TITLE && screen !== SCREEN_OVER) {
      screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
      announce();
    }
    if (pressed.click && screen === SCREEN_TITLE) {
      audio.unlock();
      world.startMatch();
      screen = SCREEN_PLAY;
      announce();
    }
    if (pressed.click && screen === SCREEN_OVER) restart();
    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        world.step(STEP, pressed);
        accumulator -= STEP;
      }
      for (const event of world.drainEvents()) audio.playEvent(event);
      if (world.state.phase === PHASE_OVER) {
        screen = SCREEN_OVER;
        announce();
      }
    }
    renderer.draw(world.state, screen, best);
  }

  world.reset(seed);
  announce();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
