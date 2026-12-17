import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { readHud, subscribeHud } from "./combat";
import { stick, trigger } from "./input";
import { Yard } from "./Yard";

function SteerStick() {
  const pad = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const place = (clientX: number, clientY: number) => {
    const el = pad.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let x = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    let y = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
    }
    stick.active = true;
    stick.x = x;
    stick.y = y;
    setKnob({ x, y });
  };

  const release = () => {
    stick.active = false;
    stick.x = 0;
    stick.y = 0;
    setKnob({ x: 0, y: 0 });
  };

  return (
    <div
      ref={pad}
      className="pointer-events-auto absolute bottom-6 left-5 h-28 w-28 touch-none rounded-full border border-ink/15 bg-paper/85 md:hidden"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        place(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) place(event.clientX, event.clientY);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      role="slider"
      aria-label="Direção do Tatu"
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={knob.x}
    >
      <span
        className="absolute top-1/2 left-1/2 h-12 w-12 rounded-full bg-rust"
        style={{ transform: `translate(calc(-50% + ${knob.x * 36}px), calc(-50% + ${knob.y * 36}px))` }}
      />
    </div>
  );
}

function Vita() {
  const hud = useSyncExternalStore(subscribeHud, readHud, readHud);
  const width = `${Math.max(0, (hud.hp / hud.max) * 100)}%`;
  return (
    <div className="mt-3 w-48">
      <div className="mb-1 flex items-center justify-between text-xs font-medium">
        <span>Vida</span>
        <span>{hud.down ? "Renascendo" : hud.hp}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-ink/15">
        <div className="h-full bg-rust" style={{ width }} />
      </div>
    </div>
  );
}

function FireButton() {
  return (
    <button
      type="button"
      className="pointer-events-auto absolute right-5 bottom-6 h-16 w-16 rounded-full bg-rust font-display text-xs font-semibold text-paper md:hidden"
      onPointerDown={(event) => {
        event.preventDefault();
        trigger.held = true;
      }}
      onPointerUp={() => {
        trigger.held = false;
      }}
      onPointerCancel={() => {
        trigger.held = false;
      }}
    >
      Lançar
    </button>
  );
}

export function SucataApp() {
  const [live, setLive] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    setLive(true);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setStill(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  return (
    <main
      className="relative h-full min-h-screen w-full touch-none overflow-hidden bg-sand text-ink"
      style={{ minHeight: "100dvh" }}
    >
      <div className="absolute inset-0">{live ? <Yard still={still} /> : null}</div>
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-5 sm:p-8">
        <header className="max-w-md">
          <p className="font-display text-xs font-semibold tracking-widest text-rust uppercase">Chassi Tatu</p>
          <h1 className="font-display text-4xl leading-none font-bold sm:text-5xl">Sucata Solar</h1>
          <p className="mt-2 max-w-xs text-sm leading-relaxed">
            W acelera, A e D viram. O mouse mira; o clique lança um disco que quica uma vez.
          </p>
          <Vita />
        </header>
        <p className="hidden text-xs font-medium md:block">
          <span className="rounded-full bg-paper/90 px-3 py-2">Câmera atrás do casco</span>
        </p>
      </div>
      <SteerStick />
      <FireButton />
    </main>
  );
}
