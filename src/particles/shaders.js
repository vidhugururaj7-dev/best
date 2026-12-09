export const VEL_SHADER = /* glsl */ `
uniform float uModeA;
uniform float uModeB;
uniform float uBlend;
uniform float uTime;
uniform float uBurst;
uniform float uShockRadius;
uniform float uShockStrength;
uniform float uScale;
uniform float uRot;
uniform float uTilt;
uniform float uDt;
uniform float uKm;
uniform vec3 uC;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uBP;

vec3 hash3(vec2 s) {
  vec3 p = vec3(
    dot(s, vec2(127.1, 311.7)),
    dot(s, vec2(269.5, 183.3)),
    dot(s, vec2(419.2, 371.9))
  );
  return fract(sin(p) * 43758.5453123);
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

vec3 computeTarget(float mode, vec2 uv, vec3 r, vec3 q, vec3 n, out float k, out float damp) {
  float R = 1.75 * uScale;
  vec3 t = vec3(0.0);
  k = 14.0;
  damp = 0.90;

  if (mode < 0.5) {
    // 0: Idle slowly rotating cosmic nebula / galaxy drift
    float th = r.x * 6.2831853 + uTime * 0.08;
    float ph = acos(2.0 * r.y - 1.0);
    float rad = R * (0.35 + 1.35 * pow(r.z, 0.72));
    vec3 cloud = rad * vec3(sin(ph) * cos(th), cos(ph) * 0.48, sin(ph) * sin(th));
    cloud.yz *= rot2(0.45);
    t = cloud;
    k = 2.6;
    damp = 0.95;
  } else if (mode < 1.5) {
    // 1: Open palm -> Spiral Galaxy (core bulge + two log-spiral arms + outer halo)
    vec3 g;
    if (q.x < 0.20) {
      float th = r.x * 6.2831853;
      float ph = acos(2.0 * r.y - 1.0);
      float rad = R * 0.22 * pow(r.z, 1.75);
      g = rad * vec3(sin(ph) * cos(th), sin(ph) * sin(th), cos(ph) * 0.7);
    } else if (q.x > 0.94) {
      float th = r.x * 6.2831853;
      float ph = acos(2.0 * r.y - 1.0);
      float rad = R * (0.35 + 0.95 * r.z);
      g = rad * vec3(sin(ph) * cos(th), sin(ph) * sin(th), cos(ph) * 0.75);
    } else {
      float rr = min(-log(1.0 - r.x * 0.97) * 0.31, 1.0);
      float arm = step(0.5, q.y) * 3.14159265;
      float a = arm + 3.5 * log(1.0 + rr * 5.2) + (r.y + r.z - 1.0) * 0.42 + uTime * 0.14;
      if (q.z > 0.82) a = r.y * 6.2831853;
      float rad = rr * R;
      g = vec3(cos(a) * rad, sin(a) * rad, (r.z + r.y - 1.0) * 0.055 * R * (1.0 - 0.5 * rr));
    }
    g.yz *= rot2(0.95 + uTilt);
    g.xy *= rot2(uRot - 0.35);
    t = g + uC;
    k = 13.5;
    damp = 0.90;
  } else if (mode < 2.5) {
    // 2: Closed fist -> Black hole with glowing accretion disk & relativistic swirl
    float core = step(r.z, 0.16);
    float rad = mix(0.14 * R + pow(r.x, 1.65) * R * 0.72, 0.045 * R * r.x, core);
    float a = r.y * 6.2831853 + uTime * (2.8 / (rad + 0.22));
    t = vec3(cos(a) * rad, sin(a) * rad, (r.x - 0.5) * 0.025 * R);
    t.yz *= rot2(1.12 + uTilt);
    t.xy *= rot2(uRot);
    t += uC;
    k = 21.0;
    damp = 0.88;
  } else if (mode < 3.5) {
    // 3: Pinch -> Star stream / lightsaber beam between fingers or hands
    float s = r.x;
    vec3 dir = uB - uA;
    float len = max(length(dir), 0.001);
    vec3 axis = dir / len;
    vec3 ortho1 = normalize(cross(axis, abs(axis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 ortho2 = cross(axis, ortho1);
    float spiral = s * 24.0 + uTime * 8.0;
    float radius = 0.032 * (0.4 + 0.9 * r.y);
    vec3 offset = (ortho1 * cos(spiral) + ortho2 * sin(spiral)) * radius + (n - 0.5) * 0.045;
    t = mix(uA, uB, s) + offset;
    k = 34.0;
    damp = 0.85;
  } else if (mode < 4.5) {
    // 4: Peace -> Saturn (oblate planet core + multi-band rings)
    if (r.z < 0.40) {
      float th = r.x * 6.2831853 + uTime * 0.18;
      float ph = acos(2.0 * r.y - 1.0);
      t = 0.39 * R * vec3(sin(ph) * cos(th), cos(ph) * 0.88, sin(ph) * sin(th));
    } else {
      // Split into inner C-ring, B-ring, Cassini gap, and A-ring
      float band = q.x < 0.58 ? mix(0.56, 0.84, r.x) : mix(0.90, 1.16, r.x);
      float rad = R * band;
      float a = r.y * 6.2831853 + uTime * (0.30 / (band + 0.2));
      t = vec3(cos(a) * rad, sin(a) * rad, (n.y - 0.5) * 0.018 * R);
    }
    t.yz *= rot2(1.18 + uTilt);
    t.xy *= rot2(uRot - 0.35);
    t += uC;
    k = 15.0;
    damp = 0.90;
  } else {
    // 5: Pointing finger -> Comet trailing fingertip in 3D space
    float tail = pow(r.z, 1.4);
    t = uC + (r - 0.5) * (0.06 + tail * 0.24);
    k = mix(12.0, 2.2, tail);
    damp = mix(0.88, 0.972, tail);
  }

  return t;
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 p = texture2D(texturePosition, uv).xyz;
  vec3 v = texture2D(textureVelocity, uv).xyz;

  vec3 r = hash3(uv);
  vec3 q = hash3(uv * 1.713 + 7.3);
  vec3 n = hash3(uv + uTime * 0.013);

  float kA, dampA;
  vec3 tA = computeTarget(uModeA, uv, r, q, n, kA, dampA);

  vec3 t = tA;
  float k = kA;
  float damp = dampA;

  if (uBlend < 0.999 && abs(uModeA - uModeB) > 0.1) {
    float kB, dampB;
    vec3 tB = computeTarget(uModeB, uv, r, q, n, kB, dampB);
    float w = smoothstep(0.0, 1.0, uBlend);
    t = mix(tA, tB, w);
    k = mix(kA, kB, w);
    damp = mix(dampA, dampB, w);
  }

  v += (t - p) * k * uKm * uDt;
  v *= pow(damp, uKm < 0.5 ? 0.35 : 1.0);

  // Instantaneous supernova / clap burst impulse
  if (uBurst > 0.0) {
    vec3 d = p - uBP;
    float L = length(d) + 0.001;
    v += normalize(d + (r - 0.5) * 0.55) * uBurst * (5.2 + r.x * 8.5) / (1.0 + L * 0.24);
  }

  // Expanding shockwave ring crest
  if (uShockStrength > 0.005) {
    vec3 d = p - uBP;
    float dist = length(d) + 0.001;
    float ringBand = exp(-pow((dist - uShockRadius) * 3.4, 2.0));
    v += (d / dist) * ringBand * uShockStrength * 14.0 * uDt;
  }

  float speed = length(v);
  if (speed > 17.0) {
    v *= 17.0 / speed;
  }

  gl_FragColor = vec4(v, 1.0);
}
`;

export const POS_SHADER = /* glsl */ `
uniform float uDt;
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 p = texture2D(texturePosition, uv).xyz;
  vec3 v = texture2D(textureVelocity, uv).xyz;
  gl_FragColor = vec4(p + v * uDt, 1.0);
}
`;

export const PARTICLE_VS = /* glsl */ `
uniform sampler2D tP;
uniform sampler2D tV;
uniform float uSize;
uniform float uPix;
uniform float uMode;
uniform float uScale;
uniform float uFocusDist;
uniform float uAperture;
uniform vec3 uC;

attribute vec2 ref;

varying vec3 vCol;
varying float vDof;

void main() {
  vec3 p = texture2D(tP, ref).xyz;
  float speed = length(texture2D(tV, ref).xyz);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float viewZ = max(-mv.z, 0.15);
  float coc = clamp(abs(viewZ - uFocusDist) * uAperture, 0.0, 1.0);
  vDof = coc;

  float hh = fract(sin(dot(ref, vec2(12.9898, 78.233))) * 43758.5453);
  float big = step(0.975, hh);
  float baseSize = uSize * uPix / viewZ * (1.0 + speed * 0.048) * (1.0 + big * 1.55);
  gl_PointSize = clamp(baseSize * (1.0 + coc * 1.85), 1.0, 16.0);

  // Speed-driven heat gradient: cold blue -> white -> hot orange
  float heat = clamp(speed / 6.8, 0.0, 1.0);
  vec3 col = mix(vec3(0.20, 0.45, 1.0), vec3(0.98, 0.95, 0.90), smoothstep(0.0, 0.45, heat));
  col = mix(col, vec3(1.0, 0.42, 0.10), smoothstep(0.45, 1.0, heat));

  float distNorm = length(p - uC) / max(1.75 * uScale, 0.1);
  float b = 0.65 + 0.70 * fract(ref.x * 113.0 + ref.y * 71.0);

  if (uMode < 0.5) {
    // Idle nebula palette
    vec3 neb = mix(vec3(0.24, 0.34, 0.95), vec3(0.18, 0.72, 0.92), hh);
    if (hh > 0.85) neb = mix(neb, vec3(0.85, 0.45, 0.95), 0.65);
    col = mix(neb, col, smoothstep(1.5, 6.0, speed));
    b *= 0.75;
  } else if (uMode < 1.5) {
    // Galaxy radial gradient + hot young blue/magenta star nurseries
    vec3 g = mix(vec3(1.0, 0.80, 0.50), vec3(0.90, 0.94, 1.0), smoothstep(0.05, 0.25, distNorm));
    g = mix(g, vec3(0.32, 0.58, 1.0), smoothstep(0.22, 0.78, distNorm));
    if (hh > 0.90 && distNorm > 0.18) g = mix(g, vec3(1.0, 0.42, 0.66), 0.75);
    if (big > 0.5) g = mix(g, vec3(0.85, 0.93, 1.0), 0.60);
    b *= (1.0 - 0.50 * exp(-distNorm * 6.5)) * (1.0 + big * 0.75);
    col = mix(g, col, smoothstep(2.2, 7.2, speed));
  } else if (uMode > 3.5 && uMode < 4.5) {
    // Saturn warm ivory globe + icy cyan-gold rings
    vec3 sat = distNorm < 0.46
      ? mix(vec3(0.98, 0.84, 0.56), vec3(0.88, 0.66, 0.42), hh)
      : mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.88, 0.70), hh);
    col = mix(sat, col, smoothstep(2.5, 7.5, speed));
  }

  // Conserve energy for out-of-focus bokeh circles
  float dofEnergy = 1.0 / (1.0 + coc * 1.45);
  vCol = col * b * dofEnergy;
}
`;

export const PARTICLE_FS = /* glsl */ `
uniform float uAlpha;

varying vec3 vCol;
varying float vDof;

void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float edge = mix(0.08, 0.28, vDof);
  float glow = smoothstep(0.5, edge, d);
  float core = smoothstep(0.26, 0.0, d) * (1.0 - vDof * 0.75) * 0.45;
  gl_FragColor = vec4(vCol, (glow + core) * uAlpha);
}
`;
