// Motorcycles. Seven generic machines (no brand, no logo) described as data — wheelbase, steering head, riding position, bodywork
// sections, frame tubes, exhaust — and assembled by one builder into a few merged meshes. buildBike(spec) returns a bike whose model,
// colours, accessories and rider can be changed afterwards with set(): the garage, the wardrobe and the other players all use it.
// Frame: +z forward, +y up, the rider's right is -x. Origin on the ground, between the wheels.
import * as THREE from 'three/webgpu';
import { V, loft, fender, box as boxR, boxLow, ell as ellR, lathe, rod, tube, ringX, makeBag, disposeTree } from './shape.js';
import { buildRider } from './human.js';

export const FINISHES = { brillant: [0.5, 0.3, 1], mat: [0.12, 0.72, 0], metal: [0.96, 0.22, 0.55] };       // metalness, roughness, clearcoat
/* A model. ax: axles (front, rear z)   rf rr wf wr: wheel radii and widths   head: top of the steering head [y, z]   pose: the rider
   body: lofted parts [material, sections, options]   frame: tubes [[a], [b], radius, material] (both sides when off-centre)
   pipes: exhaust headers   can: silencer [a, b, r1, r2]   opts: accessories fitted as standard   can: which accessories exist */
export const MODELS = {
  gt: { name: 'Routière', ax: [0.78, -0.78], rf: 0.3, rr: 0.3, wf: 0.12, wr: 0.18, spokes: 'alloy', head: [1.0, 0.44], fork: 'std', discs: 2, bars: 'flat', lamp: 'wide', lampAt: [0.84, 0.9], engine: 'i4', engW: 0.34, eng: [0.48, 0.08], pivot: [0.42, -0.22], chain: 0,
    pose: { hip: [0.89, -0.32], tor: 0.22, grip: [0.36, 1.1, 0.22], peg: [0.21, 0.37, -0.16] },
    body: [['paint', [[0.4, 0.88, 0.3, 0.2], [0.2, 0.92, 0.4, 0.26], [0.0, 0.91, 0.4, 0.26], [-0.17, 0.84, 0.3, 0.16]], { e: 2.8, lift: 0.2 }],
      ['paint', [[0.94, 0.8, 0.08, 0.08], [0.82, 0.84, 0.4, 0.3], [0.64, 0.86, 0.56, 0.44], [0.44, 0.84, 0.6, 0.48]], { e: 2.8 }],
      ['paint', [[0.56, 0.5, 0.04, 0.5, 4, 0.25], [0.24, 0.46, 0.04, 0.46, 4, 0.24], [-0.1, 0.44, 0.04, 0.3, 4, 0.19]], { mirror: 1 }],
      ['black', [[0.5, 0.26, 0.34, 0.12], [0.1, 0.22, 0.34, 0.12], [-0.26, 0.26, 0.22, 0.1]], { e: 3 }],
      ['seat', [[-0.14, 0.775, 0.24, 0.05], [-0.32, 0.76, 0.34, 0.08], [-0.54, 0.775, 0.32, 0.08], [-0.62, 0.83, 0.32, 0.08], [-0.92, 0.84, 0.26, 0.07]], { e: 3.4 }],
      ['paint', [[-0.4, 0.72, 0.26, 0.1], [-0.72, 0.76, 0.28, 0.12], [-1.02, 0.79, 0.16, 0.08]], { e: 3 }]],
    frame: [[[0.12, 0.84, 0.36], [0.16, 0.5, -0.18], 0.028, 'black']],
    pipes: [[[-0.1, 0.5, 0.28], [-0.12, 0.28, 0.24], [-0.16, 0.26, -0.2]]], can: [[-0.19, 0.28, -0.24], [-0.24, 0.36, -0.92], 0.05, 0.065],
    fender: ['hug', 'hug'], tail: [0.8, -1.04], plate: [0.58, -1.08, 0.2], dash: [1.06, 0.52, 0.7, 0.2], mir: [0.4, 1.1, 0.66, 'fair'],
    opts: { screen: 2, cases: 1 }, has: ['screen', 'cases', 'top', 'guards', 'can'], scr: { z: 0.76, y: 1.0, w: 0.4, len: 0.18, rise: 0.2 }, col: [0x7a1420, 0x1a1c20] },
  roadster: { name: 'Roadster', ax: [0.73, -0.71], rf: 0.3, rr: 0.3, wf: 0.12, wr: 0.18, spokes: 'alloy', head: [0.98, 0.42], fork: 'usd', discs: 2, bars: 'flat', lamp: 'round', lampAt: [0.88, 0.6], lampOn: 'steer', engine: 'i2', eng: [0.48, 0.08], rad: [0.56, 0.4, 0.3, 0.26], pivot: [0.42, -0.2], chain: 1,
    pose: { hip: [0.89, -0.3], tor: 0.3, grip: [0.37, 1.07, 0.26], peg: [0.2, 0.36, -0.18] },
    body: [['paint', [[0.4, 0.86, 0.16, 0.14], [0.3, 0.88, 0.31, 0.22], [0.12, 0.88, 0.37, 0.26], [-0.04, 0.85, 0.3, 0.2], [-0.15, 0.8, 0.2, 0.1]], { e: 2.7, lift: 0.25 }],
      ['seat', [[-0.1, 0.78, 0.2, 0.05], [-0.26, 0.765, 0.3, 0.07], [-0.5, 0.775, 0.28, 0.07], [-0.63, 0.82, 0.25, 0.07], [-0.88, 0.84, 0.17, 0.05]], { e: 3.2 }],
      ['paint', [[-0.42, 0.72, 0.2, 0.09], [-0.7, 0.76, 0.22, 0.1], [-0.95, 0.805, 0.1, 0.05]], { e: 3 }],
      ['black', [[-0.1, 0.64, 0.03, 0.2, 3.5, 0.15], [-0.42, 0.68, 0.03, 0.1, 3.5, 0.14]], { mirror: 1 }]],
    frame: [[[0.03, 0.9, 0.4], [0.15, 0.64, 0.12], 0.018, 'paint2'], [[0.15, 0.64, 0.12], [0.13, 0.42, -0.2], 0.018, 'paint2'], [[0.04, 0.84, 0.36], [0.15, 0.5, 0.3], 0.016, 'paint2'], [[0.15, 0.5, 0.3], [0.15, 0.64, 0.12], 0.014, 'paint2'], [[0.11, 0.7, -0.18], [0.1, 0.76, -0.86], 0.014, 'black'], [[0.13, 0.46, -0.2], [0.1, 0.74, -0.6], 0.012, 'black']],
    pipes: [[[-0.07, 0.52, 0.28], [-0.09, 0.34, 0.3], [-0.12, 0.24, 0.1], [-0.16, 0.27, -0.22]], [[0.07, 0.52, 0.28], [0.06, 0.32, 0.3], [-0.04, 0.22, 0.1], [-0.15, 0.26, -0.2]]], can: [[-0.17, 0.28, -0.22], [-0.21, 0.45, -0.78], 0.045, 0.058],
    fender: ['hug', 'hug'], tail: [0.8, -0.97], plate: [0.58, -1.04, 0.3], dash: [1.02, 0.5, 0.75, 0.16], mir: [0.44, 1.2, 0.28, 'bar'],
    opts: {}, has: ['screen', 'cases', 'top', 'guards', 'crash', 'can'], scr: { z: 0.6, y: 0.98, w: 0.3, len: 0.14, rise: 0.16 }, col: [0xb3261e, 0x1a1c20] },
  sport: { name: 'Sportive', ax: [0.71, -0.7], rf: 0.3, rr: 0.3, wf: 0.12, wr: 0.19, spokes: 'alloy', head: [0.9, 0.44], fork: 'usd', discs: 2, bars: 'clip', lamp: 'twin', lampAt: [0.8, 0.84], engine: 'i4', engW: 0.3, eng: [0.48, 0.08], pivot: [0.44, -0.2], chain: 1,
    pose: { hip: [0.91, -0.36], tor: 0.85, grip: [0.3, 0.9, 0.38], peg: [0.2, 0.44, -0.34], look: 0.22 },
    body: [['paint', [[0.36, 0.9, 0.2, 0.16], [0.22, 0.95, 0.34, 0.24], [0.02, 0.94, 0.36, 0.26], [-0.17, 0.86, 0.26, 0.16]], { e: 2.6, lift: 0.2 }],
      ['paint', [[0.92, 0.76, 0.05, 0.06], [0.8, 0.79, 0.3, 0.24], [0.62, 0.8, 0.42, 0.34], [0.42, 0.78, 0.44, 0.36]], { e: 2.8 }],
      ['paint', [[0.52, 0.52, 0.035, 0.48, 4, 0.2], [0.2, 0.47, 0.035, 0.44, 4, 0.21], [-0.14, 0.44, 0.035, 0.28, 4, 0.17]], { mirror: 1 }],
      ['paint2', [[0.46, 0.25, 0.3, 0.12], [0.05, 0.2, 0.32, 0.12], [-0.3, 0.25, 0.2, 0.1]], { e: 3 }],
      ['seat', [[-0.15, 0.795, 0.22, 0.05], [-0.3, 0.79, 0.3, 0.06], [-0.5, 0.81, 0.26, 0.06]], { e: 3.2 }],
      ['paint', [[-0.38, 0.8, 0.24, 0.1], [-0.66, 0.93, 0.24, 0.14], [-0.86, 0.99, 0.16, 0.1], [-1.0, 1.01, 0.05, 0.04]], { e: 2.8 }],
      ['seat', [[-0.56, 0.99, 0.16, 0.04], [-0.8, 1.04, 0.14, 0.04]], { e: 3.2 }]],
    frame: [[[0.1, 0.84, 0.36], [0.16, 0.5, -0.16], 0.03, 'alloy']],
    pipes: [[[-0.1, 0.5, 0.28], [-0.1, 0.3, 0.26], [-0.1, 0.24, -0.1]]], can: [[-0.15, 0.3, -0.3], [-0.2, 0.42, -0.66], 0.05, 0.062],
    fender: ['hug', 'hug'], tail: [0.99, -1.0], plate: [0.72, -1.02, 0.3], dash: [0.93, 0.56, 0.9, 0.15], mir: [0.33, 1.02, 0.62, 'fair'],
    opts: { screen: 1 }, has: ['screen', 'can'], scr: { z: 0.74, y: 0.9, w: 0.3, len: 0.2, rise: 0.1 }, col: [0x1b4fd6, 0xe9e9e6] },
  trail: { name: 'Trail', ax: [0.8, -0.76], rf: 0.34, rr: 0.31, wf: 0.1, wr: 0.16, spokes: 'wire', head: [1.06, 0.44], fork: 'usd', discs: 2, bars: 'wide', lamp: 'beak', lampAt: [0.98, 0.66], engine: 'i2', eng: [0.5, 0.08], rad: [0.6, 0.4, 0.3, 0.26], pivot: [0.44, -0.2], chain: 1, rack: 1,
    pose: { hip: [0.95, -0.3], tor: 0.17, grip: [0.4, 1.17, 0.2], peg: [0.21, 0.42, -0.18] },
    body: [['paint', [[0.46, 0.9, 0.2, 0.2], [0.3, 0.97, 0.4, 0.3], [0.08, 0.97, 0.42, 0.32], [-0.1, 0.9, 0.3, 0.2], [-0.19, 0.85, 0.2, 0.1]], { e: 3, lift: 0.15 }],
      ['paint', [[0.5, 0.88, 0.22, 0.09], [0.76, 0.84, 0.17, 0.06], [1.0, 0.78, 0.06, 0.03]], { e: 3 }],
      ['paint2', [[0.5, 0.74, 0.03, 0.3, 4, 0.19], [0.24, 0.72, 0.03, 0.26, 4, 0.2]], { mirror: 1 }],
      ['seat', [[-0.14, 0.83, 0.22, 0.05], [-0.3, 0.82, 0.32, 0.08], [-0.52, 0.83, 0.3, 0.08], [-0.6, 0.88, 0.28, 0.07], [-0.86, 0.89, 0.22, 0.06]], { e: 3.4 }],
      ['black', [[-0.4, 0.77, 0.2, 0.1], [-0.7, 0.81, 0.22, 0.1], [-0.96, 0.84, 0.12, 0.05]], { e: 3 }],
      ['alloy', [[0.36, 0.24, 0.26, 0.05], [0.1, 0.2, 0.3, 0.05], [-0.16, 0.24, 0.24, 0.05]], { e: 4 }]],
    frame: [[[0.03, 0.96, 0.42], [0.15, 0.66, 0.12], 0.018, 'black'], [[0.15, 0.66, 0.12], [0.13, 0.44, -0.2], 0.018, 'black'], [[0.11, 0.75, -0.2], [0.11, 0.83, -0.92], 0.015, 'black'], [[0.13, 0.48, -0.2], [0.11, 0.8, -0.62], 0.012, 'black']],
    pipes: [[[-0.07, 0.54, 0.28], [-0.1, 0.34, 0.3], [-0.14, 0.3, 0.0], [-0.17, 0.5, -0.3]]], can: [[-0.18, 0.52, -0.32], [-0.21, 0.72, -0.86], 0.05, 0.062],
    fender: ['hug', 'hug'], tail: [0.86, -0.98], plate: [0.64, -1.06, 0.3], dash: [1.14, 0.48, 0.7, 0.17], mir: [0.47, 1.32, 0.22, 'bar'],
    opts: { screen: 2, guards: 1, crash: 1 }, has: ['screen', 'cases', 'top', 'guards', 'crash', 'can'], scr: { z: 0.62, y: 1.08, w: 0.32, len: 0.14, rise: 0.18 }, col: [0xd9a514, 0x1a1c20] },
  custom: { name: 'Custom', ax: [0.95, -0.78], rf: 0.33, rr: 0.3, wf: 0.1, wr: 0.21, spokes: 'wire', head: [0.95, 0.46], fork: 'std', discs: 1, bars: 'pull', lamp: 'round', lampAt: [0.84, 0.66], lampOn: 'steer', lampR: 0.1, engine: 'v2', eng: [0.46, 0.04], pivot: [0.4, -0.28], chain: 1, shocks: 2,
    pose: { hip: [0.77, -0.36], tor: -0.02, grip: [0.36, 1.02, 0.02], peg: [0.25, 0.34, 0.3], splay: 0.5, toe: 0.3 },
    body: [['paint', [[0.36, 0.84, 0.12, 0.1], [0.22, 0.87, 0.3, 0.2], [0.0, 0.85, 0.34, 0.22], [-0.2, 0.79, 0.22, 0.13], [-0.3, 0.75, 0.1, 0.05]], { e: 2.3, lift: 0.3 }],
      ['seat', [[-0.18, 0.66, 0.24, 0.05], [-0.36, 0.64, 0.34, 0.08], [-0.56, 0.67, 0.3, 0.08], [-0.63, 0.7, 0.2, 0.05]], { e: 3 }],
      ['seat', [[-0.66, 0.72, 0.2, 0.04], [-0.86, 0.7, 0.2, 0.05], [-0.98, 0.67, 0.14, 0.03]], { e: 3.2 }],
      ['black', [[-0.08, 0.6, 0.03, 0.16, 3, 0.16], [-0.3, 0.58, 0.03, 0.2, 3, 0.16]], { mirror: 1 }]],
    frame: [[[0.03, 0.88, 0.44], [0.13, 0.3, 0.42], 0.02, 'black'], [[0.13, 0.3, 0.42], [0.13, 0.26, -0.2], 0.02, 'black'], [[0.03, 0.9, 0.42], [0.08, 0.7, -0.3], 0.02, 'black'], [[0.08, 0.7, -0.3], [0.13, 0.4, -0.28], 0.02, 'black'], [[0.1, 0.64, -0.34], [0.12, 0.6, -0.9], 0.014, 'black']],
    pipes: [[[-0.1, 0.5, 0.2], [-0.16, 0.3, 0.26], [-0.2, 0.26, 0.0], [-0.21, 0.27, -0.5], [-0.22, 0.3, -1.0]], [[-0.1, 0.5, -0.12], [-0.17, 0.36, -0.1], [-0.2, 0.34, -0.4], [-0.22, 0.38, -0.95]]], pipeR: 0.032, pipeMat: 'alloy',
    fender: ['hug', 'fat'], tail: [0.6, -1.08], plate: [0.48, -1.12, 0.1], dash: [0.98, 0.3, 1.0, 0.11], mir: [0.42, 1.14, 0.06, 'bar'],
    opts: {}, has: ['screen', 'cases', 'crash'], scr: { z: 0.62, y: 0.98, w: 0.36, len: 0.1, rise: 0.28 }, col: [0x16171a, 0xb9bcc0] },
  scoot: { name: 'Scooter', ax: [0.66, -0.62], rf: 0.21, rr: 0.21, wf: 0.11, wr: 0.13, spokes: 'solid', head: [0.9, 0.44], fork: 'std', forkTop: 0.4, discs: 1, discR: 0.1, bars: 'scoot', lamp: 'scoot', lampAt: [0.68, 0.585], engine: 'cvt', eng: [0.3, -0.36], pivot: [0.3, -0.2], chain: 0, shocks: 1,
    pose: { hip: [0.87, -0.3], tor: 0.2, grip: [0.3, 1.0, 0.2], peg: [0.13, 0.33, 0.12], splay: 0.25, toe: 0.2 },
    body: [['paint', [[0.56, 0.6, 0.3, 0.5], [0.5, 0.62, 0.42, 0.62], [0.42, 0.64, 0.44, 0.66], [0.36, 0.64, 0.4, 0.6]], { e: 3.2, lift: 0.3 }],
      ['black', [[0.4, 0.31, 0.38, 0.06], [0.1, 0.3, 0.4, 0.06], [-0.14, 0.31, 0.36, 0.08]], { e: 4 }],
      ['paint', [[-0.06, 0.5, 0.28, 0.36], [-0.3, 0.53, 0.38, 0.46], [-0.6, 0.55, 0.36, 0.42], [-0.9, 0.6, 0.16, 0.22]], { e: 3, lift: -0.1 }],
      ['seat', [[-0.08, 0.74, 0.24, 0.06], [-0.34, 0.74, 0.34, 0.08], [-0.6, 0.76, 0.32, 0.08], [-0.82, 0.77, 0.24, 0.06]], { e: 3.4 }],
      ['paint', [[0.34, 0.96, 0.3, 0.12], [0.26, 1.0, 0.36, 0.16], [0.16, 0.98, 0.3, 0.1]], { e: 3, on: 'steer' }]],
    frame: [], pipes: [], can: [[-0.16, 0.26, -0.3], [-0.19, 0.3, -0.78], 0.05, 0.06],
    fender: ['hug', 'none'], tail: [0.64, -0.92], plate: [0.48, -0.96, 0.15], dash: [1.075, 0.2, 0.9, 0.14, 'steer'], mir: [0.36, 1.2, 0.2, 'bar'],
    opts: {}, has: ['screen', 'top', 'guards'], scr: { z: 0.5, y: 0.96, w: 0.36, len: 0.1, rise: 0.3 }, col: [0xe9e9e6, 0x1a1c20] },
  motard: { name: 'Supermotard', ax: [0.76, -0.72], rf: 0.3, rr: 0.3, wf: 0.11, wr: 0.15, spokes: 'wire', head: [1.08, 0.42], fork: 'usd', discs: 1, discR: 0.15, bars: 'wide', lamp: 'plate', lampAt: [1.0, 0.56], lampOn: 'steer', engine: 'single', eng: [0.5, 0.06], rad: [0.64, 0.36, 0.24, 0.22], pivot: [0.46, -0.2], chain: 1,
    pose: { hip: [0.99, -0.2], tor: 0.12, grip: [0.4, 1.17, 0.28], peg: [0.2, 0.44, -0.2] },
    body: [['paint', [[0.42, 0.9, 0.14, 0.14], [0.3, 0.95, 0.3, 0.24], [0.1, 0.95, 0.3, 0.22], [-0.06, 0.9, 0.22, 0.1]], { e: 3, lift: 0.1 }],
      ['paint2', [[0.56, 0.78, 0.03, 0.26, 4, 0.17], [0.3, 0.74, 0.03, 0.3, 4, 0.18], [0.1, 0.72, 0.03, 0.16, 4, 0.16]], { mirror: 1 }],
      ['seat', [[0.12, 0.88, 0.16, 0.04], [-0.2, 0.865, 0.24, 0.07], [-0.6, 0.87, 0.22, 0.07], [-0.92, 0.89, 0.14, 0.04]], { e: 3.4 }],
      ['paint', [[-0.28, 0.815, 0.2, 0.1], [-0.7, 0.83, 0.18, 0.09], [-1.0, 0.87, 0.08, 0.04]], { e: 3 }],
      ['paint2', [[-0.3, 0.76, 0.03, 0.15, 4, 0.115], [-0.72, 0.79, 0.03, 0.11, 4, 0.105]], { mirror: 1 }],
      ['paint', [[0.5, 0.86, 0.14, 0.03], [0.82, 0.87, 0.18, 0.035], [1.12, 0.82, 0.1, 0.02]], { e: 3, on: 'steer' }]],
    frame: [[[0.03, 0.98, 0.4], [0.14, 0.7, 0.1], 0.018, 'paint2'], [[0.14, 0.7, 0.1], [0.13, 0.46, -0.2], 0.018, 'paint2'], [[0.03, 0.9, 0.38], [0.1, 0.3, 0.3], 0.016, 'paint2'], [[0.1, 0.3, 0.3], [0.13, 0.42, -0.2], 0.016, 'paint2'], [[0.11, 0.78, -0.2], [0.09, 0.83, -0.9], 0.014, 'alloy']],
    pipes: [[[-0.04, 0.6, 0.22], [-0.12, 0.5, 0.3], [-0.16, 0.6, 0.0], [-0.14, 0.7, -0.42]]], can: [[-0.14, 0.7, -0.44], [-0.15, 0.78, -0.92], 0.045, 0.055],
    fender: ['none', 'hug'], tail: [0.86, -1.0], plate: [0.64, -1.04, 0.3], dash: [1.14, 0.44, 0.75, 0.12], mir: [0.46, 1.3, 0.3, 'bar'],
    opts: { guards: 1 }, has: ['guards', 'can'], scr: { z: 0.56, y: 1.1, w: 0.24, len: 0.06, rise: 0.12 }, col: [0xe8621a, 0xf0f0ec] },
};
// Collector machines: the frames above with another stance, other bars, wheels, lamps and colours.
// To add one: a line here, its id at the end of MODEL_IDS (content/custom.js), and a bike in content/bikes.js.
{ const variant = (base, o) => Object.assign({}, MODELS[base], o);
  MODELS.retro = variant('scoot', { name: 'Scooter rétro', has: ['screen', 'top'], opts: {}, col: [0x1f8f8a, 0xeeeeea] });
  MODELS.cafe = variant('roadster', { name: 'Café racer', bars: 'clip', spokes: 'wire', fender: ['hug', 'none'], has: ['crash', 'can'], opts: {}, col: [0x0e3a27, 0xc9b79a] });
  MODELS.bobber = variant('custom', { name: 'Bobber', bars: 'flat', fender: ['none', 'fat'], wf: 0.15, rf: 0.31, has: ['crash'], opts: {}, col: [0x16171a, 0xa8842c] });
  MODELS.scrambler = variant('motard', { name: 'Scrambler', lamp: 'round', fender: ['hug', 'hug'], rf: 0.32, wf: 0.12, wr: 0.16, has: ['guards', 'can'], opts: {}, col: [0xc9b79a, 0x7a1420] });
  MODELS.endurance = variant('sport', { name: 'Endurance', has: ['screen', 'can'], opts: { screen: 2, can: 1 }, col: [0xeeeeea, 0xb3261e] }); }
export const defaultSpec = model => ({ model, paint: MODELS[model].col[0], paint2: MODELS[model].col[1], finish: 'brillant', rim: 0x2c2f34, seat: 0x121214, plate: 'CP-750-PA', parts: { ...MODELS[model].opts } });

export function buildBike(arg = {}, lod = 0) {
  const std = o => new THREE.MeshStandardNodeMaterial(o), phys = o => new THREE.MeshPhysicalNodeMaterial(o), glow = (r, g, b) => new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(r, g, b) });
  const m = {
    paint: phys({ color: 0x7a1420, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }), paint2: phys({ color: 0x1a1c20, metalness: 0.4, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
    black: std({ color: 0x141619, roughness: 0.55, metalness: 0.1 }), rubber: std({ color: 0x0d0d0e, roughness: 0.93, metalness: 0 }), rim: std({ color: 0x2c2f34, roughness: 0.3, metalness: 0.95 }),
    alloy: std({ color: 0xc9cdd2, roughness: 0.22, metalness: 1 }), engine: std({ color: 0x43464c, roughness: 0.48, metalness: 0.85 }), dark: std({ color: 0x1d2024, roughness: 0.4, metalness: 0.8 }), fork: std({ color: 0xb89a48, roughness: 0.3, metalness: 1 }),
    disc: std({ color: 0xaab0b6, roughness: 0.3, metalness: 1, side: THREE.DoubleSide }), seat: std({ color: 0x121214, roughness: 0.88, metalness: 0 }), mirror: std({ color: 0x9aa1a8, roughness: 0.03, metalness: 1 }),
    screen: phys({ color: 0xa9bcc8, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
    head: glow(5, 4.8, 4.2), amber: glow(1.8, 0.8, 0.05), tail: glow(3, 0.15, 0.09), plate: std({ color: 0xf4f4f0, roughness: 0.5 }), dash: std({ color: 0x05080c, roughness: 0.3 }),
    jacket: std({ color: 0x1c1f24, roughness: 0.8, metalness: 0 }), trim: std({ color: 0xb9bec6, roughness: 0.55, metalness: 0.2 }), jeans: std({ color: 0x1f2a3d, roughness: 0.9, metalness: 0 }), hivis: std({ color: 0xd8e619, roughness: 0.7, metalness: 0 }),
    helmet: phys({ color: 0xeeeeea, roughness: 0.25, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 }), visor: std({ color: 0x0b0d10, roughness: 0.06, metalness: 0.9 }), skin: std({ color: 0xd9a27e, roughness: 0.75, metalness: 0 }),
    glove: std({ color: 0x131416, roughness: 0.7, metalness: 0 }), boot: std({ color: 0x101012, roughness: 0.6, metalness: 0 }), pack: std({ color: 0x1f6f6a, roughness: 0.8, metalness: 0 }),
  };
  m.paintD = m.paint.clone(); m.paintD.side = THREE.DoubleSide;                    // mudguards and panels seen from both sides; follows the paint
  /* traffic copies: a handful of materials is enough (each one is a draw call per model on the road) */
  if (lod) { m.paint.side = THREE.DoubleSide; m.alloy.side = THREE.DoubleSide; Object.assign(m, { paintD: m.paint, dark: m.black, engine: m.black, rubber: m.black, glove: m.black, boot: m.black, visor: m.black, dash: m.black, fork: m.alloy, disc: m.alloy, mirror: m.alloy, trim: m.alloy, amber: m.head }); if (lod === 1) Object.assign(m, { paint2: m.black, rim: m.black, seat: m.black }); }       /* lod 1: traffic (baked, instanced)   lod 2: another player's bike, which keeps its colours */
  const root = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group(), pivot = new THREE.Group(), steer = new THREE.Group(), front = new THREE.Group(), rear = new THREE.Group(); root.rotation.order = 'YXZ'; root.add(tilt); tilt.add(body); body.add(pivot, rear); pivot.add(steer); steer.add(front);
  const eye = V(0, 1.5, 0); let spec = null, T = null, rider = null, tris = 0, tuck = 0, hl = 0, hy = 0;
  // the little screen (speed, gear, revs) and the number plate are drawn on canvases; traffic copies do without
  let dc = null, dg = null, dt = null, pc = null, pt = null, shown = '';
  if (!lod && typeof document !== 'undefined') { dc = document.createElement('canvas'); dc.width = 256; dc.height = 128; dg = dc.getContext('2d'); dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace; m.dash = new THREE.MeshBasicNodeMaterial({ map: dt }); pc = document.createElement('canvas'); pc.width = 256; pc.height = 128; pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; m.plate = std({ map: pt, roughness: 0.5 }); }
  const dash = (kmh, gear, rpm) => { if (!dg) return; const sig = kmh + '/' + gear + '/' + rpm; if (sig === shown) return; shown = sig; dg.fillStyle = '#05080c'; dg.fillRect(0, 0, 256, 128); dg.fillStyle = '#eef3f7'; dg.font = '700 72px system-ui, Arial, sans-serif'; dg.textAlign = 'center'; dg.textBaseline = 'middle'; dg.fillText(String(kmh), 104, 54); dg.font = '600 17px system-ui, Arial, sans-serif'; dg.fillStyle = '#8fa3b5'; dg.fillText('km/h', 104, 92);
    dg.fillStyle = '#ffb23f'; dg.font = '700 56px system-ui, Arial, sans-serif'; dg.fillText(gear ? String(gear) : 'N', 212, 56); dg.fillStyle = '#16212c'; dg.fillRect(18, 108, 220, 10); dg.fillStyle = rpm > 17 ? '#ff4a3a' : rpm > 13 ? '#ffb23f' : '#4ad6a0'; dg.fillRect(18, 108, Math.min(220, rpm * 11), 10); dt.needsUpdate = true; };
  const plateText = t => { if (!pc) return; const g = pc.getContext('2d'); g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#1a3f9c'; g.fillRect(0, 0, 26, 128); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 124); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = String(t || 'CP-750-PA').toUpperCase().slice(0, 9), cut = s.length > 5 ? Math.ceil(s.length / 2) : s.length; g.font = '700 ' + (s.length > 5 ? 50 : 64) + 'px system-ui, Arial, sans-serif'; if (s.length > 5) { g.fillText(s.slice(0, cut).replace(/-$/, ''), 141, 38); g.fillText(s.slice(cut).replace(/^-/, ''), 141, 92); } else g.fillText(s, 141, 66); pt.needsUpdate = true; };

  function build() {
    const box = lod ? boxLow : boxR, ell = lod ? (a, b2, c) => ellR(a, b2, c, 7) : ellR;
    const bag = makeBag(), q = lod ? 0 : 1, n = lod ? 8 : 14, sub = lod ? 2 : 3, P = T.pose, [zf, zr] = T.ax, [hy0, hz0] = T.head, opt = { ...T.opts, ...(spec.parts || {}) }, G = P.grip, mat = k => m[k] || m.black;
    pivot.position.set(0, 0, hz0); steer.position.set(0, 0, -hz0); front.position.set(0, T.rf, zf); rear.position.set(0, T.rr, zr);
    // ---- wheels ----
    const wheel = (g, R, wid, discs, dR) => {
      const a = Math.min(wid * 0.62, R * 0.36), Rc = R - a, seg = lod ? 14 : 30, k = lod ? 4 : 9, prof = [[Rc - a * 0.4, -wid * 0.34]]; for (let i = 0; i <= k; i++) { const t = -Math.PI / 2 + Math.PI * i / k; prof.push([Rc + Math.cos(t) * a, Math.sin(t) * wid / 2]); } prof.push([Rc - a * 0.4, wid * 0.34]);
      bag.add(g, m.rubber, lathe(prof, seg).rotateZ(Math.PI / 2)); const Rr = Rc - a * 0.32;
      bag.add(g, m.rim, lathe([[Rr + 0.014, -wid * 0.37], [Rr - 0.006, -wid * 0.3], [Rr - 0.016, 0], [Rr - 0.006, wid * 0.3], [Rr + 0.014, wid * 0.37]], seg).rotateZ(Math.PI / 2)); bag.add(g, m.alloy, new THREE.CylinderGeometry(0.04, 0.04, wid * 0.95, lod ? 8 : 14).rotateZ(Math.PI / 2));
      if (T.spokes === 'wire' && !lod) { const N = 18; for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const t = i / N * Math.PI * 2, t2 = t + (i % 2 ? 0.55 : -0.55); bag.add(g, m.alloy, rod(V(s * wid * 0.24, Math.sin(t) * 0.045, Math.cos(t) * 0.045), V(s * 0.012, Math.sin(t2) * (Rr - 0.012), Math.cos(t2) * (Rr - 0.012)), 0.0035, 0.0035, 4)); } }
      else { const N = T.spokes === 'solid' ? 5 : T.spokes === 'wire' ? 6 : 5, len = Rr - 0.045, w = T.spokes === 'solid' ? 0.065 : 0.042; for (let i = 0; i < N; i++) bag.add(g, m.rim, box(0.03, len, w, 0.01).translate(0, 0.04 + len / 2, 0), 0, 0, 0, i / N * Math.PI * 2 + 0.2, 0, 0); if (!lod && T.spokes === 'alloy') for (let i = 0; i < N; i++) bag.add(g, m.rim, box(0.022, len * 0.9, 0.022, 0.008).translate(0, 0.05 + len * 0.45, 0.03), 0, 0, 0, i / N * Math.PI * 2 + 0.2 + Math.PI / N * 0.55, 0, 0); }
      for (const x of discs) { bag.add(g, m.disc, ringX(dR * 0.55, dR, lod ? 12 : 26), x, 0, 0); if (!lod) bag.add(g, m.dark, ringX(0.035, dR * 0.56, 12), x * 1.02, 0, 0); }
    };
    const fx = T.wf / 2 + 0.048, dR = T.discR || 0.15;
    wheel(front, T.rf, T.wf, T.discs === 2 ? [-(T.wf / 2 + 0.012), T.wf / 2 + 0.012] : [-(T.wf / 2 + 0.012)], dR); wheel(rear, T.rr, T.wr, [-(T.wr / 2 + 0.01)], dR * 0.82);
    // ---- front end: fork, yokes, mudguard, brakes, handlebar, lamp ----
    const axF = V(0, T.rf, zf), topF = V(0, hy0, hz0), fd = topF.clone().sub(axF), usd = T.fork === 'usd';
    bag.both(s => { const a = V(s * fx, T.rf, zf), b = a.clone().lerp(V(s * 0.1, hy0, hz0), T.forkTop || 1), mid = a.clone().lerp(b, usd ? 0.42 : 0.56); bag.add(steer, usd ? m.alloy : m.dark, rod(a, mid, usd ? 0.021 : 0.031, usd ? 0.021 : 0.031, lod ? 6 : 10)); bag.add(steer, usd ? m.fork : m.alloy, rod(mid, b, usd ? 0.03 : 0.021, usd ? 0.03 : 0.021, lod ? 6 : 10)); bag.add(steer, m.dark, box(0.05, 0.075, 0.06, 0.012), a.x, a.y + 0.012, a.z);
      if (s < 0 || T.discs === 2) bag.add(steer, m.dark, box(0.04, 0.09, 0.055, 0.012), s * (T.wf / 2 + 0.03), T.rf + dR * 0.2, zf - dR * 0.86, -0.3); });
    if (!T.forkTop) for (const t of [1, 0.8]) { const p = axF.clone().addScaledVector(fd, t); bag.add(steer, m.dark, box(0.27, 0.03, 0.075, 0.012), 0, p.y, p.z + 0.005, Math.atan2(fd.z, fd.y), 0, 0); }
    if (T.fender[0] === 'hug') bag.add(steer, m.paintD, fender(T.rf, zf, T.rf + 0.026, 0.7, 2.25, T.wf + 0.02, { n: lod ? 6 : 12, crown: 0.022, taper: 0.3 }));
    const bar = (pts, r, mt = m.dark) => bag.add(steer, mt, tube(pts.map(p => V(p[0], p[1], p[2])), r, lod ? 5 : 7, lod ? 10 : 24));
    if (T.bars === 'clip') bag.both(s => bag.add(steer, m.dark, rod(V(s * 0.1, hy0 - 0.015, hz0 + 0.005), V(s * (G[0] + 0.06), G[1] - 0.004, G[2] - 0.012), 0.013, 0.013, 6)));
    else if (T.bars === 'pull') bar([[-G[0] - 0.06, G[1], G[2] - 0.02], [-G[0] + 0.04, G[1], G[2] + 0.02], [-G[0] + 0.02, G[1] - 0.03, G[2] + 0.2], [-0.15, G[1] + 0.04, hz0 - 0.03], [-0.06, hy0 + 0.06, hz0 - 0.02], [0.06, hy0 + 0.06, hz0 - 0.02], [0.15, G[1] + 0.04, hz0 - 0.03], [G[0] - 0.02, G[1] - 0.03, G[2] + 0.2], [G[0] - 0.04, G[1], G[2] + 0.02], [G[0] + 0.06, G[1], G[2] - 0.02]], 0.0135, m.alloy);
    else { bar([[-G[0] - 0.06, G[1], G[2] - 0.012], [-G[0] * 0.6, G[1] - 0.006, G[2] + 0.045], [-0.12, hy0 + 0.07, hz0 - 0.03], [0, hy0 + 0.065, hz0 - 0.02], [0.12, hy0 + 0.07, hz0 - 0.03], [G[0] * 0.6, G[1] - 0.006, G[2] + 0.045], [G[0] + 0.06, G[1], G[2] - 0.012]], 0.0135); if (T.bars === 'wide' && !lod) { bag.add(steer, m.dark, rod(V(-G[0] * 0.52, G[1] + 0.02, G[2] + 0.05), V(G[0] * 0.52, G[1] + 0.02, G[2] + 0.05), 0.008, 0.008, 5)); bag.add(steer, m.paint2, box(0.16, 0.035, 0.035, 0.014), 0, G[1] + 0.022, G[2] + 0.05); } }
    if (T.bars !== 'clip') bag.both(s => bag.add(steer, m.dark, rod(V(s * 0.06, hy0 + 0.005, hz0 - 0.005), V(s * 0.06, hy0 + 0.07, hz0 - 0.022), 0.017, 0.017, 6)));
    bag.both(s => { bag.add(steer, m.rubber, rod(V(s * (G[0] - 0.055), G[1], G[2]), V(s * (G[0] + 0.065), G[1], G[2] - 0.014), 0.019, 0.019, lod ? 6 : 10)); if (lod) return;
      bag.add(steer, m.black, box(0.045, 0.04, 0.05, 0.01), s * (G[0] - 0.085), G[1], G[2] + 0.006); bag.add(steer, m.alloy, rod(V(s * (G[0] - 0.08), G[1] + 0.004, G[2] + 0.04), V(s * (G[0] + 0.06), G[1] - 0.004, G[2] + 0.05), 0.0055, 0.004, 5)); bag.add(steer, m.alloy, new THREE.CylinderGeometry(0.021, 0.021, 0.02, 8).rotateZ(Math.PI / 2), s * (G[0] + 0.075), G[1], G[2] - 0.015); });
    if (opt.guards) bag.both(s => { bag.add(steer, m.black, loft([[G[2] + 0.04, G[1] - 0.005, 0.15, 0.09, 3, s * (G[0] + 0.005)], [G[2] + 0.075, G[1] - 0.005, 0.14, 0.08, 3, s * G[0]], [G[2] + 0.095, G[1] - 0.005, 0.1, 0.045, 3, s * (G[0] - 0.01)]], { n: 8, sub: 2 })); if (!lod) bag.add(steer, m.paint2, box(0.12, 0.022, 0.012, 0.005), s * G[0], G[1] + 0.04, G[2] + 0.07, 0.3); });
    const mir = T.mir, mg = mir[3] === 'fair' ? body : steer;
    bag.both(s => { const from = mir[3] === 'fair' ? V(s * 0.19, mir[1] - 0.07, mir[2] - 0.06) : V(s * (G[0] - 0.11), G[1] + 0.012, G[2] + 0.012); bag.add(mg, m.black, rod(from, V(s * mir[0], mir[1], mir[2]), 0.007, 0.006, 5)); bag.add(mg, m.black, ell(0.078, 0.046, 0.022, lod ? 8 : 12), s * (mir[0] + 0.02), mir[1] + 0.012, mir[2], 0, s * 0.2, 0); if (!lod) bag.add(mg, m.mirror, new THREE.CircleGeometry(1, 18).scale(0.068, 0.038, 1), s * (mir[0] + 0.02), mir[1] + 0.012, mir[2] - 0.026, 0.1, Math.PI + s * 0.2, 0); });
    const [ly, lz] = T.lampAt, lg = T.lampOn === 'steer' ? steer : body;
    if (T.lamp === 'round') { const r = T.lampR || 0.085; bag.add(lg, m.alloy, ell(r, r, r * 0.95, lod ? 10 : 16), 0, ly, lz - 0.02); bag.add(lg, m.head, new THREE.CircleGeometry(r * 0.86, lod ? 12 : 24), 0, ly, lz + r * 0.82); if (!lod) { bag.add(lg, m.alloy, new THREE.TorusGeometry(r * 0.9, 0.008, 6, 24), 0, ly, lz + r * 0.78); bag.both(s => bag.add(lg, m.dark, rod(V(s * 0.1, ly - 0.03, lz - 0.05), V(s * 0.1, ly + 0.04, hz0 + 0.03), 0.008, 0.008, 5))); } }
    else if (T.lamp === 'twin') bag.both(s => bag.add(lg, m.head, ell(0.075, 0.028, 0.05, 10), s * 0.1, ly, lz, 0.3, -s * 0.45, -s * 0.25));
    else if (T.lamp === 'beak') { bag.add(lg, m.black, box(0.22, 0.2, 0.1, 0.03), 0, ly, lz - 0.03); bag.add(lg, m.head, box(0.17, 0.065, 0.03, 0.012), 0, ly + 0.045, lz + 0.02); bag.add(lg, m.head, box(0.13, 0.05, 0.03, 0.012), 0, ly - 0.035, lz + 0.022); }
    else if (T.lamp === 'wide') { bag.both(s => bag.add(lg, m.head, ell(0.12, 0.04, 0.05, 10), s * 0.13, ly, lz, 0.2, -s * 0.4, -s * 0.18)); }
    else if (T.lamp === 'scoot') { bag.add(lg, m.head, ell(0.1, 0.06, 0.03, 12), 0, ly + 0.14, lz - 0.115); bag.add(steer, m.head, ell(0.07, 0.03, 0.02, 8), 0, 0.99, 0.345); }
    else if (T.lamp === 'plate') { bag.add(lg, m.paint2, ell(0.12, 0.14, 0.025, 14), 0, ly, lz, -0.2); bag.add(lg, m.head, ell(0.05, 0.035, 0.02, 8), 0, ly - 0.02, lz + 0.022, -0.2); }
    if (!lod) bag.both(s => { const g = T.lampOn === 'steer' || T.bars === 'scoot' ? steer : body, x = T.lamp === 'round' || T.lamp === 'plate' ? 0.19 : T.lamp === 'scoot' ? 0.2 : 0.27; bag.add(g, m.amber, ell(0.03, 0.02, 0.035, 8), s * x, ly + (T.lamp === 'scoot' ? 0.25 : -0.02), lz - (T.lamp === 'scoot' ? 0.14 : 0.1)); if (!lod && x < 0.25) bag.add(g, m.black, rod(V(s * 0.09, ly - 0.02, lz - 0.1), V(s * x, ly - 0.02, lz - 0.1), 0.007, 0.007, 5)); });
    // ---- bodywork ----
    for (const [mk, secs, o = {}] of T.body) { const g = o.on === 'steer' ? steer : body, mt = mat(mk), mkS = sd => secs.map(s => [s[0], s[1], s[2], s[3], s[4] || o.e, (s[5] || 0) * sd, s[6] ?? o.lift ?? 0]); bag.add(g, mt, loft(mkS(1), { n, sub })); if (o.mirror) bag.add(g, mt, loft(mkS(-1), { n, sub })); }
    // ---- frame, swingarm, drive ----
    for (const [a, b, r, mk] of T.frame) { const one = s => bag.add(body, mat(mk), rod(V(a[0] * s, a[1], a[2]), V(b[0] * s, b[1], b[2]), r, r, lod ? 5 : 8)); one(1); if (a[0] || b[0]) one(-1); }
    const [py, pz] = T.pivot, sx = T.wr / 2 + 0.04;
    if (T.engine !== 'cvt') { bag.both(s => bag.add(body, m.dark, loft([[pz, py, 0.035, 0.07, 4, s * 0.12], [(pz + zr) / 2, (py + T.rr) / 2 + 0.01, 0.035, 0.085, 4, s * (0.12 + sx) / 2], [zr - 0.04, T.rr, 0.035, 0.06, 4, s * sx]], { n: 6, sub: 2 }))); bag.add(body, m.dark, box(0.26, 0.06, 0.06, 0.015), 0, py, pz - 0.03); }
    else { bag.add(body, m.engine, loft([[-0.02, 0.31, 0.1, 0.16, 3, 0.1], [-0.3, 0.29, 0.11, 0.2, 3, 0.11], [zr - 0.02, T.rr + 0.02, 0.1, 0.19, 3, 0.11]], { n: 8, sub: 2 })); bag.add(body, m.dark, rod(V(-0.11, 0.3, -0.12), V(-sx, T.rr, zr), 0.02, 0.02, 6)); }
    if (T.chain && !lod) { const cx = T.wr / 2 + 0.028, f = V(cx, py + 0.01, pz + 0.1), r2 = V(cx, T.rr, zr); bag.add(rear, m.dark, ringX(0.035, 0.105, 22), cx, 0, 0); for (const s of [-1, 1]) bag.add(body, m.dark, rod(V(cx, f.y + s * 0.04, f.z), V(cx, r2.y + s * 0.1, r2.z), 0.008, 0.008, 4)); bag.add(body, m.engine, new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10).rotateZ(Math.PI / 2), cx - 0.01, f.y, f.z); }
    if (T.shocks) for (const s of T.shocks === 2 ? [-1, 1] : [1]) { const a = V(s * (sx + 0.02), T.rr + 0.03, zr + 0.05), b = V(s * 0.15, T.rr + 0.33, zr + 0.2); bag.add(body, m.dark, rod(a, b, 0.012, 0.012, 6)); if (!lod) for (let i = 1; i < 8; i++) bag.add(body, m.alloy, new THREE.TorusGeometry(0.026, 0.006, 5, 10).rotateX(Math.PI / 2 - 0.42), a.x + (b.x - a.x) * i / 8, a.y + (b.y - a.y) * i / 8, a.z + (b.z - a.z) * i / 8); else bag.add(body, m.alloy, rod(a.clone().lerp(b, 0.15), a.clone().lerp(b, 0.9), 0.026, 0.026, 6)); }
    // ---- engine ----
    const [ey, ez] = T.eng;
    if (T.engine === 'i2' || T.engine === 'i4' || T.engine === 'single') {
      const w = T.engW || (T.engine === 'i4' ? 0.38 : T.engine === 'i2' ? 0.3 : 0.2); bag.add(body, m.engine, box(0.3, 0.2, 0.4, 0.05), 0, ey - 0.07, ez - 0.04); bag.add(body, m.engine, box(w, 0.22, 0.2, 0.03), 0, ey + 0.1, ez + 0.09, -0.3); bag.add(body, m.dark, box(w + 0.01, 0.06, 0.22, 0.025), 0, ey + 0.215, ez + 0.125, -0.3);
      bag.add(body, m.alloy, new THREE.CylinderGeometry(0.088, 0.088, 0.03, lod ? 8 : 16).rotateZ(Math.PI / 2), -0.16, ey - 0.07, ez - 0.1); bag.add(body, m.alloy, new THREE.CylinderGeometry(0.07, 0.07, 0.03, lod ? 8 : 16).rotateZ(Math.PI / 2), 0.16, ey - 0.06, ez + 0.04);
      if (!lod) { bag.add(body, m.dark, new THREE.CylinderGeometry(0.03, 0.03, 0.07, 8).rotateX(Math.PI / 2), 0.06, ey - 0.14, ez + 0.19); for (let i = 0; i < 4; i++) bag.add(body, m.dark, box(w + 0.012, 0.008, 0.21, 0.003), 0, ey + 0.03 + i * 0.04, ez + 0.067 + i * 0.012, -0.3); }
    } else if (T.engine === 'v2') {
      bag.add(body, m.alloy, new THREE.CylinderGeometry(0.155, 0.155, 0.3, lod ? 10 : 18).rotateZ(Math.PI / 2), 0, ey - 0.1, ez); bag.add(body, m.engine, box(0.22, 0.14, 0.34, 0.04), 0, ey - 0.14, ez - 0.2);
      for (const s of [-1, 1]) { const a = V(0, ey, ez + s * 0.05), d = V(0, Math.cos(0.42), s * Math.sin(0.42)), b = a.clone().addScaledVector(d, 0.25); bag.add(body, m.engine, rod(a, b, 0.085, 0.085, lod ? 8 : 14)); for (let i = 0; i < (lod ? 3 : 7); i++) { const c = a.clone().addScaledVector(d, 0.03 + i * (lod ? 0.08 : 0.032)); bag.add(body, m.alloy, new THREE.CylinderGeometry(0.108, 0.108, 0.008, lod ? 8 : 14).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)), c.x, c.y, c.z); } bag.add(body, m.alloy, box(0.2, 0.06, 0.2, 0.025), b.x, b.y + 0.02, b.z + s * 0.012, s * 0.42); }
      bag.add(body, m.alloy, new THREE.CylinderGeometry(0.085, 0.085, 0.06, lod ? 8 : 16).rotateZ(Math.PI / 2), -0.19, ey + 0.12, ez); bag.add(body, m.alloy, loft([[ez + 0.16, ey - 0.1, 0.05, 0.2, 2.2, 0.17], [ez - 0.1, ey - 0.1, 0.05, 0.24, 2.2, 0.17], [ez - 0.34, ey - 0.12, 0.05, 0.16, 2.2, 0.16]], { n: 8, sub: 2 }));
    }
    if (T.rad) { const [ry, rz, rw, rh] = T.rad; bag.add(body, m.dark, box(rw, rh, 0.035, 0.008), 0, ry, rz, -0.2); if (!lod) bag.both(s => bag.add(body, m.alloy, box(0.02, rh, 0.045, 0.006), s * (rw / 2 + 0.006), ry, rz, -0.2)); }
    // ---- exhaust ----
    const pr = T.pipeR || 0.024, pm = mat(T.pipeMat || 'alloy'); for (const pts of T.pipes) { bag.add(body, pm, tube(pts.map(p => V(p[0], p[1], p[2])), pr, lod ? 5 : 8, lod ? 8 : 20)); if (T.pipeR) { const e = pts[pts.length - 1]; bag.add(body, m.dark, new THREE.CylinderGeometry(pr * 0.8, pr * 0.8, 0.012, 8).rotateX(Math.PI / 2), e[0], e[1], e[2] - 0.004); } }
    if (T.can) { const short = opt.can === 1, a = V(...T.can[0]), b0 = V(...T.can[1]), b = short ? a.clone().lerp(b0, 0.6) : b0, r1 = T.can[2], r2 = T.can[3] * (short ? 0.92 : 1), d = b.clone().sub(a).normalize(); bag.add(body, short ? m.dark : m.alloy, rod(a, b, r1, r2, lod ? 8 : 14)); bag.add(body, m.dark, rod(b, b.clone().addScaledVector(d, 0.03), r2, r2 * 0.72, lod ? 8 : 14)); bag.add(body, m.dark, rod(a.clone().addScaledVector(d, -0.07), a, pr, r1, 8)); if (!lod) bag.add(body, m.black, loft([[a.z - 0.04, (a.y + b.y) / 2 + r2 * 0.4, 0.02, r2 * 1.5, 3, a.x - r2 * 0.95], [b.z + 0.06, b.y + r2 * 0.3, 0.02, r2 * 1.4, 3, b.x - r2 * 0.95]], { n: 6, sub: 1 })); }
    // ---- rear: mudguard, lamp, plate, indicators ----
    const [ty, tz] = T.tail, [ply, plz, plt] = T.plate;
    if (T.fender[1] === 'hug') bag.add(body, m.black, fender(T.rr, zr, T.rr + 0.035, 0.75, 2.0, T.wr + 0.04, { n: lod ? 5 : 10, crown: 0.03 }));
    if (T.fender[1] === 'fat') bag.add(body, m.paintD, fender(T.rr, zr, T.rr + 0.04, 0.85, 3.0, T.wr + 0.07, { n: lod ? 8 : 16, crown: 0.055 }));
    if (T.fender[1] === 'fat') bag.add(body, m.tail, ell(0.04, 0.03, 0.03, 8), 0, ty, tz); else bag.add(body, m.tail, box(0.15, 0.035, 0.03, 0.012), 0, ty, tz);
    bag.add(body, m.black, rod(V(0, ty - 0.03, tz + 0.06), V(0, ply + 0.05, plz + 0.03), 0.018, 0.012, 5)); bag.add(body, m.plate, new THREE.PlaneGeometry(0.2, 0.1), 0, ply, plz, plt, Math.PI, 0);
    if (!lod) bag.both(s => { bag.add(body, m.amber, ell(0.028, 0.02, 0.035, 8), s * 0.16, ply + 0.1, plz + 0.05); if (!lod) bag.add(body, m.black, rod(V(s * 0.04, ply + 0.1, plz + 0.06), V(s * 0.15, ply + 0.1, plz + 0.05), 0.007, 0.007, 5)); });
    if (T.rack) bag.add(body, m.dark, box(0.26, 0.016, 0.3, 0.006), 0, ty + 0.045, tz + 0.12);
    // ---- accessories ----
    const sl = opt.screen | 0; if (sl) { const c = T.scr, k = sl === 2 ? 1.9 : 1, kl = sl === 2 ? 1.35 : 1; bag.add(body, m.screen, loft([[c.z + 0.02, c.y - 0.02, c.w * 0.9, 0.1, 2.4], [c.z - c.len * kl * 0.5, c.y + c.rise * k * 0.55, c.w, 0.16, 2.4], [c.z - c.len * kl, c.y + c.rise * k, c.w * 0.72, 0.1, 2.4]], { n: lod ? 6 : 12, sub, arc: [0.02, 0.48] })); }
    if (opt.cases) bag.both(s => { const y = ty - 0.14, z0 = tz + 0.52, kind = spec.model === 'trail' ? 'alu' : spec.model === 'gt' ? 'hard' : 'soft'; if (kind === 'alu') { bag.add(body, m.alloy, box(0.2, 0.34, 0.44, 0.02), s * 0.31, y, z0 - 0.26); bag.add(body, m.black, box(0.205, 0.03, 0.445, 0.008), s * 0.31, y + 0.13, z0 - 0.26); } else bag.add(body, kind === 'hard' ? m.paint : m.seat, loft([[z0, y, 0.15, 0.24, 4, s * 0.3], [z0 - 0.12, y, 0.2, 0.33, 4, s * 0.31], [z0 - 0.4, y, 0.2, 0.33, 4, s * 0.31], [z0 - 0.5, y, 0.15, 0.26, 4, s * 0.3]], { n: lod ? 8 : 12, sub: 2 })); if (!lod) bag.add(body, m.dark, rod(V(s * 0.1, y + 0.1, z0 - 0.25), V(s * 0.24, y + 0.1, z0 - 0.25), 0.01, 0.01, 5)); });
    if (opt.top) { bag.add(body, m.black, box(0.42, 0.3, 0.4, 0.07), 0, ty + 0.22, tz + 0.1); bag.add(body, m.paint, box(0.38, 0.03, 0.34, 0.012), 0, ty + 0.375, tz + 0.1); bag.add(body, m.dark, box(0.26, 0.02, 0.3, 0.006), 0, ty + 0.055, tz + 0.12); if (!lod) bag.add(body, m.tail, box(0.2, 0.03, 0.01, 0.004), 0, ty + 0.2, tz - 0.102); }
    if (opt.crash && !lod) bag.both(s => bag.add(body, m.dark, tube([V(s * 0.15, ey + 0.2, ez + 0.24), V(s * 0.25, ey + 0.1, ez + 0.28), V(s * 0.26, ey - 0.1, ez + 0.18), V(s * 0.16, ey - 0.18, ez + 0.02)], 0.014, 6, 16)));
    // ---- instruments ----
    const [dy, dz, dtilt, dw, dOn] = T.dash, dgp = dOn === 'steer' ? steer : body; bag.add(dgp, m.black, box(dw + 0.03, dw / 2 + 0.03, 0.035, 0.012), 0, dy - 0.006, dz + 0.02, dtilt); bag.add(dgp, m.dash, new THREE.PlaneGeometry(dw, dw / 2), 0, dy, dz, dtilt, Math.PI, 0);
    tris = bag.flush(new Set([m.screen, m.dash, m.head, m.amber, m.tail]));
    rider = buildRider(m, spec.rider || {}, lod, P); body.add(rider.group); rider.pose(P, 0); eye.copy(rider.eye); tris += 2500;
  }
  const colours = c => { if (!c) return; const set = (k, v) => { if (v != null && m[k]) m[k].color.set(v); }; set('paint', c.paint); set('paintD', c.paint); set('paint2', c.paint2); set('rim', c.rim); set('seat', c.seat);
    const f = FINISHES[c.finish]; if (f) for (const p of [m.paint, m.paintD]) { p.metalness = f[0]; p.roughness = f[1]; p.clearcoat = f[2]; }
    const r = c.rider || {}; set('jacket', r.jacket_c); set('jeans', r.jeans_c); set('helmet', r.helmet_c); set('pack', r.pack_c); set('skin', r.skin); set('glove', r.glove_c); set('boot', r.boot_c); set('hivis', r.hivis_c); if (r.visor != null) { m.visor.color.set(r.visor); } plateText(c.plate); };
  /* (re)build from a spec: { model, paint, paint2, finish, rim, seat, plate, parts: { screen, cases, top, guards, crash, can },
     rider: { helmet, jacket, pack, build, height, jacket_c, jeans_c, helmet_c, visor, pack_c, skin… } }. Colours alone do not rebuild. */
  const shape = s => JSON.stringify([s.model, s.parts, s.rider && [s.rider.helmet, s.rider.jacket, s.rider.pack, s.rider.build, s.rider.height]]);
  function set(next = {}) {
    const model = MODELS[next.model] ? next.model : (spec && spec.model) || 'gt', base = !spec || spec.model !== model ? defaultSpec(model) : spec, was = spec ? shape(spec) : '';
    spec = { ...base, ...next, model, parts: { ...(base.parts || {}), ...(next.parts || {}) }, rider: { ...(base.rider || {}), ...(next.rider || {}) } }; T = MODELS[model];
    if (shape(spec) !== was) { const vis = rider ? [rider.group.visible, rider.head.visible] : [true, true]; for (const g of [body, steer, front, rear]) for (const o of g.children.slice()) if (o !== pivot && o !== rear && o !== steer && o !== front) { disposeTree(o); g.remove(o); } build(); rider.group.visible = vis[0]; rider.head.visible = vis[1]; }
    colours(spec); shown = ''; dash(0, 0, 2); return api;
  }
  const api = {
    group: root, eye, mats: m, set, MODELS, get spec() { return spec; }, get model() { return T; }, get rider() { return rider.group; }, get head() { return rider.head; }, get tris() { return tris; },
    paint: c => { spec.paint = c; m.paint.color.set(c); m.paintD.color.set(c); }, dress: (jacket, helmet, jeans) => { m.jacket.color.set(jacket); m.helmet.color.set(helmet); if (jeans != null) m.jeans.color.set(jeans); }, kind() { },
    update(S, dt) {
      const wh = S.wh || 0, sto = S.sto || 0, nose = sto > wh, R = nose ? T.rf : T.rr; tilt.position.set(0, R, nose ? T.ax[0] : T.ax[1]); tilt.rotation.x = nose ? sto : -wh; body.position.set(0, -R, nose ? -T.ax[0] : -T.ax[1]);         // rears up about the axle that stays down
      root.position.set(S.x, (S.y || 0) + (S.bump || 0), S.z); root.rotation.set(-(S.pitch || 0) * 0.5, S.a, S.lean || 0);
      const v = S.v || 0; rear.rotation.x += S.burn > 0 ? dt * 70 : v * dt / T.rr; front.rotation.x += (wh > 0.15 ? 0.4 : 1) * v * dt / T.rf; pivot.rotation.y = -(S.steer || 0) * 0.2 * Math.max(0.2, 1 - v / 28);
      if (dt) { const want = Math.min(0.15, v / 46 * 0.15) * (T.pose.tor > 0.6 ? 0.4 : 1) - Math.min(0.08, Math.max(-0.08, (S.pitch || 0) * 1.4)) + wh * 0.18; tuck += (want - tuck) * Math.min(1, dt * 6); hl += (-(S.lean || 0) * 0.5 - hl) * Math.min(1, dt * 8); hy += (-(S.lean || 0) * 0.55 - hy) * Math.min(1, dt * 5); if (lod) rider.head.rotation.set(rider.head.rotation.x, hy, hl); else { rider.pose(null, tuck, hl, hy); eye.copy(rider.eye); } }
      const br = S.in && !S.lock && (S.in.brk || S.in.rear) ? 1 : 0; m.tail.color.setRGB(3 + br * 9, 0.15 + br * 0.5, 0.09 + br * 0.3);
      dash(Math.round(v * 3.6), S.rpm === undefined ? 0 : (S.gear || 0) + 1, Math.round((S.rpm || 0.1) * 20));
    },
  };
  return set(typeof arg === 'number' ? { model: 'gt', paint: arg } : arg);
}
