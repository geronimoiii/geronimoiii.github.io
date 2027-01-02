/* The works: a treasure chest on the sea floor, circled by the clownfish that came down from the name. Opened, it lets the works out: they spiral up from its light,
   each one rising from the bottom to the front. Drag, swipe, use the arrow keys or the buttons to move them on. Tap a picture to open it.
   The list itself is in projects.js, the chest in chest.js. The fish is moved by dive.js. */
{
const $ = s => document.querySelector(s);
const section = $(".works"), canvas = $("#ring"), front = $(".front"), nameEl = $(".front h3"), meta = $(".front p"), count = $(".count");
const detail = $(".detail"), photo = $(".slot img"), story = $(".story"), bigTitle = $("#detail-title"), facts = $(".facts"), thumbs = $(".thumbs"), hold = $("#hold"), unlock = $(".unlock");
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const N = PROJECTS.length, M = N * Math.ceil(12 / N);   // a short list repeats, so the spiral is always full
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
const inView = () => $("#works").offsetTop / 1.4;       // the height that shows even while a phone's browser bar is out; the scene itself reaches below it
const setting = () => {                        // how the words under the front card are set, so the spiral can leave room for them
  const w = section.clientWidth, h = inView(), phone = w < h * .9, low = !phone && h < 500;
  return { phone, lines: phone ? 3 : low ? 2 : 3, max: phone ? clamp(h * .050, 32, 46) : low ? 30 : clamp(Math.min(w * .046, h * .072), 34, 76), under: phone ? 136 : low ? 104 : 148 };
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
    if (scene && Dive.p < 1) Dive.go(1, .6);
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
const aside = e => e.target === detail || e.target.classList.contains("slot");
let began = false;                             // the tap that opens a work must not also count as a tap beside it
detail.addEventListener("pointerdown", e => { began = aside(e); });
detail.addEventListener("click", e => { if (began && aside(e)) close(); began = false; });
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
const { NOISE, CAUSTIC, QUAD, COPY, ARM_V, ARM_F, DOWN, UP, armShape } = Water, { unit, cross, dot } = Clownfish;
const DEEP = "vec3(.000057,.00080,.01346)";    // the page color, behind the heading
// The water, with sunlight falling through it, and the sand below.
const SEA = `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec2 uv; out vec4 o; uniform vec3 cam, core, sun; uniform mat4 back, light; uniform float time, size, one, wide, dim, glow, leak, away; uniform sampler2DArray stuff; uniform sampler2DShadow shade;
${NOISE}${CAUSTIC}${Chest.LIT}
float off(vec2 p){ return length(max(abs(p)-vec2(.500,.318),0.)); }      // distance to the chest
float net(vec2 p, float t){                      // soft, wandering sunlight on the sand
  p+=.42*vec2(noise(p*.9+vec2(t*.28,-t*.11)),noise(p*.9+vec2(9.-t*.16,t*.24)));
  float a=abs(noise(p*1.3+vec2(t*.20,t*.09))-noise(p*1.2+vec2(17.-t*.17,t*.12))), b=abs(noise(p*2.7+vec2(5.-t*.22,t*.18))-noise(p*2.9+vec2(t*.15,31.-t*.20)));
  a=1./(1.+a*8.5); b=1./(1.+b*7.5); return a*a*a*.85+b*b*b*.42;
}
float dune(vec2 p){ float d=off(p); return ((noise(p*1.25+4.)-.5)*.085+(noise(p*.55+9.)-.5)*.16)*smoothstep(0.,1.1,d)+.040*exp(-d*9.); }
void main(){
  vec2 p=(uv-.5)*cam.xy, q=p/size; float y=uv.y;
  vec3 c=mix(vec3(.0010,.0062,.042),vec3(.0018,.0170,.108),smoothstep(.15,.95,y));
  c*=.62+.66*fbm(q*2.4+vec2(time*.022,-time*.018));
  vec2 s=vec2(-.30,1.05); float a=atan(q.x-s.x,s.y-q.y), ray=noise(vec2(a*8.+time*.040,time*.05))*noise(vec2(a*21.-time*.055,3.));
  vec3 shaft=vec3(.012,.092,.300)*pow(ray,1.35)*smoothstep(-.42,.55,q.y)*1.7*smoothstep(1.2,.1,abs(a-.12)); c+=shaft*(1.-.45*away);
  // the sand
  vec3 ro=(back*vec4(0.,0.,cam.z,1.)).xyz, rd=(back*vec4(p,-cam.z,0.)).xyz; float t=-ro.y/min(rd.y,-1e-4);
  for(int i=0;i<4;i++) t=(dune(ro.xz+rd.xz*t)-ro.y)/min(rd.y,-1e-4);
  vec2 g=ro.xz+rd.xz*t; float vz=cam.z*(1.-t), d=off(g), e=.012; bool land=rd.y<-1e-4&&t<9.;
  vec2 m=g*.40+vec2(.31,.77), dx=dFdx(m), dy=dFdy(m), fine=vec2(max(length(dx),.0016),max(length(dy),.0016));
  vec4 k=textureGrad(stuff,vec3(m,2.),dx,dy); float hx=textureGrad(stuff,vec3(m+vec2(fine.x,0.),2.),dx,dy).a-k.a, hz=textureGrad(stuff,vec3(m+vec2(0.,fine.y),2.),dx,dy).a-k.a;
  vec3 n=normalize(vec3((dune(g-vec2(e,0.))-dune(g+vec2(e,0.)))/(2.*e)-hx/fine.x*.0175,1.,(dune(g-vec2(0.,e))-dune(g+vec2(0.,e)))/(2.*e)-hz/fine.y*.0175));
  vec3 up=normalize(mat3(back)*sun); float nl=max(dot(n,up),0.), sh=lit((light*vec4(p*t,vz,1.)).xyz,7.), web=net(g*2.3,time), r=length(g*vec2(1.,1.15)), pool=exp(-r*r*.20);
  vec3 sand=pow(k.rgb,vec3(2.2)); float ao=(1.-.80*exp(-d*15.))*(1.-.38*exp(-d*3.2));
  vec3 col=sand*(vec3(.27,.80,1.62)*nl*sh*(.16+1.22*web)*pool*mix(1.,.36,away)+vec3(.016,.105,.450)*(.20+.80*n.y*n.y)*ao*mix(.34,1.,pool)*mix(1.,.80,away));
  col*=1.-.72*exp(-d*24.);
  col+=sand*vec3(2.5,.86,.13)*leak*exp(-d*3.6)*(.35+.65*ao)*.30;
  float beyond=smoothstep(.10,.62,d); col+=sand*vec3(2.7,1.00,.20)*glow*beyond*(.30+.70*nl)*exp(-r*1.45)*1.45;
  float fog=1.-exp(-pow(max((core.z-vz)/one+.25,0.)*.46,2.));
  if(land) c=mix(col,c,clamp(fog,0.,1.));
  vec2 w=(p-core.xy)/wide; float l=dot(w,w); c+=vec3(.150,.046,.0060)*exp(-l*1.7)*glow*(1.-.5*float(land))*dim+vec3(.0005,.0070,.038)*exp(-l*.35)*glow;
  c*=1.-.50*smoothstep(.42,1.05,length((uv-vec2(.5,.47))*vec2(1.45,1.15)));
  c=mix(c,${DEEP},smoothstep(.84,1.,y)*.45); o=vec4(c*mix(.34,1.,dim),1.); gl_FragDepth=land?clamp(.5-.25*vz/cam.z,0.,1.):1.;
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
  float w=1.-p.z/cam.z; gl_Position=vec4(p.x/cam.x*2.,p.y/cam.y*2.,-p.z/cam.z*.5*w,w);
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
// The light that pours out of the open chest: a bright heart, slow rays, and a beam that shoots up as the lid opens.
const GLOW = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec3 cam, core; uniform float wide, dim, time, glow, beam, heart;
${NOISE}
void main(){
  vec2 g=((uv-.5)*cam.xy-core.xy)/wide; float d=length(g), an=atan(g.y,g.x); vec2 to=g/max(d,1e-4);
  float ray=pow(noise(to*3.1+vec2(time*.13,-time*.09))*noise(to*8.3-vec2(time*.07,time*.11)),1.5)*3.4, star=pow(abs(cos(an*3.+.35+.10*sin(time*.23))),90.)+.55*pow(abs(cos(an*4.-time*.045)),70.);
  vec3 c=vec3(4.6,3.3,1.9)*exp(-d*d/.0046)*heart+vec3(.90,.37,.075)*exp(-d*d/.030)*heart+vec3(.17,.060,.009)*exp(-d*d/.24);
  c+=vec3(.62,.27,.060)*(ray*.60+star*.75)*exp(-d/.42)*smoothstep(0.,.10,d);
  float up=max(g.y+.12,0.), side=g.x/(.30+.30*up); c+=vec3(.50,.205,.042)*beam*exp(-side*side*1.9)*smoothstep(0.,.30,up)*exp(-up*.42)*(.55+.9*noise(vec2(side*2.6+3.,up*.8-time*1.6)));
  o=vec4(c*glow*dim,0.);
}`;
const BUBBLE_V = `#version 300 es
precision highp float; layout(location=0) in vec4 seed;
uniform vec3 cam, core, burst; uniform float size, time, px, age, rich, puff, sink; out vec4 tone; out float big;
void main(){
  bool pop=seed.w>.45; float s=seed.z*seed.z, speed=.045+.075*seed.z; vec3 p; float show=1.;
  if(pop){                                      // bubbles set free by the chest, or by a picture that is opened
    float a=seed.x*6.283, late=max(age-rich*.55*fract(seed.x*7.3),0.), rise=late*(.45+.75*seed.z)*(1.+rich*1.1)+late*late*.22;
    p=burst+puff*vec3(cos(a)*(.10+.38*seed.y)*(.6+late*.45),.05*sin(a)+rise,.30+.25*sin(a*3.));
    show=smoothstep(0.,.10,late)*smoothstep(2.9,1.7,late)*step(fract(seed.x*13.7),.14+rich); s*=.60;
  } else {
    float y=fract(seed.y+time*speed*.55+sink*(.45+.9*seed.z)); p=vec3((seed.x-.5)*cam.x*1.1,(y-.5)*cam.y*1.12,(seed.w*2.-.55)*size*1.1);
    show=smoothstep(0.,.10,y)*smoothstep(1.,.88,y);
  }
  p.x+=size*.010*sin(time*(1.6+seed.x*2.)+seed.y*40.);
  float w=1.-p.z/cam.z, r=size*(.0018+.0062*s)*(pop?1.15:1.); vec2 to=(core.xy-p.xy)/size;
  tone=vec4(normalize(to+1e-4),exp(-dot(to,to)*7.),show); gl_Position=vec4(p.x/cam.x*2.,p.y/cam.y*2.,-p.z/cam.z*.5*w,w);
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
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D scene, bloom; uniform float edge, feather, time;
${NOISE}
void main(){
  vec3 c=texture(scene,uv).rgb+texture(bloom,uv).rgb*.55, over=max(c-1.,0.);
  c=min(c,1.)+min(dot(over,vec3(.40)),.75)*(1.-min(c,1.))*.85;      // very bright parts turn pale, everything else keeps its true color
  // on the way down this deeper water rises over the scene of the name, without an edge
  float a=edge>1.05?1.:1.-smoothstep(edge,edge+feather,uv.y+.16*(fbm(vec2(uv.x*2.2,uv.y*1.4-time*.05))-.5)*smoothstep(0.,.3,edge+feather));
  o=vec4((pow(clamp(c,0.,1.),vec3(1./2.2))+(hash(gl_FragCoord.xy)-.5)/200.)*a,a);
}`;

/* ---------- Drawing set-up ---------- */
const ring = () => {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const program = (vs, fs) => Water.program(gl, vs, fs);
  const use = { sea: program(QUAD, SEA), card: program(CARD_V, CARD_F), arm: program(ARM_V, ARM_F), glow: program(QUAD, GLOW), bubble: program(BUBBLE_V, BUBBLE_F), down: program(QUAD, DOWN), up: program(QUAD, UP), finish: program(QUAD, FINISH) };
  const HDR = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float") ? gl.RGBA16F : gl.RGBA8;
  const samples = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, HDR, gl.SAMPLES) || [])[0] || 0);
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  const T = { map: 0, next: 1, scene: 2, b0: 3, b1: 4, b2: 5, b3: 6, stuff: 7, shade: 8, skin: 9, fins: 10, spine: 11 }, tex = {};
  const chest = Chest.make(gl, T), nimo = Clownfish.make(gl, T, { detail: .8 });
  const empty = gl.createVertexArray(), fbo = gl.createFramebuffer(), sceneFbo = gl.createFramebuffer(), resolveFbo = gl.createFramebuffer(), shadeFbo = gl.createFramebuffer();
  const screen = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const array = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const attribute = (i, n, stride = 0, at = 0, each = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); gl.vertexAttribDivisor(i, each); };

  // the shadow map: the scene seen from the sun
  const SHADE = 2048; tex.shade = Water.texture(gl, T.shade, gl.TEXTURE_2D); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADE, SHADE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadeFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex.shade, 0); gl.drawBuffers([gl.NONE]);
  // one flat sheet, bent in the shader
  const sheet = gl.createVertexArray(), nx = 36, ny = 24, pts = [], idx = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { pts.push(i / nx - .5, j / ny - .5); if (i < nx && j < ny) { const k = i * (ny + 1) + j; idx.push(k, k + ny + 1, k + 1, k + ny + 1, k + ny + 2, k + 1); } }
  gl.bindVertexArray(sheet); array(new Float32Array(pts)); attribute(0, 2); array(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER);
  // bubbles
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const BUBBLES = 170, bubbles = gl.createVertexArray();
  gl.bindVertexArray(bubbles); array(new Float32Array(Array.from({ length: BUBBLES * 4 }, rnd))); attribute(0, 4);
  // the anemones on either side
  const shape = armShape(), arms = gl.createVertexArray(); let armCount = 0;
  gl.bindVertexArray(arms); array(shape.ring); attribute(0, 2); const armData = array(new Float32Array(12));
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
  const speedy = Water.pacer(.55);
  let W, H, U, D, dpr, full, levels, tall, shut, wideView, color, depth, stops;
  const layout = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2) * speedy.scale; tall = W < H * .9;
    full = [canvas.width = Math.max(2, Math.round(W * dpr)), canvas.height = Math.max(2, Math.round(H * dpr))];
    const V = inView(), base = (H - V) / 2;
    U = tall ? Math.min(W * 1.75, V * .95) : Math.min(W, V * 1.75); D = U * 1.25;
    // Two views of the chest: closed and near, then open and further away. x and y (from the middle of the screen), width, distance, turn, tilt.
    const words = setting(), floor = tall ? V - words.under - words.max * words.lines - 14 : V, f = floor / (.70 * V);
    shut = tall ? [0, base + V * -.045, W * .60, 0, -.50, .20] : [0, base + V * -.095, Math.min(W * .36, V * .58), 0, -.50, .17];
    const small = tall ? Math.min(W * .30, V * .16) : Math.min(W * .126, V * .212), cx = tall ? W * .075 : W * .025, cy = base + (tall ? V * (.5 - .497 * f) : V * -.030);
    wideView = [cx, cy - .39 * small, small, -.80 * U, -.34, .25];
    /* The way of the works. Each row is one place on the spiral, from the light (last row) round and round to the front (row 0) and off the top.
       Columns: across, down, width (parts of the screen), depth (parts of U), tilt, how solid. */
    const rows = tall ? [
      [.66, -.42, 1.10, .20, -.40, 0], [.56, -.13, .92, .11, -.32, 0], [.475, .250, .76, .02, -.12, 1], [.215, .498, .43, -.13, .09, 1], [.340, .632, .34, -.24, .20, 1], [.590, .655, .29, -.34, .02, 1], [.815, .605, .245, -.45, -.20, 1],
      [.905, .505, .205, -.56, 0, 1], [.862, .422, .170, -.68, .16, 1], [.722, .398, .145, -.80, 0, .95], [.572, .418, .120, -.92, -.14, .80], [.480, .472, .095, -1.02, 0, .45], [.505, .512, .055, -1.08, .1, 0], [.575, .497, .015, -1.1, 0, 0]
    ] : [
      [.480, -.62, .50, .20, -.42, 0], [.405, -.155, .375, .12, -.34, 0], [.330, .240, .290, .02, -.21, 1], [.262, .628, .192, -.14, .08, 1], [.405, .872, .168, -.25, .24, 1], [.585, .905, .150, -.36, .02, 1], [.700, .765, .130, -.47, -.24, 1],
      [.722, .545, .113, -.58, 0, 1], [.648, .362, .100, -.70, .17, 1], [.530, .318, .090, -.82, 0, .95], [.445, .415, .076, -.93, -.15, .80], [.432, .560, .060, -1.02, 0, .45], [.490, .605, .038, -1.08, .1, 0], [.525, .540, .012, -1.1, 0, 0]
    ];
    const unitW = tall ? Math.min(W, floor * .405 * 1.5 / .76) : Math.min(W, V * 1.72);
    stops = rows.map(([x, y, w, z, r, a]) => [(x - .5) * W, base + V * (.5 - y * (tall ? f : 1)), w * unitW, z * U, r, a]);
    levels = [4, 8, 16, 32].map(k => full.map(n => Math.max(2, Math.ceil(n / k))));
    const fresh = (k, [w, h]) => { if (tex[k]) gl.deleteTexture(tex[k]); tex[k] = Water.texture(gl, T[k], gl.TEXTURE_2D); gl.texStorage2D(gl.TEXTURE_2D, 1, HDR, w, h); };
    fresh("scene", full); levels.forEach((size, i) => fresh("b" + i, size));
    const buffer = (old, format) => { if (old) gl.deleteRenderbuffer(old); const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, ...full); return b; };
    color = buffer(color, HDR); depth = buffer(depth, gl.DEPTH_COMPONENT24);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, resolveFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.scene, 0);
    // anemones, placed so that they frame the closed chest on any screen: across (1 is the edge of the view), towards us, how many, color, size
    seed = 23; const data = [], edge = z => W / 2 / shut[2] * (1 - z * shut[2] / D);
    for (const [x, z, n, h, big] of tall ? [[-1.06, .62, 120, .05, .92], [1.08, .40, 110, .62, .86], [-1.0, -1.1, 80, .85, .9], [.98, -1.35, 72, .2, .9], [.70, .98, 50, 1.42, .46]]
      : [[-1.02, .30, 165, .04, 1.12], [1.04, .16, 165, .66, 1.12], [-.72, -1.05, 90, .55, 1.0], [.72, -1.25, 90, .12, 1.0], [-.62, .74, 64, 1.42, .50], [.70, .70, 52, 1.36, .42], [-1.25, -.9, 80, .8, 1.3], [1.28, -.9, 80, .3, 1.3]]) {
      const X = x * edge(z);
      for (let i = 0; i < n; i++) {
        const v = 1 - (i + .5) / n * .95, a = i * 2.39996, s = Math.sqrt(1 - v * v), d = unit([s * Math.cos(a) + (rnd() - .5) * .25, v * .95 + .22, s * Math.sin(a) + (rnd() - .5) * .25]);
        data.push(X + d[0] * .13 * big, .01 + d[1] * .045 * big, z + d[2] * .13 * big, big * (.30 + .22 * rnd()) * (.62 + .45 * v), ...d, big * .0148 * (.72 + .5 * rnd()), rnd() * 6.28, Math.max(0, h + (rnd() - .5) * .16), (rnd() - .5) * .8, (rnd() - .5) * .6);
      }
    }
    armCount = data.length / 12; gl.bindBuffer(gl.ARRAY_BUFFER, armData); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  };

  /* ---------- The opening ---------- */
  let pos = 0, goal = 0, speed = 0, time = 0, veil = 0, since = -1, puffAge = 9;      // since: seconds since the chest was opened, below 0 while it is closed
  const mouse = [0, 0], sway = [0, 0], READY = 2.45, DONE = 3.5;   // the words are in; everything has come to rest
  const back = x => 1 + 2.3 * (x - 1) ** 3 + 1.3 * (x - 1) ** 2;                       // swings a little too far, then settles
  const nudge = () => since < 0 ? Math.exp(-(((puffAge - .22) / .16) ** 2)) : 0;       // now and then something inside pushes the lid
  const lidAngle = () => since < 0 ? .030 * nudge() : since < .30 ? .030 * Math.abs(Math.sin(since * 31)) : 1.95 * back(clamp((since - .30) / 1.0, 0, 1));
  const light = () => since < 0 ? 0 : smooth((since - .32) / .55) * (1 + .35 * Math.exp(-(((since - 1.1) / .40) ** 2)));
  const flow = n => 1 - (1 - clamp((since - 1.32 - n * .055) / 1.80, 0, 1)) ** 3;      // how far a work has come out of the chest
  // Where the chest stands, as a matrix from its own space to the view, and back.
  const rig = () => {
    const x = clamp((since - 1.05) / 1.75, 0, 1), k = x * x * x * (x * (6 * x - 15) + 10), m = i => mix(shut[i], wideView[i], k), wide = Math.exp(mix(Math.log(shut[2]), Math.log(wideView[2]), k));
    const w = 1 - m(3) / D, s = wide * w, yaw = m(4) + sway[0] * .16, tilt = m(5) - sway[1] * .045, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(tilt), sp = Math.sin(tilt);
    const ex = [cy, sp * sy, -cp * sy], ey = [0, cp, sp], ez = [sy, -sp * cy, cp * cy], at = [m(0) * w, (m(1) - Dive.drop) * w, m(3)].map((n, i) => n - ey[i] * .21 * s);
    const see = p => [0, 1, 2].map(i => at[i] + (ex[i] * p[0] + ey[i] * p[1] + ez[i] * p[2]) * s);
    return { k, s, wide, see, stage: [...ex.map(n => n * s), 0, ...ey.map(n => n * s), 0, ...ez.map(n => n * s), 0, ...at, 1],
      back: [ex[0] / s, ey[0] / s, ez[0] / s, 0, ex[1] / s, ey[1] / s, ez[1] / s, 0, ex[2] / s, ey[2] / s, ez[2] / s, 0, -dot(ex, at) / s, -dot(ey, at) / s, -dot(ez, at) / s, 1] };
  };

  /* ---------- The clownfish ---------- */
  const f = { y: .60, long: .50, th: 0, dir: 1, go: Infinity, v: .5, gone: true };
  const way = th => {                          // round the chest, rising and sinking, either way round, and from f.go on up and away
    const d = f.go < Infinity ? Math.max(0, (th - f.go) * f.dir) : 0, near = 1 - .42 * smooth(d / 2.6);
    return [-Math.cos(th) * (tall ? .67 : 1.06) * near, (tall ? 1.25 : 1) * (f.y + .20 * Math.sin(th * .62 - .9)) + .95 * d * d, Math.sin(th) * (tall ? .88 : .94) * near];
  };
  const pace = th => { const a = way(th), b = way(th + .004); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / .004; };
  Dive.chest = {                               // what dive.js needs to know; sizes are on the screen
    sealed: () => since < 0, gone: () => f.gone, size: () => f.long * rig().s, cam: () => D,
    front: () => rig().s * .90, behind: () => rig().s * -.80, top: () => rig().see([0, .68, 0])[1],
    at: th => rig().see(way(th)), turn: dir => { f.dir = dir; }, step: (th, h) => th + f.dir * h / rig().s / pace(th),
    enter: th => { if (th === undefined) f.dir = 1; f.th = th ?? .30 * Math.PI; f.go = Infinity; f.v = .5; f.gone = false; },
    pace: () => f.v / f.long,
    advance: dt => {
      if (f.gone) return;
      if (since >= .45 && f.go === Infinity) f.go = f.th + f.dir * .10;
      if (f.go < Infinity) f.v = Math.min(4, f.v + dt * (1.5 + f.v * 1.8)); else f.v = Dive.playing || Dive.state() === "free" ? .56 * (1 + .14 * Math.sin(time * .5)) * pace(f.th) : 0;
      f.th += f.dir * f.v * dt / pace(f.th);
      if (way(f.th)[1] > 7) f.gone = true;
    },
    pose: () => {                              // the points of its path under its body
      const { see, s } = rig(), n = 70, h = f.long / n, pts = []; let a = f.th; for (let i = 0; i < 54; i++) a -= f.dir * h / pace(a);
      for (let i = 0; i <= 102; i++) { pts.push(see(way(a))); a += f.dir * h / pace(a); }
      const L = f.long * s;
      return { L, D, at: d => { const x = clamp(d / L * n + 54, 0, 101.99), i = Math.floor(x), m = x - i; return pts[i].map((v, k) => mix(v, pts[i + 1][k], m)); } };
    }
  };

  /* ---------- Where each card is ---------- */
  const wrap = n => mod(n + 1.6, M) - 1.6;
  const spot = off => {                        // a smooth line through the rows of the spiral
    const x = clamp(off + 2, 0, stops.length - 1.001), i = Math.floor(x), t = x - i, [a, b, c, d] = [-1, 0, 1, 2].map(k => stops[clamp(i + k, 0, stops.length - 1)]);
    return b.map((n, k) => k > 4 ? mix(n, c[k], t) : .5 * (2 * n + (c[k] - a[k]) * t + (2 * a[k] - 5 * n + 4 * c[k] - d[k]) * t * t + (3 * n - a[k] - 3 * c[k] + d[k]) * t * t * t));
  };
  const pose = c => {
    const home = wrap(c.i - pos), out = since > 90 ? 1 : flow(clamp(home, 0, 10)), off = home > 11 ? 12 : mix(11, home, out);
    const [x, y, w, z, roll, solid] = spot(off), near = Math.exp(-((off / .50) ** 2)), k = 1 - z / D, fa = Math.atan2(y - wideView[1], x - wideView[0]), lean = .44 * (1 - near), far = clamp((off - 3.6) / 6.6, 0, 1);
    const p = [(x + U * .004 * Math.cos(time * .63 + c.phase)) * k, (y - Dive.drop + U * .005 * Math.sin(time * .8 + c.phase)) * k, z], pull = clamp(speed * .16, -.8, .8) * (1 - c.open), dir = [-Math.sin(fa), Math.cos(fa)];
    const yaw = -lean * Math.cos(fa) + .16 * near + .030 * Math.sin(time * .7 + c.phase), pitch = lean * Math.sin(fa) - .05 * near + .022 * Math.sin(time * .6 + c.phase * .7), tilt = roll + .012 * Math.sin(time * .9 + c.phase * 1.3);
    const s = { p, w: w * k, h: w * k / 1.5, yaw, pitch, roll: tilt, near, fog: smooth(far) * .80, soft: far * far * 1.6, bend: 1 / (U * .60) * (tall ? .5 : .8), wave: 1, shine: mix(.75, .12, near), drag: dir.map(d => d * pull * (1 - near * .4)), alpha: solid * smooth(out * 5) };
    if (c.open > .0005) {                      // on its way to, or resting in, the opened view
      const box = photo.getBoundingClientRect(), r = canvas.getBoundingClientRect(), k = smooth(c.open), arc = Math.sin(Math.PI * k);
      const q = [box.left + box.width / 2 - r.left - W / 2, H / 2 - (box.top + box.height / 2 - r.top), 0], far = c.i === opened || opened === null;
      if (box.width > 2 && far) c.box = [q, box.width, box.height];
      const [bp, bw, bh] = c.box || [q, s.w, s.h];
      s.p = p.map((n, i) => mix(n, bp[i], k)); s.p[2] += arc * U * .10; s.p[1] += arc * U * .02;
      s.w = mix(s.w, bw, k); s.h = mix(s.h, bh, k); const calm = 1 - k;
      s.yaw = yaw * calm + arc * .34; s.pitch = pitch * calm - arc * .16; s.roll = tilt * calm - arc * .07;
      s.fog *= calm; s.soft *= calm; s.near = Math.max(near, k); s.shine = mix(s.shine, 0, k) + arc * .25; s.wave = calm + arc * 1.5; s.bend = s.bend * calm + 1e-6; s.alpha = Math.max(s.alpha, k);
    }
    if (veil > 0 && c.i !== opened) { const v = veil * (1 - smooth(c.open)); s.alpha *= 1 - v; s.near *= 1 - v; }
    return s;
  };
  const turned = ({ yaw, pitch, roll }) => {   // the card's own axes, as columns
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll);
    return [cz * cy - sz * sx * sy, sz * cy + cz * sx * sy, -cx * sy, 0, -sz * cx, cz * cx, sx, 0, cz * sy + sz * sx * cy, sz * sy - cz * sx * cy, cx * cy, 0, 0, 0, 0, 1];
  };

  /* ---------- One frame ---------- */
  const SUN = unit([-.42, .84, .46]), sunX = unit(cross([0, 0, 1], SUN)), sunY = cross(SUN, sunX);
  const burst = [0, 0, 0]; let burstAge = 9, rich = 0, puff = 1, shaded = "";
  const cropped = (ratio, box) => box > ratio ? [1, ratio / box] : [box / ratio, 1];
  const draw = () => {
    const calm = 1 - veil * .96, view = rig(), { s: one, wide, see, stage } = view, glow = light(), lid = lidAngle(), open_ = smooth((since - .5) / .9);
    const core = see([0, mix(.34, .60, open_), 0]), k = 1 - core[2] / D, mid = see([0, .32, 0]), R = one * 1.75;
    const lamp = [core[0] / k, core[1] / k, core[2]], leak = since < 0 ? .62 + .16 * Math.sin(time * 1.5) + .10 * Math.sin(time * 3.7) + 1.1 * nudge() : 1 - smooth((since - .3) / .3) + .8 * Math.exp(-(((since - .22) / .16) ** 2));
    const set = { ...T, bloom: T.b0, cam: [W, H, D], size: U, one, wide, time, stage, back: view.back, sun: SUN, core: lamp, lamp: core, glow, leak, dim: calm, away: view.k, edge: Dive.edge, feather: Dive.FEATHER, sink: Dive.down / H, px: dpr, burst, age: burstAge, rich, puff, haze: 0,
      beam: Math.exp(-(((since - 1.25) / .55) ** 2)), heart: mix(.55, 1, view.k), light: [sunX[0] / R, sunY[0] / R, -SUN[0] / R / 2, 0, sunX[1] / R, sunY[1] / R, -SUN[1] / R / 2, 0, sunX[2] / R, sunY[2] / R, -SUN[2] / R / 2, 0, -dot(sunX, mid) / R, -dot(sunY, mid) / R, dot(SUN, mid) / R / 2, 1] };
    const fish = Dive.fish("chest"), swimming = fish && { ...set, size: fish.L, cam: [W, H, fish.D], beat: fish.beat, row: fish.row, spread: fish.spread };
    // shadows, as long as anything moves
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    const scene_ = [lid, ...stage].map(n => n.toFixed(1)).join();
    if (fish || scene_ !== shaded) {
      shaded = scene_; gl.bindFramebuffer(gl.FRAMEBUFFER, shadeFbo); gl.viewport(0, 0, SHADE, SHADE); gl.clear(gl.DEPTH_BUFFER_BIT);
      chest.shadow(set, lid); if (fish) { nimo.load(fish.spine); nimo.shadow(swimming); }
    }

    const list = since < 0 ? [] : cards.map(c => ({ c, s: pose(c) })).filter(x => x.s.alpha > .004).sort((a, b) => (a.c.open - b.c.open) * 10 + (a.s.p[2] - b.s.p[2]) / U);
    const paint = ({ c, s }) => {
      const pad = U * .05 * s.near + 3;
      gl.activeTexture(gl.TEXTURE0 + T.map); gl.bindTexture(gl.TEXTURE_2D, c.now.t);
      gl.activeTexture(gl.TEXTURE0 + T.next); gl.bindTexture(gl.TEXTURE_2D, (c.to || c.now).t);
      use.card({ ...set, core, pos: s.p, box: [s.w, s.h], turn: turned(s), bend: s.bend, wave: s.wave, drag: s.drag, phase: c.phase, pad, fitA: cropped(c.now.ratio, s.w / s.h), fitB: cropped((c.to || c.now).ratio, s.w / s.h),
        tap: c.tap, radius: Math.min(U * .013, s.w * .05), focus: s.near, fog: s.fog, soft: s.soft, swap: c.swap, ripple: c.ripple, shine: s.shine, alpha: s.alpha, line: Math.max(1.2, U * .0024) * (1 + s.near * .35) });
      gl.bindVertexArray(sheet); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo); gl.viewport(0, 0, ...full); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.depthFunc(gl.ALWAYS); use.sea(set); screen(); gl.depthFunc(gl.LESS);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    for (const x of list) if (x.s.p[2] < core[2] && since > DONE && x.c.open < .01) paint(x);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    chest.draw(set, lid);
    const trail = new Float32Array(40).fill(1e5), B = view.back; for (let i = 0; i < 10; i++) trail[i * 4 + 3] = 0;
    if (fish) [.4, .1, -.2, -.5].forEach((d, i) => { const q = fish.at(d * fish.L); trail.set([...[0, 1, 2].map(k => B[k] * q[0] + B[4 + k] * q[1] + B[8 + k] * q[2] + B[12 + k]), .35], i * 4); });
    use.arm({ ...set, trail, span: 1, dim: calm * mix(1, .50, view.k) }); gl.bindVertexArray(arms); gl.drawElementsInstanced(gl.TRIANGLES, shape.idx.length, gl.UNSIGNED_SHORT, 0, armCount);
    gl.enable(gl.BLEND);
    if (fish) { nimo.load(fish.spine); nimo.draw({ ...swimming, reach: one, haze: clamp((core[2] - fish.middle[2]) / one * .30 + .02, 0, .42) * smooth(Dive.p * 2 - .7), seen: 1, glow: glow * .42 + leak * .10 }, fish.spine, fish.L); }
    gl.disable(gl.DEPTH_TEST);
    if (glow > .001) { use.glow(set); screen(); }
    const last = x => x.c.open >= .01 || x.s.near > .5;
    for (const x of list) if ((x.s.p[2] >= core[2] || since <= DONE) && !last(x)) paint(x);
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
  let touched = false, lost = false, wait = 0, dragging = null;
  const release_ = (at, size, much) => { burst.splice(0, 3, ...at); burstAge = 0; puff = size; rich = much; };
  const step = dt => {
    if (Dive.playing) time += dt;
    for (const i of [0, 1]) sway[i] += (mouse[i] - sway[i]) * Math.min(1, dt * 3);
    if (since >= 0) {
      const was = since; since += dt; const passed = t => was < t && since >= t;
      if (passed(.36)) { const { see, s } = rig(); release_(see([0, .44, .05]), s, 1); }
      if (passed(READY)) reveal();
    } else if (Dive.playing) {
      puffAge += dt; if (puffAge > 5.2) { puffAge = 0; const { see, s } = rig(); release_(see([.10, .43, .18]), s * .5, .12); }
    }
    if (still) { pos = goal; speed = 0; }
    else for (let i = 0; i < 3; i++) { const t = dt / 3; speed += ((goal - pos) * 34 - speed * 10.2) * t; pos += speed * t; }
    veil = clamp(veil + (opened === null ? -dt : dt) / (still ? .01 : .55), 0, 1);
    for (const c of cards) {
      const want = c.i === opened ? 1 : 0; c.open = clamp(c.open + Math.sign(want - c.open) * dt / (still ? .01 : want ? .95 : .80), 0, 1);
      c.ripple += dt;
      if (c.to) { c.swap = Math.min(1, c.swap + dt / (still ? .01 : .90)); if (c.swap === 1) { c.now = c.to; c.to = null; c.swap = 0; } }
      if (c.i === opened && c.open === 1 && !c.to && c.src === photo.getAttribute("src") && !photo.classList.contains("in")) photo.classList.add("in");   // once at rest, the sharp original takes over
      if (!c.open && c.i !== opened && c.changed) { c.changed = false; c.box = null; cover(c); }
    }
    burstAge += dt;
    // left alone, the current brings up the next work every few seconds
    if (Dive.playing && !touched && opened === null && !dragging && since > DONE) { wait += dt; if (wait > 6.5) { wait = 0; goal = Math.round(goal) + 1; label(mod(goal, N)); } }
  };
  const reveal = () => {                       // the words come in once the works are out
    section.classList.remove("sealed", "opening"); unlock.hidden = true;
    if (byButton) setTimeout(() => $(".view").focus({ preventScroll: true }), 120);     // it can take the focus once it shows
  };
  let byButton = false;
  const spring = () => { if (since >= 0) return; byButton = document.activeElement === unlock; section.classList.add("opening"); since = still ? 99 : 0; if (still) { f.gone = true; reveal(); } };

  /* ---------- Touch and mouse ---------- */
  const at = (x, y) => {                       // the card under a point, nearest first
    const r = canvas.getBoundingClientRect(), X = x - r.left - W / 2, Y = H / 2 - (y - r.top);
    for (const { c, s } of cards.map(c => ({ c, s: pose(c) })).sort((a, b) => b.s.p[2] - a.s.p[2])) {
      if (s.fog > .6 || s.alpha < .3) continue;
      const m = turned(s), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
        const l = [a * s.w / 2, b * s.h / 2], P = [0, 1, 2].map(k => s.p[k] + m[k] * l[0] + m[4 + k] * l[1]), w = 1 - P[2] / D; return [P[0] / w, P[1] / w];
      });
      const e = q.map((A, i) => { const B = q[(i + 1) % 4]; return (B[0] - A[0]) * (Y - A[1]) - (B[1] - A[1]) * (X - A[0]); });
      if (e.every(n => n >= 0)) { const u = [q[1][0] - q[0][0], q[1][1] - q[0][1]], v = [q[3][0] - q[0][0], q[3][1] - q[0][1]], d = [X - q[0][0], Y - q[0][1]]; return { c, tap: [(d[0] * u[0] + d[1] * u[1]) / (u[0] ** 2 + u[1] ** 2) - .5, (d[0] * v[0] + d[1] * v[1]) / (v[0] ** 2 + v[1] ** 2) - .5], x: X, y: Y }; }
    }
    return null;
  };
  const onChest = (x, y) => { const r = canvas.getBoundingClientRect(); return Math.hypot((x - r.left - W / 2 - shut[0]) / (tall ? 1 : 1.15), H / 2 - (y - r.top) - shut[1]) < shut[2] * .72; };
  const settle = push => { goal = Math.round(goal + push); label(mod(goal, N)); };
  let pressed = null;
  canvas.addEventListener("pointerdown", e => { if (e.button || since >= 0 && since < READY) return; if (since < 0) { pressed = [e.clientX, e.clientY]; return; } dragging = { x: e.clientX, y: e.clientY, goal, t: e.timeStamp, v: 0, moved: false, id: e.pointerId }; touched = true; });
  addEventListener("pointermove", e => {
    if (dragging && e.pointerId === dragging.id) {
      const dx = e.clientX - dragging.x, dy = e.pointerType === "mouse" && !tall ? e.clientY - dragging.y : 0;
      if (!dragging.moved && Math.hypot(dx, dy) > 7) { dragging.moved = true; canvas.classList.add("held"); try { canvas.setPointerCapture(e.pointerId); } catch {} }
      if (dragging.moved) { const g = dragging.goal - (dx + dy) / (tall ? W * .62 : W * .20), dt = Math.max(1, e.timeStamp - dragging.t); dragging.v = dragging.v * .6 + (g - goal) / dt * 1000 * .4; dragging.t = e.timeStamp; goal = g; label(mod(Math.round(goal), N)); }
    }
  });
  const release = e => {
    if (pressed) { const [x, y] = pressed; pressed = null; if (e.type === "pointerup" && Math.hypot(e.clientX - x, e.clientY - y) < 12 && onChest(x, y)) spring(); return; }
    if (!dragging || e.pointerId !== dragging.id) return;
    const d = dragging; dragging = null; canvas.classList.remove("held");
    if (d.moved) settle(e.type === "pointerup" ? clamp(d.v * .20, -1.6, 1.6) : 0);
    else if (e.type === "pointerup") { const hit = at(e.clientX, e.clientY); if (hit) { goal = Math.round(pos + wrap(hit.c.i - pos)); open(hit.c.i, hit); } }
  };
  addEventListener("pointerup", release); addEventListener("pointercancel", release);
  canvas.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") { mouse[0] = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1); mouse[1] = clamp(1 - (e.clientY / innerHeight) * 2, -1, 1); }
    if (!dragging) canvas.style.cursor = (since < 0 ? onChest(e.clientX, e.clientY) : at(e.clientX, e.clientY)) ? "pointer" : "";
  });
  let wheel = 0; canvas.addEventListener("wheel", e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;     // sideways only, so the page still scrolls
    if (since < READY) return;
    e.preventDefault(); touched = true; wheel += e.deltaX; if (Math.abs(wheel) > 90) { goal = Math.round(goal) + Math.sign(wheel); wheel = 0; label(mod(goal, N)); }
  }, { passive: false });
  unlock.addEventListener("click", spring);
  const say = () => { hold.setAttribute("aria-label", Dive.playing ? "Pause the movement" : "Play the movement"); hold.classList.toggle("off", !Dive.playing); };
  hold.addEventListener("click", () => { touched = false; wait = 0; Dive.toggle(); });

  const quit = () => { lost = true; section.classList.remove("drawn", "sealed"); scene = null; Dive.loosen(); };   // back to the plain list
  layout(); Promise.all(cards.map(cover)).then(ok => { if (!ok.some(Boolean)) quit(); });
  new ResizeObserver(() => { if (canvas.clientWidth) { layout(); sizeName(); if (opened !== null && photo.naturalWidth) { place(photo.naturalWidth / photo.naturalHeight); sizeTitle(); } Dive.frame(0); Dive.wake(); } }).observe(canvas);
  canvas.addEventListener("webglcontextlost", quit);
  say(); if (still) Dive.chest.enter();
  Dive.add({
    visible: () => !lost && W > 0 && Dive.p > .012, busy: () => true, label: say,
    frame: dt => {
      if (Dive.p < .8 || since >= 0 && since < DONE) speedy.rest(); else if (speedy.frame(Dive.gone)) layout();     // measured only while nothing else is drawn
      step(dt); draw();
    }
  });
  return {
    front: () => mod(Math.round(goal), M), near: () => since > READY && Dive.p > .9,
    turn: by => { touched = true; goal = Math.round(goal) + by; label(mod(goal, N)); },
    open: (slot, hit) => { const c = cards[slot]; touched = true; goal = Math.round(pos + wrap(slot - pos)); c.ripple = 0; c.tap = hit?.tap || [0, 0]; const s = pose(c); release_([hit ? hit.x : s.p[0], hit ? hit.y : s.p[1], 0], U * .30, .22); },
    picture: async (slot, src) => {
      const c = cards[slot]; let t; try { t = await load(src); } catch { return photo.classList.add("in"); }
      if (opened !== slot || photo.getAttribute("src") !== src) return;
      c.src = src; if (t === c.now && !c.to) return;
      c.to = t; c.swap = 0; c.changed = true; c.ripple = 0; c.tap = [0, 0];
    },
    close: () => {},
    test: s => { if (s.since !== undefined) { since = s.since; if (since > 5) { f.gone = true; reveal(); } } if (s.spring) spring(); if (s.pos !== undefined) pos = goal = s.pos; if (s.time !== undefined) time = s.time; return [gl.getError(), HDR === gl.RGBA16F, samples, pos, since]; }
  };
};

/* ---------- Start ---------- */
label(0, true);
const start = async () => {
  try { await document.fonts.load('700 60px "Familjen Grotesk"', "Works"); } catch {}
  await new Promise(r => self.requestIdleCallback ? requestIdleCallback(r, { timeout: 1200 }) : setTimeout(r, 500));   // the opening goes first
  try { scene = ring(); } catch (e) { console.error("The chest could not be drawn:", e); }
  section.classList.remove("waiting"); section.classList.toggle("drawn", !!scene); section.classList.toggle("sealed", !!scene); shown = -1; label(0, true);
  if (!scene) Dive.loosen();
};
start();
}
