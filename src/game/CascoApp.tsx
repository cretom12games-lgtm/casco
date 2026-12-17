import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Crosshair, Gauge, Keyboard, Pause, Play, Settings, Shield, Swords, Volume2, Wrench, Zap } from "lucide-react";
import * as THREE from "three";
import { keyLabel, type Binds } from "./binds.ts";
import { BattleScene, Minimap } from "./BattleScene.tsx";
import {
  ARCHETYPES,
  HULL_LIST,
  HULLS,
  PAINT_LIST,
  SUPPLIES,
  TURRET_LIST,
  TURRETS,
  burst,
  turretDps,
} from "./catalog.ts";
import { audio } from "./audio.ts";
import { standings } from "./sim.ts";
import { createTankModel, disposeTree } from "./tankMesh.ts";
import { DEFAULT_SAVE, loadSave, writeSave, type Save } from "./storage.ts";
import type { Loadout } from "./types.ts";
import { useBattle, type JoyState, type MatchResult } from "./useBattle.ts";

const primary =
  "inline-flex min-h-12 items-center justify-center bg-copper px-5 font-display text-lg font-semibold tracking-wide text-ink hover:bg-copper-deep disabled:opacity-50";
const ghost =
  "inline-flex min-h-12 items-center justify-center border border-line bg-panel px-5 font-display text-lg font-semibold tracking-wide text-paper hover:border-copper disabled:opacity-50";

function clock(s: number) {
  const t = Math.max(0, Math.ceil(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="grid grid-cols-[5.2rem_1fr_2.6rem] items-center gap-2 text-xs">
      <span className="text-steel">{label}</span>
      <span className="h-1.5 bg-ink">
        <span className="block h-full bg-copper" style={{ width: `${pct}%` }} />
      </span>
      <span className="text-right text-paper tabular-nums">{Math.round(value)}</span>
    </div>
  );
}

function PreviewRig({ loadout }: { loadout: Loadout }) {
  const ref = useRef<THREE.Group>(null);
  const model = useMemo(() => createTankModel(loadout), [loadout]);
  const { camera } = useThree();
  useEffect(() => {
    camera.lookAt(0, 0.22, 0);
    return () => disposeTree(model.group);
  }, [camera, model]);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += Math.min(0.05, dt) * 0.5;
    const forward = model.tracks?.forward;
    if (forward && forward.getEffectiveWeight() < 1) {
      forward.setEffectiveWeight(1);
      forward.paused = false;
    }
    model.tracks?.mixer.update(Math.min(0.05, dt));
  });
  return <primitive ref={ref} object={model.group} />;
}

function TankPreview({ loadout, fill = false }: { loadout: Loadout; fill?: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  const box = fill ? "h-72 w-full md:h-full md:min-h-96" : "h-52 w-full md:h-72";
  if (!on) return <div className={`${box} bg-ink`} />;
  return (
    <div className={box}>
      <Canvas
        className="h-full w-full"
        camera={{ position: [2.4, 1.25, -3.35], fov: 32 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: false, preserveDrawingBuffer: true }}
      >
        <color attach="background" args={["#1c2028"]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 5, 2]} intensity={2.2} />
        <PreviewRig loadout={loadout} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <circleGeometry args={[2.4, 40]} />
          <meshStandardMaterial color="#2a3038" />
        </mesh>
      </Canvas>
    </div>
  );
}

function Stick({
  label,
  className,
  onChange,
}: {
  label: string;
  className: string;
  onChange: (v: { x: number; y: number; on: boolean }) => void;
}) {
  const origin = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0, on: false });

  function report(clientX: number, clientY: number, on: boolean) {
    const dx = clientX - origin.current.x;
    const dy = clientY - origin.current.y;
    const max = 54;
    const len = Math.hypot(dx, dy);
    const k = len > max ? max / len : 1;
    const cx = dx * k;
    const cy = dy * k;
    const nx = cx / max;
    const ny = cy / max;
    const dead = Math.hypot(nx, ny) < 0.2;
    setKnob({ x: cx, y: cy, on });
    onChange(on && !dead ? { x: nx, y: ny, on: true } : { x: 0, y: 0, on: false });
  }

  return (
    <div
      className={`absolute touch-none ${className}`}
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        origin.current = { x: e.clientX, y: e.clientY };
        report(e.clientX, e.clientY, true);
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        report(e.clientX, e.clientY, true);
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        setKnob({ x: 0, y: 0, on: false });
        onChange({ x: 0, y: 0, on: false });
      }}
    >
      <span className="pointer-events-none absolute bottom-8 left-8 size-28 rounded-full border border-line bg-panel/80" />
      <span
        className="pointer-events-none absolute bottom-16 left-16 size-12 rounded-full bg-copper"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)`, opacity: knob.on ? 1 : 0.85 }}
      />
      <span className="pointer-events-none absolute bottom-3 left-8 text-xs tracking-wide text-steel uppercase">{label}</span>
    </div>
  );
}

function supplyKeys(id: string, binds: Binds) {
  const codes =
    id === "solda" ? [binds.supply1] : id === "egide" ? [binds.supply2] : [binds.overdrive, binds.supply3];
  return [...new Set(codes.map(keyLabel))].join(" · ");
}

function Sensitivity({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  return (
    <label className="flex min-w-0 flex-1 items-center gap-3 text-sm text-steel">
      <span className="shrink-0">Sensibilidade</span>
      <input
        className="w-full accent-copper"
        type="range"
        min={8}
        max={100}
        step={1}
        aria-label="Sensibilidade do mouse"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="w-8 text-right tabular-nums text-paper">{value}</span>
    </label>
  );
}

function lockMouse(on: boolean) {
  const canvas = document.querySelector("canvas");
  if (on && canvas && document.pointerLockElement !== canvas) {
    void canvas.requestPointerLock()?.catch(() => {});
  } else if (!on && document.pointerLockElement) {
    document.exitPointerLock();
  }
}

function Battle({
  loadout,
  volume,
  shake,
  sensitivity,
  onSensitivity,
  binds,
  onBinds,
  onEnd,
  onExit,
  onConfig,
}: {
  loadout: Loadout;
  volume: number;
  shake: boolean;
  sensitivity: number;
  onSensitivity: (next: number) => void;
  binds: Binds;
  onBinds: (next: Binds) => void;
  onEnd: (r: MatchResult) => void;
  onExit: () => void;
  onConfig: () => void;
}) {
  const { sessionRef, snap, paused, setPaused, board, radio, closeRadio, postRadio, joy, queueSupply } = useBattle(
    loadout,
    onEnd,
    volume,
    sensitivity,
    binds,
    onBinds,
  );
  const [coarse, setCoarse] = useState(false);
  const [line, setLine] = useState("");
  useEffect(() => {
    const q = window.matchMedia("(pointer: coarse)");
    const apply = () => setCoarse(q.matches || window.innerWidth < 820);
    apply();
    q.addEventListener("change", apply);
    window.addEventListener("resize", apply);
    return () => {
      q.removeEventListener("change", apply);
      window.removeEventListener("resize", apply);
    };
  }, []);

  const low = snap ? snap.hp / snap.maxHp < 0.3 && snap.alive : false;
  const live = sessionRef.current?.world;
  const rows = board && live ? standings(live) : [];
  return (
    <div className="relative h-full min-h-dvh w-full overflow-hidden bg-ink text-paper select-none">
      <BattleScene sessionRef={sessionRef} shake={shake} followTurret={binds.mouseAim} />
      <Minimap sessionRef={sessionRef} />
      {low ? <div className="hurt-vignette pointer-events-none absolute inset-0" /> : null}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 pr-48">
        <div className="min-w-0 flex-1">
          <p className="font-display text-xs tracking-[0.18em] text-mint uppercase">
            {snap?.hull} · {snap?.turret}
          </p>
          <div className="mt-2 h-2 bg-ink">
            <div
              className="h-full bg-mint"
              style={{ width: `${snap ? Math.round((snap.hp / snap.maxHp) * 100) : 0}%` }}
            />
          </div>
          <div className="mt-1 h-1 bg-ink">
            <div className="h-full bg-copper" style={{ width: `${Math.round((snap?.ready ?? 0) * 100)}%` }} />
          </div>
          <p className="mt-1 text-xs text-steel tabular-nums">
            {Math.ceil(snap?.hp ?? 0)} vida
            {snap && snap.shield > 0 ? ` · égide ${Math.ceil(snap.shield)}` : ""}
            {snap && snap.overdrive > 0 ? " · sobrecarga" : ""}
          </p>
        </div>
        <div className="text-center">
          <p className="font-display text-2xl tabular-nums">{clock(snap?.timeLeft ?? 0)}</p>
          <p className="text-xs text-steel tabular-nums">
            {snap?.place ?? 1}º · {snap?.kills ?? 0} abates
          </p>
        </div>
      </div>
      <div className="pointer-events-none absolute top-24 left-3 flex max-w-[70%] flex-col gap-1">
        {snap?.feed.map((f) => (
          <p key={f.id} className="bg-ink/80 px-2 py-1 text-xs text-paper">
            {f.text}
          </p>
        ))}
      </div>
      <button
        type="button"
        className="absolute top-44 right-3 inline-flex size-11 items-center justify-center border border-line bg-panel text-paper"
        aria-label={paused ? "Continuar" : "Pausar"}
        onClick={() => {
          if (paused) lockMouse(binds.mouseAim);
          else lockMouse(false);
          setPaused((p) => !p);
        }}
      >
        {paused ? <Play className="size-5" /> : <Pause className="size-5" />}
      </button>
      {!snap?.alive && !paused ? (
        <p className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-2xl">
          Voltando em {snap ? snap.respawn.toFixed(1) : "0"}s
        </p>
      ) : null}
      <div
        className={`absolute inset-x-0 flex justify-center gap-2 px-3 ${coarse ? "bottom-44" : "bottom-4"}`}
      >
        {snap?.supplies.map((s) => (
          <button
            key={s.id}
            type="button"
            disabled={s.n <= 0 || !snap.alive}
            className="min-h-11 min-w-24 border border-line bg-panel px-3 text-left text-paper disabled:opacity-40"
            onClick={() => queueSupply(s.id)}
          >
            <span className="block font-display text-sm">{SUPPLIES[s.id].name}</span>
            <span className="text-xs text-steel tabular-nums">
              {supplyKeys(s.id, binds)} · {s.n}
            </span>
          </button>
        ))}
      </div>
      {coarse ? (
        <>
          <Stick
            label="Casco"
            className="bottom-0 left-0 h-44 w-2/5"
            onChange={(v) => {
              const state: JoyState = joy.current;
              state.on = v.on;
              state.throttle = Math.max(-1, Math.min(1, -v.y));
              state.steer = Math.max(-1, Math.min(1, -v.x));
            }}
          />
          <Stick
            label="Torre"
            className="right-0 bottom-0 h-44 w-2/5"
            onChange={(v) => {
              joy.current.aimOn = v.on;
              joy.current.ax = v.x;
              joy.current.ay = v.y;
            }}
          />
        </>
      ) : (
        <button
          type="button"
          className="absolute bottom-20 left-3 max-w-sm border border-line bg-panel/90 px-3 py-2 text-left text-xs text-steel"
          onClick={() => {
            const next = !binds.mouseAim;
            onBinds({ ...binds, mouseAim: next });
            lockMouse(next);
          }}
        >
          {binds.mouseAim
            ? `${keyLabel(binds.mouse)} desliga o mouse. A torre e a câmera giram juntas.`
            : `${keyLabel(binds.mouse)} liga o mouse. ${keyLabel(binds.turretLeft)} e ${keyLabel(binds.turretRight)} giram, ${keyLabel(binds.center)} centra.`}
        </button>
      )}
      {board ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/70 p-6">
          <ol className="w-full max-w-md border border-line bg-panel">
            <li className="flex justify-between px-3 py-2 font-display text-xs tracking-widest text-copper">
              <span>PLACAR</span>
              <span>ABATES</span>
            </li>
            {rows.map((row, i) => (
              <li
                key={row.id}
                className={`flex items-center justify-between border-t border-line px-3 py-2 tabular-nums ${row.you ? "text-paper" : "text-steel"}`}
              >
                <span>
                  {i + 1}. {row.name}
                </span>
                <span>
                  {row.kills}/{row.deaths}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      {radio ? (
        <form
          className="absolute inset-x-0 bottom-16 z-10 mx-auto flex w-full max-w-lg gap-2 px-3"
          onSubmit={(e) => {
            e.preventDefault();
            postRadio(line);
            setLine("");
            closeRadio();
          }}
        >
          <input
            autoFocus
            maxLength={72}
            value={line}
            aria-label="Rádio"
            placeholder="Rádio do pátio"
            className="min-h-11 flex-1 border border-line bg-ink px-3 text-paper outline-none"
            onChange={(e) => setLine(e.target.value)}
            onKeyDown={(e) => {
              if (e.code === "Escape") {
                e.preventDefault();
                setLine("");
                closeRadio();
              }
              e.stopPropagation();
            }}
          />
        </form>
      ) : null}
      {paused ? (
        <div className="absolute inset-0 flex items-center justify-center bg-ink/80 p-6">
          <div className="w-full max-w-sm border border-line bg-panel p-6">
            <h2 className="font-display text-3xl">Pausa</h2>
            <p className="mt-2 text-sm text-steel">
              O mouse gira a torre e a câmera juntas. A sensibilidade vale na hora.
            </p>
            <div className="mt-4">
              <Sensitivity value={sensitivity} onChange={onSensitivity} />
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                className={primary}
                onClick={() => {
                  setPaused(false);
                  lockMouse(binds.mouseAim);
                }}
              >
                Voltar à luta
              </button>
              <button type="button" className={ghost} onClick={onExit}>
                Sair da partida
              </button>
              <button type="button" className={`${ghost} gap-2`} onClick={onConfig}>
                <Settings className="size-5" />
                Configuração
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function CascoApp() {
  const [screen, setScreen] = useState<"menu" | "forja" | "meta" | "teclas" | "config" | "battle" | "result">("menu");
  const [save, setSave] = useState<Save>(DEFAULT_SAVE);
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<MatchResult | null>(null);

  useEffect(() => {
    const loaded = loadSave();
    setSave(loaded);
    audio.setVolume(loaded.volume);
    setReady(true);
  }, []);

  function persist(next: Save) {
    setSave(next);
    writeSave(next);
  }

  function start(loadout: Loadout = save.loadout) {
    audio.unlock();
    audio.ui();
    const next = { ...save, loadout };
    persist(next);
    setScreen("battle");
  }

  const maxHp = Math.max(...HULL_LIST.map((h) => h.hp));
  const maxSpeed = Math.max(...HULL_LIST.map((h) => h.speed));
  const maxDps = Math.max(...TURRET_LIST.map((t) => turretDps(t.id)));
  const maxBurst = Math.max(...TURRET_LIST.map((t) => burst(t.id)));
  const maxRange = Math.max(...TURRET_LIST.map((t) => t.range));
  const hull = HULLS[save.loadout.hull];
  const turret = TURRETS[save.loadout.turret];

  if (screen === "battle") {
    return (
      <Battle
        loadout={save.loadout}
        volume={save.volume}
        shake={save.shake}
        sensitivity={save.sensitivity}
        onSensitivity={(sensitivity) => persist({ ...save, sensitivity })}
        binds={save.binds}
        onBinds={(binds) => persist({ ...save, binds })}
        onExit={() => setScreen("menu")}
        onConfig={() => setScreen("config")}
        onEnd={(r) => {
          setResult(r);
          setSave((prev) => {
            const next: Save = {
              ...prev,
              crystals: prev.crystals + r.crystals,
              bestScore: Math.max(prev.bestScore, r.score),
              bestKills: Math.max(prev.bestKills, r.kills),
            };
            writeSave(next);
            return next;
          });
          setScreen("result");
        }}
      />
    );
  }

  return (
    <main className="yard-grid flex min-h-full flex-col text-paper">
      <header className="flex items-center justify-between gap-3 px-5 py-5 md:px-10">
        <p className="font-display text-xs tracking-widest text-copper">PÁTIO NORTE</p>
        <p className="border border-line bg-panel px-3 py-2 text-sm text-paper tabular-nums">
          {ready ? save.crystals : "—"} cristais
        </p>
      </header>

      {screen === "menu" ? (
        <section className="mx-auto grid w-full max-w-6xl flex-1 items-stretch gap-8 px-5 pb-8 md:grid-cols-[1.15fr_0.85fr] md:px-10 md:pb-10">
          <div className="flex flex-col justify-end">
            <p className="font-display text-xs tracking-widest text-mint">ARENA DE CASCOS</p>
            <h1 className="mt-3 font-display text-7xl leading-none md:text-8xl">CASCO</h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-steel">
              O casco gira com {keyLabel(save.binds.left)} e {keyLabel(save.binds.right)}. {keyLabel(save.binds.mouse)} liga o mouse na torre. Desligado, {keyLabel(save.binds.turretLeft)} e {keyLabel(save.binds.turretRight)} miram.
            </p>
            <dl className="mt-8 grid grid-cols-3 gap-3">
              <div className="border border-line bg-panel px-3 py-3">
                <dt className="text-xs tracking-widest text-steel uppercase">Abates</dt>
                <dd className="mt-1 font-display text-2xl tabular-nums">{save.bestKills}</dd>
              </div>
              <div className="border border-line bg-panel px-3 py-3">
                <dt className="text-xs tracking-widest text-steel uppercase">Pontos</dt>
                <dd className="mt-1 font-display text-2xl tabular-nums">{save.bestScore}</dd>
              </div>
              <div className="border border-line bg-panel px-3 py-3">
                <dt className="text-xs tracking-widest text-steel uppercase">Casco</dt>
                <dd className="mt-1 truncate font-display text-2xl">{hull.name}</dd>
              </div>
            </dl>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <button type="button" className={`${primary} gap-2 sm:min-w-52`} disabled={!ready} onClick={() => start()}>
                <Swords className="size-5" />
                Iniciar
              </button>
              <button type="button" className={`${ghost} gap-2`} disabled={!ready} onClick={() => setScreen("forja")}>
                <Wrench className="size-5" />
                Forja
              </button>
              <button type="button" className={`${ghost} gap-2`} disabled={!ready} onClick={() => setScreen("teclas")}>
                <Keyboard className="size-5" />
                Teclas
              </button>
              <button type="button" className={`${ghost} gap-2`} disabled={!ready} onClick={() => setScreen("config")}>
                <Settings className="size-5" />
                Configuração
              </button>
              <button type="button" className={`${ghost} gap-2`} disabled={!ready} onClick={() => setScreen("meta")}>
                <Gauge className="size-5" />
                Meta
              </button>
            </div>
            <ul className="mt-6 flex flex-wrap gap-2 text-xs text-steel">
              <li className="border border-line bg-ink px-3 py-2">{keyLabel(save.binds.forward)} {keyLabel(save.binds.left)} {keyLabel(save.binds.back)} {keyLabel(save.binds.right)} move</li>
              <li className="border border-line bg-ink px-3 py-2">{keyLabel(save.binds.fire)} atira</li>
              <li className="border border-line bg-ink px-3 py-2">{keyLabel(save.binds.turretLeft)} {keyLabel(save.binds.turretRight)} torre</li>
              <li className="border border-line bg-ink px-3 py-2">{keyLabel(save.binds.overdrive)} overdrive</li>
            </ul>
          </div>
          <aside className="flex flex-col border border-line bg-panel">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="font-display text-xs tracking-widest text-copper">HANGAR</p>
              <p className="text-xs text-steel">{hull.role}</p>
            </div>
            <TankPreview loadout={save.loadout} fill />
            <div className="border-t border-line p-4">
              <p className="font-display text-2xl">
                {hull.name}
                <span className="text-steel"> + {turret.name}</span>
              </p>
              <p className="mt-1 text-sm text-steel">
                {hull.role} com {turret.role.toLowerCase()}.{" "}
                {hull.id === "lince" ? "Carroceria leve." : hull.id === "vanguarda" ? "Carroceria média." : "Carroceria pesada."}
              </p>
            </div>
          </aside>
        </section>
      ) : null}

      {screen === "config" ? (
        <section className="mx-auto w-full max-w-xl px-4 pb-16 md:px-10">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-4xl">Configuração</h2>
            <button type="button" className={ghost} onClick={() => setScreen("menu")}>
              Voltar
            </button>
          </div>
          <div className="flex flex-col gap-3 border border-line bg-panel p-4">
            <label className="flex items-center gap-3 text-sm text-steel">
              <Volume2 className="size-4 shrink-0" />
              <span className="w-24 shrink-0">Volume</span>
              <input
                className="w-full accent-copper"
                type="range"
                min={0}
                max={1}
                step={0.05}
                aria-label="Volume"
                value={save.volume}
                onChange={(e) => {
                  const volume = Number(e.target.value);
                  audio.unlock();
                  audio.setVolume(volume);
                  persist({ ...save, volume });
                }}
              />
            </label>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-steel">Câmera</span>
              <button
                type="button"
                className="min-h-11 border border-line bg-ink px-3 text-paper"
                onClick={() => persist({ ...save, shake: !save.shake })}
              >
                {save.shake ? "Tremer" : "Fixo"}
              </button>
            </div>
            <Sensitivity value={save.sensitivity} onChange={(sensitivity) => persist({ ...save, sensitivity })} />
            <p className="text-xs text-steel">Baixo gira a torre devagar. Alto acompanha o mouse de perto. O padrão é 30.</p>
          </div>
          <button type="button" className={`${ghost} mt-4 gap-2`} onClick={() => setScreen("teclas")}>
            <Keyboard className="size-5" />
            Teclas
          </button>
        </section>
      ) : null}

      {screen === "teclas" ? (
        <KeysScreen
          binds={save.binds}
          sensitivity={save.sensitivity}
          onChange={(binds) => persist({ ...save, binds })}
          onSensitivity={(sensitivity) => persist({ ...save, sensitivity })}
          onBack={() => setScreen("menu")}
        />
      ) : null}

      {screen === "forja" ? (
        <section className="mx-auto w-full max-w-5xl px-4 pb-16 md:px-10">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-4xl">Forja</h2>
            <button type="button" className={ghost} onClick={() => setScreen("menu")}>
              Voltar
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
            <div className="border border-line bg-panel">
              <TankPreview loadout={save.loadout} />
              <div className="flex flex-col gap-2 border-t border-line p-4">
                <Bar label="Vida" value={hull.hp} max={maxHp} />
                <Bar label="Velocidade" value={hull.speed} max={maxSpeed} />
                <Bar label="Dano/s" value={turretDps(turret.id)} max={maxDps} />
                <Bar label="Rajada" value={burst(turret.id)} max={maxBurst} />
                <Bar label="Alcance" value={turret.range} max={maxRange} />
              </div>
            </div>
            <div className="flex flex-col gap-4">
              <Chooser
                title="Casco"
                options={HULL_LIST.map((h) => ({ id: h.id, name: h.name, note: h.role, blurb: h.blurb }))}
                selected={save.loadout.hull}
                onPick={(hullId) => persist({ ...save, loadout: { ...save.loadout, hull: hullId as Loadout["hull"] } })}
              />
              <Chooser
                title="Torre"
                options={TURRET_LIST.map((t) => ({ id: t.id, name: t.name, note: t.role, blurb: t.blurb }))}
                selected={save.loadout.turret}
                onPick={(turretId) =>
                  persist({ ...save, loadout: { ...save.loadout, turret: turretId as Loadout["turret"] } })
                }
              />
              <Chooser
                title="Pintura"
                options={PAINT_LIST.map((p) => ({ id: p.id, name: p.name, note: "visual", blurb: p.blurb }))}
                selected={save.loadout.paint}
                onPick={(paintId) =>
                  persist({ ...save, loadout: { ...save.loadout, paint: paintId as Loadout["paint"] } })
                }
              />
              <button type="button" className={primary} onClick={() => start()}>
                Levar para o pátio
              </button>
              <ul className="flex flex-col gap-2 text-sm text-steel">
                <li className="flex gap-2">
                  <Zap className="mt-0.5 size-4 shrink-0 text-copper" />
                  Solda cura, Sobrecarga acelera, Égide segura o primeiro impacto.
                </li>
                <li className="flex gap-2">
                  <Shield className="mt-0.5 size-4 shrink-0 text-mint" />
                  Caixa dourada no mapa devolve cristais e uma carga.
                </li>
                <li className="flex gap-2">
                  <Crosshair className="mt-0.5 size-4 shrink-0 text-paper" />
                  Pintura não muda número. O meta está no casco e na torre.
                </li>
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      {screen === "meta" ? (
        <section className="mx-auto w-full max-w-5xl px-4 pb-16 md:px-10">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-4xl">Meta do pátio</h2>
            <button type="button" className={ghost} onClick={() => setScreen("menu")}>
              Voltar
            </button>
          </div>
          <p className="mb-5 max-w-2xl text-steel">
            Não existe um tanque único. Cada dupla casco + torre ganha uma distância e perde outra. A partida usa os três cascos: leve, médio e pesado.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {ARCHETYPES.map((a) => (
              <article key={a.id} className="flex flex-col border border-line bg-panel p-4">
                <p className="font-display text-xs tracking-[0.18em] text-copper uppercase">{a.name}</p>
                <h3 className="mt-1 font-display text-2xl">
                  {HULLS[a.hull].name} + {TURRETS[a.turret].name}
                </h3>
                <p className="mt-2 text-sm text-paper">{a.summary}</p>
                <p className="mt-2 text-sm text-steel">{a.play}</p>
                <p className="mt-3 text-sm">
                  <span className="text-mint">Vence </span>
                  {a.beats}
                </p>
                <p className="text-sm">
                  <span className="text-danger">Perde </span>
                  {a.loses}
                </p>
                <button
                  type="button"
                  className={`${primary} mt-4`}
                  onClick={() => start({ hull: a.hull, turret: a.turret, paint: a.paint })}
                >
                  Testar este plano
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {screen === "result" && result ? (
        <section className="mx-auto w-full max-w-lg px-4 pb-16 md:px-10">
          <p className="font-display text-xs tracking-[0.22em] text-mint">FIM DE PÁTIO</p>
          <h2 className="mt-2 font-display text-6xl">{result.place}º</h2>
          <p className="mt-2 text-steel">
            {result.kills} abates · {result.deaths} quedas · +{result.crystals} cristais
          </p>
          <ol className="mt-6 flex flex-col border border-line">
            {result.rows.map((row, i) => (
              <li
                key={row.name}
                className={`flex items-center justify-between px-3 py-3 tabular-nums ${row.you ? "bg-panel text-paper" : "text-steel"} ${i > 0 ? "border-t border-line" : ""}`}
              >
                <span>
                  {i + 1}. {row.name}
                </span>
                <span>
                  {row.kills}/{row.deaths}
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button type="button" className={primary} onClick={() => start()}>
              Outra partida
            </button>
            <button type="button" className={ghost} onClick={() => setScreen("meta")}>
              Ver meta
            </button>
            <button type="button" className={ghost} onClick={() => setScreen("menu")}>
              Menu
            </button>
          </div>
        </section>
      ) : null}
    </main>
  );
}

function KeysScreen({
  binds,
  sensitivity,
  onChange,
  onSensitivity,
  onBack,
}: {
  binds: Binds;
  sensitivity: number;
  onChange: (next: Binds) => void;
  onSensitivity: (next: number) => void;
  onBack: () => void;
}) {
  const [listen, setListen] = useState<keyof Binds | null>(null);
  useEffect(() => {
    if (!listen) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.code === "Escape") {
        setListen(null);
        return;
      }
      const next = { ...binds };
      (Object.keys(next) as (keyof Binds)[]).forEach((key) => {
        if (key !== "mouseAim" && key !== listen && next[key] === e.code) next[key] = binds[listen] as string;
      });
      if (listen !== "mouseAim") next[listen] = e.code;
      onChange(next);
      setListen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [listen, binds, onChange]);

  const rows: { id: keyof Binds; label: string }[] = [
    { id: "forward", label: "Acelerar" },
    { id: "back", label: "Ré" },
    { id: "left", label: "Virar à esquerda" },
    { id: "right", label: "Virar à direita" },
    { id: "fire", label: "Atirar" },
    { id: "turretLeft", label: "Torre à esquerda" },
    { id: "turretRight", label: "Torre à direita" },
    { id: "center", label: "Centralizar a torre" },
    { id: "mouse", label: "Ligar ou desligar o mouse" },
    { id: "overdrive", label: "Overdrive" },
    { id: "supply1", label: "Solda" },
    { id: "supply2", label: "Égide" },
    { id: "supply3", label: "Sobrecarga" },
    { id: "score", label: "Placar" },
    { id: "radio", label: "Rádio" },
    { id: "scrap", label: "Autodestruir" },
  ];

  return (
    <section className="mx-auto w-full max-w-xl px-4 pb-16 md:px-10">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-4xl">Teclas</h2>
        <button type="button" className={ghost} onClick={onBack}>
          Voltar
        </button>
      </div>
      <p className="mb-4 text-sm text-steel">
        {keyLabel(binds.mouse)} liga ou desliga o mouse. Desligado, {keyLabel(binds.turretLeft)} e {keyLabel(binds.turretRight)} giram a torre e {keyLabel(binds.center)} centraliza. Ligado, o mouse gira a torre e a câmera juntas. O clique atira.
      </p>
      <div className="mb-4 border border-line bg-panel px-3 py-3">
        <Sensitivity value={sensitivity} onChange={onSensitivity} />
        <p className="mt-2 text-xs text-steel">Baixo gira devagar. Alto acompanha o mouse de perto. O padrão é 30.</p>
      </div>
      <button
        type="button"
        className="mb-4 flex min-h-11 w-full items-center justify-between border border-line bg-panel px-3 text-left"
        onClick={() => onChange({ ...binds, mouseAim: !binds.mouseAim })}
      >
        <span>Mouse</span>
        <span className="text-copper">{binds.mouseAim ? "Ligado" : "Desligado"}</span>
      </button>
      <ul className="border border-line">
        {rows.map((row, i) => (
          <li key={row.id} className={i > 0 ? "border-t border-line" : ""}>
            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-between px-3 text-left hover:bg-panel"
              onClick={() => setListen(row.id)}
            >
              <span>{row.label}</span>
              <span className="font-display text-copper">
                {listen === row.id ? "..." : keyLabel(String(binds[row.id]))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Chooser({
  title,
  options,
  selected,
  onPick,
}: {
  title: string;
  options: { id: string; name: string; note: string; blurb: string }[];
  selected: string;
  onPick: (id: string) => void;
}) {
  const current = options.find((o) => o.id === selected);
  return (
    <div>
      <p className="mb-2 font-display text-sm tracking-[0.16em] text-steel uppercase">{title}</p>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onPick(o.id)}
            className={`min-h-11 shrink-0 border px-3 font-display ${o.id === selected ? "border-copper bg-ink text-copper" : "border-line bg-ink text-paper"}`}
          >
            {o.name}
            <span className="ml-2 text-xs text-steel">{o.note}</span>
          </button>
        ))}
      </div>
      {current ? <p className="text-sm text-steel">{current.blurb}</p> : null}
    </div>
  );
}
