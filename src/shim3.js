// What the painters and the builders need of three.js, for the workers: they write pictures and arrays, never meshes.
export { Color } from 'three/src/math/Color.js';
export { Vector2 } from 'three/src/math/Vector2.js';
export { Vector3 } from 'three/src/math/Vector3.js';
export { ShapeUtils } from 'three/src/extras/ShapeUtils.js';
export const SRGBColorSpace = 'srgb', NoColorSpace = '', RepeatWrapping = 1000, ClampToEdgeWrapping = 1001, LinearFilter = 1006, LinearMipmapLinearFilter = 1008, RGBAFormat = 1023;
export class CanvasTexture { constructor(image) { this.image = image; } }
export class DataTexture { constructor(data, w, h) { this.image = { data, width: w, height: h }; } }
