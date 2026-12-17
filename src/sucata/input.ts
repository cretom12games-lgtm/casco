const keys = new Set<string>();
let injected: Set<string> | null = null;

export const stick = { active: false, x: 0, y: 0 };
export const pointer = { nx: 0, ny: 0, down: false };
export const trigger = { held: false };

const DRIVE_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

export function bindKeys() {
  const down = (event: KeyboardEvent) => {
    keys.add(event.code);
    if (DRIVE_CODES.has(event.code)) event.preventDefault();
  };
  const up = (event: KeyboardEvent) => keys.delete(event.code);
  const clear = () => keys.clear();
  const hide = () => {
    if (document.hidden) clear();
  };
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", hide);
  return () => {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", clear);
    document.removeEventListener("visibilitychange", hide);
  };
}

function pressed(code: string) {
  return injected ? injected.has(code) : keys.has(code);
}

/** throttle +1 forward, steer +1 left (A). */
export function readDrive() {
  if (injected) {
    let throttle = 0;
    let steer = 0;
    if (pressed("KeyW") || pressed("ArrowUp")) throttle += 1;
    if (pressed("KeyS") || pressed("ArrowDown")) throttle -= 1;
    if (pressed("KeyA") || pressed("ArrowLeft")) steer += 1;
    if (pressed("KeyD") || pressed("ArrowRight")) steer -= 1;
    return { throttle, steer };
  }
  if (stick.active) {
    return {
      throttle: Math.max(-1, Math.min(1, -stick.y)),
      steer: Math.max(-1, Math.min(1, -stick.x)),
    };
  }
  let throttle = 0;
  let steer = 0;
  if (pressed("KeyW") || pressed("ArrowUp")) throttle += 1;
  if (pressed("KeyS") || pressed("ArrowDown")) throttle -= 1;
  if (pressed("KeyA") || pressed("ArrowLeft")) steer += 1;
  if (pressed("KeyD") || pressed("ArrowRight")) steer -= 1;
  return { throttle, steer };
}

export function setInjectedKeys(codes: string[]) {
  injected = codes.length ? new Set(codes) : null;
}
