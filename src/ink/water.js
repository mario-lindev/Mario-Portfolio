// The Bay: bare paper with drawn wave lines. Lines keep their thickness and spacing on the screen; under the sun or moon lie short strokes of its light.
import * as THREE from 'three';
import {COMMON} from './glsl.js';
import {uniforms} from './palette.js';
export function water(){
  const own = {uTurn: {value: new THREE.Vector4(1, 0, 1, 0)}, uTurnMix: {value: 0}};
  const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: {...uniforms, ...own}, vertexShader: `varying vec3 vAt; void main(){ vAt = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }`, fragmentShader: COMMON + /* glsl */`
    varying vec3 vAt; uniform vec3 uSun; uniform vec4 uSunAt, uTurn; uniform float uTurnMix;
    // One family of lines: rows across the view, each a chain of shallow crests that lifts, breaks off and starts again.
    float rows(vec2 p, float s, float px, vec2 eye){
      vec2 q = p / s; float r = floor(q.y), a = 0.;
      for (int k = 0; k < 2; k++) { float id = r + float(k), h = hash(vec2(id, 7.3 + log2(s))), flat_ = exp2(floor(log2(max(1., length(vec2((id + .5) * s - eye.y, cameraPosition.y)) / max(cameraPosition.y, .05))) + .5)), x = q.x * .2 * flat_ + h * 37. + uTime * .012 * (h - .3); float crest = abs(sin(x * 2.2 + 2.4 * quick(vec2(x * .8, id * 5.)))) * .42 + quick(vec2(x * .5, id * 9. + uTime * .03)) * .5 - .15;
        float y = q.y - id - crest + .25, run = quick(vec2(x * .3, id * 13.7)); float on = smoothstep(.5 + .06 * uFlip, .62 + .04 * uFlip, run), w = .5 + 1. * on * quick(vec2(x * 4., id * 3.));
        a = max(a, on * (1. - smoothstep(w * .5, w * .5 + .9, abs(y) * s / px))); } return a; }
    float waves(vec2 dir, float d){ vec2 p = vec2(dot(vAt.xz, dir), dot(vAt.xz, vec2(-dir.y, dir.x))), eye = vec2(0., dot(cameraPosition.xz, vec2(-dir.y, dir.x))); float px = max(fwidth(p.y), 1e-5) * uView.z, lv = log2(px * mix(13., 22., uFlip)), l0 = floor(lv), t = smoothstep(.2, .8, lv - l0), s = exp2(l0); return max(rows(p, s, px, eye) * (1. - t), rows(p + 17.3, s * 2., px, eye + 17.3) * t); }
    void main(){
      float d = distance(cameraPosition, vAt); float ink = uTurnMix < .999 ? waves(uTurn.xy, d) * (1. - uTurnMix) : 0.; if (uTurnMix > .001) ink = max(ink, waves(uTurn.zw, d) * uTurnMix);
      float shore = 0.; vec2 o = (vec2(quick(vAt.xz * 3.), quick(vAt.zx * 3. + 9.)) - .5) * .14; for (int i = 1; i <= 3; i++) { float r = float(i) * .17; float g = max(max(ground(vAt.xz + vec2(r, 0) + o), ground(vAt.xz - vec2(r, 0) + o)), max(ground(vAt.xz + vec2(0, r) + o), ground(vAt.xz - vec2(0, r) + o))); shore += step(0., g) * .2; }
      float pool = cloud(vAt.xz * .12 + uTime * .002), deep = smoothstep(.35, .65, pool); vec3 col = mix(uPaper, uWater, uWash * (.3 + .4 * deep)); col = mix(col, uShade, shore * .34 * uShadeAmt * (1. - .5 * uFlip));
      col = mix(col, uInk, ink * mix(.5, .62, uFlip) * uLine * smoothstep(160., 30., d));
      // Light on the water: under the painted disc, wider towards us, broken into flat strokes.
      vec2 s = gl_FragCoord.xy / uView.xy; float below = max(0., uSunAt.y - s.y), low = max(smoothstep(.36, .1, uSunDir.y), uFlip) * uSunAt.w * smoothstep(-.02, .04, below), asp = uView.x / uView.y;
      float wide = uSunAt.z * (.55 + 1.7 * (1. - s.y) * (1. - s.y)) / asp, x = (s.x - uSunAt.x) / wide; float py = gl_FragCoord.y / uView.z, rowH = 3.5 + 9. * pow(1. - s.y, 1.5), r = floor(py / rowH), f = fract(py / rowH) - .5;
      float h = hash(vec2(r, floor(uTime * .8 + hash(vec2(r, 2.)))) ), h2 = hash(vec2(r, 9.)), reach = mix(.25, 1.25, h2) * (.8 + .2 * sin(uTime * 1.3 + r * 2.1)), lens = 1. - pow(abs((x - (h2 - .5) * .7 - .1 * sin(uTime * .7 + r)) / reach), 2.); float stroke = smoothstep(0., .25, lens - abs(f) * 2.2 - .25 * quick(vec2(gl_FragCoord.x * .07, r * 7.)));
      float core = smoothstep(.75, .1, abs(x)) * step(.35, h); col = mix(col, mix(uSun, uLamp, core * mix(.75, .5, uFlip)), clamp(stroke * low * mix(.88, .8, uFlip) + low * exp(-x * x * 2.2) * .2, 0., .95));
      gl_FragColor = vec4(col, 0.);
    }`})); m.frustumCulled = false;
  // Rows lie across the picture. They keep one of eight directions and cross-fade to the next, so the water never spins with the camera.
  const e = new THREE.Vector3(); m.update = camera => { camera.getWorldDirection(e); const step = Math.PI / 4, a = Math.atan2(e.z, e.x) + Math.PI / 2, k = Math.floor(a / step), f = a / step - k, A = k * step, B = A + step, t = Math.min(1, Math.max(0, (f - .35) / .3)); own.uTurn.value.set(Math.cos(A), Math.sin(A), Math.cos(B), Math.sin(B)); own.uTurnMix.value = t * t * (3 - 2 * t); };
  return m;
}
