export type HullId = "lince" | "vanguarda" | "muralha";
export type TurretId = "agulha" | "uivo" | "estilhaco" | "trilho";
export type PaintId = "cobre" | "geleira" | "brasa" | "eclipse";
export type SupplyId = "solda" | "sobrecarga" | "egide";

export type Loadout = {
  hull: HullId;
  turret: TurretId;
  paint: PaintId;
};

export type HullDef = {
  id: HullId;
  name: string;
  role: string;
  blurb: string;
  hp: number;
  speed: number;
  turn: number;
  accel: number;
  radius: number;
  len: number;
  wid: number;
  nose: number;
};

export type TurretDef = {
  id: TurretId;
  name: string;
  role: string;
  blurb: string;
  damage: number;
  reload: number;
  speed: number;
  range: number;
  spread: number;
  pellets: number;
  splash: number;
  splashDmg: number;
  bulletR: number;
  turn: number;
  barrel: number;
  barrelW: number;
  barrels: number;
  comfort: number;
};

export type PaintDef = {
  id: PaintId;
  name: string;
  blurb: string;
  body: string;
  dark: string;
  trim: string;
  glow: string;
};

export type SupplyDef = {
  id: SupplyId;
  name: string;
  key: string;
  blurb: string;
};

export type Archetype = {
  id: string;
  name: string;
  hull: HullId;
  turret: TurretId;
  paint: PaintId;
  summary: string;
  play: string;
  beats: string;
  loses: string;
};
