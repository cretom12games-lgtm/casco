import type {
  Archetype,
  HullDef,
  HullId,
  PaintDef,
  PaintId,
  SupplyDef,
  SupplyId,
  TurretDef,
  TurretId,
} from "./types.ts";

export const HULLS: Record<HullId, HullDef> = {
  lince: {
    id: "lince",
    name: "Lince",
    role: "Flanco",
    blurb: "Leve, gira no lugar e sai do splash antes do segundo tiro.",
    hp: 860,
    speed: 292,
    turn: 2.75,
    accel: 720,
    radius: 22,
    len: 46,
    wid: 30,
    nose: 11,
  },
  vanguarda: {
    id: "vanguarda",
    name: "Vanguarda",
    role: "Flex",
    blurb: "O meio-termo. Não ganha nenhum extremo, não perde feio nenhum.",
    hp: 1240,
    speed: 214,
    turn: 1.95,
    accel: 460,
    radius: 26,
    len: 54,
    wid: 36,
    nose: 8,
  },
  muralha: {
    id: "muralha",
    name: "Muralha",
    role: "Aríete",
    blurb: "Largo e teimoso. Entra no cone do inimigo e ainda sobra casco.",
    hp: 1780,
    speed: 158,
    turn: 1.38,
    accel: 300,
    radius: 31,
    len: 52,
    wid: 46,
    nose: 5,
  },
};

export const TURRETS: Record<TurretId, TurretDef> = {
  agulha: {
    id: "agulha",
    name: "Agulha",
    role: "Assédio",
    blurb: "Rajada curta e certeira. Ganha quem dança, perde quem troca parado.",
    damage: 46,
    reload: 0.28,
    speed: 760,
    range: 820,
    spread: 0.045,
    pellets: 1,
    splash: 0,
    splashDmg: 0,
    bulletR: 3.5,
    turn: 7.2,
    barrel: 34,
    barrelW: 3,
    barrels: 1,
    comfort: 400,
  },
  uivo: {
    id: "uivo",
    name: "Uivo",
    role: "Controle",
    blurb: "Canhão com splash. Punir quem divide cobertura.",
    damage: 92,
    reload: 0.82,
    speed: 480,
    range: 680,
    spread: 0.02,
    pellets: 1,
    splash: 52,
    splashDmg: 64,
    bulletR: 5.5,
    turn: 3.4,
    barrel: 26,
    barrelW: 7,
    barrels: 1,
    comfort: 300,
  },
  estilhaco: {
    id: "estilhaco",
    name: "Estilhaço",
    role: "Emboscada",
    blurb: "Sete balas num cone curto. Um clique apaga quem encostou.",
    damage: 30,
    reload: 0.92,
    speed: 560,
    range: 250,
    spread: 0.62,
    pellets: 7,
    splash: 0,
    splashDmg: 0,
    bulletR: 3.2,
    turn: 3.8,
    barrel: 16,
    barrelW: 3.5,
    barrels: 3,
    comfort: 128,
  },
  trilho: {
    id: "trilho",
    name: "Trilho",
    role: "Linha",
    blurb: "Tiro lento de recarregar e difícil de errar o vão. Um acerto vira a luta.",
    damage: 290,
    reload: 1.72,
    speed: 1500,
    range: 1040,
    spread: 0.008,
    pellets: 1,
    splash: 0,
    splashDmg: 0,
    bulletR: 2.6,
    turn: 2.15,
    barrel: 42,
    barrelW: 2.4,
    barrels: 1,
    comfort: 560,
  },
};

export const PAINTS: Record<PaintId, PaintDef> = {
  cobre: {
    id: "cobre",
    name: "Cobre",
    blurb: "Oficina. Sem bônus — só leitura no pátio.",
    body: "#d4924e",
    dark: "#6e451f",
    trim: "#f3d7b0",
    glow: "#e3924a",
  },
  geleira: {
    id: "geleira",
    name: "Geleira",
    blurb: "Aço frio. Some um pouco contra o concreto.",
    body: "#9fd0dc",
    dark: "#355e68",
    trim: "#e7f6fb",
    glow: "#5ee0c8",
  },
  brasa: {
    id: "brasa",
    name: "Brasa",
    blurb: "Quente e óbvio. O inimigo te vê, e você também.",
    body: "#e15a3a",
    dark: "#6a2818",
    trim: "#ffd0c4",
    glow: "#ff784e",
  },
  eclipse: {
    id: "eclipse",
    name: "Eclipse",
    blurb: "Violeta de forja. Contraste alto na mira.",
    body: "#7a76a4",
    dark: "#2a283c",
    trim: "#e4e0ff",
    glow: "#c4bee8",
  },
};

export const SUPPLIES: Record<SupplyId, SupplyDef> = {
  solda: {
    id: "solda",
    name: "Solda",
    key: "1",
    blurb: "Recupera 40% do casco na hora.",
  },
  sobrecarga: {
    id: "sobrecarga",
    name: "Sobrecarga",
    key: "2",
    blurb: "Seis segundos mais rápido, inclusive na ré.",
  },
  egide: {
    id: "egide",
    name: "Égide",
    key: "3",
    blurb: "Escudo de 260 que absorve antes da vida.",
  },
};

export const HULL_LIST = Object.values(HULLS);
export const TURRET_LIST = Object.values(TURRETS);
export const PAINT_LIST = Object.values(PAINTS);

export const START_SUPPLIES = 2;
export const MAX_SUPPLIES = 3;
export const MATCH_SECONDS = 180;
export const FRAG_LIMIT = 12;
export const OVERDRIVE_TIME = 6;
export const SHIELD_HP = 260;
export const HEAL_FRACTION = 0.4;

export const ARCHETYPES: Archetype[] = [
  {
    id: "assedio",
    name: "Assédio",
    hull: "lince",
    turret: "agulha",
    paint: "geleira",
    summary: "Chip constante. Você não troca, você cobra pedágio.",
    play: "Circule no limite da Agulha. Se o Trilho disparar, atravesse a linha de tiro — a recarga dele é a sua janela. Sobrecarga para sair do splash do Uivo.",
    beats: "Muralha e quem planta o casco no vão.",
    loses: "Estilhaço se você entrar no cone. Não cace dentro da oficina.",
  },
  {
    id: "ariete",
    name: "Aríete",
    hull: "muralha",
    turret: "estilhaco",
    paint: "brasa",
    summary: "Fecha a distância e apaga o alvo num clique.",
    play: "Use o muro como porta. Égide na entrada, Solda depois do trade. Não atravesse o pátio aberto: o Trilho está esperando esse erro.",
    beats: "Lince que chega perto e qualquer um parado num canto.",
    loses: "Linha longa. Se a vida cair antes de encostar, recue.",
  },
  {
    id: "linha",
    name: "Linha",
    hull: "vanguarda",
    turret: "trilho",
    paint: "eclipse",
    summary: "Um acerto paga a recarga. Errou, você é alvo.",
    play: "Segure o vão central e os corredores retos. Recue se o Estilhaço dobrar a quina. Não desperdice o tiro em esteira.",
    beats: "Quem cruza reto e a Muralha sem cobertura.",
    loses: "Agulha que muda de eixo entre os seus tiros.",
  },
  {
    id: "bigorna",
    name: "Bigorna",
    hull: "muralha",
    turret: "uivo",
    paint: "cobre",
    summary: "Ganha a troca longa e o canto. Perde a perseguição.",
    play: "Trave corredor. O splash pune dois cascos na mesma cobertura. Não cace Lince no aberto — você não alcança.",
    beats: "Quem briga de frente e duplas dividindo muro.",
    loses: "Assédio paciente. Se a torre não acompanha, você só anda.",
  },
];

export const BULLET_COLOR: Record<TurretId, string> = {
  agulha: "#efe7d8",
  uivo: "#e3924a",
  estilhaco: "#ffb088",
  trilho: "#5ee0c8",
};

export function turretDps(id: TurretId): number {
  const t = TURRETS[id];
  return (t.damage * t.pellets) / t.reload;
}

export function burst(id: TurretId): number {
  const t = TURRETS[id];
  return t.damage * t.pellets;
}
