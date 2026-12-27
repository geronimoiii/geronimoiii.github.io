/* The clownfish in the opening. Its shape, skin and movement are all made here, in WebGL.
   It swims one loop in front of the name, turns beyond the last letter, and comes back behind it.
   Around it is dark water with glowing anemones and plankton, which light up where the fish passes. */
{
const hero = document.querySelector(".hero"), poster = document.querySelector(".poster"), canvas = document.querySelector("#sea");
const button = document.querySelector("#pause");
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const LAP = 9.5;                               // seconds for one loop

/* ---------- Shaders ---------- */
const NOISE = `
float hash(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); }
float noise(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 q){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(q); q=mat2(1.6,1.2,-1.2,1.6)*q+7.3; a*=.5; } return s/.97; }`;

const QUAD = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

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
vec4 view(vec3 p){ float w=1.-p.z/cam.z; return vec4(p.x/cam.x*2.,p.y/cam.y*2.,-p.z/cam.z*w,w); }`;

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
uniform sampler2D skin, words; uniform sampler2DArray fins; uniform sampler2DShadow depth;
uniform float size, half_, time; uniform vec3 cam; uniform vec2 slant;
${NOISE}
float lit(vec3 N){
  vec3 c=vl.xyz*.5+.5; c.z-=.0035; float s=0.;
  for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) s+=textureLod(depth,c+vec3(vec2(i,j)*2.2/1024.,0.),0.);
  return s/9.;
}
void main(){
  vec2 dx=dFdx(vi.xy), dy=dFdy(vi.xy); vec3 sx=dFdx(vp), sy=dFdy(vp);
  if((vp.z<0.)==(half_>0.)) discard;           // draws either the part before the letters or the part behind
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
  float nl=dot(M,L), sh=mix(.22,1.,lit(N));
  float shade=textureLod(words,(vp.xy+slant*vp.z)/cam.xy+.5,0.).r*step(vp.z,0.);   // the letters shade what swims behind them
  sh*=1.-.62*shade;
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
  col=mix(col,vec3(.004,.018,.085),clamp(-vp.z/size*.62,0.,.36));   // water between us and the far side
  o=vec4(col*alpha,alpha);
}`;

const BLUR = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D map; uniform vec2 step_;
void main(){ vec4 s=vec4(0.); float t=0.; for(int i=-10;i<11;i++){ float w=exp(-float(i*i)/38.); s+=w*texture(map,uv+step_*float(i)); t+=w; } o=s/t; }`;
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
const COPY = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D map; void main(){ o=texture(map,uv); }`;
const LETTERS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D text, fishNear;
void main(){ float a=texture(text,uv).r, f=texture(fishNear,uv).r; if(a<.02) discard;
  vec3 c=mix(vec3(.70,.80,1.),vec3(.96,.98,1.),smoothstep(.25,.62,uv.y)); c=mix(c,vec3(.030,.050,.170),f*.80); o=vec4(c*a,a); }`;

// One anemone arm: a tapering tube with a rounded, glowing tip. It sways, and leans away from the fish.
const ARM_V = `#version 300 es
precision highp float;
layout(location=0) in vec2 ring; layout(location=1) in vec4 root; layout(location=2) in vec4 aim; layout(location=3) in vec4 look;  // root+length, aim+radius, phase hue bendx bendz
uniform vec3 cam; uniform vec4 trail[10]; uniform float size, time;
out vec3 vp, vn; out vec4 vt;
vec3 arm(float t){
  if(look.y<0.) return root.xyz+aim.xyz*root.w*t;   // the solid body the arms grow from
  float ph=look.x, k=t*t;
  vec3 p=root.xyz+aim.xyz*root.w*t+vec3(look.z,.0,look.w)*root.w*k;
  p.y+=root.w*.10*k*(1.-t);
  p.x+=root.w*k*(.13*sin(time*.9+ph+root.x/size*2.2)+.06*sin(time*2.1+ph*1.7+t*3.));
  p.z+=root.w*k*.09*sin(time*.7+ph*2.3);
  for(int i=0;i<4;i++){ vec3 d=p-trail[i].xyz; float l=length(d)+1e-3; p+=d/l*size*.13*t*exp(-l*l/(size*size*.045)); }
  return p;
}
void main(){
  float t=min(ring.x,1.), cap=max(ring.x-1.,0.)*1.5708, r=aim.w*(1.-.34*t)*(1.+.42*exp(-pow((t-1.)/.10,2.)));
  vec3 p=arm(t), T=normalize(p-arm(t-.04)), A=normalize(cross(T,abs(aim.z)>.55?vec3(.1,1.,0.):vec3(0.,.1,1.))), B=cross(A,T);
  float an=ring.y*6.28319; vec3 side=A*cos(an)+B*sin(an);
  vn=side*cos(cap)+T*sin(cap); vp=p+(side*cos(cap)+T*sin(cap))*r;
  if(look.y<0.) r=aim.w;
  float hot=0.; for(int i=0;i<10;i++){ vec3 d=(p-trail[i].xyz)/size; hot+=trail[i].w*exp(-dot(d,d)/.030); }
  vt=vec4(t+cap*.02,look.y,min(hot,1.4),look.x);
  float w=1.-vp.z/cam.z; gl_Position=vec4(vp.x/cam.x*2.,vp.y/cam.y*2.,-vp.z/cam.z*w,w);
}`;
const ARM_F = `#version 300 es
precision highp float; in vec3 vp, vn; in vec4 vt; out vec4 o; uniform vec3 cam; uniform float size, time, dim;
vec3 hue(vec3 a, vec3 b, vec3 c, float h){ return h<.5?mix(a,b,h*2.):mix(b,c,h*2.-1.); }
void main(){
  vec3 N=normalize(vn), V=normalize(vec3(-vp.xy*.35,cam.z-vp.z)); float t=vt.x, h=vt.y, nv=max(dot(N,V),0.), rim=pow(1.-nv,2.2);
  bool core=h<0.; h=abs(h); vec3 shaft=hue(vec3(.010,.060,.340),vec3(.052,.018,.300),vec3(.230,.018,.230),h);
  vec3 tip=hue(vec3(.34,.86,1.75),vec3(.30,.36,2.10),vec3(1.45,.52,1.70),h);
  float up=N.y*.5+.5, e=pow(smoothstep(.50,1.,t),2.2);
  vec3 c=shaft*(.22+.95*up*up)*mix(.10,1.,smoothstep(.0,.75,t));
  c+=shaft*rim*1.5*smoothstep(.1,.8,t);
  float pulse=pow(.5+.5*sin(t*4.2-time*1.25+vt.w),10.);
  float glow=.55+.30*sin(time*.8+vt.w*1.7)+1.35*vt.z;
  c+=tip*e*glow*(.55+.45*nv)+tip*pulse*(.045+.40*vt.z)*smoothstep(.1,.6,t);
  if(core) c=shaft*(.03+.10*up*up);
  c+=vec3(.9,.97,1.)*pow(max(dot(N,normalize(vec3(-.40,.80,.62)+V)),0.),40.)*.10*t*(core?0.:1.);
  c=mix(c,vec3(.006,.020,.110),clamp(-vp.z/size*.40-.04,0.,.80));
  o=vec4(c*dim,1.);
}`;
const DUST_V = `#version 300 es
precision highp float; layout(location=0) in vec4 seed;
uniform vec3 cam; uniform vec4 trail[10]; uniform float size, time, px; out float hot; out float far;
void main(){
  vec3 p=vec3((fract(seed.x+time*.006*(seed.w-.3))-.5)*cam.x*1.25,(fract(seed.y+time*.010*(.4+seed.w))-.5)*cam.y*1.2,(seed.z-1.03)*size*1.1);
  p.xy+=size*.03*vec2(sin(time*.7+seed.w*40.),cos(time*.55+seed.x*50.));
  hot=0.; for(int i=0;i<10;i++){ vec3 d=(p-trail[i].xyz)/size; hot+=trail[i].w*exp(-dot(d*vec3(1.,1.,.55),d)/.040); }
  hot=min(hot,1.3); float w=1.-p.z/cam.z; far=smoothstep(.72,1.,seed.z);
  gl_Position=vec4(p.x/cam.x*2.,p.y/cam.y*2.,-p.z/cam.z*w,w);
  gl_PointSize=px*(size/540.)*(3.2+5.*seed.w*seed.w+far*9.+hot*5.)/w;
}`;
const DUST_F = `#version 300 es
precision mediump float; in float hot; in float far; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;
  float core=mix(exp(-d*d*7.),smoothstep(1.,.75,d)*.10,far);
  o=vec4(mix(vec3(.05,.24,.62),vec3(.25,1.15,1.70),min(hot,1.))*core*(.55+1.9*hot),0.); }`;

// Bloom: bright parts are shrunk step by step, then spread back out as a soft halo.
const DOWN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D map; uniform vec2 step_; uniform float first;
void main(){ vec4 s=vec4(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ float w=(i==0?2.:1.)*(j==0?2.:1.);
    vec4 c=texture(map,uv+vec2(i,j)*step_); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c=min(c,6.)*smoothstep(.95,1.5,l); } s+=c*w; }
  o=vec4(s.rgb/16.,1.); }`;
const UP = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D map; uniform vec2 step_; uniform float gain;
void main(){ vec4 s=vec4(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) s+=texture(map,uv+vec2(i,j)*step_)*(i==0?2.:1.)*(j==0?2.:1.); o=vec4(s.rgb/16.*gain,1.); }`;
const FINISH = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D scene, fore, bloom;
${NOISE}
void main(){
  vec4 f=texture(fore,uv); vec3 c=texture(scene,uv).rgb*(1.-f.a)+f.rgb+texture(bloom,uv).rgb;
  c*=1.-.34*smoothstep(.45,1.05,length((uv-.5)*vec2(1.5,1.25)));
  c=c/(1.+max(c-.70,0.)*.62); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  o=vec4(c+(hash(gl_FragCoord.xy)-.5)/160.,1.);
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
patch(150, 72, (t, f) => {
  const x = .15 + .85 * (1 - (1 - Math.min(t, .9995)) ** 1.9), an = f * 2 * Math.PI, c = Math.cos(an), s = Math.sin(an);
  return { p: [x, c > 0 ? c * TOP(x) : c * LOW(x), Math.sign(s) * Math.abs(s) ** .90 * WIDE(x)], uv: [(x - .15) / .85, 1 - Math.abs(1 - 2 * f)], layer: 0, part: 0 };
});
for (const s of [1, -1]) patch(14, 32, (t, f) => {   // eyes
  const R = .0315, an = f * 2 * Math.PI, cx = .880, cy = .056, X = Math.cos(an) * t, Y = Math.sin(an) * t;
  const z = WIDE(cx) * Math.sqrt(1 - (cy / TOP(cx)) ** 2) - X * R * .34 - Y * R * .30;
  return { p: [cx + X * R, cy + Y * R, s * (z - .0105 + .0215 * Math.sqrt(1 - .97 * t * t))], uv: [X, Y], layer: 6, part: 4 * s };
});
const solid = ranges.length, rad = Math.PI / 180;
// A fin is a fan: each ray starts on the body and runs out at its own angle, to its own length.
const fan = (layer, part, root, angle, reach, wave, bow = 0) => patch(44, 18, (a, b) => {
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

/* ---------- Drawing set-up ---------- */
const EASE = "highp float ease(highp float a, highp float b, highp float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }";
const program = (vs, fs) => {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src.replaceAll("smoothstep(", "ease(").replace("#version 300 es", "$&\n" + EASE)); gl.compileShader(s);   // the built-in is undefined when a > b
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace("[0]", "")] = [gl.getUniformLocation(p, u.name), u.type]; }
  return set => {                              // use the program and hand it its values
    gl.useProgram(p);
    for (const k in set) {
      if (!at[k]) continue;
      const [loc, type] = at[k], v = set[k];
      if (type === gl.FLOAT) gl.uniform1f(loc, v);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(loc, v);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(loc, v);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(loc, v);
      else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(loc, false, v);
      else gl.uniform1i(loc, v);
    }
  };
};
const texture = (unit, target, filter = gl.LINEAR, small = filter) => {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, small); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
};
const T = { skin: 0, fins: 1, spine: 2, depth: 3, text: 4, words: 5, near: 6, spare: 7, back: 8, fore: 9, mist: 10, scene: 11, b0: 12, b1: 13, b2: 14, b3: 15 }, DEPTH = 1024;
let use, vao, empty, tex = {}, fbo, depthFbo, smallFbo, smallDepth, sceneFbo, sceneColor, sceneDepth, resolveFbo, HDR, samples;
const triangle = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const into = (t, w, h, layer) => {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  if (layer === undefined) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  else gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, layer);
  gl.viewport(0, 0, w, h);
};
const setup = () => {
  use = { paint: program(QUAD, PAINT), fish: program(FISH_V, FISH_F), depth: program(DEPTH_V, NONE_F), flat: program(FLAT_V, FLAT_F), blur: program(QUAD, BLUR), sea: program(QUAD, SEA), copy: program(QUAD, COPY), letters: program(QUAD, LETTERS),
    arm: program(ARM_V, ARM_F), dust: program(DUST_V, DUST_F), down: program(QUAD, DOWN), up: program(QUAD, UP), finish: program(QUAD, FINISH) };
  HDR = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float") ? gl.RGBA16F : gl.RGBA8;
  samples = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, HDR, gl.SAMPLES) || [])[0] || 0);
  empty = gl.createVertexArray(); vao = gl.createVertexArray(); fbo = gl.createFramebuffer(); depthFbo = gl.createFramebuffer();
  smallFbo = gl.createFramebuffer(); sceneFbo = gl.createFramebuffer(); resolveFbo = gl.createFramebuffer();
  gl.bindVertexArray(vao);
  [["rest", 3], ["du", 3], ["dv", 3], ["info", 4], ["ripple", 2]].forEach(([k, n], i) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts[k]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);

  const sharp = gl.getExtension("EXT_texture_filter_anisotropic"), S = 1024;
  tex.skin = texture(T.skin, gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR);
  gl.texStorage2D(gl.TEXTURE_2D, 12, gl.RGBA8, 2 * S, S);
  tex.fins = texture(T.fins, gl.TEXTURE_2D_ARRAY, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, S, S, 5);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  for (let k = 0; k < 6; k++) { k ? into(tex.fins, S, S, k - 1) : into(tex.skin, 2 * S, S); use.paint({ layer: k }); triangle(); }
  for (const [u, target] of [[T.skin, gl.TEXTURE_2D], [T.fins, gl.TEXTURE_2D_ARRAY]]) {
    gl.activeTexture(gl.TEXTURE0 + u); gl.generateMipmap(target);
    if (sharp) gl.texParameterf(target, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  tex.spine = texture(T.spine, gl.TEXTURE_2D, gl.NEAREST);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 129, 3);
  tex.depth = texture(T.depth, gl.TEXTURE_2D);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, DEPTH, DEPTH);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, depthFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex.depth, 0);
  gl.drawBuffers([gl.NONE]);
};

/* ---------- Size, letters and path ---------- */
let W, H, dpr, L, path, perimeter, small, midY, quality = 1, levels, reef;
const layout = () => {
  const r = hero.getBoundingClientRect();
  W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2) * quality;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  small = [Math.ceil(W / 3), Math.ceil(H / 3)];

  const ink = document.createElement("canvas"), c = ink.getContext("2d");
  ink.width = canvas.width; ink.height = canvas.height;
  c.fillStyle = "#000"; c.fillRect(0, 0, ink.width, ink.height);
  c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  const css = getComputedStyle(poster), font = parseFloat(css.fontSize);
  c.font = `${css.fontWeight} ${font}px ${css.fontFamily}`; c.fillStyle = "#fff";
  let top = 1e9, bottom = 0, left = 1e9, right = 0;
  for (const s of poster.querySelectorAll("span")) {
    const range = document.createRange();
    range.selectNodeContents(s);
    const b = range.getBoundingClientRect(), m = c.measureText(s.textContent);
    const asc = m.fontBoundingBoxAscent ?? font * .95, desc = m.fontBoundingBoxDescent ?? font * .25;
    const base = b.top - r.top + (b.height + asc - desc) / 2;
    c.fillText(s.textContent, b.left - r.left, base);
    top = Math.min(top, base - font * .7); bottom = Math.max(bottom, base);
    left = Math.min(left, b.left - r.left); right = Math.max(right, b.right - r.left);
  }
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
};
const blur = (from, to, radius, via = "spare") => {   // soft copy, made at a third of the size
  use.blur({ map: T[from], step_: [radius / 4.4 / W, 0] }); into(tex[via], ...small); triangle();
  use.blur({ map: T[via], step_: [0, radius / 4.4 / H] }); into(tex[to], ...small); triangle();
};

/* ---------- The anemones ----------
   Each is a dome of arms that point outward. They grow along the bottom edge and up both sides. */
const armShape = () => {
  const ring = [], idx = [], rings = [0, .12, .25, .38, .5, .62, .73, .83, .91, .96, 1, 1.25, 1.5, 1.75, 2], n = 10;
  rings.forEach((t, i) => { for (let j = 0; j <= n; j++) { ring.push(t, j / n); if (i < rings.length - 1 && j < n) { const k = i * (n + 1) + j; idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } } });
  return { ring: new Float32Array(ring), idx: new Uint16Array(idx) };
};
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
      groups[g].push(...p, l, ...d, thick * (.80 + .45 * rnd()), rnd() * 6.28, Math.min(1, Math.max(0, hue + (rnd() - .5) * .30)), (rnd() - .5) * .5, (rnd() - .5) * .3);
    }
  };
  dome("mid", -hw * 1.02, -hh - L * .06, -L * .06, L * .40 * k, L * .36, 170, L * .0165, .06);
  dome("mid", hw * 1.04, -hh - L * .04, -L * .04, L * .44 * k, L * .37, 185, L * .0165, .72);
  dome("mid", -hw * .50, -hh - L * .25, L * .02, L * .27, L * .25, 115, L * .0140, .30);
  dome("mid", hw * .42, -hh - L * .27, -L * .02, L * .30, L * .25, 120, L * .0140, .95);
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
const unit = v => { const m = Math.hypot(...v) || 1; return v.map(n => n / m); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* ---------- One frame ---------- */
const spineData = new Float32Array(129 * 3 * 4);
const draw = time => {
  // Clownfish swim in bursts: a few strong beats, then a short glide.
  const burst = .5 + .5 * Math.sin(time * 1.9), s = perimeter * (time / LAP) - L * .10 * Math.cos(time * 1.9);
  const beat = time * 7.4 - 1.1 * Math.cos(time * 1.9), power = .55 + .75 * burst;
  const pts = [], up0 = unit([.03 * Math.sin(time * 1.3), 1, .22]);
  for (let i = -1; i <= 129; i++) {
    const u = (i / 127 - .1) / .8, d = s + (u - .55) * L, p = along(d), q = along(d + L * .012);
    const t = unit(q.map((n, k) => n - p[k])), side = unit(cross(t, up0));
    const sway = L * power * (.012 + .012 * Math.max(0, u - .7) / .3 + .078 * Math.max(0, .82 - u) ** 1.7) * Math.sin(beat + u * 4.6);
    pts.push(p.map((n, k) => n + side[k] * sway));
  }
  const bob = L * .012 * Math.sin(time * 2.3);
  let zMin = 1e9, zMax = -1e9;
  for (let i = 0; i <= 128; i++) {
    const A = pts[i], B = pts[i + 2], t = unit(B.map((n, k) => n - A[k])), u = (i / 127 - .1) / .8;
    let side = unit(cross(t, up0)), up = cross(side, t);
    const roll = .10 * Math.sin(beat * .5 + u * 1.5), c = Math.cos(roll), n = Math.sin(roll), P = pts[i + 1];
    spineData.set([P[0], P[1] + bob, P[2], 0], i * 4);
    spineData.set([...up.map((v, k) => v * c + side[k] * n), 0], (129 + i) * 4);
    spineData.set([...side.map((v, k) => v * c - up[k] * n), 0], (258 + i) * 4);
    if (u > -.05 && u < 1.05) { zMin = Math.min(zMin, P[2] - L * .22); zMax = Math.max(zMax, P[2] + L * .22); }
  }
  gl.activeTexture(gl.TEXTURE0 + T.spine); gl.bindTexture(gl.TEXTURE_2D, tex.spine);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 129, 3, gl.RGBA, gl.FLOAT, spineData);

  // light seen as a camera, for the shadows the fish throws on itself
  const l = unit([-.40, .80, .62]), lx = unit(cross([0, 0, 1], l)), ly = cross(l, lx), mid = pts[64], R = L * .72;
  const light = [lx[0] / R, ly[0] / R, -l[0] / R, 0, lx[1] / R, ly[1] / R, -l[1] / R, 0, lx[2] / R, ly[2] / R, -l[2] / R, 0, -dot(lx, mid) / R, -dot(ly, mid) / R, dot(l, mid) / R, 1];
  const slant = [.17, -.34], trail = [];
  for (const u of [.92, .62, .32, .02]) { const i = Math.round((u * .8 + .1) * 127) * 4; trail.push(spineData[i], spineData[i + 1], spineData[i + 2], 1); }
  for (let k = 0; k < 6; k++) trail.push(...along(s - L * (.75 + k * .27)), .85 * .72 ** k);
  const set = {
    spine: T.spine, skin: T.skin, fins: T.fins, depth: T.depth, words: T.words, text: T.text, fishNear: T.near, scene: T.scene, fore: T.fore, bloom: T.b0,
    size: L, beat, row: time * 11.5, spread: .80 - .30 * burst, cam: [W, H, L * 2.9], light, slant, time, trail, px: dpr, dim: 1
  };
  const all = () => { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0); };

  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, depthFbo); gl.viewport(0, 0, DEPTH, DEPTH); gl.clear(gl.DEPTH_BUFFER_BIT);
  use.depth(set); all();
  gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  into(tex.near, ...small); gl.clear(gl.COLOR_BUFFER_BIT);
  use.flat({ ...set, plane: 0 }); all();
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
  const depthOf = ({ mid: [x, y, z] }) => { const i = Math.round((x * .8 + .1) * 127) * 4; return spineData[i + 2] + (spineData[129 * 4 + i + 2] * y + spineData[258 * 4 + i + 2] * z * 1.8) * L; };
  const order = [...ranges.slice(0, solid), ...ranges.slice(solid).sort((p, q) => depthOf(p) - depthOf(q))];
  const fish = half_ => {
    gl.enable(gl.DEPTH_TEST); use.fish({ ...set, half_ }); gl.bindVertexArray(vao);
    for (const { from, count } of order) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, from * 2);
    gl.disable(gl.DEPTH_TEST);
  };
  arms("back"); gl.enable(gl.BLEND);
  if (zMin < 0) fish(-1);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); use.letters(set); triangle(); gl.depthFunc(gl.LESS); gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND); arms("front"); gl.enable(gl.BLEND);
  if (zMax > 0) fish(1);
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

/* ---------- Swimming ---------- */
let time = LAP * (still ? .97 : .60), last = 0, playing = !still, visible = true, raf = 0, slow = 16, frames = 0;
const tick = now => {
  raf = 0;
  if (!playing || !visible) return;
  const gone = now - last; last = now;
  time += Math.min(.05, Math.max(0, gone) / 1000);
  slow = slow * .97 + Math.min(gone, 120) * .03;   // on a slower computer, draw with fewer pixels
  if (++frames > 40 && slow > 27 && quality > .5) { quality *= .8; frames = 0; slow = 16; layout(); }
  draw(time);
  raf = requestAnimationFrame(tick);
};
const wake = () => { if (!raf && playing && visible) { last = performance.now(); raf = requestAnimationFrame(tick); } };
const label = () => { button.textContent = playing ? "Pause" : "Play"; button.setAttribute("aria-label", playing ? "Pause the fish" : "Let the fish swim"); };

const start = async () => {
  try { await document.fonts.load('700 100px "Familjen Grotesk"', "GERONIMO"); } catch {}
  setup(); layout(); draw(time);
  poster.classList.add("drawn");
  button.hidden = false; label();
  button.addEventListener("click", () => { playing = !playing; label(); wake(); });
  new ResizeObserver(() => { if (hero.offsetWidth) { layout(); draw(time); } }).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(hero);
  canvas.addEventListener("webglcontextlost", () => { playing = false; canvas.hidden = true; button.hidden = true; poster.classList.remove("drawn"); });
  wake();
};
// Without WebGL the name simply stays as plain text.
if (gl) start().catch(e => { console.error("The fish could not be drawn:", e); canvas.hidden = true; });
}
