/* The dive: one camera and one clownfish for the whole page.
   Scrolling lowers the camera from the name to the chest. Both scenes stay in place on the screen and draw what the camera sees, so the
   water has no edge between them. The same fish lives in both: it circles the name, leaves it when you scroll, swims down ahead of you,
   and circles the chest. Scroll back up and it leads you home. fish.js draws the name and works.js the chest; both take the fish from here. */
const Dive = (() => {
const { unit, dot, bend } = Clownfish;
const wrap = document.querySelector(".dive"), hero = document.querySelector(".hero"), stop = document.querySelector("#works"), still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const LAP = 9.5, DEPTH = 1.5, FEATHER = .45;   // seconds for one loop round the name; screens from the name down to the chest; how softly the waters meet
const scenes = [];
const me = {
  playing: !still, still, p: 0, W: 1, H: 1,    // p: how far down we are, from 0 at the name to 1 at the chest
  down: 0, fall: 0, way: 1, bend: 0, drop: 0, zoom: 1, lift: 0, edge: -FEATHER, FEATHER,
  name: null, chest: null                      // filled in by the two scenes: how the fish moves in each
};

/* ---------- The camera ---------- */
const pinned = () => !wrap.classList.contains("loose");
const range = () => Math.max(1, stop.offsetTop);                                        // how far to scroll from the name to the chest
const reached = () => pinned() ? clamp(-wrap.getBoundingClientRect().top / range(), 0, 1) : 0;
const look = dt => {
  const want = reached(); me.W = hero.offsetWidth; me.H = hero.offsetHeight;
  me.p = still || Math.abs(want - me.p) < .0004 ? want : me.p + (want - me.p) * (1 - Math.exp(-dt * 13));
  const { p, H } = me, m = still ? 0 : DEPTH * (.35 * p + .65 * p ** 1.6);
  if (dt > 0) { me.fall = mix(me.fall, (m * H - me.down) / dt, 1 - Math.exp(-dt * 10)); const way = Math.abs(me.fall) > H * .02 ? Math.sign(me.fall) : me.way; if (way !== me.way) { me.way = way; me.bend = p; } }   // how fast we sink, which way we last went, and where we turned
  me.down = m * H; me.drop = still ? 0 : (DEPTH - m) * H;
  me.zoom = 1 + Math.min(.3, m); me.lift = H / 2 * (1 - me.zoom) + me.down;              // the name grows a little as we pass it
  me.edge = p * (1 + 2 * FEATHER) - FEATHER;
  hero.style.transform = pinned() && m ? `translateY(${-me.down}px) scale(${me.zoom})` : "";
  hero.style.setProperty("--dive", p.toFixed(4)); hero.classList.toggle("under", p > .11);
  wrap.classList.toggle("arrived", p > (wrap.classList.contains("arrived") ? .84 : .90));
};
// From the scene of the name to the screen, and back. Points nearer to us move a little more.
const out = ([x, y, z]) => [x * me.zoom, y * me.zoom + me.lift * (1 - z / (me.name.L * 2.9)), z * me.zoom];
const back = ([x, y, z], D) => [x / me.zoom, (y - me.lift * (1 - z / D)) / me.zoom, z / me.zoom];

/* ---------- The fish ----------
   "name" and "chest" are the loops there. In between it is "free": it plans a route from where it is to the other loop, keeps a little
   ahead of us on it, and its body follows wherever its nose has been. "rush" is the way up and off when the chest has been opened.
   Places on the route are as seen on the screen (x, y) with their depth z, where y stays put in the water while the camera moves. */
const NOSE = .61, ROUND = .74, STEP = .065;     // just past the nose; its tightest curve; a step of the route. All in body lengths
let state = "name", lap = LAP * (still ? .97 : .60), clock = 0, beat = 0, row = 0, power = 1, spread = .7;
let nose, trail, size, cam, pace = 0, route = null, to, turned = 0, yaw = 0, pitch = 0, lean = .22, even = 0, idle = 0, facing = 1;
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), nearer = a => Math.atan2(Math.sin(a), Math.cos(a)), less = (a, b) => a.map((n, i) => n - b[i]);
const onScreen = ([x, y, z]) => { const w = 1 - z / cam; return [x * w, (y + me.down) * w, z]; }, inWater = ([x, y, z], D) => { const w = 1 - z / D; return [x / w, y / w - me.down, z]; };
const round = t => { const { L, perimeter } = me.name; return perimeter * (t / LAP) - L * .10 * Math.cos(t * 1.9); };          // how far round the name it is
const asName = () => { const { L, along } = me.name, s = round(lap); return { at: d => out(along(s + d / me.zoom)), L: L * me.zoom, D: L * 2.9 * me.zoom }; };
const asFree = () => {
  const from = [nose, ...trail].map(onScreen), far = [0];
  for (let i = 1; i < from.length; i++) far.push(far[i - 1] + apart(from[i], from[i - 1]));
  return { L: size, D: cam, at: d => {
    const x = Math.max(0, NOSE * size - d); let i = 1; while (i < far.length - 1 && far[i] < x) i++;
    const t = Math.min(1, (x - far[i - 1]) / (far[i] - far[i - 1] || 1)); return from[i - 1].map((n, k) => mix(n, from[i][k], t));
  } };
};
const now = () => state === "gone" ? null : state === "name" ? me.name && asName() : state === "chest" ? me.chest.pose() : asFree();
// Both loops as a line to arrive on: where a mark is in the water, a step further, how fast it goes there, and letting the fish in by its nose.
const loops = {
  name: {
    ways: [1], turn() {}, marks: n => Array.from({ length: n }, (_, i) => i / n * me.name.perimeter), at: m => inWater(out(me.name.along(m)), me.name.L * 2.9 * me.zoom), step: (m, h) => m + h / me.zoom,
    front: () => 0, size: () => me.name.L * me.zoom, pace: () => me.name.perimeter / LAP * me.zoom, go: dt => { lap += dt; }, nose: () => asName().at(NOSE * me.name.L * me.zoom), D: () => me.name.L * 2.9 * me.zoom,
    enter: m => { const s = m - NOSE * me.name.L; lap = s / me.name.perimeter * LAP; for (let i = 0; i < 12; i++) lap += (s - round(lap)) / me.name.perimeter * LAP; if (lap < 0) lap += LAP; }
  },
  chest: {
    ways: [1, -1], turn: dir => me.chest.turn(dir), marks: n => Array.from({ length: n }, (_, i) => i / n * 2 * Math.PI), at: m => inWater(me.chest.at(m), me.chest.cam()), step: (m, h) => me.chest.step(m, h),
    front: () => me.chest.front() * .5, size: () => me.chest.size(), pace: () => me.chest.pace() * me.chest.size(), go: dt => me.chest.advance(dt), nose: () => me.chest.pose().at(NOSE * me.chest.size()), D: () => me.chest.cam(),
    enter: m => me.chest.enter(me.chest.step(m, -NOSE * me.chest.size()))
  }
};
const grown = y => {                           // it gets smaller as it swims down and away from us
  const a = loops.name.size(), e = smooth((-y / me.H - .12) / 1.15); return [Math.exp(mix(Math.log(a), Math.log(me.chest.size()), e)), mix(a * 2.9, me.chest.cam(), e)];
};
// One way to get there: steering like a fish, sideways in a curve, its back up, and never tighter than it can bend. Gives up once it is worse than the best so far.
const steer = (g, mark, steep, curve, x, toward, best) => {
  const { W, H } = me, { end, then } = mark, { goal, dir, floor, lid, front, behind: back_, half } = g, points = [nose], edge = W * .5;
  let q = nose, y = yaw, p = pitch, turning = 0, S = size, behind = nose[2] + size * .5 * Math.cos(pitch) * Math.sin(yaw) < (goal === "chest" ? 0 : front * .5), i = 0;
  let cost = goal === "name" ? 1.5 * clamp(end[0] / W + .5, 0, 1) : 0;                     // back to the left, where the loop comes past in front of the name
  for (; i < 190 && cost < best; i++) {
    const e = smooth((-q[1] / H - .12) / 1.15); S = Math.exp(mix(g.from, g.small, e)); const h = S * STEP, rx = end[0] - q[0], ry = end[1] - q[1], rz = end[2] - q[2], close = Math.abs(ry) < S * 1.5;
    if (behind && (goal === "chest" ? q[1] + S * .75 < floor : q[1] - S * .75 > lid)) behind = false;                        // out from behind the letters or the chest
    let ax, ay, az;
    if (behind) { ax = clamp(q[0], -W * .2, W * .2); ay = q[1] + dir * S * 3; az = goal === "chest" ? -S * .36 : back_; }
    else if (close) { const d = clamp(Math.hypot(rx, ry, rz) * .62, 0, S * 1.5); ax = end[0] - then[0] * d; ay = end[1] - then[1] * d; az = end[2] - then[2] * d; }
    else { ax = x; ay = mix(q[1] + dir * S * 3, end[1], .2); az = mix(S * .34, end[2], clamp(1 - Math.abs(ry) / H, 0, 1)); }
    ax -= q[0]; ay -= q[1]; az -= q[2]; const flat = Math.hypot(ax, az), most = STEP / curve;
    let side = nearer(Math.atan2(az, ax) - y);
    if (Math.abs(side) > 1.7) side = Math.abs(side) * (Math.abs(turning) > most * .15 ? Math.sign(turning) : Math.abs(Math.cos(y)) > .2 ? Math.sign(Math.cos(y)) * (behind ? -1 : toward) : Math.sign(side));      // right about: towards us or away from us
    const rise = clamp(Math.atan2(ay, Math.max(flat, S * .2)), -steep, steep), want = clamp(side * smooth(flat / (S * .4)) * .28, -most, most) / Math.max(.8, Math.cos(p));
    turning += (want - turning) * .32; y += turning; p += clamp((rise - p) * .20, -most * .8, most * .8);
    const vx = Math.cos(p) * Math.cos(y), vy = Math.sin(p), vz = Math.cos(p) * Math.sin(y); q = [q[0] + vx * h, q[1] + vy * h, q[2] + vz * h]; points.push(q);
    cost += STEP * (.25 + 5 * clamp((Math.abs(q[0]) - edge + S * .12) / (S * .5), 0, 1) + 14 * clamp(q[2] / mix(g.near, g.far, e) - .30, 0, .5));    // out of sight, or too close to us
    if (q[1] > floor && Math.abs(q[2]) < S * .16 && Math.abs(q[0]) < half) cost += 6;                                          // through the letters
    if (q[1] < lid && Math.abs(q[0]) < front * .70 && Math.abs(q[2]) < front * .62) cost += 6;                                 // through the chest
    const ex = end[0] - q[0], ey = end[1] - q[1], ez = end[2] - q[2], miss = Math.hypot(ex, ey, ez) / S;
    if (!behind && close && ex * then[0] + ey * then[1] + ez * then[2] < h && miss < 1.5) return { points, end, cost: cost + 9 * miss * miss + 5 * (1 - vx * then[0] - vy * then[1] - vz * then[2]), miss: [ex, ey, ez] };
  }
  return null;
};
const plan = goal => {
  const loop = loops[goal], c = me.chest, size_ = loop.size(), limit = loop.front(); let best = null, marks = [];
  const g = { goal, dir: goal === "chest" ? -1 : 1, floor: out([0, me.name.bottom, 0])[1] - me.down, lid: c.top() - me.down, front: c.front(), behind: c.behind(), half: Math.min(me.W * .47, me.name.L * 1.3), from: Math.log(loops.name.size()), small: Math.log(c.size()), near: loops.name.D(), far: c.cam() };
  for (const way of loop.ways) { loop.turn(way); for (const mark of loop.marks(16)) { const end = loop.at(mark); if (end[2] > limit) marks.push({ way, mark, end, then: unit(less(loop.at(loop.step(mark, size_ * .05)), end)) }); } }
  for (const m of marks) for (const x of [-.16, .16]) for (const [steep, curve] of [[.75, ROUND], [1.1, ROUND], [1.1, ROUND * .76]]) { for (const toward of [1, -1]) { const r = steer(g, m, steep, curve, x * me.W, toward, best ? best.cost : 1e9); if (r && (!best || r.cost < best.cost)) best = Object.assign(r, { mark: m.mark, way: m.way }); } }
  to = goal; if (!best) return route = null;
  loop.turn(best.way); const { points, miss } = best, n = points.length - 1, far = [0];
  points.forEach((q, i) => { const k = smooth((i / n - .4) / .6); points[i] = q.map((v, j) => v + miss[j] * k); });              // the last bit of the way is pulled onto the loop
  for (let i = 1; i <= n; i++) far.push(far[i - 1] + apart(points[i], points[i - 1]));
  route = Object.assign(best, { far, all: far[n], s: 0, lead: 0, due: 0, on: 0 });
};
const place = s => {
  const { points, far, all, end, mark } = route; let i = 1; while (i < far.length - 1 && far[i] < s) i++;
  const t = clamp((s - far[i - 1]) / (far[i] - far[i - 1] || 1), 0, 1), k = smooth((s / all - .3) / .7), off = less(loops[to].at(mark), end);               // the loop may have moved a little since
  return points[i - 1].map((n, j) => mix(n, points[i][j], t) + off[j] * k);
};
const leave = goal => {                        // from wherever it is, keeping its heading and its bend
  const { at, L, D } = now(), q = d => inWater(at(d), D); if (loops[state]) pace = loops[state].pace();
  size = L; cam = D; nose = q(NOSE * L); trail = []; for (let d = NOSE - .02; d > -1.5; d -= .02) trail.push(q(d * L)); idle = 0;
  const v = unit(less(nose, trail[Math.min(2, trail.length - 1)])); yaw = Math.atan2(v[2], v[0]); pitch = Math.asin(clamp(v[1], -1, 1));
  plan(goal); state = route ? "free" : goal; if (!route) loops[goal].enter(loops[goal].marks(28)[5]);
};
const keep = q => { nose = q; if (apart(nose, trail[0]) > size * .02) { trail.unshift(nose); trail.length = Math.min(trail.length, 400); } };
// Left alone on the way, it straightens out and hangs there, side-on to us, until the page moves on.
const hang = dt => {
  idle = Math.min(1, idle + dt * 1.2); pace *= Math.exp(-dt * 2.5); const pts = [nose, ...trail].map(onScreen), k = 1 - Math.exp(-dt * 3 * smooth(idle)), mid = Math.min(pts.length - 1, 30);
  const dir = unit([facing, .05 + .06 * Math.sin(clock * .8), .26]), flow = unit(less(pts[0], pts[1])), c = pts[mid].map((n, i) => n + flow[i] * pace * dt);
  const ways = pts.slice(1).map((q, i) => { const v = less(pts[i], q), l = Math.hypot(...v) || 1e-6, t = unit(v.map((n, j) => mix(n / l, dir[j], k))); return t.map(n => n * l); });
  const next = []; next[mid] = c; for (let i = mid - 1; i >= 0; i--) next[i] = next[i + 1].map((n, j) => n + ways[i][j]); for (let i = mid + 1; i < pts.length; i++) next[i] = less(next[i - 1], ways[i - 1]);
  [nose, ...trail] = next.map(q => inWater(q, cam));
};
const travel = dt => {
  const loop = loops[to], { H, p } = me, dir = to === "chest" ? -1 : 1, [L, D] = route.on ? [loop.size(), loop.D()] : grown(nose[1]), k = 1 - Math.exp(-dt * 6); size = mix(size, L, k); cam = mix(cam, D, k);
  if (route.on) {                              // it has arrived: its nose goes round already, and the rest of it follows
    loop.go(dt); const was = nose; keep(inWater(loop.nose(), loop.D())); pace = loop.pace(); route.on += apart(was, nose) / size; if (route.on > 2.35) state = to; return;
  }
  // where it should be for us to see it just ahead: sinking, in the lower half of the screen, and rising, in the upper half
  const ahead = H * (dir < 0 ? .22 + .20 * smooth((p - .35) / .5) : .15 + .2 * smooth((.5 - p) / .4)), y = -me.down + dir * ahead; let i = route.at || 0;
  while (i < route.points.length - 1 && (route.points[i][1] - y) * dir < 0) i++; route.at = i;
  const due = (to === "chest" ? p > .93 : p < .03) ? route.all : route.far[i]; route.lead = mix(route.lead, clamp((due - route.due) / dt, 0, 3 * H), 1 - Math.exp(-dt * 7)); route.due = due;
  const rest = route.all - route.s, gap = due - route.s, easy = gap > 0 ? size * .8 : size * .55 * Math.exp(gap / (H * .12));       // while the page rests it idles there
  const want = Math.min(Math.max(easy, gap * 3 + route.lead), H * 3.6, loop.pace() + rest * 2.6); pace += (want - pace) * Math.min(1, dt * (want > pace ? 4.5 : 7));
  const hidden = gap > H * .9 && [nose, trail[Math.min(50, trail.length - 1)]].every(q => Math.abs(onScreen(q)[1]) > H * .5 + size * .5);
  if (hidden) {                     // left far behind by a very quick scroll: it comes into view from that side
    const edge = -me.down - dir * (H * .5 + size * .7); let n = route.far.findIndex((_, i) => (route.points[i][1] - edge) * dir > 0); if (n < 0 || route.far[n] > due) n = i;
    if (route.far[n] > route.s) { route.s = route.far[n]; [size, cam] = grown(route.points[n][1]); nose = place(route.s); trail = []; for (let h = .02; h < 2.1; h += .02) { const b = route.s - h * size, a = place(Math.max(0, b)); if (b < 0) a[1] -= dir * b; trail.push(a); } pace = Math.max(pace, H * 1.1); }
  }
  if (idle && gap < H * .04) return hang(dt);
  if (idle) return leave(to);                  // on we go, from how it hangs there
  if (gap < 0 && pace < size * .34 && rest > size * 1.5) { const h = less(asFree().at(.5 * size), asFree().at(0)); facing = Math.sign(h[0] || 1); return hang(dt); }
  route.s += pace * dt; keep(place(Math.min(route.s, route.all)));
  if (route.s >= route.all) { loop.enter(route.mark); route.on = .001; }
};
const rush = dt => {
  pace = Math.min(me.H * 2.6, pace + dt * (size * 3 + pace * 2)); const most = pace / (size * ROUND) * dt; pitch += clamp(1.2 - pitch, -most, most);
  keep([Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)].map((v, i) => nose[i] + v * pace * dt));
  if (asFree().at(-.6 * size)[1] > me.H * .5 + size * .3) { state = "name"; lap = LAP * me.name.entry; }
};
const swim = dt => {
  clock += dt; const c = me.chest, ready = me.name && c && c.size() > 0 && !still;
  if (c && !me.name && state === "name") { state = "chest"; c.enter(); }                // the name could not be drawn: the fish lives at the chest
  if (still || state === "gone") return;
  if (me.way !== turned && Math.abs(me.p - me.bend) > .03) turned = me.way;             // we have turned round for good
  const burst = .5 + .5 * Math.sin(lap * 1.9); let fast = 0, loose = .72, strong = 1.05;
  if (ready && c.sealed()) {
    if (me.way > 0 && (state === "name" && me.p > .06 || state === "free" && to === "name" && turned > 0)) leave("chest");
    else if (me.way < 0 && (state === "chest" && me.p < .88 || state === "free" && to === "chest" && turned < 0)) leave("name");
  }
  if (state === "name") {
    if (me.playing) lap += dt;
    beat += dt * (me.playing ? 7.4 + 2.09 * Math.sin(lap * 1.9) : 0); strong = .55 + .75 * burst; loose = .80 - .30 * burst;
  } else if (state === "chest") {
    c.advance(dt); fast = c.pace(); loose = c.sealed() ? .72 : .34; strong = c.sealed() ? 1.05 : 1.5;
    if (c.gone()) { state = ready ? "name" : "gone"; if (ready) lap = LAP * me.name.entry; }
  } else {
    if (state === "free" && !c.sealed()) { idle = 0; const v = unit(less(nose, trail[1])); yaw = Math.atan2(v[2], v[0]); pitch = Math.asin(clamp(v[1], -1, 1)); state = "rush"; }
    state === "free" ? travel(dt) : rush(dt); fast = pace / size; strong = 1.1; loose = mix(.72, .36, smooth((fast - 1.5) / 3));
  }
  if (state !== "name") beat += dt * Math.min(30, (me.playing || state !== "chest" ? 4.6 : 0) + 2.25 * fast);
  row += dt * (me.playing || state !== "name" ? 11.5 : 0); power = mix(power, strong, Math.min(1, dt * 5)); spread = mix(spread, loose, Math.min(1, dt * 5));
  const up = state === "free" ? clamp(unit(less(nose, trail[Math.min(8, trail.length - 1)]))[1], 0, .9) / .9 : 0; lean = mix(lean, .22 - .42 * up, Math.min(1, dt * 5)); even = clamp(even + (state === "free" && !route.on ? dt : -dt) * 2.5, 0, 1);   // its back leans to us, and away while it climbs, so that it never rolls over
  if (state === "name") { power = strong; spread = loose; }
};
// The fish as it is right now, bent along its way, in screen coordinates. With reduced motion each scene simply keeps its own.
const shape = pose => {
  if (!pose) return null;
  const { at, L, D } = pose, { spine, middle, zMin, zMax } = bend(at, L, state === "name" ? lap : clock, beat, power, lean, even);
  return { at, L, D, spine, middle, zMin, zMax, beat, row, spread };
};
let drawn = {};
me.fish = scene => {
  const key = still ? scene : "one";
  if (!(key in drawn)) drawn[key] = shape(!still ? now() : scene === "name" ? asName() : me.chest.gone() ? null : me.chest.pose());
  return drawn[key];
};
me.back = back;

/* ---------- One clock for everything ---------- */
let raf = 0, last = 0;
const frame = dt => { look(dt); if (dt > 0) swim(dt); drawn = {}; for (const s of scenes) if (s.visible()) s.frame(dt); };
const tick = t => {
  raf = 0; const gone = t - last; last = t; me.gone = gone; frame(clamp(gone / 1000, 0, .08));
  if (scenes.some(s => s.visible() && s.busy())) raf = requestAnimationFrame(tick);
};
me.wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
me.moving = () => state === "free" || state === "rush" || Math.abs(reached() - me.p) > .0005;
me.add = s => { scenes.push(s); me.wake(); };
me.frame = frame;
me.toggle = () => { me.playing = !me.playing; for (const s of scenes) s.label(); me.wake(); };
me.loosen = () => { wrap.classList.add("loose"); me.wake(); };                            // the works are a plain list: back to an ordinary page
me.state = () => state;
addEventListener("scroll", me.wake, { passive: true }); addEventListener("resize", me.wake);

// The button takes us down at a pace at which the fish can be followed. Any touch, wheel or key takes over.
let ride = 0;
const halt = () => { cancelAnimationFrame(ride); ride = 0; };
me.go = (end = 1, seconds = 3.4) => {
  halt(); const a = scrollY, b = wrap.offsetTop + (end ? range() : 0);
  if (still || !pinned()) return scrollTo({ top: b, behavior: "instant" });
  let t0 = 0; const run = t => { t0 ||= t; const k = clamp((t - t0) / 1000 / seconds, 0, 1); scrollTo({ top: mix(a, b, .5 - .5 * Math.cos(Math.PI * k)), behavior: "instant" }); ride = k < 1 ? requestAnimationFrame(run) : 0; };
  ride = requestAnimationFrame(run);
};
for (const e of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(e, halt, { passive: true });
document.querySelector(".down").addEventListener("click", e => { if (pinned()) { e.preventDefault(); me.go(); } });
return me;
})();
