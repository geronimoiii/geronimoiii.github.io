/* The opening: the name, and the loop the clownfish swims around it, in front of it and then behind. The fish itself is moved by dive.js.
   Around it is dark water with glowing anemones and plankton, which light up where the fish passes. */
{
const hero = document.querySelector(".hero"), poster = document.querySelector(".poster"), canvas = document.querySelector("#sea");
const button = document.querySelector("#pause");
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
const LAP = 9.5;                               // seconds for one loop
const { NOISE, QUAD, BLUR, COPY, ARM_V, ARM_F, DOWN, UP, armShape } = Water;
const { unit, cross, dot } = Clownfish;
const program = (vs, fs) => Water.program(gl, vs, fs), texture = (...a) => Water.texture(gl, ...a);

/* ---------- Shaders ---------- */
const SEA = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec3 cam; uniform float time;
${NOISE}
void main(){
  vec2 p=(uv-.5)*cam.xy/cam.y; float y=uv.y;
  vec3 c=mix(vec3(.010,.030,.190),vec3(.0012,.0035,.022),smoothstep(-.05,.95,y));
  c+=vec3(.045,.012,.200)*exp(-pow(length((p-vec2(.62,-.42))*vec2(1.,1.25))/.46,2.));
  c+=vec3(.004,.060,.260)*exp(-pow(length((p-vec2(-.66,-.40))*vec2(1.,1.2))/.50,2.));
  float haze=fbm(p*2.2+vec2(time*.03,-time*.02)); c*=.35+.60*haze;
  c+=vec3(.003,.016,.060)*exp(-pow(length(p-vec2(0.,.05))/.55,2.));
  o=vec4(c,1.);
}`;
// The name: plain, solid letters. The fish warms the ones it passes with a soft orange glow, which fades again behind it.
const LETTERS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D text, fishNear; uniform vec3 cam; uniform float size; uniform vec4 wake[8];
void main(){
  float a=texture(text,uv).r, f=texture(fishNear,uv).r; if(a<.02) discard;
  vec2 p=(uv-.5)*cam.xy; float heat=0.;
  for(int i=0;i<8;i++){ vec2 d=(p-wake[i].xy)/size; heat+=wake[i].w*exp(-dot(d,d)/.052); }
  heat=1.-exp(-heat*.62);
  vec3 c=mix(vec3(.70,.80,1.),vec3(.96,.98,1.),smoothstep(.25,.62,uv.y));
  c=mix(c,mix(vec3(1.08,.62,.30),vec3(1.30,.50,.12),heat),heat*.88); c=mix(c,vec3(.030,.050,.170),f*.80); o=vec4(c*a,a);
}`;

const DUST_V = `#version 300 es
precision highp float; layout(location=0) in vec4 seed;
uniform vec3 cam; uniform vec4 trail[10]; uniform float size, time, px; out float hot; out float far; out float warm;
void main(){
  vec3 p=vec3((fract(seed.x+time*.006*(seed.w-.3))-.5)*cam.x*1.25,(fract(seed.y+time*.010*(.4+seed.w))-.5)*cam.y*1.2,(seed.z-1.03)*size*1.1);
  p.xy+=size*.03*vec2(sin(time*.7+seed.w*40.),cos(time*.55+seed.x*50.));
  hot=0.; for(int i=0;i<10;i++){ vec3 d=(p-trail[i].xyz)/size; hot+=trail[i].w*exp(-dot(d*vec3(1.,1.,.55),d)/.040); }
  hot=min(hot,1.3); float w=1.-p.z/cam.z; far=smoothstep(.72,1.,seed.z); warm=step(.62,seed.w);
  gl_Position=vec4(p.x/cam.x*2.,p.y/cam.y*2.,-p.z/cam.z*.5*w,w);
  gl_PointSize=px*(size/540.)*(3.2+5.*seed.w*seed.w+far*9.+hot*5.)/w;
}`;
const DUST_F = `#version 300 es
precision mediump float; in float hot; in float far; in float warm; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;
  float core=mix(exp(-d*d*7.),smoothstep(1.,.75,d)*.10,far);
  o=vec4(mix(mix(vec3(.05,.24,.62),vec3(.42,.17,.10),warm),mix(vec3(.25,1.15,1.70),vec3(1.90,.70,.24),warm),min(hot,1.))*core*(.55+1.9*hot),0.); }`;

const FINISH = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D scene, fore, bloom;
${NOISE}
void main(){
  vec4 f=texture(fore,uv); vec3 c=texture(scene,uv).rgb*(1.-f.a)+f.rgb+texture(bloom,uv).rgb;
  c*=1.-.34*smoothstep(.45,1.05,length((uv-.5)*vec2(1.5,1.25)));
  c=c/(1.+max(c-.70,0.)*.62); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  o=vec4(c+(hash(gl_FragCoord.xy)-.5)/160.,1.);
}`;

/* ---------- Drawing set-up ---------- */
const T = { skin: 0, fins: 1, spine: 2, depth: 3, text: 4, words: 5, near: 6, spare: 7, back: 8, fore: 9, mist: 10, scene: 11, b0: 12, b1: 13, b2: 14, b3: 15 }, DEPTH = 1024;
let use, nimo, empty, tex = {}, fbo, depthFbo, smallFbo, smallDepth, sceneFbo, sceneColor, sceneDepth, resolveFbo, HDR, samples;
const triangle = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const into = (t, w, h, layer) => {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  if (layer === undefined) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  else gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, layer);
  gl.viewport(0, 0, w, h);
};
const setup = () => {
  use = { blur: program(QUAD, BLUR), sea: program(QUAD, SEA), copy: program(QUAD, COPY), letters: program(QUAD, LETTERS),
    arm: program(ARM_V, ARM_F), dust: program(DUST_V, DUST_F), down: program(QUAD, DOWN), up: program(QUAD, UP), finish: program(QUAD, FINISH) };
  HDR = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float") ? gl.RGBA16F : gl.RGBA8;
  samples = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, HDR, gl.SAMPLES) || [])[0] || 0);
  empty = gl.createVertexArray(); fbo = gl.createFramebuffer(); depthFbo = gl.createFramebuffer();
  smallFbo = gl.createFramebuffer(); sceneFbo = gl.createFramebuffer(); resolveFbo = gl.createFramebuffer();
  nimo = Clownfish.make(gl, T, { opening: true });
  tex.depth = texture(T.depth, gl.TEXTURE_2D);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, DEPTH, DEPTH);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, depthFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex.depth, 0);
  gl.drawBuffers([gl.NONE]);
};

/* ---------- Size, letters and path ---------- */
const pace = Water.pacer();
let W, H, dpr, L, path, perimeter, small, midY, levels, reef;
const layout = () => {
  const moved = hero.style.transform; hero.style.transform = "none";        // measured as if we were still at the top
  const r = hero.getBoundingClientRect();
  W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2) * pace.scale;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  small = [Math.ceil(W / 3), Math.ceil(H / 3)];

  const ink = document.createElement("canvas"), c = ink.getContext("2d");
  ink.width = canvas.width; ink.height = canvas.height;
  c.fillStyle = "#000"; c.fillRect(0, 0, ink.width, ink.height);
  c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  c.fillStyle = "#fff";
  let top = 1e9, bottom = 0, left = 1e9, right = 0;
  for (const s of poster.querySelectorAll("span")) {
    const css = getComputedStyle(s), font = parseFloat(css.fontSize), range = document.createRange();
    c.font = `${css.fontWeight} ${font}px ${css.fontFamily}`;
    range.selectNodeContents(s);
    const b = range.getBoundingClientRect(), m = c.measureText(s.textContent);
    const asc = m.fontBoundingBoxAscent ?? font * .95, desc = m.fontBoundingBoxDescent ?? font * .25;
    const base = b.top - r.top + (b.height + asc - desc) / 2;
    c.fillText(s.textContent, b.left - r.left, base);
    top = Math.min(top, base - font * .7); bottom = Math.max(bottom, base);
    left = Math.min(left, b.left - r.left); right = Math.max(right, b.right - r.left);
  }
  hero.style.transform = moved;
  const fresh = (k, format, [w, h]) => {
    if (tex[k]) gl.deleteTexture(tex[k]);
    tex[k] = texture(T[k], gl.TEXTURE_2D);
    if (format) gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
  };
  fresh("text", 0, []);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, ink);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const full = [canvas.width, canvas.height];
  levels = [4, 8, 16, 32].map(k => full.map(n => Math.max(2, Math.ceil(n / k))));
  for (const k of ["words", "near", "spare"]) fresh(k, gl.R8, small);
  for (const k of ["back", "fore", "mist"]) fresh(k, HDR, small);
  fresh("scene", HDR, full);
  levels.forEach((size, i) => fresh("b" + i, HDR, size));
  const buffer = (old, format, [w, h], n) => {
    if (old) gl.deleteRenderbuffer(old);
    const b = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, format, w, h);
    return b;
  };
  smallDepth = buffer(smallDepth, gl.DEPTH_COMPONENT24, small, 0);
  sceneColor = buffer(sceneColor, HDR, full, samples); sceneDepth = buffer(sceneDepth, gl.DEPTH_COMPONENT24, full, samples);
  gl.bindFramebuffer(gl.FRAMEBUFFER, smallFbo);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, smallDepth);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, sceneColor);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, sceneDepth);
  if (HDR !== gl.RGBA8 && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { HDR = gl.RGBA8; return layout(); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, resolveFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.scene, 0);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  const tall = H > W * 1.1, block = bottom - top;
  L = tall ? Math.min(W * .84, H * .52) : Math.min(W * .41, H * .80);
  blur("text", "words", L * .020);
  plant();
  midY = H / 2 - (top + bottom) / 2;

  // The turn happens beyond the last letter, so the fish never has to pass through one.
  const a = (right - left) / 2 + L * .19, deep = L * .40, rise = Math.min(block * .27, L * .30), n = 2.5, N = 2400;
  const pw = v => Math.sign(v) * Math.abs(v) ** (2 / n);
  path = []; perimeter = 0;
  for (let i = 0; i <= N; i++) {
    const f = i / N * 2 * Math.PI, z = pw(Math.cos(f)), p = [a * pw(Math.sin(f)), midY + block * .02 - rise * z, deep * z], q = path[i - 1];
    if (q) perimeter += Math.hypot(p[0] - q.p[0], p[1] - q.p[1], p[2] - q.p[2]);
    path.push({ p, s: perimeter });
  }
  // what dive.js needs to know; entry is the part of the loop, in front and to the left, where the fish comes back in
  Dive.name = { along, perimeter, L, entry: path[Math.round(N * .885)].s / perimeter, bottom: H / 2 - bottom };
};
const blur = (from, to, radius, via = "spare") => {   // soft copy, made at a third of the size
  use.blur({ map: T[from], step_: [radius / 4.4 / W, 0] }); into(tex[via], ...small); triangle();
  use.blur({ map: T[via], step_: [0, radius / 4.4 / H] }); into(tex[to], ...small); triangle();
};

/* ---------- The anemones ----------
   Each is a dome of arms that point outward. They grow along the bottom edge and up both sides. */
const plant = () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const groups = { back: [], front: [], far: [], fore: [] }, hw = W / 2, hh = H / 2;
  const tall = H > W * 1.1, k = tall ? .82 : 1;
  const dome = (group, x, y, z, r, len, n, thick, hue, spread = 1) => {
    if (tall) n = Math.round(n * .7);
    if (group !== "fore") groups[group === "mid" ? "back" : group].push(x, y - r * .1, z - r * .25, r * .1, 0, 1, 0, r * .93, 0, -Math.max(.01, hue), 0, 0);
    for (let i = 0; i < n; i++) {
      const v = (i + .5) / n, up = 1 - v * 1.05, f = i * 2.39996 + rnd() * .5, s = Math.sqrt(Math.max(0, 1 - up * up));
      const d = unit([s * Math.cos(f) * spread, up + .12, s * Math.sin(f) * .9]), l = len * (.72 + .5 * rnd());
      const p = [x + d[0] * r, y + d[1] * r, z + d[2] * r];
      if (group === "mid" && Math.abs(p[2]) < L * .06) p[2] = Math.sign(p[2] || 1) * L * .06;
      const g = group === "mid" ? (p[2] < 0 ? "back" : "front") : group;
      groups[g].push(...p, l, ...d, thick * (.80 + .45 * rnd()), rnd() * 6.28, Math.min(1.5, Math.max(0, hue + (rnd() - .5) * .30)), (rnd() - .5) * .5, (rnd() - .5) * .3);
    }
  };
  dome("mid", -hw * 1.02, -hh - L * .06, -L * .06, L * .40 * k, L * .36, 170, L * .0165, .06);
  dome("mid", hw * 1.04, -hh - L * .04, -L * .04, L * .44 * k, L * .37, 185, L * .0165, .72);
  dome("mid", -hw * .50, -hh - L * .25, L * .02, L * .27, L * .25, 115, L * .0140, .30);
  dome("mid", hw * .42, -hh - L * .27, -L * .02, L * .30, L * .25, 120, L * .0140, 1.34);
  dome("mid", -hw * .04, -hh - L * .26, L * .10, L * .22, L * .23, 90, L * .0130, .50);
  dome("far", -hw * 1.05, -hh * 1.05, -L * 1.5, L * .75, L * .50, 110, L * .023, .15);
  dome("far", hw * 1.25, -hh * 1.0, -L * 1.5, L * .85, L * .52, 120, L * .023, .55);
  dome("far", hw * .1, -hh * 1.35, -L * 1.6, L * .70, L * .46, 90, L * .022, .40);
  dome("fore", -hw * .74, -hh * .98, L * 1.05, L * .10, L * .26, 9, L * .020, .10, 1.4);
  dome("fore", hw * .72, -hh * 1.0, L * 1.05, L * .10, L * .26, 9, L * .020, .85, 1.4);
  reef ||= { shape: armShape() };
  if (!reef.ringBuffer) {
    reef.ringBuffer = gl.createBuffer(); gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, reef.ringBuffer); gl.bufferData(gl.ARRAY_BUFFER, reef.shape.ring, gl.STATIC_DRAW);
    reef.idxBuffer = gl.createBuffer();
    const dust = []; for (let i = 0; i < 340; i++) dust.push(rnd(), rnd(), rnd(), rnd());
    reef.dust = gl.createVertexArray(); gl.bindVertexArray(reef.dust);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dust), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  }
  for (const g in groups) {
    const old = reef[g] ||= { vao: gl.createVertexArray(), buffer: gl.createBuffer() };
    old.count = groups[g].length / 12;
    gl.bindVertexArray(old.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, reef.ringBuffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, old.buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(groups[g]), gl.STATIC_DRAW);
    for (let i = 1; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, reef.idxBuffer); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, reef.shape.idx, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
};
const along = s => {
  s = ((s % perimeter) + perimeter) % perimeter;
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; path[m].s > s ? hi = m : lo = m; }
  const A = path[lo], B = path[hi], t = (s - A.s) / (B.s - A.s || 1);
  return A.p.map((n, i) => n + (B.p[i] - n) * t);
};
/* ---------- One frame ---------- */
const draw = () => {
  const fish = Dive.fish("name"), { zoom, lift } = Dive, trail = [], wake_ = [];
  const view = (w, h) => gl.viewport(...[(w - w / zoom) / 2, (h - h / zoom) / 2 - lift / zoom * h / H, w / zoom, h / zoom].map(Math.round));   // the fish is placed on the screen, not in the scene
  const near = d => Dive.back(fish.at(d), fish.D);
  for (let i = 0; i < 8; i++) wake_.push(...fish ? near(fish.L * (.32 - i * .17)) : [1e5, 1e5, 1e5], (1 - i / 8) ** 1.4);
  for (const d of [.37, .07, -.23, -.53]) trail.push(...fish ? near(fish.L * d) : [1e5, 1e5, 1e5], 1);
  for (let k = 0; k < 6; k++) trail.push(...fish ? near(-fish.L * (.75 + k * .27)) : [1e5, 1e5, 1e5], .85 * .72 ** k);
  const slant = [.17, -.34], set = {
    spine: T.spine, skin: T.skin, fins: T.fins, depth: T.depth, words: T.words, text: T.text, fishNear: T.near, scene: T.scene, fore: T.fore, bloom: T.b0,
    size: L, cam: [W, H, L * 2.9], slant, time, trail, stage: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], span: L, wake: wake_, px: dpr, dim: 1
  };
  let skin;
  if (fish) {                                  // light seen as a camera, for the shadows the fish throws on itself
    const l = unit([-.40, .80, .62]), lx = unit(cross([0, 0, 1], l)), ly = cross(l, lx), R = fish.L * .72, mid = fish.middle;
    const light = [lx[0] / R, ly[0] / R, -l[0] / R, 0, lx[1] / R, ly[1] / R, -l[1] / R, 0, lx[2] / R, ly[2] / R, -l[2] / R, 0, -dot(lx, mid) / R, -dot(ly, mid) / R, dot(l, mid) / R, 1];
    skin = { ...set, size: fish.L, cam: [W, H, fish.D], beat: fish.beat, row: fish.row, spread: fish.spread, light, frame: [lift, zoom] }; nimo.load(fish.spine);
  }

  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, depthFbo); gl.viewport(0, 0, DEPTH, DEPTH); gl.clear(gl.DEPTH_BUFFER_BIT);
  if (fish) nimo.shadow(skin);
  gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  into(tex.near, ...small); gl.clear(gl.COLOR_BUFFER_BIT);
  view(...small); if (fish) nimo.flat({ ...skin, plane: 0 });
  blur("near", "near", L * .026);

  const arms = (g, dim = 1) => { gl.enable(gl.DEPTH_TEST); use.arm({ ...set, dim }); gl.bindVertexArray(reef[g].vao); gl.drawElementsInstanced(gl.TRIANGLES, reef.shape.idx.length, gl.UNSIGNED_SHORT, 0, reef[g].count); gl.disable(gl.DEPTH_TEST); };
  const layer = name => {                      // far and very near arms are out of focus, like in a photo
    gl.bindFramebuffer(gl.FRAMEBUFFER, smallFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[name], 0);
    gl.viewport(0, 0, ...small); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  };
  layer("back"); use.sea(set); triangle(); arms("far", .85); blur("back", "back", L * .020, "mist");
  layer("fore"); arms("fore", .50); blur("fore", "fore", L * .034, "mist");

  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo); gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  use.copy({ map: T.back }); triangle();
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const part = half_ => { gl.enable(gl.DEPTH_TEST); view(canvas.width, canvas.height); nimo.draw({ ...skin, half_ }, fish.spine, fish.L); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.DEPTH_TEST); };
  arms("back"); gl.enable(gl.BLEND);
  if (fish?.zMin < 0) part(-1);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); use.letters(set); triangle(); gl.depthFunc(gl.LESS); gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND); arms("front"); gl.enable(gl.BLEND);
  if (fish?.zMax > 0) part(1);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
  use.dust(set); gl.bindVertexArray(reef.dust); gl.drawArrays(gl.POINTS, 0, 340);
  gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);

  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sceneFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolveFbo);
  gl.blitFramebuffer(0, 0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  levels.forEach((size, i) => {
    const [w, h] = i ? levels[i - 1] : [canvas.width / 2, canvas.height / 2];
    use.down({ map: i ? T["b" + (i - 1)] : T.scene, step_: [1 / w, 1 / h], first: i ? 0 : 1 }); into(tex["b" + i], ...size); triangle();
  });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = 3; i > 0; i--) { use.up({ map: T["b" + i], step_: levels[i].map(n => 1 / n), gain: .85 }); into(tex["b" + (i - 1)], ...levels[i - 1]); triangle(); }
  gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
  use.finish(set); triangle();
};

/* ---------- Start ---------- */
let time = LAP * .60, lost = false;            // the clock of the water around the name
const label = () => { button.textContent = Dive.playing ? "Pause" : "Play"; button.setAttribute("aria-label", Dive.playing ? "Pause the fish" : "Let the fish swim"); };
const scene = {
  visible: () => !lost && Dive.p < .78 && hero.getBoundingClientRect().bottom > 0,     // further down the deeper water covers it
  busy: () => Dive.playing || Dive.moving(),
  label,
  frame: dt => {
    if (Dive.playing) time += Math.min(dt, .05);
    if (Dive.p > .005) pace.rest(); else if (pace.frame(Dive.gone)) layout();      // on a slower computer, draw with fewer pixels; while the works are drawn too, the time says nothing
    draw();
  }
};
const start = async () => {
  try { await document.fonts.load('700 100px "Familjen Grotesk"', "GERONIMO"); } catch {}
  setup(); layout(); draw();
  poster.classList.add("drawn");
  button.hidden = false; label();
  button.addEventListener("click", Dive.toggle);
  new ResizeObserver(() => { if (hero.offsetWidth) { layout(); Dive.frame(0); Dive.wake(); } }).observe(hero);
  canvas.addEventListener("webglcontextlost", () => { lost = true; canvas.hidden = true; button.hidden = true; poster.classList.remove("drawn"); });
  Dive.add(scene);
};
// Without WebGL the name simply stays as plain text.
if (gl) start().catch(e => { console.error("The fish could not be drawn:", e); canvas.hidden = true; });
}
