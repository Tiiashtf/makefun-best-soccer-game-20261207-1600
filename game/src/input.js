// Kampung Cup — keyboard and mouse input. One job: turn raw events into the
// actions the world reads each step (move vector, pass, shoot, tackle, pause).

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/**
 * Tracks held keys and edge-triggered presses. `consume()` hands the world one
 * step's worth of input and clears the presses, so a tap never fires twice.
 */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  function moveVector() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  return {
    mouse,
    consume() {
      const move = moveVector();
      const input = {
        move,
        sprint: held.has('ShiftLeft') || held.has('ShiftRight'),
        pass: pressed.has('Space'),
        shoot: pressed.has('KeyJ'),
        tackle: pressed.has('KeyK'),
        confirm: pressed.has('Enter') || pressed.has('Space'),
        pause: pressed.has('KeyP') || pressed.has('Escape'),
        restart: pressed.has('KeyR'),
        click: mouse.clicked,
        clickX: mouse.clickX,
        clickY: mouse.clickY,
        mouseX: mouse.x,
        mouseY: mouse.y,
      };
      pressed.clear();
      mouse.clicked = false;
      return input;
    },
  };
}
