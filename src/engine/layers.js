// The pictures of the town, in the order of the texture arrays, and how large each one is (metres for u = 1 and v = 1).
// ROCK: how strongly the close-up grain of cut stone shows on it.
export const TOWN = ['s0', 's1', 'k0', 'p0', 'w0', 'w1', 'gA', 'gB', 'gC', 'gD', 'st', 'pl', 'zn', 'rf', 'sign', 'sign2', 'awn', 'flat', 'far', 'rail', 'rails', 'flag'];
export const LAY = Object.fromEntries(TOWN.map((k, i) => [k, i])); LAY.k1 = LAY.s1;
export const SIZE = { s0: [12, 3.1], s1: [12, 3.1], k0: [12, 3.1], p0: [12, 3.1], w0: [12, 3.1], w1: [12, 3.1], gA: [12, 4.2], gB: [12, 4.2], gC: [12, 4.2], gD: [12, 4.2], st: [4, 4], pl: [9, 9], zn: [4, 4], rf: [12, 3.3], sign: [5, 5], sign2: [5, 5], awn: [0.4, 1], flat: [1, 1], far: [9.6, 24], rail: [1, 1], rails: [12, 3.1], flag: [1, 1] };
export const ROCK = { s0: 1, s1: 1, k0: 0.8, p0: 0.7, gA: 1, gB: 1, gC: 1, gD: 1, st: 1, pl: 1, zn: 0.35, rf: 0.4 };
// how a matter writes into the buffer: k 1 = windows that light up one by one, 2 = shines at night as it is painted, 3 = a lamp
export const MATTER = {
  s0: { l: LAY.s0, clamp: true, k: 1 }, s1: { l: LAY.s1, clamp: true, k: 1 }, k0: { l: LAY.k0, clamp: true, k: 1 }, k1: { l: LAY.s1, clamp: true, k: 1 }, p0: { l: LAY.p0, clamp: true, k: 1 }, w0: { l: LAY.w0, clamp: true, k: 1 }, w1: { l: LAY.w1, clamp: true, k: 1 },
  gA: { l: LAY.gA, clamp: true }, gB: { l: LAY.gB, clamp: true }, gC: { l: LAY.gC, clamp: true }, gD: { l: LAY.gD, clamp: true }, st: { l: LAY.st }, pl: { l: LAY.pl }, zn: { l: LAY.zn }, rf: { l: LAY.rf, clamp: true },
  sign: { l: LAY.sign, r: 100, k: 2 }, sign2: { l: LAY.sign2, r: 100, k: 2 }, awn: { l: LAY.awn, r: 220 }, wood: { l: LAY.flat, r: 88 }, brass: { l: LAY.flat, r: 82, m: 200 }, lampS: { l: LAY.flat, r: 120, k: 3 }, far: { l: LAY.far, r: 60, m: 20, k: 2 },
  rail: { l: LAY.rail, r: 115, m: 150 }, rails: { l: LAY.rails, r: 115, m: 150 }, flag: { l: LAY.flag, r: 128, k: 2 },
};
export const CUT = { rail: 1, rails: 1, flag: 1 };                          // matters with holes in them: drawn in a buffer of their own
// the ground
export const GROUND = ['asphalt', 'cobble', 'paving', 'kerb', 'grass', 'st', 'flat'];
export const GLAY = Object.fromEntries(GROUND.map((k, i) => [k, i]));
