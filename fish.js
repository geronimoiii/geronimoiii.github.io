/* The clownfish in the opening. It is modelled and painted in code, then bent along a swimming
   path that loops in front of the name and then behind it. */
{
const hero = document.querySelector(".hero"), poster = document.querySelector(".poster"), view = document.querySelector("#sea");
const button = document.querySelector("#pause");
const ctx = view.getContext("2d");
const glc = document.createElement("canvas"), letters = document.createElement("canvas"), lx = letters.getContext("2d");
const gl = glc.getContext("webgl2", { antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;

const VS = `#version 300 es
in vec3 p, n, rest; in vec3 ab; uniform vec3 cam;
out vec3 vp, vn, vr, vab;
void main(){ vp=p; vn=n; vr=rest; vab=ab; float w=1.0-p.z/cam.z;
gl_Position=vec4(p.x/cam.x*2.0, p.y/cam.y*2.0, -p.z/cam.z*w, w); }`;
// vr is the point on the resting fish (x from tail 0 to snout 1); vab.z is the part: 0 body, 1 fin, 2 eye.
const FS = `#version 300 es
precision highp float; in vec3 vp, vn, vr, vab; out vec4 o;
uniform float cut, size;
float hash(vec2 q){ return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
// Signed distance to a white band: below 0 is inside.
float band(float x, float c, float half_, float bulge, float y){ return abs(x-c-bulge*(1.-y*y))-half_; }
void main(){
  if(vp.z<cut) discard;
  vec3 N=normalize(vn), r=vr; if(N.z<0.) N=-N;
  float a=vab.x, b=vab.y, part=vab.z, h=0., gloss=.5, alpha=1., glow=0.;
  vec3 col;
  float w1=noise(vec2(r.y*38.,r.x*9.))*.007;
  if(part<.5){
    float y=a;
    vec3 back=vec3(.80,.20,.018), flank=vec3(.98,.36,.03), belly=vec3(1.,.54,.13);
    col=mix(flank,back,smoothstep(.25,1.,y)); col=mix(col,belly,smoothstep(-.2,-.95,y));
    col*=.93+.14*noise(r.xy*26.);
    // scales: staggered rows of discs, each lying over the one behind it
    float tail=max(0.,.52-r.x), line=0.;
    vec2 q=vec2(r.x*116.-tail*tail*170.,b*29.);
    for(float k=2.;k>-3.;k--){
      float c=floor(q.x)+k, off=mod(c,2.)*.5, cy=floor(q.y-off+.5)+off;
      float d=length(vec2((q.x-c)*.72,q.y-cy))-.80;
      line=max(line,smoothstep(.20,.0,abs(d)));
      if(d<0.) break;
    }
    line*=1.-smoothstep(.79,.86,r.x+noise(r.xy*50.)*.03);
    col*=1.-.15*line; h-=line*.00055;
    float s1=band(r.x,.775,.030,.022,y)+w1, s2=band(r.x,.500,.036,.050,y)+w1, s3=band(r.x,.232,.021,.006,y)+w1;
    float s=min(s1,min(s2,s3));
    vec3 white=vec3(.93,.95,.97)*(1.-.05*line)*(.95+.08*noise(r.xy*40.));
    col=mix(vec3(.018,.014,.02),col,smoothstep(.008,.0125,s));
    col=mix(white,col,smoothstep(-.0015,.0015,s));
    // gill cover, mouth, nostril
    float gill=abs(length(vec2(r.x-.893,(r.y+.012)*.70))-.046);
    float gm=smoothstep(.885,.862,r.x)*smoothstep(.066,.035,abs(r.y+.012));
    h-=smoothstep(.006,.0,gill)*gm*.0016; col*=1.-.20*smoothstep(.005,.0,gill)*gm;
    float my=r.y+.022+(1.-r.x)*.38, mouth=smoothstep(.0042,.001,abs(my))*smoothstep(.944,.955,r.x);
    col=mix(col,vec3(.16,.03,.01),mouth*.85); h-=mouth*.004;
    float lip=smoothstep(.016,.004,abs(my))*smoothstep(.95,.97,r.x); h+=lip*.002;
    float nos=length(vec2(r.x-.957,r.y-.036)); col*=1.-.75*smoothstep(.0055,.003,nos);
    col*=1.-.35*smoothstep(.045,.028,length(r.xy-vec2(.902,.040)));
    gloss=.55; glow=.05;
  } else if(part<1.5){
    // fins: a runs along the base, b from the base to the edge
    float rays=.5+.5*cos(a*6.2832*floor(vr.z+.5));
    float side=1.-min(a,1.-a)*5.5, edge=max(b,side*smoothstep(.12,.55,b)*.97)+noise(vec2(a*30.,b*4.))*.045;
    col=mix(vec3(.96,.34,.03),vec3(1.,.50,.10),b);
    col*=.80+.26*rays; h+=rays*.0022*(1.-b*.4);
    col=mix(col,vec3(.02,.015,.02),smoothstep(.76,.86,edge));
    col=mix(col,vec3(.80,.86,.93),smoothstep(.975,1.0,edge)*.75);
    alpha=mix(1.,.93,smoothstep(.15,.7,b))-.10*(1.-rays)*smoothstep(.3,.7,b)*(1.-smoothstep(.76,.86,edge));
    gloss=.25; glow=.16;
  } else {
    float d=a; col=vec3(.012);
    col=mix(vec3(.004,.004,.008),vec3(.72,.26,.03),smoothstep(.55,.60,d));
    col=mix(col,vec3(.95,.52,.12),smoothstep(.60,.66,d)*(1.-smoothstep(.70,.78,d))*.7);
    col=mix(col,vec3(.02,.01,.01),smoothstep(.80,.90,d));
    gloss=2.2;
  }
  // relief from the height h
  h*=size; vec3 sx=dFdx(vp), sy=dFdy(vp), r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1);
  vec3 grad=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); vec3 M=normalize(abs(det)*N-grad+1e-6*N);
  vec3 L1=normalize(vec3(-.42,.78,.62)), V=vec3(0.,0.,1.), H1=normalize(L1+V);
  col=pow(col,vec3(1.15));
  float dif=max(dot(M,L1),0.), wrap=max((dot(M,L1)+.45)/1.45,0.);
  vec3 sky=mix(vec3(.10,.16,.34),vec3(.62,.72,.86),M.y*.5+.5);
  vec3 lit=col*(vec3(1.25,1.18,1.06)*mix(dif,wrap,.55)+sky*.52+glow);
  float sp=pow(max(dot(M,H1),0.),part>1.5?160.:46.)*gloss*.62+pow(max(dot(N,H1),0.),9.)*.07;
  float fr=pow(1.-max(M.z,0.),3.4);
  lit+=sp*vec3(1.,.98,.94)+fr*vec3(.10,.22,.48)*.65;
  lit=lit/(1.+max(lit-.82,0.)*.75);
  lit=pow(clamp(lit,0.,1.),vec3(.80));
  o=vec4(lit*alpha,alpha);
}`;

/* ---------- The fish at rest ----------
   Length runs from the tail (0) to the snout (1). Each part is a grid of points. */
const curve = pts => x => {                    // smooth line through the points
  let i = 0;
  while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
  const P = k => pts[Math.max(0, Math.min(pts.length - 1, k))], [x1, y1] = P(i), [x2, y2] = P(i + 1), dx = x2 - x1;
  const slope = (A, B) => B[0] === A[0] ? 0 : (B[1] - A[1]) / (B[0] - A[0]);
  const m1 = slope(P(i - 1), P(i + 1)) * dx, m2 = slope(P(i), P(i + 2)) * dx, t = Math.max(0, Math.min(1, (x - x1) / dx));
  return (2 * t ** 3 - 3 * t * t + 1) * y1 + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * y2 + (t ** 3 - t * t) * m2;
};
const TOP = curve([[.16, .050], [.24, .060], [.34, .100], [.48, .158], [.62, .186], [.74, .182], [.84, .150], [.92, .102], [.965, .064], [.988, .036], [1, 0]]);
const LOW = curve([[.16, .050], [.24, .058], [.34, .098], [.48, .150], [.62, .172], [.74, .165], [.84, .134], [.92, .094], [.965, .062], [.988, .036], [1, 0]]);
const WIDE = curve([[.16, .010], [.24, .024], [.34, .048], [.48, .078], [.62, .096], [.74, .102], [.84, .094], [.92, .073], [.965, .048], [.988, .028], [1, 0]]);
const DORSAL = curve([[0, .012], [.08, .050], [.22, .070], [.42, .066], [.56, .056], [.70, .088], [.84, .108], [.95, .088], [1, .040]]);
const ANAL = curve([[0, .020], [.18, .070], [.45, .098], [.75, .098], [.93, .070], [1, .030]]);

const parts = [];
const patch = (nu, nv, kind, make, wrap = false) => parts.push({ nu, nv, kind, make, wrap });
const bodyPoint = (x, angle) => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [x, c > 0 ? c * TOP(x) : c * LOW(x), Math.sign(s) * Math.abs(s) ** .92 * WIDE(x)];
};
patch(110, 56, 0, (i, j) => {
  const t = i / 110, x = .16 + .84 * (1 - (1 - t) ** 1.7), angle = j / 56 * 2 * Math.PI;
  return { p: bodyPoint(x, angle), ab: [Math.cos(angle), Math.abs(angle / Math.PI - 1)] };
}, true);
// A fin blade: base line, then outward. "wave" says how far the edge may ripple sideways.
const fin = (nu, nv, rays, make) => patch(nu, nv, 1, (i, j) => { const a = i / nu, b = j / nv; return { ...make(a, b), ab: [a, b], rays }; });
fin(48, 10, 21, (a, b) => { const x = .775 - .50 * a, k = DORSAL(a); return { p: [x - b * k * (.35 + .75 * a), TOP(x) - .012 + b * (k + .012), 0], wave: b * b * .020 }; });
fin(26, 10, 13, (a, b) => { const x = .455 - .175 * a, k = ANAL(a); return { p: [x - b * k * (.45 + .6 * a), -LOW(x) + .012 - b * (k + .012), 0], wave: b * b * .018 }; });
fin(36, 14, 15, (a, b) => {
  const f = (a - .5) * 1.75, k = .190 * (1 - .30 * Math.abs(2 * a - 1) ** 4);
  return { p: [.185 - b * k * Math.cos(f), (a - .5) * .088 * (1 - b * .2) + b * k * Math.sin(f), 0], wave: b * b * .020 };
});
for (const s of [1, -1]) {
  fin(22, 10, 14, (a, b) => {                  // side fins, which paddle
    const f = -1.05 + a * 1.75, k = .150 * Math.sin(Math.PI * (.16 + .70 * a)) ** .45;
    const x = .715 - b * k * Math.cos(f), y = -.045 + (a - .5) * .05 * (1 - b) + b * k * Math.sin(f) * .95;
    return { p: [x, y, s * (WIDE(.715) * .93 + b * .075)], paddle: s * b, wave: b * b * .006 };
  });
  fin(16, 9, 8, (a, b) => {                    // belly fins
    const k = .135 * Math.sin(Math.PI * (.22 + .60 * a)) ** .6, f = 1.25 - a * .75;
    const x = .665 - a * .045;
    return { p: [x - b * k * Math.cos(f), -LOW(x) + .018 - b * k * Math.sin(f), s * (.022 + b * .040)], paddle: s * b * .35, wave: b * b * .006 };
  });
  patch(12, 24, 2, (i, j) => {                 // eyes
    const t = i / 12, f = j / 24 * 2 * Math.PI, R = .0255, cx = .902, cy = .040;
    const x = cx + Math.cos(f) * R * t, y = cy + Math.sin(f) * R * t, z = WIDE(cx) * Math.sqrt(1 - (cy / TOP(cx)) ** 2);
    const lean = (x - cx) * -.75 - (y - cy) * .42;
    return { p: [x, y, s * (z - .006 + lean + .017 * Math.sqrt(1 - t * t * .98))], ab: [t, 0] };
  }, true);
}

let gpu, count, rest = [], extra = [], quads = [], pos, nor;
const setup = () => {
  const ab = [], index = [], drawnRest = [];
  for (const { nu, nv, kind, make, wrap } of parts) {
    const base = rest.length, row = nv + 1, at = (i, j) => base + i * row + j;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const { p, ab: [a, b], wave = 0, paddle = 0, rays = 0 } = make(i, j);
      rest.push(p); extra.push([wave, paddle]);
      drawnRest.push(p[0], p[1], kind === 1 ? rays : p[2]); ab.push(a, b, kind);
      const jl = j ? j - 1 : wrap ? nv - 1 : 0, jr = j < nv ? j + 1 : wrap ? 1 : nv;
      quads.push([at(Math.max(0, i - 1), j), at(Math.min(nu, i + 1), j), at(i, jl), at(i, jr)]);
      if (i < nu && j < nv) index.push(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    }
  }
  // solid parts first, then the see-through fins
  const solid = [], sheer = [];
  for (let i = 0; i < index.length; i += 3) (ab[index[i] * 3 + 2] === 1 ? sheer : solid).push(index[i], index[i + 1], index[i + 2]);
  count = solid.length + sheer.length;
  pos = new Float32Array(rest.length * 3); nor = new Float32Array(rest.length * 3);

  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const attr = (name, data, usage) => {
    const b = gl.createBuffer(), at = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 0, 0);
    return b;
  };
  gpu = { p: attr("p", pos, gl.DYNAMIC_DRAW), n: attr("n", nor, gl.DYNAMIC_DRAW) };
  attr("rest", new Float32Array(drawnRest), gl.STATIC_DRAW);
  attr("ab", new Float32Array(ab), gl.STATIC_DRAW);
  for (const u of ["cam", "cut", "size"]) gpu[u] = gl.getUniformLocation(program, u);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([...solid, ...sheer]), gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
};

/* ---------- Size, letters and path ---------- */
let W, H, dpr, L, path, perimeter, midY;
const layout = () => {
  const r = hero.getBoundingClientRect();
  W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2);
  for (const c of [view, letters]) { c.width = W * dpr; c.height = H * dpr; }
  const ss = dpr < 1.5 ? 2 : 1.5;              // draw the fish larger, then shrink it for smooth edges
  glc.width = Math.min(4096, W * dpr * ss); glc.height = glc.width * H / W;
  gl.viewport(0, 0, glc.width, glc.height);

  const css = getComputedStyle(poster), size = parseFloat(css.fontSize);
  lx.setTransform(dpr, 0, 0, dpr, 0, 0);
  lx.font = `${css.fontWeight} ${size}px ${css.fontFamily}`;
  lx.fillStyle = "#fff";
  let top = 1e9, bottom = 0;
  for (const s of poster.querySelectorAll("span")) {
    const range = document.createRange();
    range.selectNodeContents(s);
    const b = range.getBoundingClientRect(), m = lx.measureText(s.textContent);
    const asc = m.fontBoundingBoxAscent ?? size * .95, desc = m.fontBoundingBoxDescent ?? size * .25;
    const base = b.top - r.top + (b.height + asc - desc) / 2;
    lx.fillText(s.textContent, b.left - r.left, base);
    top = Math.min(top, base - size * .7); bottom = Math.max(bottom, base);
  }
  midY = (top + bottom) / 2;

  const tall = H > W * 1.1;
  L = tall ? Math.min(W * .86, H * .6) : Math.min(W * .5, H * .86);
  // One loop: a wide ellipse that comes forward low on the page and goes back high on it.
  const a = tall ? W * .25 : Math.min(W * .27, L * .75), rise = tall ? H * .17 : H * .15, deep = L * .42;
  path = []; perimeter = 0;
  const N = 720, at = f => [a * Math.sin(f), -rise * Math.cos(f), deep * Math.cos(f)];
  for (let i = 0; i <= N; i++) {
    const p = at(i / N * 2 * Math.PI), q = path[i - 1];
    if (q) perimeter += Math.hypot(p[0] - q.p[0], p[1] - q.p[1], p[2] - q.p[2]);
    path.push({ p, s: perimeter });
  }
};
const along = s => {
  s = ((s % perimeter) + perimeter) % perimeter;
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; path[m].s > s ? hi = m : lo = m; }
  const A = path[lo], B = path[hi], t = (s - A.s) / (B.s - A.s);
  return A.p.map((n, i) => n + (B.p[i] - n) * t);
};

const unit = v => { const m = Math.hypot(...v) || 1; return v.map(n => n / m); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* ---------- Drawing ---------- */
const NU = 90;                                 // steps along the spine
const pose = (s, beat) => {
  const cols = [], spine = [];
  for (let i = -1; i <= NU + 1; i++) {
    const u = i / NU, p = along(s + (u - .5) * L), q = along(s + (u - .5) * L + 2);
    const t = unit(q.map((n, k) => n - p[k])), side = unit(cross(t, [0, 1, 0]));
    const wag = L * (.008 + .085 * (1 - u) ** 2) * Math.sin(beat + u * 4.4);   // the tail swings widest
    spine.push(p.map((n, k) => n + side[k] * wag));
  }
  for (let i = 0; i <= NU; i++) {
    const t = unit(spine[i + 2].map((n, k) => n - spine[i][k])), z = unit(cross(t, [0, 1, 0]));
    cols.push([spine[i + 1], cross(z, t), z]);
  }
  for (let i = 0; i < rest.length; i++) {
    let [x, y, z] = rest[i];
    const [wave, paddle] = extra[i];
    if (wave) z += wave * Math.sin(beat * 1.3 + x * 26 + y * 14);
    if (paddle) { const f = Math.sin(beat * 1.1 + (paddle > 0 ? 0 : 1.6)); z += paddle * .035 * f; x += Math.abs(paddle) * .018 * f; }
    const g = Math.max(0, Math.min(NU - 1e-4, x * NU)), k = g | 0, m = g - k, A = cols[k], B = cols[k + 1];
    for (let c = 0; c < 3; c++) {
      const o = A[0][c] + (B[0][c] - A[0][c]) * m, up = A[1][c] + (B[1][c] - A[1][c]) * m, sd = A[2][c] + (B[2][c] - A[2][c]) * m;
      pos[i * 3 + c] = o + (up * y + sd * z) * L;
    }
    pos[i * 3 + 1] += H / 2 - midY;
  }
  for (let i = 0; i < rest.length; i++) {
    const [a, b, c, d] = quads[i], v = (p, q, k) => pos[q * 3 + k] - pos[p * 3 + k];
    const ux = v(a, b, 0), uy = v(a, b, 1), uz = v(a, b, 2), wx = v(c, d, 0), wy = v(c, d, 1), wz = v(c, d, 2);
    nor[i * 3] = uy * wz - uz * wy; nor[i * 3 + 1] = uz * wx - ux * wz; nor[i * 3 + 2] = ux * wy - uy * wx;
    let m = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
    if (m < 1e-6) { nor[i * 3] = ux; nor[i * 3 + 1] = uy; nor[i * 3 + 2] = uz; m = Math.hypot(ux, uy, uz) || 1; }   // the tip of the snout
    for (let k = 0; k < 3; k++) nor[i * 3 + k] /= m;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gpu.p); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
  gl.bindBuffer(gl.ARRAY_BUFFER, gpu.n); gl.bufferSubData(gl.ARRAY_BUFFER, 0, nor);
  gl.uniform3f(gpu.cam, W, H, L * 3.4);
  gl.uniform1f(gpu.size, L);
};
const fish = front => {
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(gpu.cut, front ? -L * .12 : -1e6);   // the letters stand a little behind the middle of the loop
  gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
};
const soft = document.createElement("canvas"), sx = soft.getContext("2d"), SMALL = .25;
const shadow = (c, alpha, dx, dy, blur) => {   // blurred at quarter size, then enlarged, to stay quick
  const w = soft.width = Math.ceil(W * SMALL), h = soft.height = Math.ceil(H * SMALL), far = w * 2;
  sx.shadowColor = `rgba(3,14,48,${alpha})`; sx.shadowBlur = blur * SMALL;
  sx.shadowOffsetX = far + dx * SMALL; sx.shadowOffsetY = dy * SMALL;
  sx.drawImage(glc, -far, 0, w, h);            // the fish itself lands outside, only its shadow shows
  c.drawImage(soft, 0, 0, W * dpr, H * dpr);
};
const words = document.createElement("canvas"), wx = words.getContext("2d");
const draw = (s, beat) => {
  pose(s, beat);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
  fish(false);
  shadow(ctx, .42, L * .05, L * .1, L * .05);
  ctx.drawImage(glc, 0, 0, view.width, view.height);
  fish(true);
  if (words.width !== view.width || words.height !== view.height) { words.width = view.width; words.height = view.height; }
  wx.globalCompositeOperation = "source-over";
  wx.clearRect(0, 0, words.width, words.height);
  wx.drawImage(letters, 0, 0);
  wx.globalCompositeOperation = "source-atop";
  shadow(wx, .5, L * .05, L * .1, L * .045);
  ctx.drawImage(words, 0, 0);
  ctx.drawImage(glc, 0, 0, view.width, view.height);
};

/* ---------- Swimming ---------- */
const LAP = 11;                                // seconds for one loop
let time = still ? 0 : LAP * .52, last = 0, playing = !still, visible = true, raf = 0;
const render = () => draw(perimeter * (time / LAP + .02), time * 5.2);
const tick = now => {
  raf = 0;
  if (!playing || !visible) return;
  time += Math.min(.05, (now - last) / 1000 || 0); last = now;
  render();
  raf = requestAnimationFrame(tick);
};
const wake = () => { if (!raf && playing && visible) { last = performance.now(); raf = requestAnimationFrame(tick); } };
const label = () => { button.textContent = playing ? "Pause the fish" : "Let the fish swim"; };

const start = async () => {
  try { await document.fonts.load('700 100px "Familjen Grotesk"', "GERONIMO"); } catch {}
  setup(); layout(); render();
  poster.classList.add("drawn");
  button.hidden = false; label();
  button.addEventListener("click", () => { playing = !playing; label(); wake(); });
  new ResizeObserver(() => { if (hero.offsetWidth) { layout(); render(); } }).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(hero);
  glc.addEventListener("webglcontextlost", () => { playing = false; view.hidden = true; button.hidden = true; poster.classList.remove("drawn"); });
  wake();
};
// Without WebGL the name simply stays as plain text.
if (gl) start().catch(e => console.error("The fish could not be drawn:", e));
}
