// What happens to the picture once the city is drawn. Four levels, from the lightest (an old phone) to the fullest (a real graphics card):
//   0  the picture as it is, graded                       1  + a glow round the bright things, sharpening
//   2  + the dark of the corners and under the cars (ambient occlusion), speed blur, sun shafts
//   3  + reflections of the street in the wet road
// main.js picks the level from the machine and from the frame rate; level(n) rebuilds the chain without reloading.
import * as THREE from 'three/webgpu';
import { pass, uv, float, vec2, vec3, vec4, uniform, mix, min, max, dot, step, smoothstep, saturate, pow, abs, Fn, If, Loop, int, fract, sin, renderOutput, perspectiveDepthToViewZ, getViewPosition, screenCoordinate, interleavedGradientNoise, normalize, reflect, screenSize, exp, time, texture } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';

export function makePost({ renderer, scene, camera, sun, noise }) {
  const U = { blur: uniform(0), wet: uniform(0), shaft: uniform(0), sunUv: uniform(new THREE.Vector2(0.5, 0.5)), night: uniform(0), pinv: uniform(camera.projectionMatrixInverse), proj: uniform(camera.projectionMatrix), world: uniform(camera.matrixWorld), view: uniform(camera.matrixWorldInverse), near: uniform(camera.near), far: uniform(camera.far), ao: uniform(1), warm: uniform(new THREE.Vector3(1, 1, 1)), lift: uniform(0) };
  const P = {}, pipe = new THREE.RenderPipeline(renderer), scenePass = pass(scene, camera), color = scenePass.getTextureNode('output'), depth = scenePass.getTextureNode('depth'), glow = bloom(max(vec4(0, 0, 0, 0), min(color, vec4(vec3(mix(float(2.7), float(8), U.night)), 1))) /* in this order a pixel that is not a number becomes 0 instead of spreading; by day the sky round the sun must not whiten half the picture */, 0.16, 0.55, 1.6); pipe.outputColorTransform = false;
  const viewZ = d => perspectiveDepthToViewZ(d, U.near, U.far), away = uv().sub(0.5), edge = smoothstep(float(0.16), float(0.62), away.length()), grain = interleavedGradientNoise(screenCoordinate.xy);
  let occ = null, level = -1;

  const build = n => {
    let c = color;
    if (n >= 2) c = (() => { let a = color.mul(0.4); for (let i = 1; i <= 4; i++) a = a.add(color.sample(uv().sub(away.mul(U.blur.mul(i * 0.011)))).mul(0.15)); return mix(color, a, edge.mul(step(0.001, U.blur))); })();
    const chain = Fn(() => {
      const col = vec3(c.rgb).toVar(), d = depth.r.toVar(), far = step(0.99999, d).toVar();
      if (n >= 2) {
        // ambient occlusion, computed at half the resolution, put back at full size without crossing the outlines
        const z0 = viewZ(d).toVar(), px = vec2(2).div(screenSize), A = occ.getTextureNode(), s = float(0).toVar(), w = float(0.0001).toVar();
        for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const q = uv().add(vec2(ox, oy).mul(px)), k = exp(abs(viewZ(depth.sample(q).r).sub(z0)).mul(-2.2).div(max(float(1), z0.negate().mul(0.12)))); s.addAssign(A.sample(q).r.mul(k)); w.addAssign(k); }
        const a = mix(s.div(w), float(1), saturate(z0.negate().sub(60).div(90))).toVar(), l = dot(col, vec3(0.2126, 0.7152, 0.0722)); a.assign(mix(float(1), pow(a, 1.35), U.ao.mul(float(1).sub(saturate(l.sub(0.9).mul(0.7)))))); a.assign(max(a, far));
        col.mulAssign(mix(vec3(0.1, 0.085, 0.09).mul(float(1).sub(a)).add(a), vec3(1), far));
      }
      if (n >= 3) {
        // a wet road: what stands beyond it, upside down. A ray is followed on the screen from each point of the ground.
        If(U.wet.greaterThan(0.03).and(d.lessThan(0.99999)), () => {
          const vp = getViewPosition(uv(), d, U.pinv).toVar(), wp = U.world.mul(vec4(vp, 1)).xyz.toVar();
          If(wp.y.lessThan(0.34), () => {
            const cam = U.world.mul(vec4(0, 0, 0, 1)).xyz, pud = texture(noise, wp.xz.mul(1 / 19)).r, pool = smoothstep(float(0.46), float(0.6), pud), rip = texture(noise, wp.xz.mul(0.9).add(time.mul(0.31))).r.sub(0.5).mul(mix(float(0.09), float(0.03), pool)), dir = normalize(wp.sub(cam)), n0 = normalize(vec3(rip, 1, rip.mul(-0.7)));
            const r = reflect(dir, n0).toVar(); r.y.assign(max(abs(r.y), 0.02).add(grain.sub(0.5).mul(mix(float(0.12), float(0.015), pool)))); const F = float(0.03).add(pow(saturate(float(1).add(dir.y)), 4).mul(0.8)).toVar();
            const hit = vec4(0).toVar(), t = float(0.35).add(grain.mul(0.3)).toVar(), done = float(0).toVar();
            Loop({ start: int(0), end: int(18), type: 'int', condition: '<' }, () => {
              If(done.lessThan(0.5), () => {
                const v = U.view.mul(vec4(wp.add(r.mul(t)), 1)), cl = U.proj.mul(v), q = cl.xy.div(cl.w).mul(vec2(0.5, -0.5)).add(0.5).toVar();
                If(q.x.lessThan(0).or(q.x.greaterThan(1)).or(q.y.lessThan(0)).or(q.y.greaterThan(1)), () => { done.assign(1); }).Else(() => {
                  const zs = viewZ(depth.sample(q).r), gap = zs.sub(v.z);
                  If(gap.greaterThan(0.02).and(gap.lessThan(t.mul(0.4).add(0.35))), () => { hit.assign(vec4(min(color.sample(q).rgb, vec3(9)), smoothstep(float(0), float(0.08), min(min(q.x, float(1).sub(q.x)), min(q.y, float(1).sub(q.y)))))); done.assign(1); });
                });
                t.mulAssign(1.3);
              });
            });
            col.assign(mix(col, hit.rgb, hit.a.mul(F).mul(U.wet).mul(mix(float(0.5), float(1), pool))));
          });
        });
      }
      if (n >= 2) {
        // light coming through the trees: the sky around the sun, smeared away from it
        If(U.shaft.greaterThan(0.01), () => {
          const s = float(0).toVar(), dv = U.sunUv.sub(uv()).mul(1 / 12), q = uv().add(dv.mul(grain)).toVar();
          Loop({ start: int(0), end: int(12), type: 'int', condition: '<' }, () => { const l = depth.sample(q).r; s.addAssign(step(0.99999, l).mul(min(dot(color.sample(q).rgb, vec3(0.33)), 3))); q.addAssign(dv); });
          const near = saturate(float(1).sub(U.sunUv.sub(uv()).mul(vec2(1, 0.7)).length().mul(1.15)));
          col.addAssign(vec3(1, 0.78, 0.5).mul(s.div(12).mul(near.mul(near)).mul(U.shaft)));
        });
      }
      if (n >= 1) col.addAssign(glow.rgb);
      const out = renderOutput(vec4(max(vec3(0, 0, 0), col), 1), THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace).rgb.toVar();
      // grading, in the light the eye sees: a little more contrast, warm lights, shadows that keep little colour by day, the corners held back, a trace of grain
      const g = dot(out, vec3(0.2126, 0.7152, 0.0722)).toVar(); out.assign(mix(vec3(g), out, mix(mix(float(0.74), float(1), U.night), float(1.1), smoothstep(float(0.12), float(0.42), g)))); out.assign(mix(out, out.mul(out).mul(float(3).sub(out.mul(2))), 0.2));
      out.mulAssign(mix(mix(vec3(1.012, 1, 0.988), vec3(0.985, 0.995, 1.03), U.night), vec3(1.025, 1.0, 0.965), smoothstep(float(0.08), float(0.75), g)));
      out.mulAssign(smoothstep(float(1.05), float(0.36), away.length()).mul(0.3).add(0.7)); out.addAssign(fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(97)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).mul(n >= 1 ? 0.016 : 0.008));
      return vec4(saturate(out), 1);
    });
    return chain();
  };
  P.level = n => {
    if (n === level) return; level = n; if (n >= 2 && !occ) { occ = ao(depth, null, camera); occ.resolutionScale = 0.5; occ.radius.value = 1.5; occ.thickness.value = 1.2; occ.distanceFallOff.value = 0.6; occ.scale.value = 1.1; occ.samples.value = 10; }
    pipe.outputNode = build(n); pipe.needsUpdate = true;
  };
  const v = new THREE.Vector3(), f = new THREE.Vector3();
  // every frame: where the sun stands on the screen, how strong its shafts are
  P.update = (o, blur) => {
    U.blur.value = blur; U.wet.value = o.wet; U.night.value = o.night; if (level >= 2) { v.copy(sun).multiplyScalar(1000).add(camera.position).project(camera); camera.getWorldDirection(f); const facing = f.dot(sun); U.sunUv.value.set(v.x * 0.5 + 0.5, 0.5 - v.y * 0.5); U.shaft.value = facing > 0.1 && o.night < 0.9 ? Math.min(1, (facing - 0.1) * 1.8) * o.haze * (1 - o.rain) * (1 - o.night) * 0.24 : 0; }
  };
  P.render = () => pipe.render(); Object.assign(P, { pipe, glow, U, scenePass }); Object.defineProperty(P, 'at', { get: () => level }); return P;          /* (Object.assign would copy the value of the getter once and for all) */
}
