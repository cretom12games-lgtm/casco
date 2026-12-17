export type Binds = {
  forward: string;
  back: string;
  left: string;
  right: string;
  fire: string;
  turretLeft: string;
  turretRight: string;
  center: string;
  overdrive: string;
  supply1: string;
  supply2: string;
  supply3: string;
  score: string;
  radio: string;
  scrap: string;
  mouse: string;
  mouseAim: boolean;
};

export const DEFAULT_BINDS: Binds = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  fire: "Space",
  turretLeft: "KeyZ",
  turretRight: "KeyX",
  center: "KeyC",
  overdrive: "ShiftLeft",
  supply1: "Digit1",
  supply2: "Digit2",
  supply3: "Digit3",
  score: "Tab",
  radio: "Enter",
  scrap: "Delete",
  mouse: "KeyM",
  mouseAim: true,
};

const CODE =
  /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(?:Up|Down|Left|Right)|Space|Shift(?:Left|Right)|Control(?:Left|Right)|Alt(?:Left|Right)|Tab|Enter|Delete|Backspace|CapsLock|F(?:[1-9]|1[0-2]))$/;

export function cleanBinds(raw: unknown): Binds {
  const next: Binds = { ...DEFAULT_BINDS };
  if (!raw || typeof raw !== "object") return next;
  const o = raw as Partial<Binds>;
  (Object.keys(DEFAULT_BINDS) as (keyof Binds)[]).forEach((key) => {
    if (key === "mouseAim") {
      if (typeof o.mouseAim === "boolean") next.mouseAim = o.mouseAim;
      return;
    }
    const value = o[key];
    if (typeof value === "string" && CODE.test(value)) next[key] = value;
  });
  return next;
}

const NAMES: Record<string, string> = {
  Space: "Espaço",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ControlLeft: "Ctrl",
  ControlRight: "Ctrl",
  AltLeft: "Alt",
  AltRight: "Alt",
  Tab: "Tab",
  Enter: "Enter",
  Delete: "Delete",
  Backspace: "Backspace",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
};

export function keyLabel(code: string): string {
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return `Num ${code.slice(6)}`;
  if (code.startsWith("F") && code.length <= 3) return code;
  return code;
}
