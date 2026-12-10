// Fire in two parts: a flame worked out pixel by pixel on a sheet that always faces you,
// and sparks that are points like everything else. Nothing here is a picture.
import * as THREE from 'three';

// Points of the burning kind: nearly all stay unseen inside the flame; the rest fly up as sparks.
export const flameGLSL = `
vec4 flame(float seed, float time){
  float v = fract(fract(seed * 3571.7) + time * (.12 + .22 * fract(seed * 97.31)));
  float u = fract(seed * 911.3) - .5;
  float curl = sin(v * 8. + seed * 80. + time * 1.7) * .55 * v;
  return vec4(u * 2.4 * (1. - .7 * v) + curl, v * 4.1 - 1.45, (fract(seed * 1723.9) - .5) * .8 + curl * .5, v);
}
// rgb and how visible the point is.
vec4 flameColor(vec3 p, float v, float seed, float time){
  float spark = step(.975, fract(seed * 419.9));
  vec3 c = mix(vec3(1., .62, .04), vec3(.82, .2, .02), v);
  return vec4(c, spark * smoothstep(.12, .35, v) * (1. - smoothstep(.7, 1., v)));
}`;

const WIDTH = 4.8, HEIGHT = 4.1;
const fragment = `
uniform float time, amount;
varying vec2 vUv;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p){
  float sum = 0., size = .5;
  for (int i = 0; i < 5; i++) { sum += size * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; size *= .5; }
  return sum;
}
// How far inside one tongue of flame; each flickers to its own height.
float tongue(vec2 q, float at, float height, float width){
  float tall = height * (.82 + .36 * noise(vec2(time * 2.1, at * 7.3 + 2.)));
  float h = clamp(q.y / tall, 0., 1.);
  float lean = (noise(vec2(time * 1.3, at * 3.1)) - .5) * .5 * h;
  return width * pow(1. - h, .85) * (.55 + .45 * smoothstep(0., .22, h)) - abs(q.x - at - lean) - max(0., q.y - tall) * 1.6;
}
void main(){
  vec2 p = vec2((vUv.x - .5) * ${WIDTH.toFixed(1)}, vUv.y * ${HEIGHT.toFixed(1)});
  p.y /= mix(.3, 1., amount);
  float h = p.y / 3.4;
  vec2 warp = vec2(fbm(p * 1.25 + vec2(0., -time * 1.7)), fbm(p * 1.25 + vec2(5.2, 1.3 - time * 2.))) - .5;
  vec2 q = p + warp * vec2(.95, .55) * smoothstep(-.2, .7, h);
  float lick = fbm(vec2(q.x * 2.7, q.y * 1.5 - time * 3.1)) - .5;

  float body = tongue(q, 0., 3.5, .9);
  body = max(body, tongue(q, -.72, 2.5, .62));
  body = max(body, tongue(q, .68, 2.75, .62));
  body = max(body, tongue(q, -1.38, 1.65, .5));
  body = max(body, tongue(q, 1.36, 1.8, .5));
  body += lick * (.22 + .7 * h);

  float inside = smoothstep(-.015, .07, body);
  float heat = clamp(body * 1.35 + .62 - p.y * .38 + lick * .75, 0., 1.);
  vec3 colour = mix(vec3(.78, .13, .01), vec3(.97, .36, .0), smoothstep(.02, .3, heat));
  colour = mix(colour, vec3(1., .6, .02), smoothstep(.28, .52, heat));
  colour = mix(colour, vec3(1., .82, .18), smoothstep(.5, .76, heat));
  colour = mix(colour, vec3(1., .96, .72), smoothstep(.76, 1., heat));
  // A faint warmth on the paper around it.
  float warm = exp(-max(0., -body) * 4.) * .13 * (1. - smoothstep(.2, 1., h));
  float edge = smoothstep(0., .17, vUv.y) * (1. - smoothstep(.86, 1., vUv.y)) * smoothstep(0., .22, vUv.x) * (1. - smoothstep(.78, 1., vUv.x));
  float alpha = max(inside * (1. - smoothstep(.8, 1.15, h)), warm) * edge * amount;
  if (alpha < .01) discard;
  gl_FragColor = vec4(mix(vec3(1., .55, .12), colour, inside), alpha);
}`;

export function flameSheet(){
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false,
    uniforms: {time: {value: 0}, amount: {value: 0}},
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: fragment});
  const geometry = new THREE.PlaneGeometry(WIDTH, HEIGHT);
  geometry.translate(0, HEIGHT / 2 - 1.68, 0);
  const sheet = new THREE.Mesh(geometry, material);
  sheet.renderOrder = 1; sheet.visible = false;
  return sheet;
}
