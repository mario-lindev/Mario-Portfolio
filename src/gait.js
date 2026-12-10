// The running, jumping biped, moved by the shader. Points keep their rest position (centred
// and scaled, not yet turned); the legs bend at the hip, knee and ankle.
// A tone above 1.5 marks a point of the runner.
export const gaitGLSL = `
uniform vec2 rigHip, rigKnee, rigAnkle;
uniform float rigScale, stride;
uniform mat3 rigTurn;

// Swing (y, z) about a joint; a positive angle takes a hanging limb forward.
vec2 swing(vec2 v, vec2 joint, float a){
  vec2 d = v - joint;
  return joint + vec2(d.x * cos(a) + d.y * sin(a), -d.x * sin(a) + d.y * cos(a));
}
// A smooth rise and fall between a and c, peaking at b.
float pulse(float s, float a, float b, float c){ return smoothstep(a, b, s) * (1. - smoothstep(b, c, s)); }

vec3 runner(vec3 q, float time){
  float k = rigScale, side = step(0., q.x), pace = time * 7.4, phase = pace + side * 3.14159;
  float out_ = smoothstep(.24 * k, .36 * k, abs(q.x));
  float leg = smoothstep(rigHip.x + .08 * k, rigHip.x - .14 * k, q.y) * out_;
  float shin = smoothstep(rigKnee.x + .09 * k, rigKnee.x - .09 * k, q.y) * out_;
  float foot = smoothstep(rigAnkle.x + .12 * k, rigAnkle.x, q.y) * out_;

  // Every few seconds: dip, leap with the knees tucked, land and run on.
  float s = clamp((mod(time, 4.6) - 3.) / 1.35, 0., 1.);
  float dip = pulse(s, 0., .17, .32) + pulse(s, .72, .86, 1.);
  float air = sin(3.14159 * clamp((s - .22) / .58, 0., 1.));
  float jumping = smoothstep(0., .16, s) * (1. - smoothstep(.84, 1., s));

  // Running: sines only, so nothing snaps.
  float lift = .5 + .5 * cos(phase - .25);
  float thigh = mix(.62 * sin(phase) + .14, .08 + .62 * dip + .7 * air, jumping) * stride;
  float flex = mix(.26 + 1.35 * lift * lift, .14 + 1.2 * dip + 1.35 * air, jumping) * stride;
  // Lowest as a foot passes under the body, highest between steps.
  float height = mix(-.085 * cos(2. * pace), .85 * air - .32 * dip, jumping) * stride;

  vec2 v = q.yz;
  v = swing(v, rigAnkle, (flex - thigh) * .72 * foot);
  v = swing(v, rigKnee, -flex * shin);
  v = swing(v, rigHip, thigh * leg);
  v = swing(v, rigHip, -(.17 + .12 * dip) * stride * (1. - leg));
  v.x += height * k;
  float sway = sin(pace) * .035 * k * (1. - jumping) * stride;
  return rigTurn * vec3(q.x + sway * (1. - foot), v.x, v.y);
}`;
