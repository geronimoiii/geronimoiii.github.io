/* The works: a ring of pictures drifting around a glowing anemone, deeper in the same water.
   Drag, swipe, use the arrow keys or the buttons to turn it. Tap a picture to open it. The list itself is in projects.js. */
{
const $ = s => document.querySelector(s);
const section = $("#works"), canvas = $("#ring"), front = $(".front"), nameEl = $(".front h3"), meta = $(".front p"), count = $(".count"), hero = $(".hero");
const detail = $(".detail"), photo = $(".slot img"), story = $(".story"), bigTitle = $("#detail-title"), facts = $(".facts"), thumbs = $(".thumbs"), hold = $("#hold");
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const N = PROJECTS.length, M = N * Math.ceil(7 / N), TAU = 2 * Math.PI;   // a short list repeats, so the ring is always full
const mod = (a, n) => ((a % n) + n) % n, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* ---------- Words ---------- */
const fit = (el, max, min, lines) => {         // the largest size at which the title keeps to its lines
  let a = min, b = max;
  const ok = px => { el.style.fontSize = px + "px"; return el.scrollHeight <= lines * px * 1.04 + 2 && el.scrollWidth <= el.clientWidth + 1; };
  if (!ok(max)) { while (b - a > .5) { const m = (a + b) / 2; ok(m) ? a = m : b = m; } ok(a); }
};
const line = p => [p.type, p.place, p.year].filter(Boolean).join(", ");
let shown = -1, swapTimer = 0;
const label = (k, now) => {
  if (k === shown) return;
  shown = k;
  const write = () => {
    const p = PROJECTS[k];
    nameEl.textContent = p.title; meta.textContent = line(p); count.textContent = `${k + 1} of ${N}`;
    sizeName(); front.classList.remove("away");
  };
  clearTimeout(swapTimer);
  if (now || still) return write();
  front.classList.add("away"); swapTimer = setTimeout(write, 260);
};
const sizeTitle = () => fit(bigTitle, clamp(innerWidth * .040, 30, 60), 21, innerWidth < innerHeight * .9 ? 4 : 5);
const setting = () => {                        // how the words under the front card are set, so the ring can leave room for them
  const w = section.clientWidth, h = section.clientHeight, phone = w < h * .9, low = !phone && h < 500;
  return { phone, lines: phone ? 3 : low ? 1 : 2, max: phone ? clamp(h * .050, 32, 46) : low ? 30 : clamp(Math.min(w * .052, h * .078), 34, 84), under: phone ? 136 : low ? 104 : 148 };
};
const sizeName = () => { const s = setting(); fit(nameEl, s.max, 19, s.lines); };

/* ---------- The opened work ---------- */
let opened = null, picture = 0;                // the open slot of the ring, and which of its pictures shows
const fill = () => {
  const p = PROJECTS[opened % N];
  bigTitle.textContent = p.title; $(".text").textContent = p.text;
  facts.replaceChildren(...[["Type", p.type], ["Place", p.place], ["Year", p.year]].filter(f => f[1]).map(([a, b]) => {
    const d = document.createElement("div"), t = document.createElement("dt"), v = document.createElement("dd");
    t.textContent = a; v.textContent = b; d.append(t, v); return d;
  }));
  thumbs.replaceChildren(...(p.images.length < 2 ? [] : p.images.map(([src, alt], i) => {
    const b = document.createElement("button"), m = document.createElement("img");
    b.type = "button"; m.src = src; m.alt = ""; b.setAttribute("aria-label", `Picture ${i + 1}: ${alt}`); b.append(m);
    b.addEventListener("click", () => show(i)); return b;
  })));
  sizeTitle(); story.scrollTop = 0;
};
const place = ratio => {                       // the space the picture takes, whole and uncropped
  const s = photo.parentElement, w = Math.min(s.clientWidth, s.clientHeight * ratio);
  photo.style.width = w + "px"; photo.style.height = w / ratio + "px";
};
const mark = () => [...thumbs.children].forEach((b, i) => b.toggleAttribute("aria-current", i === picture));
let scene = null;                              // filled in when the ring can be drawn
const show = async i => {
  picture = i; mark();
  const [src, alt] = PROJECTS[opened % N].images[i], slot = opened;
  photo.classList.remove("in"); photo.alt = alt; photo.src = src;
  try { await photo.decode(); } catch {}
  if (opened !== slot || picture !== i) return;
  place((photo.naturalWidth || 3) / (photo.naturalHeight || 2));
  if (scene) scene.picture(slot, src); else photo.classList.add("in");
};
const open = (slot, tap) => {
  const first = opened === null;
  opened = slot;
  if (first) {
    section.scrollIntoView({ behavior: still ? "auto" : "smooth" });
    document.documentElement.classList.add("held");
    detail.showModal();
  }
  fill();
  detail.classList.remove("in"); void detail.offsetWidth; detail.classList.add("in");
  if (scene) scene.open(slot, tap);
  show(0); label(slot % N, true);
};
const close = () => detail.close();
detail.addEventListener("close", () => {
  photo.classList.remove("in"); detail.classList.remove("in"); document.documentElement.classList.remove("held");
  opened = null; if (scene) scene.close();
});
$(".close").addEventListener("click", close);
detail.addEventListener("click", e => { if (e.target === detail || e.target.classList.contains("slot")) close(); });
const turn = by => { if (opened !== null) open(mod(opened + by, M)); else if (scene) scene.turn(by); };
document.querySelectorAll("[data-turn]").forEach(b => b.addEventListener("click", () => turn(+b.dataset.turn)));
addEventListener("keydown", e => {
  const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (by && !e.altKey && !e.ctrlKey && !e.metaKey && (opened !== null || scene?.near())) { e.preventDefault(); turn(by); }
});
$(".view").addEventListener("click", () => open(scene ? scene.front() : 0));

// The plain list, for browsers that cannot draw the ring.
$(".list").append(...PROJECTS.map((p, i) => {
  const li = document.createElement("li"), b = document.createElement("button"), m = document.createElement("img"), t = document.createElement("strong"), s = document.createElement("span");
  b.type = "button"; m.src = p.images[0][0]; m.alt = ""; m.loading = "lazy"; t.textContent = p.title; s.textContent = line(p);
  b.append(m, t, s); b.addEventListener("click", () => open(i)); li.append(b); return li;
}));

/* ---------- Shaders ---------- */
const { NOISE, CAUSTIC, QUAD, BLUR, COPY, ARM_V, ARM_F, DOWN, UP, armShape } = Water;
const DEEP = "vec3(.000057,.00080,.01346)";    // the page color, where this scene meets the one above
const SEA = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec3 cam, core; uniform float time, size, dim;
${NOISE}
void main(){
  vec2 p=(uv-.5)*cam.xy, q=p/size, g=q-core.xy/size; float d=length(g), y=uv.y;
  vec3 c=mix(vec3(.0012,.0050,.038),vec3(.0016,.0130,.090),y);
  c*=.55+.75*fbm(q*2.6+vec2(time*.025,-time*.02));
  // sunlight falling from the surface in soft shafts
  vec2 sun=vec2(-.22,.95); float a=atan(q.x-sun.x,sun.y-q.y);
  float ray=noise(vec2(a*9.+time*.045,time*.05))*noise(vec2(a*23.-time*.06,3.));
  c+=vec3(.010,.075,.270)*pow(ray,1.4)*smoothstep(-.55,.55,q.y)*1.5*smoothstep(1.1,.2,abs(a));
  // the warm light of the anemone, fading to violet and then to blue
  float an=atan(g.y,g.x), beam=.55+.9*noise(vec2(an*3.2+7.,time*.10))*noise(vec2(an*7.6,9.-time*.08));
  c*=1.-.60*exp(-d*d/.055)*dim;                  // keeps the orange clean where it meets the blue
  c+=(vec3(.46,.125,.010)*exp(-d*d/.009)+vec3(.120,.028,.002)*exp(-d*d/.034)*beam+vec3(.014,.0045,.0008)*exp(-d*d/.10)*beam+vec3(.0005,.010,.050)*exp(-d*d/.40))*dim;
  c*=1.-.45*smoothstep(.45,1.05,length((uv-.5)*vec2(1.5,1.1)));
  c=mix(c,${DEEP},smoothstep(.86,1.,y)); o=vec4(c,1.);
}`;
const CARD_V = `#version 300 es
precision highp float; layout(location=0) in vec2 at;
uniform vec3 cam, pos; uniform vec2 box, drag; uniform mat4 turn; uniform float bend, wave, time, phase, pad;
out vec2 st; out vec3 vp, vn;
vec3 sheet(vec2 a){                             // a sheet hanging in the current: curved, swaying, trailing when it is pulled
  vec2 u=a/box; float x=sin(a.x*bend)/bend, z=(cos(a.x*bend)-1.)/bend, y=a.y;
  z+=box.x*wave*(.030*sin(u.x*4.4+time*1.25+phase)+.024*sin(u.y*4.8-time*1.02+phase*1.7+u.x*2.)+.007*sin((u.x-u.y)*10.+time*2.2+phase));
  y+=box.y*wave*.012*sin(u.x*4.6+time*1.1+phase);
  float far=dot(u,u), pull=length(drag);
  x-=drag.x*box.x*far*.30; y-=drag.y*box.x*far*.30;
  z+=pull*box.x*.055*sin(u.y*6.-time*8.5+u.x*4.+phase);
  return pos+(turn*vec4(x,y,z,0.)).xyz;
}
void main(){
  st=at*(box+2.*pad); vec3 p=sheet(st); vp=p; vn=cross(sheet(st+vec2(2.,0.))-p,sheet(st+vec2(0.,2.))-p);
  float w=1.-p.z/cam.z; gl_Position=vec4(p.x/cam.x*2.,p.y/cam.y*2.,-p.z/cam.z*w,w);
}`;
const CARD_F = `#version 300 es
precision highp float; in vec2 st; in vec3 vp, vn; out vec4 o;
uniform sampler2D map, next; uniform vec2 box, fitA, fitB, tap; uniform vec3 core, cam;
uniform float size, radius, focus, fog, soft, swap, ripple, time, shine, alpha, line, dim, pad;
${NOISE}${CAUSTIC}
vec3 look(vec2 u){                              // far cards are a little out of focus
  if(soft<.2) return texture(map,u,-.35).rgb;
  vec2 e=vec2(.0032,.0048)*soft*fitA; return (texture(map,u+e*vec2(1.,.4),soft*.6).rgb+texture(map,u+e*vec2(-.4,1.),soft*.6).rgb+texture(map,u-e*vec2(1.,.4),soft*.6).rgb+texture(map,u-e*vec2(-.4,1.),soft*.6).rgb)*.25;
}
void main(){
  vec2 q=abs(st)-box*.5+radius; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-radius, aa=fwidth(d)*.8+1e-4;
  float inside=smoothstep(aa,-aa,d); vec2 uv=st/box+.5, tall=vec2(1.,box.x/box.y);
  // a ring of ripples runs out from where it was touched
  vec2 v=(st-tap*box)/box.x; float l=length(v), front=ripple*1.15; vec2 out_=v/max(l,1e-3);
  uv+=out_*tall*sin((l-front)*38.)*exp(-pow((l-front)/.16,2.))*exp(-ripple*2.1)*.030;
  uv+=(vec2(noise(st/size*13.+time*.5),noise(st/size*13.+40.-time*.45))-.5)*.016*shine*tall;   // water bends what we see through it
  float edge=(swap*1.55-l)/.22, m=clamp(edge*.5+.5,0.,1.); m=m*m*(3.-2.*m); vec2 bent=uv+out_*tall*m*(1.-m)*.16*step(1e-4,swap);
  vec3 c=look((bent-.5)*fitA+.5); if(swap>1e-4) c=mix(c,texture(next,(bent-.5)*fitB+.5,soft).rgb,m);
  c=pow(c,vec3(2.2));
  vec3 N=normalize(vn); if(N.z<0.) N=-N; vec3 L=normalize(vec3(-.25,.55,.80)), H=normalize(L+vec3(0.,0.,1.));
  float facing=.66+.425*dot(N,L); c*=mix(1.,facing,min(shine*1.6,1.));
  c*=1.+shine*.95*(caustic(vp.xy/size*4.6+phase_(),time)-.16);
  c+=vec3(.75,.88,1.)*pow(max(dot(N,H),0.),70.)*.13*shine;
  float lum=dot(c,vec3(.25,.60,.15)); c=mix(c,mix(vec3(lum),c,.35)*vec3(.10,.30,.80)+vec3(.0015,.008,.045),fog);
  float warm=exp(-dot(vp-core,vp-core)/(size*size*.085)); c+=(c*.85+.02)*vec3(1.05,.34,.07)*warm*(1.-focus)*dim;
  float rim=inside*smoothstep(-line-aa,-line+aa,d); c=mix(c,mix(vec3(.10,.26,.70)*(1.-fog*.8),vec3(1.30,.36,.030),focus),rim*mix(.55,1.,focus));
  float top=smoothstep(20.,120.,cam.y*.5-vp.y/(1.-vp.z/cam.z)), shown=alpha*mix(top,1.,focus);   // cards passing the top edge fade into the dark
  float reach=max(1.-max(d,0.)/pad,0.), halo=exp(-max(d,0.)/(size*.0105))*reach*reach*(1.-inside)*focus;
  o=(vec4(c*inside,inside)+vec4(vec3(.95,.23,.018)*halo*.34,0.))*shown;
}`.replace("phase_()", "core.xy/size");
const GLOW = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec3 cam, core; uniform float size, dim, time;
void main(){ vec2 g=((uv-.5)*cam.xy-core.xy)/size; float d=dot(g,g); o=vec4(vec3(.90,.30,.030)*exp(-d/.0022)*.26*dim+vec3(.50,.13,.008)*exp(-d/.0080)*.20*dim,0.); }`;
const BUBBLE_V = `#version 300 es
precision highp float; layout(location=0) in vec4 seed;
uniform vec3 cam, core, burst; uniform float size, time, px, age; out vec4 tone; out float big;
void main(){
  bool pop=seed.w>.72; float s=seed.z*seed.z, speed=.045+.075*seed.z; vec3 p; float show=1.;
  if(pop){                                      // a flurry of bubbles when a work is opened
    float a=seed.x*6.283, r=.05+.20*seed.y; p=burst+size*vec3(cos(a)*r*(.5+age*.6),sin(a)*r*.7+age*(.16+.30*seed.z)+age*age*.05,.12);
    show=smoothstep(0.,.12,age)*smoothstep(2.4,1.2,age); s*=.55;
  } else {
    float y=fract(seed.y+time*speed*.55); p=vec3((seed.x-.5)*cam.x*1.1,(y-.5)*cam.y*1.12,(seed.w-.55)*size*1.1);
    show=smoothstep(0.,.10,y)*smoothstep(1.,.88,y);
  }
  p.x+=size*.010*sin(time*(1.6+seed.x*2.)+seed.y*40.);
  float w=1.-p.z/cam.z, r=size*(.0018+.0062*s)*(pop?1.2:1.); vec2 to=(core.xy-p.xy)/size;
  tone=vec4(normalize(to+1e-4),exp(-dot(to,to)*7.),show); gl_Position=vec4(p.x/cam.x*2.,p.y/cam.y*2.,-p.z/cam.z*w,w);
  gl_PointSize=max(px*2.*r/w,px*2.); big=gl_PointSize/px;
}`;
const BUBBLE_F = `#version 300 es
precision highp float; in vec4 tone; in float big; out vec4 o;
void main(){
  vec2 p=gl_PointCoord*2.-1.; p.y=-p.y; float d=length(p); if(d>1.) discard;
  float rim=smoothstep(.55,.96,d)*smoothstep(1.,.93,d), lit=.5+.5*dot(p,normalize(vec2(-.4,.8)));
  vec3 c=vec3(.16,.42,.95)*rim*(.35+.9*lit)+vec3(1.3,.42,.07)*rim*max(dot(p,tone.xy),0.)*tone.z*1.6;
  c+=vec3(.9,1.05,1.2)*exp(-dot(p-vec2(-.34,.42),p-vec2(-.34,.42))*42.)*.9+vec3(.05,.13,.30)*(1.-d)*.18;
  if(big<7.) c=mix(vec3(.18,.42,.85)*exp(-d*d*3.),c,smoothstep(3.,7.,big));
  o=vec4(c*tone.w,0.);
}`;
const FINISH = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D scene, bloom;
${NOISE}
void main(){
  vec3 c=texture(scene,uv).rgb+texture(bloom,uv).rgb*.55, over=max(c-1.,0.);
  c=min(c,1.)+min(dot(over,vec3(.40)),.75)*(1.-min(c,1.))*.85;      // very bright parts turn pale, everything else keeps its true color
  o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))+(hash(gl_FragCoord.xy)-.5)/200.,1.);
}`;

/* ---------- Drawing set-up ---------- */
const ring = () => {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const program = (vs, fs) => Water.program(gl, vs, fs);
  const use = { sea: program(QUAD, SEA), card: program(CARD_V, CARD_F), arm: program(ARM_V, ARM_F), glow: program(QUAD, GLOW), bubble: program(BUBBLE_V, BUBBLE_F), copy: program(QUAD, COPY), down: program(QUAD, DOWN), up: program(QUAD, UP), finish: program(QUAD, FINISH) };
  const HDR = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float") ? gl.RGBA16F : gl.RGBA8;
  const samples = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, HDR, gl.SAMPLES) || [])[0] || 0);
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  const T = { map: 0, next: 1, scene: 2, b0: 3, b1: 4, b2: 5, b3: 6, spare: 7 }, tex = {};
  const empty = gl.createVertexArray(), fbo = gl.createFramebuffer(), sceneFbo = gl.createFramebuffer(), resolveFbo = gl.createFramebuffer();
  const screen = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const array = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const attribute = (i, n, stride = 0, at = 0, each = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); gl.vertexAttribDivisor(i, each); };

  // one flat sheet, bent in the shader
  const sheet = gl.createVertexArray(), nx = 36, ny = 24, pts = [], idx = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { pts.push(i / nx - .5, j / ny - .5); if (i < nx && j < ny) { const k = i * (ny + 1) + j; idx.push(k, k + ny + 1, k + 1, k + ny + 1, k + ny + 2, k + 1); } }
  gl.bindVertexArray(sheet); array(new Float32Array(pts)); attribute(0, 2); array(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER);
  // bubbles
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const BUBBLES = 84, bubbles = gl.createVertexArray();
  gl.bindVertexArray(bubbles); array(new Float32Array(Array.from({ length: BUBBLES * 4 }, rnd))); attribute(0, 4);
  // the anemone: arms growing out of a small ball in every direction
  const shape = armShape(), arms = gl.createVertexArray(), ARMS = 210;
  gl.bindVertexArray(arms); array(shape.ring); attribute(0, 2); const armData = array(new Float32Array(ARMS * 12));
  for (let i = 1; i < 4; i++) attribute(i, 4, 48, (i - 1) * 16, 1);
  array(shape.idx, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);

  /* ---------- Pictures ---------- */
  const blank = Water.texture(gl, T.map, gl.TEXTURE_2D);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([16, 40, 96, 255]));
  const pictures = {};
  const load = src => pictures[src] ||= (async () => {
    const got = await fetch(src); if (!got.ok) throw new Error(src);
    const m = new Image(), url = URL.createObjectURL(await got.blob()); m.src = url; await m.decode();
    const w = m.naturalWidth, h = m.naturalHeight, k = Math.min(1, Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE)) / Math.max(w, h));
    const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = Math.round(w * k); c.height = Math.round(h * k);
    x.imageSmoothingQuality = "high"; x.drawImage(m, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    const t = Water.texture(gl, T.map, gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return { t, ratio: w / h };
  })();
  const none = { t: blank, ratio: 1.5 };
  const cards = Array.from({ length: M }, (_, i) => ({ i, k: i % N, now: none, to: null, swap: 0, open: 0, ripple: 9, tap: [0, 0], ratio: 1.5, phase: i * 2.4, seen: 0 }));
  const cover = async c => { try { c.now = await load(PROJECTS[c.k].images[0][0]); return true; } catch (e) { console.error("A picture is missing:", e.message); } };

  /* ---------- Size ---------- */
  let W, H, U, D, dpr, quality = 1, full, levels, tall, C, F, S, small, large, core, color, depth;
  const layout = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2) * quality; tall = W < H * .9;
    full = [canvas.width = Math.max(2, Math.round(W * dpr)), canvas.height = Math.max(2, Math.round(H * dpr))];
    U = tall ? Math.min(W * 1.75, H * .95) : Math.min(W, H * 1.75); D = U * 1.25;
    // the ring: its middle, the way to the front, and the way to the next work
    const words = setting(), floor = H - words.under - words.max * words.lines * (tall ? 1.0 : 1.02) - 14, head = tall ? 62 : 66;
    const zc = tall ? -.42 : -.34, zf = .04, wc = 1 - zc / 1.25, wf = 1 - zf / 1.25;
    if (tall) {
      large = Math.min(W * .80, (floor - head) * .90); small = large * .66;
      const y = H / 2 - (floor - large / 3), top = floor - large / 1.5;               // the front card sits on the words, the anemone fills the space above it
      C = [0, (H / 2 - mix(head, top, .54)) * wc, zc * U]; F = [0, y * wf - C[1], (zf - zc) * U]; S = [U * .40, 0, U * .06];
    } else {
      large = Math.min(W * .385, (floor - head) * 1.42); small = Math.min(large * .52, H * .31);
      const y = H / 2 - mix(head + large / 3, floor - large / 3, .45);
      C = [W * .185, H * .035, zc * U]; F = [-W * .205 * wf - W * .185, y * wf - C[1], (zf - zc) * U]; S = [W * .045, -H * .43, U * .10];
    }
    core = [C[0] / (1 - C[2] / D), C[1] / (1 - C[2] / D), 0];
    levels = [4, 8, 16, 32].map(k => full.map(n => Math.max(2, Math.ceil(n / k))));
    const fresh = (k, [w, h]) => { if (tex[k]) gl.deleteTexture(tex[k]); tex[k] = Water.texture(gl, T[k], gl.TEXTURE_2D); gl.texStorage2D(gl.TEXTURE_2D, 1, HDR, w, h); };
    fresh("scene", full); levels.forEach((size, i) => fresh("b" + i, size));
    const buffer = (old, format) => { if (old) gl.deleteRenderbuffer(old); const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, ...full); return b; };
    color = buffer(color, HDR); depth = buffer(depth, gl.DEPTH_COMPONENT24);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, resolveFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.scene, 0);
    seed = 23; const data = [], r = U * .034, len = U * (tall ? .122 : .132);
    data.push(...C.map((n, i) => n - (i === 1 ? r * .1 : 0)), r * .1, 0, 1, 0, r * .95, 0, -1.4, 0, 0);
    for (let i = 1; i < ARMS; i++) {
      const y = 1 - 2 * (i + .5) / ARMS, f = i * 2.39996, s = Math.sqrt(1 - y * y), d = [s * Math.cos(f), y, s * Math.sin(f)];
      data.push(...C.map((n, k) => n + d[k] * r), len * (.55 + .60 * rnd()), ...d, U * .0088 * (.75 + .45 * rnd()), rnd() * 6.28, 1.36 + .14 * rnd(), (rnd() - .5) * 1.5, (rnd() - .5) * 1.0);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, armData); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  };

  /* ---------- Where each card is ---------- */
  let pos = 0, goal = 0, speed = 0, time = 0, arrive = still ? 1 : 0, veil = 0;
  const wrap = n => mod(n + M / 2, M) - M / 2;
  const pose = c => {
    const off = wrap(c.i - pos), a0 = off / M * TAU, a = a0 + .36 * Math.sin(a0), cs = Math.cos(a), sn = Math.sin(a), near = Math.exp(-((a / .55) ** 2));
    const spread = 1 + .55 * (1 - smooth(arrive)), p = C.map((n, k) => n + (F[k] * cs + S[k] * sn) * (k === 2 ? 1 : spread));
    p[1] += U * .007 * Math.sin(time * .8 + c.phase) * (1 - near * .5) - (1 - smooth(arrive * 1.2 - Math.abs(off) * .04)) * H * .30; p[0] += U * .005 * Math.cos(time * .63 + c.phase);
    const w = mix(small, large, near), depthOf = clamp((U * .06 - p[2]) / (U * .80), 0, 1);
    let yaw = tall ? .62 * sn : .16 * near - .42 * (1 - cs) / 2 + .10 * sn, pitch = tall ? .08 : -.42 * sn * (1 - near), roll = tall ? -.05 * sn : .035 * near + .13 * sn * (cs > 0 ? 1 : .4);
    yaw += .030 * Math.sin(time * .7 + c.phase); roll += .012 * Math.sin(time * .9 + c.phase * 1.3); pitch += .022 * Math.sin(time * .6 + c.phase * .7);
    const dir = [-(-F[0] * sn + S[0] * cs), -(-F[1] * sn + S[1] * cs)], n = Math.hypot(...dir) || 1, v = clamp(speed * .20, -.85, .85) * (1 - c.open);
    const s = { p, w, h: w / 1.5, yaw, pitch, roll, near, fog: smooth(depthOf) * .88, soft: depthOf * depthOf * 2.4, bend: 1 / (U * .62) * (.35 + .65 * Math.max(0, cs)), wave: 1, shine: mix(.9, .15, near), drag: dir.map(d => d / n * v), alpha: 1 };
    if (c.open > .0005) {                      // on its way to, or resting in, the opened view
      const e = c.open, box = photo.getBoundingClientRect(), r = canvas.getBoundingClientRect(), k = smooth(e), arc = Math.sin(Math.PI * k);
      const q = [box.left + box.width / 2 - r.left - W / 2, H / 2 - (box.top + box.height / 2 - r.top), 0], far = c.i === opened || opened === null;
      if (box.width > 2 && far) c.box = [q, box.width, box.height];
      const [bp, bw, bh] = c.box || [q, w, w / 1.5];
      s.p = p.map((n, i) => mix(n, bp[i], k)); s.p[2] += arc * U * .10; s.p[1] += arc * U * .02;
      s.w = mix(w, bw, k); s.h = mix(w / 1.5, bh, k); const calm = 1 - k;
      s.yaw = yaw * calm + arc * .34; s.pitch = pitch * calm - arc * .16; s.roll = roll * calm - arc * .07;
      s.fog *= calm; s.soft *= calm; s.near = Math.max(near, k); s.shine = mix(s.shine, 0, k) + arc * .25; s.wave = calm + arc * 1.5; s.bend = s.bend * calm + 1e-6;
    }
    if (veil > 0 && c.i !== opened) { const v = veil * (1 - smooth(c.open)); s.alpha = 1 - .92 * v; s.near *= 1 - v; }
    s.alpha *= smooth(arrive * 1.6 - Math.abs(off) * .10);
    return s;
  };
  const turned = ({ yaw, pitch, roll }) => {   // the card's own axes, as columns
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll);
    return [cz * cy - sz * sx * sy, sz * cy + cz * sx * sy, -cx * sy, 0, -sz * cx, cz * cx, sx, 0, cz * sy + sz * sx * cy, sz * sy - cz * sx * cy, cx * cy, 0, 0, 0, 0, 1];
  };

  /* ---------- One frame ---------- */
  const burst = [0, 0, 0]; let burstAge = 9, mouse = [0, 0, 0], reach = 0;
  const cropped = (ratio, box) => box > ratio ? [1, ratio / box] : [box / ratio, 1];
  const draw = () => {
    const trail = new Float32Array(40); trail.set([...mouse, reach]);
    for (let i = 1; i < 10; i++) trail.set([1e5, 1e5, 1e5, 0], i * 4);
    const calm = 1 - veil * .92, set = { ...T, bloom: T.b0, cam: [W, H, D], core, size: U, time, dim: calm * smooth(arrive * 1.3), trail, px: dpr, burst, age: burstAge };
    const list = cards.map(c => ({ c, s: pose(c) })).sort((a, b) => (a.c.open - b.c.open) * 10 + (a.s.p[2] - b.s.p[2]) / U);
    const paint = ({ c, s }) => {
      if (s.alpha < .004) return;
      const pad = U * .05 * s.near + 3;
      gl.activeTexture(gl.TEXTURE0 + T.map); gl.bindTexture(gl.TEXTURE_2D, c.now.t);
      gl.activeTexture(gl.TEXTURE0 + T.next); gl.bindTexture(gl.TEXTURE_2D, (c.to || c.now).t);
      use.card({ ...set, core: C, pos: s.p, box: [s.w, s.h], turn: turned(s), bend: s.bend, wave: s.wave, drag: s.drag, phase: c.phase, pad, fitA: cropped(c.now.ratio, s.w / s.h), fitB: cropped((c.to || c.now).ratio, s.w / s.h),
        tap: c.tap, radius: Math.min(U * .013, s.w * .05), focus: s.near, fog: s.fog, soft: s.soft, swap: c.swap, ripple: c.ripple, shine: s.shine, alpha: s.alpha, line: Math.max(1.2, U * .0024) * (1 + s.near * .35) });
      gl.bindVertexArray(sheet); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo); gl.viewport(0, 0, ...full); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    use.sea(set); screen();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const x of list) if (x.s.p[2] < C[2] && x.c.open < .01) paint(x);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    use.arm({ ...set, dim: calm * smooth(arrive * 1.3) }); gl.bindVertexArray(arms); gl.drawElementsInstanced(gl.TRIANGLES, shape.idx.length, gl.UNSIGNED_SHORT, 0, ARMS);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    use.glow(set); screen();
    const last = x => x.c.open >= .01 || x.s.near > .5;
    for (const x of list) if (x.s.p[2] >= C[2] && !last(x)) paint(x);
    use.bubble(set); gl.bindVertexArray(bubbles); gl.drawArrays(gl.POINTS, 0, BUBBLES);
    for (const x of list) if (last(x)) paint(x);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sceneFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolveFbo);
    gl.blitFramebuffer(0, 0, ...full, 0, 0, ...full, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    const into = (t, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h); };
    levels.forEach((size, i) => { const [w, h] = i ? levels[i - 1] : full.map(n => n / 2); use.down({ map: i ? T["b" + (i - 1)] : T.scene, step_: [1 / w, 1 / h], first: i ? 0 : 1 }); into(tex["b" + i], ...size); screen(); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = 3; i > 0; i--) { use.up({ map: T["b" + i], step_: levels[i].map(n => 1 / n), gain: .72 }); into(tex["b" + (i - 1)], ...levels[i - 1]); screen(); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, ...full);
    use.finish(set); screen();
  };

  /* ---------- Movement ---------- */
  let playing = !still, touched = false, visible = false, wait = 0, raf = 0, last = 0, slow = 16, frames = 0, dragging = null;
  const step = dt => {
    if (playing) time += dt;
    if (still) { pos = goal; speed = 0; }
    else for (let i = 0; i < 3; i++) { const t = dt / 3; speed += ((goal - pos) * 30 - speed * 9.4) * t; pos += speed * t; }
    if (visible) arrive = Math.min(1, arrive + dt / 1.9);
    veil = clamp(veil + (opened === null ? -dt : dt) / (still ? .01 : .55), 0, 1);
    for (const c of cards) {
      const want = c.i === opened ? 1 : 0; c.open = clamp(c.open + Math.sign(want - c.open) * dt / (still ? .01 : want ? .95 : .80), 0, 1);
      c.ripple += dt;
      if (c.to) { c.swap = Math.min(1, c.swap + dt / (still ? .01 : .90)); if (c.swap === 1) { c.now = c.to; c.to = null; c.swap = 0; } }
      if (c.i === opened && c.open === 1 && !c.to && c.src === photo.getAttribute("src") && !photo.classList.contains("in")) photo.classList.add("in");   // once at rest, the sharp original takes over
      if (!c.open && c.i !== opened && c.changed) { c.changed = false; c.box = null; cover(c); }
    }
    burstAge += dt; reach *= Math.exp(-dt * .9);
    // left alone, the current carries the next work to the front every few seconds
    if (playing && !touched && opened === null && !dragging && arrive === 1) { wait += dt; if (wait > 6.5) { wait = 0; goal = Math.round(goal) + 1; label(mod(goal, N)); } }
  };
  const tick = now => {
    raf = 0; if (!visible) return;
    const gone = now - last; last = now;
    slow = slow * .97 + Math.min(gone, 120) * .03;
    if (++frames > 40 && slow > 27 && quality > .55) { quality *= .8; frames = 0; slow = 16; layout(); }
    step(clamp(gone / 1000, 0, .1)); draw(); raf = requestAnimationFrame(tick);
  };
  const wake = () => { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  /* ---------- Touch and mouse ---------- */
  const at = (x, y) => {                       // the card under a point, nearest first
    const r = canvas.getBoundingClientRect(), X = x - r.left - W / 2, Y = H / 2 - (y - r.top);
    for (const { c, s } of cards.map(c => ({ c, s: pose(c) })).sort((a, b) => b.s.p[2] - a.s.p[2])) {
      if (s.fog > .75) continue;
      const m = turned(s), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
        const l = [a * s.w / 2, b * s.h / 2], P = [0, 1, 2].map(k => s.p[k] + m[k] * l[0] + m[4 + k] * l[1]), w = 1 - P[2] / D; return [P[0] / w, P[1] / w];
      });
      const e = q.map((A, i) => { const B = q[(i + 1) % 4]; return (B[0] - A[0]) * (Y - A[1]) - (B[1] - A[1]) * (X - A[0]); });
      if (e.every(n => n >= 0)) { const u = [q[1][0] - q[0][0], q[1][1] - q[0][1]], v = [q[3][0] - q[0][0], q[3][1] - q[0][1]], d = [X - q[0][0], Y - q[0][1]]; return { c, tap: [(d[0] * u[0] + d[1] * u[1]) / (u[0] ** 2 + u[1] ** 2) - .5, (d[0] * v[0] + d[1] * v[1]) / (v[0] ** 2 + v[1] ** 2) - .5], x: X, y: Y }; }
    }
    return null;
  };
  const settle = push => { goal = Math.round(goal + push); label(mod(goal, N)); };
  canvas.addEventListener("pointerdown", e => { if (e.button) return; dragging = { x: e.clientX, y: e.clientY, goal, t: e.timeStamp, v: 0, moved: false, id: e.pointerId }; touched = true; });
  addEventListener("pointermove", e => {
    if (dragging && e.pointerId === dragging.id) {
      const dx = e.clientX - dragging.x, dy = e.pointerType === "mouse" && !tall ? e.clientY - dragging.y : 0;
      if (!dragging.moved && Math.hypot(dx, dy) > 7) { dragging.moved = true; canvas.classList.add("held"); try { canvas.setPointerCapture(e.pointerId); } catch {} }
      if (dragging.moved) { const g = dragging.goal - (dx + dy) / (tall ? W * .62 : W * .20), dt = Math.max(1, e.timeStamp - dragging.t); dragging.v = dragging.v * .6 + (g - goal) / dt * 1000 * .4; dragging.t = e.timeStamp; goal = g; label(mod(Math.round(goal), N)); }
    }
  });
  const release = e => {
    if (!dragging || e.pointerId !== dragging.id) return;
    const d = dragging; dragging = null; canvas.classList.remove("held");
    if (d.moved) settle(e.type === "pointerup" ? clamp(d.v * .20, -1.6, 1.6) : 0);
    else if (e.type === "pointerup") { const hit = at(e.clientX, e.clientY); if (hit) { goal = Math.round(pos + wrap(hit.c.i - pos)); open(hit.c.i, hit); } }
  };
  addEventListener("pointerup", release); addEventListener("pointercancel", release);
  canvas.addEventListener("pointermove", e => {
    const r = canvas.getBoundingClientRect(), w = 1 - C[2] / D; mouse = [(e.clientX - r.left - W / 2) * w, (H / 2 - e.clientY + r.top) * w, C[2]]; reach = 1;
    if (!dragging) canvas.style.cursor = at(e.clientX, e.clientY) ? "pointer" : "";
  });
  let wheel = 0; canvas.addEventListener("wheel", e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;     // sideways only, so the page still scrolls
    e.preventDefault(); touched = true; wheel += e.deltaX; if (Math.abs(wheel) > 90) { goal = Math.round(goal) + Math.sign(wheel); wheel = 0; label(mod(goal, N)); }
  }, { passive: false });
  const say = () => { hold.setAttribute("aria-label", playing ? "Pause the movement" : "Play the movement"); hold.classList.toggle("off", !playing); };
  hold.addEventListener("click", () => { playing = !playing; touched = false; wait = 0; say(); }); say();

  const quit = () => { visible = false; section.classList.remove("drawn"); scene = null; };   // back to the plain list
  layout(); Promise.all(cards.map(cover)).then(ok => { if (!ok.some(Boolean)) quit(); });
  new ResizeObserver(() => { if (canvas.clientWidth) { layout(); sizeName(); if (opened !== null && photo.naturalWidth) { place(photo.naturalWidth / photo.naturalHeight); sizeTitle(); } draw(); } }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }, { threshold: .02 }).observe(section);
  canvas.addEventListener("webglcontextlost", quit);
  return {
    front: () => mod(Math.round(goal), M), near: () => { const r = section.getBoundingClientRect(); return Math.abs(r.top) < r.height * .5; },
    turn: by => { touched = true; goal = Math.round(goal) + by; label(mod(goal, N)); },
    open: (slot, hit) => { const c = cards[slot]; touched = true; goal = Math.round(pos + wrap(slot - pos)); c.ripple = 0; c.tap = hit?.tap || [0, 0]; const s = pose(c); burst.splice(0, 3, hit ? hit.x : s.p[0], hit ? hit.y : s.p[1], 0); burstAge = 0; },
    picture: async (slot, src) => {
      const c = cards[slot]; let t; try { t = await load(src); } catch { return photo.classList.add("in"); }
      if (opened !== slot || photo.getAttribute("src") !== src) return;
      c.src = src; if (t === c.now && !c.to) return;
      c.to = t; c.swap = 0; c.changed = true; c.ripple = 0; c.tap = [0, 0];
    },
    close: () => {},
    test: s => { if (s.pos !== undefined) pos = goal = s.pos; if (s.time !== undefined) time = s.time; if (s.arrive !== undefined) arrive = s.arrive; visible = true; const n = s.run || 0; for (let i = 0; i < n; i++) step(1 / 60); draw(); gl.finish(); visible = false; return [gl.getError(), HDR === gl.RGBA16F, samples, pos, cards.map(c => +c.open.toFixed(2)).join()]; }
  };
};

/* ---------- Start ---------- */
label(0, true);
const start = async () => {
  try { await document.fonts.load('700 60px "Familjen Grotesk"', "Works"); } catch {}
  await new Promise(r => self.requestIdleCallback ? requestIdleCallback(r, { timeout: 1200 }) : setTimeout(r, 500));   // the opening goes first
  try { scene = ring(); } catch (e) { console.error("The ring could not be drawn:", e); }
  section.classList.remove("waiting"); section.classList.toggle("drawn", !!scene); shown = -1; label(0, true);
  const dive = () => hero.style.setProperty("--dive", clamp(scrollY / (innerHeight * .55), 0, 1).toFixed(3));
  addEventListener("scroll", dive, { passive: true }); dive();
};
start();
}
