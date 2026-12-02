// input.js — keyboard and mouse. One job: turn presses and clicks into intents.
// The game reads `state` every frame; menus register clickable rects here.

export function createInput(canvas) {
  const state = {
    up: false, down: false, left: false, right: false, nitro: false,
    pressed: {},   // edge-triggered keys, consumed by main.js each frame
    click: null,   // {x, y} of the latest click, consumed by main.js each frame
  };

  const keyMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'nitro', ShiftRight: 'nitro',
  };

  window.addEventListener('keydown', (e) => {
    const k = keyMap[e.code];
    if (k) { state[k] = true; e.preventDefault(); }
    if (!e.repeat) state.pressed[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const k = keyMap[e.code];
    if (k) state[k] = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.click = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  });

  state.consumePressed = function consumePressed(code) {
    const v = !!state.pressed[code];
    delete state.pressed[code];
    return v;
  };
  state.consumeClick = function consumeClick() {
    const c = state.click;
    state.click = null;
    return c;
  };
  state.inRect = function inRect(click, x, y, w, h) {
    return click && click.x >= x && click.x <= x + w && click.y >= y && click.y <= y + h;
  };

  return state;
}
