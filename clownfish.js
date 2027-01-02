/* The clownfish: its shape, skin and way of moving, shared by the opening (fish.js) and the treasure chest (works.js). */
const Clownfish = (() => {
const { NOISE, QUAD } = Water;

// The skin is painted once, when the page opens. Layer 0 is the body, 1 to 5 are the fins.
const PAINT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform int layer;
${NOISE}
vec3 body(vec2 uv, out float h){
  float x=.15+.85*uv.x, v=uv.y, y=cos(3.14159*v);
  vec2 q=vec2(x,v*.5);
  float big=fbm(q*11.), mid=fbm(q*38.+3.), fine=fbm(q*150.+9.), u=y+(big-.5)*.5;
  float head=smoothstep(.79,.86,x);
  vec3 c=mix(vec3(1.,.525,.030),vec3(.985,.430,.026),smoothstep(-.60,.15,u));
  c=mix(c,vec3(.740,.265,.036),smoothstep(.22,1.05,u)*mix(.95,.55,smoothstep(.50,.40,x))*(1.-.35*head));
  c=mix(c,vec3(.990,.530,.055),smoothstep(-.45,-.95,y)*smoothstep(.45,.62,x)*.8);
  c=mix(c,vec3(.975,.455,.045),head*smoothstep(.75,.1,y)*.75);
  c=mix(c,vec3(.950,.400,.030),smoothstep(.222,.205,x)); c*=.86+.18*mid+.10*fine;
  // scales: staggered discs, each lying over the one behind it
  float line=0., lift=0.; vec2 s=vec2(x*104.-max(0.,.5-x)*max(0.,.5-x)*110.,v*42.);
  for(float k=2.;k>-3.;k--){
    float cx=floor(s.x)+k, off=mod(cx,2.)*.5, cy=floor(s.y-off+.5)+off;
    float d=length(vec2((s.x-cx)*.80,s.y-cy))-.86;
    line=max(line,smoothstep(.26,0.,abs(d)));
    if(d<0.){ lift=.5+.5*d+.25*hash(vec2(cx,cy)); break; }
  }
  float scaly=(1.-smoothstep(.745,.80,x))*smoothstep(.20,.24,x)*(.45+.75*big);
  c*=1.-.13*line*scaly; c*=1.+.07*(lift-.4)*scaly;
  h=.5+(lift*.26-line*.30)*scaly+(fine-.5)*mix(.26,.07,head)+(mid-.5)*mix(.20,.05,head);
  // white bands: distance to the edge of each, below zero inside
  float w=(fbm(q*17.+31.)-.5)*.016+(fbm(q*75.)-.5)*.0065, y2=y*y;
  float r1=.735+.075*y2+.024*y2*y2*y2, f1=.800+.075*y2+.010*y2*y2;
  float s1=max(r1-x,x-f1)+w*.8; s1=max(s1,(-.80-y)*.10+w);
  float r2=.478+.008*(1.-y2), f2=.536+.078*exp(-pow((y-.10)/.46,2.));
  float s2=max(r2-x,x-f2)+w;
  float r3=.212-.006*y, f3=.274+.020*(1.-y2);
  float s3=max(r3-x,x-f3)+w*.6;
  float d=min(s1,min(s2,s3));
  // dusky skin, then the black line, then white
  float thick=.0050+.0050*fbm(q*23.+80.)+.0040*smoothstep(.0,.8,y)*step(.5,x)*step(x,.68)+.004*step(x,.33);
  c=mix(c,vec3(.36,.105,.035),.62*smoothstep(.040,.004,d)*(1.-head*.75));
  c=mix(vec3(.055,.030,.028),c,smoothstep(thick*.72,thick*1.25,d));
  vec3 white=mix(vec3(.875,.895,.925),vec3(.965,.958,.950),smoothstep(.25,.75,fbm(q*vec2(26.,60.))));
  white=mix(white,vec3(.93,.80,.73),.28*smoothstep(.45,.8,big)); white*=.95+.07*fine-.05*line*scaly;
  float inside=smoothstep(.0012,-.0012,d);
  c=mix(c,white,inside); h=mix(h,.62+(fine-.5)*.25+(lift-.4)*.12*scaly,inside);
  // gill cover
  float g=x-(.722+.080*y2), on=smoothstep(.45,.15,y)*smoothstep(-.95,-.75,y);
  c*=1.-.45*on*smoothstep(.006,0.,abs(g)); h+=on*(.42*smoothstep(-.004,.004,g)*smoothstep(.05,.0,g)-.30*smoothstep(.005,0.,abs(g)));
  // face: mouth, lips, nostril, pores, eye socket
  float Y=y>0.?y*mix(.115,.02,smoothstep(.89,1.,x)):y*mix(.110,.02,smoothstep(.89,1.,x));
  float m=v-(.512+(1.-x)*1.05), reach=smoothstep(.948,.962,x);
  float lip=exp(-pow(m/.060,2.))*smoothstep(.945,.975,x);
  c=mix(c,vec3(.99,.60,.20),lip*.55); h+=lip*.45;
  float slit=exp(-pow(m/.011,2.))*reach; c=mix(c,vec3(.24,.055,.02),slit*.88); h-=slit*.6;
  float corner=exp(-pow(length(vec2((x-.950)*1.2,m*.42))/.012,2.)); c*=1.-.35*corner; h-=corner*.25;
  float nos=length(vec2(x-.945,(v-.300)*.36)); c*=1.-.80*smoothstep(.0060,.0030,nos); h+=.3*smoothstep(.012,.006,nos)-.6*smoothstep(.006,.003,nos);
  float eye=length(vec2(x-.880,(v-.338)*.40));
  c*=1.-.42*smoothstep(.046,.030,eye); h+=.35*smoothstep(.044,.034,eye);
  c*=1.-.05*head*smoothstep(.55,.80,noise(q*210.));
  // shade where the side fin joins
  c*=1.-.42*exp(-pow(length(vec2(x-.722,(v-.60)*.42))/.038,2.));
  return c;
}
vec4 fin(vec2 uv, int k){
  float a=uv.x, b=uv.y, n=k==1?11.:k==2?16.:k==3?17.:k==4?19.:8.;
  float bend=(fbm(vec2(a*5.,b*2.)+float(k)*9.)-.5)*.55, r=a*n+bend;
  float cell=floor(r), t=abs(fract(r)-.5)*2., t2=abs(fract(r*2.+.5)-.5)*2.;
  float strand=fbm(vec2(r*5.,b*3.2)+float(k)*17.), hair=noise(vec2(a*n*13.,b*2.6));
  float groove=smoothstep(.80,.97,t)*(.55+.45*hash(vec2(cell,float(k))));
  float split=smoothstep(.84,.98,t2)*smoothstep(.34,.60,b);
  vec3 root=k==1?vec3(.66,.21,.04):k==2?vec3(.86,.29,.03):vec3(.93,.375,.03);
  vec3 c=mix(root,vec3(.985,.485,.028),smoothstep(.02,.40,b));
  c=mix(c,vec3(1.,.60,.075),smoothstep(.30,.80,b)*.60);
  c*=.80+.26*strand+.10*hair;
  c=mix(c,vec3(.60,.150,.030),groove*.62*(1.-.55*smoothstep(.45,.85,b)));
  c=mix(c,vec3(.74,.235,.030),split*.42);
  if(k==1) c=mix(c,vec3(1.,.70,.26),smoothstep(.55,.0,t)*smoothstep(.12,.40,b)*.75);
  float e=b+(noise(vec2(r*2.,3.))-.5)*.055+(hair-.5)*.030, alpha=1.;
  float b0=k==1?mix(1.02,.78,smoothstep(.10,.75,a)):k==4?.795:k==5?.60:.735, b1=k==1||k==5?3.:k==4?.900:.855;
  if(k==5) e+=(t-.5)*.045;
  float dark=smoothstep(b0-.022,b0+.012,e);
  c=mix(c,vec3(.085,.040,.034)*(.7+.7*strand),dark);
  c=mix(c,vec3(.50,.17,.05),dark*smoothstep(.93,1.,1.-t)*.35);
  float out_=smoothstep(b1-.012,b1+.018,e);
  c=mix(c,vec3(.86,.91,.97)*(.85+.25*strand),out_);
  alpha=mix(alpha,(.20+.62*hair*strand+.22*smoothstep(.5,.0,t))*(1.-smoothstep(.90,1.,e)),out_);
  if(k==1){ float saw=1.-.13*pow(fract(a*n+.15),1.3)-.02; alpha*=smoothstep(saw+.012,saw-.012,b);
    c=mix(c,vec3(.93,.86,.78),smoothstep(.86,.97,a)*.8); }
  return vec4(c,alpha);
}
void main(){ if(layer==0){ float h; vec3 c=body(uv,h); o=vec4(c,clamp(h,0.,1.)); } else o=fin(uv,layer); }`;

// Places a point of the resting fish on its bent, swimming body.
const PLACE = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 rest; layout(location=1) in vec3 du; layout(location=2) in vec3 dv;
layout(location=3) in vec4 info; layout(location=4) in vec2 ripple;   // info: texture u, v, layer, part
uniform sampler2D spine; uniform float size, beat, row, spread; uniform vec3 cam;
vec3 place(vec3 r, float wave, float part){
  float s=part<0.?-1.:1.; part=abs(part);
  if(part>1.5 && part<3.5){                     // paired fins turn on a hinge, the tip following late
    bool side=part<2.5; vec2 hinge=side?vec2(.722,.094*s):vec2(.700,.030*s);
    float d=length(r.xy-vec2(hinge.x,side?-.075:-.165));
    float f=side?spread+.52*sin(row+(s>0.?0.:2.3)-d*9.):.30+.10*sin(row*.5+s-d*6.);
    vec2 q=r.xz-hinge; q.y*=s; float c=cos(f), n=sin(f);
    q=vec2(q.x*c+q.y*n, -q.x*n+q.y*c); r.x=hinge.x+q.x; r.z=hinge.y+q.y*s;
  }
  r.z+=wave*(sin(beat*1.7+r.x*21.+r.y*17.)+.5*sin(beat*2.9-r.x*34.));
  float g=clamp(r.x*.8+.1,0.,.9999)*127.; int i=int(g); float m=g-float(i);
  vec3 o=mix(texelFetch(spine,ivec2(i,0),0).xyz,texelFetch(spine,ivec2(i+1,0),0).xyz,m);
  vec3 up=mix(texelFetch(spine,ivec2(i,1),0).xyz,texelFetch(spine,ivec2(i+1,1),0).xyz,m);
  vec3 sd=mix(texelFetch(spine,ivec2(i,2),0).xyz,texelFetch(spine,ivec2(i+1,2),0).xyz,m);
  return o+(up*r.y+sd*r.z)*size;
}
vec4 view(vec3 p){ float w=1.-p.z/cam.z; return vec4(p.x/cam.x*2.,p.y/cam.y*2.,-p.z/cam.z*.5*w,w); }`;

const FISH_V = PLACE + `
uniform mat4 light; out vec3 vp, vn; out vec4 vi, vl;
void main(){
  vec3 p=place(rest,ripple.x,info.w), a=place(rest+du*.004,ripple.x,info.w), b=place(rest+dv*.004,ripple.x+ripple.y*.004,info.w);
  vp=p; vn=cross(a-p,b-p); vi=info; vl=light*vec4(p,1.); gl_Position=view(p);
}`;
const DEPTH_V = PLACE + `
uniform mat4 light; void main(){ gl_Position=light*vec4(place(rest,ripple.x,info.w),1.); }`;
const FLAT_V = PLACE + `
uniform float plane; uniform vec2 slant; out float z;
void main(){ vec3 p=place(rest,ripple.x,info.w); z=p.z; p.xy+=slant*(p.z-plane); p.z=plane; gl_Position=view(p); }`;
const FLAT_F = `#version 300 es
precision highp float; in float z; out vec4 o; uniform float plane; void main(){ if(z<plane) discard; o=vec4(1.); }`;
const NONE_F = `#version 300 es
precision mediump float; void main(){}`;

const FISH_F = `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec3 vp, vn; in vec4 vi, vl; out vec4 o;
uniform sampler2D skin; uniform sampler2DArray fins; uniform float size, time; uniform vec3 cam;
#ifdef OPENING
uniform sampler2D words; uniform sampler2DShadow depth; uniform float half_; uniform vec2 slant, frame;   // frame: how far the name is lifted and enlarged
#else
uniform vec3 lamp; uniform float glow, reach, haze, seen;       // the light in the chest, and the water in between
#endif
${NOISE}
#ifdef OPENING
float lit(vec3 N){
  vec3 c=vl.xyz*.5+.5; c.z-=.0035; float s=0.;
  for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) s+=textureLod(depth,c+vec3(vec2(i,j)*2.2/1024.,0.),0.);
  return s/9.;
}
#endif
void main(){
  vec2 dx=dFdx(vi.xy), dy=dFdy(vi.xy); vec3 sx=dFdx(vp), sy=dFdy(vp);
#ifdef OPENING
  if((vp.z<0.)==(half_>0.)) discard;           // draws either the part before the letters or the part behind
#endif
  vec3 N=normalize(vn), V=normalize(vec3(-vp.xy*.35,cam.z-vp.z)); if(dot(N,V)<0.) N=-N;
  float part=abs(vi.w), alpha=1., rough=.46, f0=.030, h, amp; vec3 c; bool isFin=vi.z>.5&&vi.z<5.5;
  float hx, hy;
  if(part>3.5){                                 // eye
    float d=length(vi.xy), an=atan(vi.y,vi.x);
    float st=noise(vec2(an*9.,d*6.))*.6+noise(vec2(an*23.,d*3.))*.4;
    c=mix(vec3(.60,.190,.035),vec3(.93,.43,.07),smoothstep(.56,.80,d)*.8+st*.35);
    c=mix(vec3(.62,.60,.58),c,smoothstep(.535,.575,d)); c=mix(vec3(.006,.007,.012),c,smoothstep(.505,.530,d));
    c=mix(c,vec3(.20,.055,.02),smoothstep(.76,.84,d)*(1.-smoothstep(.86,.92,d))); c=mix(c,vec3(.80,.32,.05),smoothstep(.90,.97,d));
    rough=.10; f0=.05; hx=hy=0.; amp=0.;
  } else if(isFin){
    vec4 t=textureGrad(fins,vec3(vi.xy,vi.z-1.),dx,dy); c=t.rgb; alpha=t.a; if(alpha<.015) discard;
    hx=textureGrad(fins,vec3(vi.xy+dx,vi.z-1.),dx,dy).g-t.g; hy=textureGrad(fins,vec3(vi.xy+dy,vi.z-1.),dx,dy).g-t.g; amp=.0042; rough=.52;
  } else {
    vec4 t=textureGrad(skin,vi.xy,dx,dy); c=t.rgb;
    hx=textureGrad(skin,vi.xy+dx,dx,dy).a-t.a; hy=textureGrad(skin,vi.xy+dy,dx,dy).a-t.a; amp=.0042;
  }
  c=pow(c,vec3(2.2));
  vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1);
  vec3 M=normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2)*amp*size+1e-7*N);
  vec3 L=normalize(vec3(-.40,.80,.62)), H=normalize(L+V);
  float nl=dot(M,L), sh=1., shade=0.;
#ifdef OPENING
  sh=mix(.22,1.,lit(N));
  shade=textureLod(words,(vp.xy+slant*vp.z-vec2(0.,frame.x))/frame.y/cam.xy+.5,0.).r*step(vp.z,0.);   // the letters shade what swims behind them
  sh*=1.-.62*shade;
#endif
  // skin lets a little light through, so its shadow edge is soft and warm
  vec3 wrap=max((nl+vec3(.42,.24,.14))/(1.+vec3(.42,.24,.14)),0.);
  vec3 key=vec3(2.20,2.16,2.10)*sh*(isFin?mix(vec3(abs(nl)),wrap,.35)+.22:wrap);
  float upw=M.y*.5+.5;
  vec3 sky=(mix(vec3(.34,.24,1.05),vec3(.30,.42,.80),upw)+vec3(.26,.24,.22))*(1.-.35*shade)*mix(.75,1.,sh);
  float pale=smoothstep(.40,.72,min(c.r,c.b))*step(part,3.5)*(isFin&&vi.z<1.5?0.:1.);
  vec3 col=c*(key*(isFin?.44:.60)+sky*.55)*(1.-.52*pale);
  if(isFin) col+=c*c*vec3(1.1,.75,.4)*.22*sh*(1.-pale);
  float a2=rough*rough*rough*rough, nh=max(dot(M,H),0.), D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));
  float nv=max(dot(M,V),.04), F=f0+(1.-f0)*pow(1.-max(dot(H,V),0.),5.);
  col+=vec3(1.,.98,.95)*D*F*max(nl,0.)*sh*(part>3.5?.45:1.25)/max(4.*mix(nv,1.,.5),.3);
  vec3 R=reflect(-V,M); float fr=f0+(1.-f0)*pow(1.-nv,5.)*(1.-rough*.55);
  col+=fr*mix(vec3(.30,.16,1.15),vec3(.35,.60,1.10),smoothstep(-.6,.7,R.y))*(part>3.5?.25:1.1);
  if(part>3.5) col+=smoothstep(.945,.975,dot(R,normalize(vec3(-.42,.66,.62))))*vec3(.85,.92,1.);
  // the glow: white bands and fin edges shine blue, with a slow shimmer running down the body
  float along=isFin?.5+.5*sin(vi.x*9.-time*3.):.5+.5*sin(vi.x*13.+time*2.4);
  col+=pale*vec3(.055,.27,.62)*(.40+.50*pow(along,3.))*(isFin?1.25:1.);
#ifdef OPENING
  col=mix(col,vec3(.004,.018,.085),clamp(-vp.z/size*.62,0.,.36));   // water between us and the far side
#else
  vec3 to=lamp-vp; float d=length(to)/reach; to=normalize(to);
  col+=c*vec3(3.4,1.45,.36)*glow*(max(dot(M,to),0.)+(isFin?.35:.06))/(1.+d*d*3.2);
  col=mix(col*.86,vec3(.003,.016,.078),haze); alpha*=seen;
#endif
  o=vec4(col*alpha,alpha);
}`;

/* ---------- The fish at rest ----------
   Length runs from the tail (0) to the snout (1). Measured from a photo of a clownfish seen side on. */
const curve = pts => x => {                    // smooth line through the points
  let i = 0;
  while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
  const P = k => pts[Math.max(0, Math.min(pts.length - 1, k))], [x1, y1] = P(i), [x2, y2] = P(i + 1), dx = x2 - x1;
  const slope = (A, B) => B[0] === A[0] ? 0 : (B[1] - A[1]) / (B[0] - A[0]);
  const m1 = slope(P(i - 1), P(i + 1)) * dx, m2 = slope(P(i), P(i + 2)) * dx, t = Math.max(0, Math.min(1, (x - x1) / dx));
  return (2 * t ** 3 - 3 * t * t + 1) * y1 + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * y2 + (t ** 3 - t * t) * m2;
};
const TOP = curve([[.15, .040], [.21, .070], [.285, .074], [.35, .106], [.425, .152], [.50, .182], [.60, .197], [.71, .198], [.80, .172], [.87, .141], [.925, .112], [.965, .079], [.988, .048], [.997, .024], [1, 0]]);
const LOW = curve([[.15, .042], [.21, .072], [.285, .077], [.35, .105], [.425, .143], [.50, .166], [.60, .175], [.71, .173], [.80, .152], [.87, .128], [.925, .105], [.965, .077], [.988, .048], [.997, .024], [1, 0]]);
const WIDE = curve([[.15, .003], [.21, .017], [.285, .032], [.35, .047], [.425, .066], [.50, .083], [.60, .098], [.71, .107], [.80, .104], [.87, .093], [.925, .077], [.965, .056], [.988, .035], [.997, .018], [1, 0]]);

const build = (detail = 1) => {                // the fish as triangles; far away it needs fewer
  const fine = (a, b) => [Math.round(a * detail), Math.round(b * detail)];
  const verts = { rest: [], du: [], dv: [], info: [], ripple: [] }, ranges = [], index = [];
  const patch = (nu, nv, make) => {              // make(i/nu, j/nv) gives { p, uv, layer, part, wave }
    const base = verts.rest.length / 3, from = index.length, e = 1e-3, mid = [0, 0, 0];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const a = i / nu, b = j / nv, m = make(a, b);
      const s = a > .5 ? -1 : 1, t = b > .5 ? -1 : 1, A = make(a + s * e, b), B = make(a, b + t * e);
      const step = (P, k) => P.p.map((n, c) => (n - m.p[c]) / e * k);
      let du = step(A, s), dv = step(B, t);
      const tame = v => { const l = Math.hypot(...v) || 1; return [v.map(n => n / l), l]; };
      const [d1] = tame(du), [d2, l2] = tame(dv);
      verts.rest.push(...m.p); verts.du.push(...d1); verts.dv.push(...d2);
      verts.info.push(...m.uv, m.layer, m.part);
      verts.ripple.push(m.wave || 0, ((B.wave || 0) - (m.wave || 0)) / e * t / l2);
      m.p.forEach((n, c) => mid[c] += n / ((nu + 1) * (nv + 1)));
      if (i < nu && j < nv) { const k = base + i * (nv + 1) + j; index.push(k, k + nv + 1, k + 1, k + nv + 1, k + nv + 2, k + 1); }
    }
    ranges.push({ from, count: index.length - from, mid });
  };
  patch(...fine(150, 72), (t, f) => {
    const x = .15 + .85 * (1 - (1 - Math.min(t, .9995)) ** 1.9), an = f * 2 * Math.PI, c = Math.cos(an), s = Math.sin(an);
    return { p: [x, c > 0 ? c * TOP(x) : c * LOW(x), Math.sign(s) * Math.abs(s) ** .90 * WIDE(x)], uv: [(x - .15) / .85, 1 - Math.abs(1 - 2 * f)], layer: 0, part: 0 };
  });
  for (const s of [1, -1]) patch(...fine(14, 32), (t, f) => {   // eyes
    const R = .0315, an = f * 2 * Math.PI, cx = .880, cy = .056, X = Math.cos(an) * t, Y = Math.sin(an) * t;
    const z = WIDE(cx) * Math.sqrt(1 - (cy / TOP(cx)) ** 2) - X * R * .34 - Y * R * .30;
    return { p: [cx + X * R, cy + Y * R, s * (z - .0105 + .0215 * Math.sqrt(1 - .97 * t * t))], uv: [X, Y], layer: 6, part: 4 * s };
  });
  const solid = ranges.length, rad = Math.PI / 180;
  // A fin is a fan: each ray starts on the body and runs out at its own angle, to its own length.
  const fan = (layer, part, root, angle, reach, wave, bow = 0) => patch(...fine(44, 18), (a, b) => {
    const [x, y, z = 0] = root(a), f = angle(a) * rad, r = reach(a) * b;
    return { p: [x - r * Math.cos(f), y + r * Math.sin(f), z + bow * b * b], uv: [a, b], layer, part, wave: wave * b * b };
  });
  fan(1, 1, a => [.722 - .222 * a, TOP(.722 - .222 * a) - .014], curve([[0, 62], [.5, 58], [1, 30]]),
    curve([[0, .030], [.14, .088], [.34, .120], [.55, .110], [.78, .074], [1, .036]]), .010);
  fan(2, 1, a => [.468 - .176 * a, TOP(.468 - .176 * a) - .014], curve([[0, 42], [.25, 38], [.5, 28], [.75, 17], [1, 3]]),
    curve([[0, .040], [.12, .098], [.30, .148], [.52, .182], [.76, .176], [.92, .136], [1, .090]]), .017);
  fan(2, 1, a => [.478 - .196 * a, -LOW(.478 - .196 * a) + .014], curve([[0, -50], [.25, -52], [.5, -44], [.75, -32], [1, -18]]),
    curve([[0, .030], [.14, .080], [.32, .122], [.54, .150], [.78, .138], [.93, .100], [1, .062]]), .016);
  fan(3, 1, a => [.212, (a - .5) * .138], a => (a - .5) * 62, a => .216 * (1 - .27 * Math.abs(2 * a - 1) ** 3.2), .015);
  for (const s of [1, -1]) {
    fan(4, 2 * s, a => [.722, -.104 + .060 * a, s * .094], a => -68 + 118 * a, curve([[0, .075], [.12, .125], [.34, .176], [.58, .196], [.80, .182], [.94, .140], [1, .100]]), .006, s * .022);
    fan(5, 3 * s, a => [.712 - .030 * a, -LOW(.70) + .016, s * .030], a => -66 + 40 * a, curve([[0, .085], [.16, .142], [.42, .178], [.68, .172], [.90, .128], [1, .090]]), .006, s * .012);
  }
  return { verts, ranges, index, solid };
};

const unit = v => { const m = Math.hypot(...v) || 1; return v.map(n => n / m); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];


// Bends the fish along its path. at(d) is the point d ahead of its middle; L is its length.
const bend = (at, L, time, beat, power, lean = .22, even = 0) => {
  const spine = new Float32Array(129 * 3 * 4), pts = [], up0 = unit([.03 * Math.sin(time * 1.3), 1, lean]), bob = L * .012 * Math.sin(time * 2.3);
  for (let i = -1; i <= 129; i++) {
    const u = (i / 127 - .1) / .8, d = (u - .55) * L, p = at(d), q = at(d + L * .012);
    const t = unit(q.map((n, k) => n - p[k])), side = unit(cross(t, up0));
    const sway = L * power * (.012 + .012 * Math.max(0, u - .7) / .3 + .078 * Math.max(0, .82 - u) ** 1.7) * Math.sin(beat + u * 4.6);
    pts.push(p.map((n, k) => n + side[k] * sway));
  }
  let zMin = 1e9, zMax = -1e9, flank = null;
  if (even > .001) {                           // in a tight turn on a steep way, the roll is spread along the body so that it never creases
    const raw = Array.from({ length: 129 }, (_, i) => cross(unit(pts[i + 2].map((n, k) => n - pts[i][k])), up0)); flank = raw;
    for (let pass = 0; pass < 2; pass++) { const sum = [[0, 0, 0]]; for (const v of flank) { const s = sum[sum.length - 1]; sum.push([s[0] + v[0], s[1] + v[1], s[2] + v[2]]); } flank = flank.map((_, i) => { const a = Math.max(0, i - 18), b = Math.min(129, i + 19); return sum[b].map((n, k) => (n - sum[a][k]) / (b - a)); }); }
    flank = flank.map((v, i) => v.map((n, k) => raw[i][k] + (n - raw[i][k]) * even));
  }
  for (let i = 0; i <= 128; i++) {
    const A = pts[i], B = pts[i + 2], t = unit(B.map((n, k) => n - A[k])), u = (i / 127 - .1) / .8;
    let side = unit(cross(t, up0)); if (flank) { const f = flank[i], d = dot(f, t); side = unit(f.map((n, k) => n - t[k] * d)); }
    const up = cross(side, t);
    const roll = .10 * Math.sin(beat * .5 + u * 1.5), c = Math.cos(roll), n = Math.sin(roll), P = pts[i + 1];
    spine.set([P[0], P[1] + bob, P[2], 0], i * 4);
    spine.set([...up.map((v, k) => v * c + side[k] * n), 0], (129 + i) * 4);
    spine.set([...side.map((v, k) => v * c - up[k] * n), 0], (258 + i) * 4);
    if (u > -.05 && u < 1.05) { zMin = Math.min(zMin, P[2] - L * .22); zMax = Math.max(zMax, P[2] + L * .22); }
  }
  return { spine, middle: pts[64], zMin, zMax };
};

/* A fish drawn with the given WebGL context. T names the texture slots for its skin, fins and spine. */
const make = (gl, T, { detail = 1, paint = 1024, opening = false } = {}) => {
  const { verts, ranges, index, solid } = build(detail), as = src => opening ? src.replace("#version 300 es", "$&\n#define OPENING") : src;
  const programs = { fish: Water.program(gl, FISH_V, as(FISH_F)), depth: Water.program(gl, DEPTH_V, NONE_F), flat: opening && Water.program(gl, FLAT_V, FLAT_F) };
  const vao = gl.createVertexArray(), sharp = gl.getExtension("EXT_texture_filter_anisotropic"), S = paint, tex = {};
  gl.bindVertexArray(vao);
  [["rest", 3], ["du", 3], ["dv", 3], ["info", 4], ["ripple", 2]].forEach(([k, n], i) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts[k]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);

  const levels = Math.log2(S) + 1, empty = gl.createVertexArray(), fbo = gl.createFramebuffer(), brush = Water.program(gl, QUAD, PAINT);
  tex.skin = Water.texture(gl, T.skin, gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR); gl.texStorage2D(gl.TEXTURE_2D, levels + 1, gl.RGBA8, 2 * S, S);
  tex.fins = Water.texture(gl, T.fins, gl.TEXTURE_2D_ARRAY, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, S, S, 5);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.bindVertexArray(empty);
  for (let k = 0; k < 6; k++) {
    if (k) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex.fins, 0, k - 1); else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.skin, 0);
    gl.viewport(0, 0, k ? S : 2 * S, S); brush({ layer: k }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.deleteFramebuffer(fbo);
  for (const [u, target] of [[T.skin, gl.TEXTURE_2D], [T.fins, gl.TEXTURE_2D_ARRAY]]) {
    gl.activeTexture(gl.TEXTURE0 + u); gl.generateMipmap(target);
    if (sharp) gl.texParameterf(target, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  tex.spine = Water.texture(gl, T.spine, gl.TEXTURE_2D, gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 129, 3);

  const load = data => { gl.activeTexture(gl.TEXTURE0 + T.spine); gl.bindTexture(gl.TEXTURE_2D, tex.spine); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 129, 3, gl.RGBA, gl.FLOAT, data); };
  const whole = () => { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0); };
  const draw = (set, data, L) => {             // the body first, then the fins from back to front
    const depthOf = ({ mid: [x, y, z] }) => { const i = Math.round((x * .8 + .1) * 127) * 4; return data[i + 2] + (data[129 * 4 + i + 2] * y + data[258 * 4 + i + 2] * z * 1.8) * L; };
    programs.fish(set); gl.bindVertexArray(vao);
    for (const { from, count } of [...ranges.slice(0, solid), ...ranges.slice(solid).sort((p, q) => depthOf(p) - depthOf(q))]) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, from * 2);
  };
  return { load, draw, shadow: set => { programs.depth(set); whole(); }, flat: set => { programs.flat(set); whole(); } };
};
return { make, bend, unit, cross, dot };
})();
