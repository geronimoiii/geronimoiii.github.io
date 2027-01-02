/* Shared by the opening (fish.js) and the works (works.js): noise, moving sunlight, anemone arms, soft glow, and small WebGL helpers. */
const Water = (() => {
const NOISE = `
float hash(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); }
float noise(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 q){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(q); q=mat2(1.6,1.2,-1.2,1.6)*q+7.3; a*=.5; } return s/.97; }`;

const CAUSTIC = `
// Sunlight bent by the surface: a net of bright lines that drifts and rejoins.
float caustic(vec2 p, float t){
  vec2 q=p+.55*vec2(noise(p*.9+vec2(t*.31,-t*.12)),noise(p*.9+vec2(9.-t*.17,t*.27)));
  float a=abs(noise(q*1.15+vec2(t*.22,t*.10))-noise(q*1.05+vec2(17.-t*.19,t*.13)));
  float b=abs(noise(q*2.1+vec2(5.-t*.26,t*.21))-noise(q*2.3+vec2(t*.18,31.-t*.24)));
  float l=1./(1.+a*26.), m=1./(1.+b*20.);
  return clamp((l*l*.95+m*m*.42)*1.15-.06,0.,1.3);
}`;
const QUAD = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

const BLUR = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D map; uniform vec2 step_;
void main(){ vec4 s=vec4(0.); float t=0.; for(int i=-10;i<11;i++){ float w=exp(-float(i*i)/38.); s+=w*texture(map,uv+step_*float(i)); t+=w; } o=s/t; }`;
const COPY = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D map; void main(){ o=texture(map,uv); }`;

// One anemone arm: a tapering tube with a rounded, glowing tip. It sways, and leans away from the fish.
const ARM_V = `#version 300 es
precision highp float;
layout(location=0) in vec2 ring; layout(location=1) in vec4 root; layout(location=2) in vec4 aim; layout(location=3) in vec4 look;  // root+length, aim+radius, phase hue bendx bendz
uniform vec3 cam; uniform mat4 stage; uniform vec4 trail[10]; uniform float span, time;   // span: how wide the current is, in the units of the roots
out vec3 vp, vn; out vec4 vt;
vec3 arm(float t){
  if(look.y<0.) return root.xyz+aim.xyz*root.w*t;   // the solid body the arms grow from
  float ph=look.x, k=t*t;
  vec3 p=root.xyz+aim.xyz*root.w*t+vec3(look.z,.0,look.w)*root.w*k;
  p.y+=root.w*.10*k*(1.-t);
  p.x+=root.w*k*(.13*sin(time*.9+ph+root.x/span*2.2)+.06*sin(time*2.1+ph*1.7+t*3.));
  p.z+=root.w*k*.09*sin(time*.7+ph*2.3);
  for(int i=0;i<4;i++){ vec3 d=p-trail[i].xyz; float l=length(d)+1e-3; p+=d/l*span*.13*t*exp(-l*l/(span*span*.045)); }
  return p;
}
void main(){
  float t=min(ring.x,1.), cap=max(ring.x-1.,0.)*1.5708, r=aim.w*(1.-.34*t)*(1.+.42*exp(-pow((t-1.)/.10,2.)));
  vec3 p=arm(t), T=normalize(p-arm(t-.04)), A=normalize(cross(T,abs(aim.z)>.55?vec3(.1,1.,0.):vec3(0.,.1,1.))), B=cross(A,T);
  float an=ring.y*6.28319; vec3 side=A*cos(an)+B*sin(an);
  vn=side*cos(cap)+T*sin(cap); vp=p+(side*cos(cap)+T*sin(cap))*r;
  if(look.y<0.) r=aim.w;
  float hot=0.; for(int i=0;i<10;i++){ vec3 d=(p-trail[i].xyz)/span; hot+=trail[i].w*exp(-dot(d,d)/.030); }
  vt=vec4(t+cap*.02,look.y,min(hot,1.4),look.x); vp=(stage*vec4(vp,1.)).xyz; vn=mat3(stage)*vn;
  float w=1.-vp.z/cam.z; gl_Position=vec4(vp.x/cam.x*2.,vp.y/cam.y*2.,-vp.z/cam.z*.5*w,w);
}`;
const ARM_F = `#version 300 es
precision highp float; in vec3 vp, vn; in vec4 vt; out vec4 o; uniform vec3 cam; uniform float size, time, dim;
vec3 hue(vec3 a, vec3 b, vec3 c, vec3 d, float h){ return h<.5?mix(a,b,h*2.):h<1.?mix(b,c,h*2.-1.):mix(c,d,min(h*2.-2.,1.)); }   // blue, violet, pink, clownfish orange
void main(){
  vec3 N=normalize(vn), V=normalize(vec3(-vp.xy*.35,cam.z-vp.z)); float t=vt.x, h=vt.y, nv=max(dot(N,V),0.), rim=pow(1.-nv,2.2);
  bool core=h<0.; h=abs(h); vec3 shaft=hue(vec3(.010,.060,.340),vec3(.052,.018,.300),vec3(.230,.018,.230),vec3(.380,.078,.010),h);
  vec3 tip=hue(vec3(.34,.86,1.75),vec3(.30,.36,2.10),vec3(1.45,.52,1.70),vec3(1.95,.60,.055),h);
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

// Bloom: bright parts are shrunk step by step, then spread back out as a soft halo.
const DOWN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D map; uniform vec2 step_; uniform float first;
void main(){ vec4 s=vec4(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ float w=(i==0?2.:1.)*(j==0?2.:1.);
    vec4 c=texture(map,uv+vec2(i,j)*step_); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c=min(c,6.)*smoothstep(.95,1.5,l); } s+=c*w; }
  o=vec4(s.rgb/16.,1.); }`;
const UP = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D map; uniform vec2 step_; uniform float gain;
void main(){ vec4 s=vec4(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) s+=texture(map,uv+vec2(i,j)*step_)*(i==0?2.:1.)*(j==0?2.:1.); o=vec4(s.rgb/16.*gain,1.); }`;

const EASE = "highp float ease(highp float a, highp float b, highp float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }";
const program = (gl, vs, fs) => {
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
const texture = (gl, unit, target, filter = gl.LINEAR, small = filter) => {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, small); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
};
const armShape = () => {
  const ring = [], idx = [], rings = [0, .12, .25, .38, .5, .62, .73, .83, .91, .96, 1, 1.25, 1.5, 1.75, 2], n = 10;
  rings.forEach((t, i) => { for (let j = 0; j <= n; j++) { ring.push(t, j / n); if (i < rings.length - 1 && j < n) { const k = i * (n + 1) + j; idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } } });
  return { ring: new Float32Array(ring), idx: new Uint16Array(idx) };
};
/* Keeps a scene smooth on slower devices by drawing it with fewer pixels. Some phones hold every page at 30 frames a second, to save
   power for instance. Fewer pixels can't help there, so if a step down brings no gain it is taken back. scale is the size to draw at. */
const pacer = (least = .5) => {
  let times = [], spent = 0, before = 0, from = 1, settled = false;
  const me = {
    scale: 1,
    rest: () => { times = []; spent = 0; },
    frame: gone => {                           // true when the size to draw at has changed
      if (settled) return false;
      times.push(gone); spent += gone;
      if (times.length < 50 && (times.length < 7 || spent < 1800)) return false;     // about a second, or a few frames where each takes long
      const now = times.sort((a, b) => a - b)[times.length >> 1]; me.rest();        // the middle one, so a single hiccup doesn't count
      if (before && now > before * .88) { me.scale = from; settled = true; return true; }
      if (now < 27 || me.scale <= least) { before = 0; return false; }
      before = now; from = me.scale; me.scale = Math.max(least, me.scale * .7); return true;
    }
  };
  return me;
};
return { pacer, NOISE, CAUSTIC, QUAD, BLUR, COPY, ARM_V, ARM_F, DOWN, UP, program, texture, armShape };
})();
