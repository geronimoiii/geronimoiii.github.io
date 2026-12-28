/* The treasure chest: planks, brass straps, rivets, a lock and a heap of coins, built from code and lit from inside. Used by works.js.
   One unit is the width of the chest. It stands on the sand at height 0, and its front looks along +z. */
const Chest = (() => {
const { NOISE, CAUSTIC, QUAD } = Water;

/* ---------- Surfaces ---------- */
// Painted once: old wood, brass gone green in places, and rippled sand. The last channel is the height, for the relief.
const PAINT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform int layer;
${NOISE}
void main(){
  vec2 q=uv; vec3 c; float h;
  if(layer==0){                                 // wood, the grain runs along x
    float knot=0.; vec2 w=q;
    for(int i=0;i<4;i++){ float f=float(i); vec2 k=vec2(hash(vec2(f,3.1)),hash(vec2(f,8.7))), d=(q-k)*vec2(5.5,9.); float l=dot(d,d); w.y+=.050*exp(-l)*sign(d.y)*(1.-exp(-abs(d.y)*3.)); knot+=exp(-l*9.); }
    float wave=fbm(w*vec2(2.2,5.)), rings=.5+.5*sin((w.y*17.+wave*5.)*6.283), fine=noise(vec2(w.x*9.,w.y*260.))*.6+noise(vec2(w.x*24.,w.y*520.))*.4;
    float crack=smoothstep(.70,.80,noise(vec2(w.x*4.5+3.,w.y*62.)))*smoothstep(.45,.75,noise(q*vec2(5.,9.)+9.));
    c=mix(vec3(.33,.185,.095),vec3(.60,.375,.205),rings*.55+fine*.45); c*=.72+.50*fbm(q*vec2(3.,7.)+4.);
    c=mix(c,vec3(.17,.085,.045),clamp(knot*1.1,0.,.85)); c=mix(c,vec3(.55,.50,.43),smoothstep(.55,.80,fbm(q*vec2(5.,13.)+21.))*.34);   // washed pale by the salt
    c=mix(c,vec3(.16,.27,.17),smoothstep(.56,.76,fbm(q*6.+40.))*.36);                                                                   // and a little green
    c*=1.-.80*crack; h=.55+.22*rings+.24*fine-.75*crack-.25*knot;
  } else if(layer==1){                          // brass
    float dents=fbm(q*8.), pit=fbm(q*44.), green=smoothstep(.50,.70,fbm(q*4.6+3.)*.72+pit*.28);
    c=mix(vec3(.88,.61,.27),vec3(.66,.40,.17),dents); c*=.90+.16*noise(vec2(q.x*5.,q.y*210.));
    c=mix(c,mix(vec3(.10,.36,.34),vec3(.32,.64,.56),pit),green*.62); h=dents*.95+pit*.42*(.35+green)+green*.16; o=vec4(c,h*.6); return;
  } else {                                      // sand
    float bend=fbm(q*2.6)*1.5, r=q.y*10.+bend+.35*sin(q.x*7.+bend*2.), s=fract(r), ripple=s<.68?s/.68:(1.-s)/.32; ripple=ripple*ripple*(3.-2.*ripple);
    float grain=noise(q*420.)*.5+noise(q*830.)*.5, soft=fbm(q*7.+60.), stone=smoothstep(.83,.90,noise(q*58.+7.))*smoothstep(.40,.65,noise(q*8.+2.));
    c=mix(vec3(.60,.53,.44),vec3(.84,.77,.65),ripple*.45+soft*.35+grain*.20); c=mix(c,mix(vec3(.88,.84,.78),vec3(.42,.36,.33),noise(q*31.)),stone*.75);
    h=ripple*.62+soft*.22+grain*.07+stone*.16;
  }
  o=vec4(c,clamp(h,0.,1.));
}`;

const PLACE = `#version 300 es
precision highp float; layout(location=0) in vec3 at; layout(location=1) in vec4 nor; layout(location=2) in vec4 look;
uniform mat4 stage, part, light; uniform vec3 cam;`;
const CHEST_V = PLACE + `
out vec3 vp, vn, wp, wn; out vec4 vi, vl; out float edge;
void main(){
  vec4 w=part*vec4(at,1.); wp=w.xyz; wn=mat3(part)*nor.xyz; vp=(stage*w).xyz; vn=mat3(stage)*wn; vi=look; edge=nor.w; vl=light*vec4(vp,1.);
  float d=1.-vp.z/cam.z; gl_Position=vec4(vp.x/cam.x*2.,vp.y/cam.y*2.,-vp.z/cam.z*.5*d,d);
}`;
const SHADOW_V = PLACE + `
void main(){ gl_Position=light*vec4((stage*part*vec4(at,1.)).xyz,1.); }`;
const NONE_F = `#version 300 es
precision mediump float; void main(){}`;
// How much sunlight reaches a point, softly, from the shadow map.
const LIT = `
float lit(vec3 l, float soft){
  vec3 c=l*.5+.5; c.z-=.0030; if(any(greaterThan(abs(l),vec3(.98)))) return 1.;
  float s=0., a=hash(gl_FragCoord.xy*.071)*6.283; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<12;i++){ float k=(float(i)+.5)/12., t=float(i)*2.39996; s+=texture(shade,vec3(c.xy+r*vec2(cos(t),sin(t))*sqrt(k)*soft/2048.,c.z)); }
  return s/12.;
}`;
const CHEST_F = `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec3 vp, vn, wp, wn; in vec4 vi, vl; in float edge; out vec4 o;
uniform sampler2DArray stuff; uniform sampler2DShadow shade; uniform vec3 cam, lamp, sun; uniform float size, one, time, glow, leak, dim, haze;
${NOISE}${CAUSTIC}${LIT}
void main(){
  if(vi.z<-.5){ o=vec4(vec3(5.2,1.95,.42)*leak*dim,1.); return; }                    // light escaping through the gap and the keyhole
  vec3 N=normalize(vn), V=normalize(vec3(-vp.xy,cam.z-vp.z)), up=normalize(wn); if(dot(N,V)<0.){ N=-N; up=-up; }
  bool gold=vi.z>2.5, metal=vi.z>.5; vec3 at=vec3(vi.xy,metal?1.:0.); vec2 dx=dFdx(vi.xy), dy=dFdy(vi.xy);
  vec4 t=textureGrad(stuff,at,dx,dy); float hx=textureGrad(stuff,vec3(vi.xy+dx,at.z),dx,dy).a-t.a, hy=textureGrad(stuff,vec3(vi.xy+dy,at.z),dx,dy).a-t.a;
  vec3 c=pow(t.rgb,vec3(2.2)); float wear=smoothstep(.25,.95,edge+(t.a-.5)*.5);
  if(gold) c=mix(vec3(.95,.58,.16),vec3(1.,.70,.28),t.a); else if(metal) c=mix(c,vec3(.98,.66,.30),wear*.55); else c=mix(c*.86*(.82+.36*vi.w),vec3(.42,.27,.155),wear*.55);
  vec3 sx=dFdx(vp), sy=dFdy(vp), r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1);
  vec3 M=normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2)*one*(gold?.001:metal?.0042:.0062)+1e-7*N);
  float rough=gold?.24:metal?mix(.44,.30,wear):mix(.66,.50,t.a), f=metal?1.:0.;
  float low=smoothstep(-.02,.20,wp.y), inside=step(max(abs(wp.x)-.455,abs(wp.z)-.283),0.)*step(wp.y,.42), ao=mix(.42,1.,low)*mix(1.,.40,inside)*(.62+.38*smoothstep(.15,.60,t.a+edge*.4));
  vec3 L=sun, H=normalize(L+V); float nl=max(dot(M,L),0.), sh=lit(vl.xyz,5.)*(1.-.85*inside);
  float web=caustic(wp.xz*2.3+wp.y*.8,time)*smoothstep(-.1,.7,up.y);
  vec3 key=vec3(1.28,1.46,1.62)*sh*(.62+1.5*web), sky=mix(vec3(.050,.075,.190),vec3(.20,.36,.80),up.y*.5+.5)*ao;
  float nv=max(dot(M,V),.05), nh=max(dot(M,H),0.), a2=rough*rough*rough*rough, D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));
  vec3 F0=mix(vec3(.035),c,f), F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.), base=c*(1.-f*.82);
  vec3 col=base*(key*nl+sky*1.05)+key*nl*F*D/max(4.*mix(nv,1.,.45),.4);
  vec3 R=reflect(-V,M); float open_=smoothstep(-.35,.75,R.y);
  col+=(F0+(1.-F0)*pow(1.-nv,5.)*(1.-rough))*mix(vec3(.030,.040,.110),vec3(.34,.62,1.25),open_*open_)*ao*mix(.35,1.15,f);
  // the light inside
  vec3 to=lamp-vp; float d=length(to)/one; to=normalize(to); float n2=max(dot(M,to)*.85+.15,0.); vec3 warm=vec3(3.6,1.42,.32)*glow/(1.+d*d*5.);
  col+=base*warm*n2*1.25+warm*F0*pow(max(dot(normalize(to+V),M),0.),mix(18.,60.,f))*mix(.6,3.,f)*step(0.,dot(N,to));
  if(inside>.5) col+=c*vec3(1.15,.44,.09)*glow*(.35+.65*smoothstep(.20,.42,wp.y));
  col+=c*vec3(2.4,.85,.16)*leak*exp(-abs(wp.y-.422)*26.)*(1.-inside)*.30;                  // a warm line of light around the gap
  float rim=pow(1.-max(dot(N,V),0.),3.); col+=rim*vec3(.030,.095,.30)*(.3+.7*smoothstep(-.4,.6,up.y))*(1.-inside);
  col=mix(col,vec3(.0030,.0150,.0750),haze); o=vec4(col*dim,1.);
}`;

/* ---------- Building ---------- */
const build = () => {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = [], index = [], parts = {}, count = () => data.length / 11;
  const put = (p, n, edge, look) => data.push(...p, ...n, edge, ...look);
  const same = (p, n) => [p, n], turnX = a => { const c = Math.cos(a), s = Math.sin(a); return v => [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };
  const grid = (nu, nv, make) => { const at = count(); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { put(...make(i / nu, j / nv)); if (i < nu && j < nv) { const k = at + i * (nv + 1) + j; index.push(k, k + nv + 1, k + 1, k + nv + 1, k + nv + 2, k + 1); } } };
  // A block with rounded edges. layer picks the surface, grain the way it runs, long adds rows so it can be bent.
  const block = (at, dim, layer, { round = .006, grain = 0, long = 0, move = same } = {}) => {
    const h = dim.map(n => n / 2), b = Math.min(round, ...h.map(n => n * .98)), off = [rnd() * 7, rnd() * 7], tone = rnd();
    const steps = [1, .41, 0].map(n => n * b), lines = a => {
      const side = steps.map(n => -(h[a] - b + n)), mid = []; if (long && a === grain) for (let i = 1; i < long; i++) mid.push((h[a] - b) * (2 * i / long - 1));
      return [...side, ...mid, ...side.map(n => -n).reverse()];
    };
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
      const u = (a + 1) % 3, v = (a + 2) % 3, U = lines(u), V = lines(v), first = count();
      U.forEach((x, i) => V.forEach((y, j) => {
        const q = []; q[a] = h[a] * s; q[u] = x; q[v] = y;
        const inner = q.map((n, k) => Math.max(-(h[k] - b), Math.min(h[k] - b, n))), d = q.map((n, k) => n - inner[k]), m = Math.hypot(...d) || 1, n = d.map(k => k / m);
        const p = inner.map((k, i) => k + n[i] * b + at[i]), other = [0, 1, 2].filter(k => k !== grain && k !== a), across = other.length === 1 ? p[other[0]] : p[other[0]] + p[other[1]] * .3;
        const [P, M] = move(p, n);
        put(P, M, (1 - Math.max(...n.map(Math.abs))) / .42, [(a === grain ? 0 : p[grain]) * (layer ? 1.6 : .8) + off[0], across * (layer ? 1.6 : 1.9) + off[1], layer, tone]);
        if (i < U.length - 1 && j < V.length - 1) { const k = first + i * V.length + j; index.push(k, k + V.length, k + 1, k + V.length, k + V.length + 1, k + 1); }
      }));
    }
  };
  const dome = (at, out, r, layer = 1, move = same) => {  // a rivet; out is the way it points
    const a = Math.abs(out[1]) > .7 ? [1, 0, 0] : [0, 1, 0], x = Clownfish.unit(Clownfish.cross(out, a)), y = Clownfish.cross(out, x), o = [rnd(), rnd()];
    grid(4, 12, (u, v) => { const t = u * 1.45, f = v * 6.2832, n = out.map((k, i) => k * Math.cos(t) + (x[i] * Math.cos(f) + y[i] * Math.sin(f)) * Math.sin(t)); const [P, M] = move(at.map((k, i) => k + (n[i] - out[i] * .30) * r), n); return [P, M, .75 * (1 - u), [o[0] + n[0] * .05, o[1] + n[1] * .05, layer, .5]]; });
  };
  const part = (name, make) => { const from = index.length; make(); parts[name] = [from, index.length - from]; };
  const X = .48, Z = .30, TOP = .418, T = .034;

  part("body", () => {
    const n = 3, tall = (TOP - .05) / n;
    for (let i = 0; i < n; i++) {
      const y = .05 + tall * (i + .5), wob = () => (rnd() - .5) * .005;
      for (const s of [1, -1]) {
        block([wob(), y, s * (Z - T / 2) + wob()], [2 * X, tall - .005, T], 0, { round: .007 });
        block([s * (X - T / 2) + wob(), y, 0], [T, tall - .005, 2 * Z - .01], 0, { round: .007, grain: 2 });
      }
    }
    block([0, .055, 0], [2 * X - .05, .03, 2 * Z - .05], 0);
    for (const s of [1, -1]) {
      block([0, .185, s * (Z - T - .003)], [2 * X - .05, .37, .010], 0); block([s * (X - T - .003), .185, 0], [.010, .37, 2 * Z - .05], 0, { grain: 2 });     // a dark lining behind the gaps
      block([0, .030, s * (Z + .008)], [2 * X + .062, .062, .032], 0, { round: .010 }); block([s * (X + .008), .030, 0], [.032, .062, 2 * Z - .012], 0, { round: .010, grain: 2 });   // skirting
      block([0, TOP - .017, s * (Z + .006)], [2 * X + .034, .034, .016], 1, { round: .005 }); block([s * (X + .006), TOP - .017, 0], [.016, .034, 2 * Z - .006], 1, { round: .005, grain: 2 });
    }
    // straps and corners
    for (const x of [-.265, .265]) { block([x, .225, Z + .0065], [.066, .33, .013], 1, { round: .005, grain: 1 }); for (let i = 0; i < 4; i++) dome([x, .095 + i * .083, Z + .013], [0, 0, 1], .0125); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      block([x * (X - .026), .225, z * (Z + .0065)], [.070, .33, .013], 1, { round: .005, grain: 1 }); block([x * (X + .0065), .225, z * (Z - .024)], [.013, .33, .076], 1, { round: .005, grain: 1 });
      for (let i = 0; i < 4; i++) { dome([x * (X - .026), .095 + i * .083, z * (Z + .013)], [0, 0, z], .0110); dome([x * (X + .013), .095 + i * .083, z * (Z - .026)], [x, 0, 0], .0110); }
    }
    // lock
    block([0, .318, Z + .010], [.135, .165, .020], 1, { round: .009, grain: 1 });
    for (const x of [-1, 1]) for (const y of [-1, 1]) dome([x * .052, .318 + y * .066, Z + .020], [0, 0, 1], .0090);
    grid(8, 20, (u, v) => { const a = u * 6.2832, b = v * 6.2832, r = .0062, R = .0225, c = Math.cos(b), s = Math.sin(b), n = [c * Math.cos(a), s * Math.cos(a), Math.sin(a)]; return [[c * R + n[0] * r, .300 + s * R + n[1] * r, Z + .0205 + n[2] * r], n, .6, [v, u * .1, 1, .5]]; });
    // handles
    for (const s of [1, -1]) {
      block([s * (X + .010), .285, 0], [.018, .052, .21], 1, { round: .007, grain: 2 }); for (const z of [-.085, .085]) dome([s * (X + .019), .285, z], [s, 0, 0], .012);
      grid(28, 10, (u, v) => { const a = Math.PI * (1 + u), b = v * 6.2832, r = .0098, out = [s * .34, Math.sin(a), Math.cos(a)], n = [s * Math.sin(b), out[1] * Math.cos(b), out[2] * Math.cos(b)]; return [[s * (X + .026) + s * .020 * Math.sin(u * Math.PI) + n[0] * r, .280 + Math.sin(a) * .082 + n[1] * r, Math.cos(a) * .072 + n[2] * r], n, .5, [u * .4, v * .06, 1, .5]]; });
    }
  });

  const R = .352, CY = .478 + .19 - R, HALF = Math.asin(.313 / R);     // the lid is an arch of staves
  part("lid", () => {
    const y = .4545, tall = .056;
    for (const s of [1, -1]) {
      block([0, y, s * (Z - T / 2 + .004)], [2 * X + .006, tall, T], 0, { round: .007 }); block([s * (X - T / 2 + .002), y, 0], [T, tall, 2 * Z - .012], 0, { round: .007, grain: 2 });
      block([0, .4395, s * (Z + .010)], [2 * X + .034, .026, .014], 1, { round: .005 }); block([s * (X + .009), .4395, 0], [.014, .026, 2 * Z], 1, { round: .005, grain: 2 });
      for (const face of [1, 0]) grid(16, 5, (u, v) => { const z = (2 * u - 1) * .305, top = CY + Math.sqrt(R * R - z * z) - .010, py = .478 + (top - .478) * v; return [[s * (X - (face ? .010 : .036)), py, z], [s * (face ? 1 : -1), 0, 0], 0, [z * .8 + 3.3 * s, py * 1.9 + 1.7, 0, .35]]; });
    }
    const n = 7;
    for (let i = 0; i < n; i++) { const a = ((i + .5) / n * 2 - 1) * HALF, spin = turnX(a); block([0, 0, 0], [2 * X + .002, .030, 2 * HALF * R / n - .004], 0, { round: .007, move: (p, m) => { const q = spin([p[0], p[1] + R - .015 + (rnd() * 0), p[2]]); return [[q[0], q[1] + CY, q[2]], spin(m)]; } }); }
    const arch = (x, wide, up) => {
      const r = R + up; block([x, 0, 0], [wide, .013, 2 * (HALF + .015) * r], 1, { round: .005, grain: 2, long: 22, move: (p, m) => { const spin = turnX(p[2] / r), q = spin([p[0], r + p[1], 0]); return [[q[0], q[1] + CY, q[2]], spin(m)]; } });
      for (let i = 0; i < 8; i++) { const spin = turnX(((i + .5) / 8 * 2 - 1) * HALF), q = spin([x, r + .0065, 0]); dome([q[0], q[1] + CY, q[2]], spin([0, 1, 0]), .0120); }
    };
    for (const x of [-.265, .265]) arch(x, .066, .0065);
    for (const x of [-.452, .452]) arch(x, .070, .0065);
    block([0, .441, Z + .024], [.062, .118, .013], 1, { round: .006, grain: 1 }); dome([0, .404, Z + .030], [0, 0, 1], .015); dome([0, .480, Z + .030], [0, 0, 1], .009);   // hasp
  });

  part("light", () => {                         // what glows while the chest is still closed
    block([0, .4222, 0], [2 * X + .010, .0088, 2 * Z + .008], -1, { round: .001 });
    grid(1, 16, (u, v) => { const a = v * 6.2832; return [[Math.cos(a) * .0115 * u, .300 + Math.sin(a) * .0115 * u, Z + .0212], [0, 0, 1], 0, [0, 0, -1, 0]]; });
    block([0, .283, Z + .0206], [.0090, .030, .0010], -1, { round: .0004 });
  });

  part("coins", () => {
    const heap = (x, z) => .305 + .085 * Math.max(0, 1 - (x / .44) ** 2) * Math.max(0, 1 - (z / .27) ** 2);
    grid(18, 12, (u, v) => { const x = (2 * u - 1) * .445, z = (2 * v - 1) * .268; return [[x, heap(x, z) - .012, z], [0, 1, 0], 0, [x * 3, z * 3, 3, .5]]; });
    for (let i = 0; i < 230; i++) {
      const x = (2 * rnd() - 1) * .42, z = (2 * rnd() - 1) * .245, y = heap(x, z) + rnd() * .012, r = .026 + rnd() * .008, t = .0065;
      const up = Clownfish.unit([(rnd() - .5) * 1.1 + x * .6, 1, (rnd() - .5) * 1.1 + z * .9]), a = Clownfish.unit(Clownfish.cross(up, [.3, .1, 1])), b = Clownfish.cross(up, a), o = [rnd() * 3, rnd() * 3];
      const ring = [[0, 1, 1, 0], [.80, 1, 1, 0], [.84, .55, 1, .3], [.92, .55, .9, .6], [.96, 1, .8, 1], [1, .7, 0, 1], [1, -1, 0, 1]];
      grid(6, 16, (u, v) => { const [q, h, n1, e] = ring[Math.round(u * 6)], f = v * 6.2832, d = a.map((k, i) => k * Math.cos(f) + b[i] * Math.sin(f)); return [[x, y, z].map((k, i) => k + d[i] * q * r + up[i] * h * t / 2), Clownfish.unit(up.map((k, i) => k * n1 + d[i] * (1 - n1) + 1e-5)), e, [o[0] + q * Math.cos(f) * .1, o[1] + q * Math.sin(f) * .1, 3, .5]]; });
    }
  });
  return { data: new Float32Array(data), index: new Uint32Array(index), parts };
};

/* The chest and its surfaces in the given WebGL context. T names the texture slot for them. */
const make = (gl, T) => {
  const { data, index, parts } = build(), chest = Water.program(gl, CHEST_V, CHEST_F), shadow = Water.program(gl, SHADOW_V, NONE_F), vao = gl.createVertexArray(), S = 1024;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [3, 4, 4].reduce((at, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 44, at); return at + n * 4; }, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  const stuff = Water.texture(gl, T.stuff, gl.TEXTURE_2D_ARRAY, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR), empty = gl.createVertexArray(), fbo = gl.createFramebuffer(), brush = Water.program(gl, QUAD, PAINT), sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, S, S, 3); gl.bindVertexArray(empty); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  for (let k = 0; k < 3; k++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, stuff, 0, k); gl.viewport(0, 0, S, S); brush({ layer: k }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.deleteFramebuffer(fbo); gl.activeTexture(gl.TEXTURE0 + T.stuff); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.MIRRORED_REPEAT);
  if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  const same = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], HINGE = [.418, -.300];
  const lifted = a => { const c = Math.cos(a), s = Math.sin(a), [y, z] = HINGE; return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, y - y * c - z * s, z + y * s - z * c, 1]; };   // the lid swings up and back
  const draw = (use, set, lid, names) => {
    gl.bindVertexArray(vao);
    for (const k of names) { use({ ...set, part: k === "lid" ? lifted(lid) : same }); gl.drawElements(gl.TRIANGLES, parts[k][1], gl.UNSIGNED_INT, parts[k][0] * 4); }
  };
  return {
    draw: (set, lid) => draw(chest, set, lid, lid > .015 ? ["body", "lid", "coins", ...(lid < .12 ? ["light"] : [])] : ["body", "lid", "light"]),
    shadow: (set, lid) => draw(shadow, set, lid, ["body", "lid"])
  };
};
return { make, LIT };
})();
