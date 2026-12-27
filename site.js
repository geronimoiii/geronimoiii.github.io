{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");

/* ---------- Projects ---------- */
const DRAWINGS = {
  plan: '<path d="M10 10h120v80H86M66 90H10V10M56 10v34M56 60v30M56 60h74M96 10v30M96 60v10"/><path d="M66 90a20 20 0 0 1 20-20v20"/>',
  section: '<path d="M0 88h140M18 88V40L70 14l52 26v48M18 62h52M70 88V40M70 40h52M26 88V62M84 88V66h24v22"/>',
  elevation: '<path d="M0 88h140M14 88V26h112v62M8 26h124v-8H8zM26 88V40h16v48M54 88V40h16v48M82 88V40h32v26H82z"/>',
  axon: '<path d="M70 92 18 64V34l52 28zM70 92l52-28V34L70 62zM18 34 70 8l52 26-52 28zM44 21l52 27M32 72V52l14 8v20M84 84V66l14-7v18"/>',
  frame: '<path d="M20 10h100v80H20zM30 20h80v60H30zM30 68l24-24 18 18 12-12 26 26"/><circle cx="90" cy="36" r="7"/>'
};
const FIELDS = [["#7a1533", "#fff"], ["#a3d153", "#360817"], ["#f5c9d3", "#7a1533"], ["#fff", "#7a1533"], ["#7a1533", "#fff"]];

const picture = (img, n) => {
  if (img?.src) return `<img class="pic" src="${esc(img.src)}" alt="${esc(img.alt || img.caption)}" loading="lazy">`;
  const [bg, fg] = FIELDS[n % FIELDS.length];
  return `<div class="pic blank" style="--bg:${bg};--fg:${fg}"><svg viewBox="0 0 140 100" aria-hidden="true">${DRAWINGS[img?.drawing] || DRAWINGS.frame}</svg><span>Placeholder: ${esc((img?.caption || "image").toLowerCase())}</span></div>`;
};
const meta = p => [p.type, p.place, p.year].filter(Boolean).map(esc).join(", ");

for (const [group, sizes] of [["architecture", ["wide", "mid", ""]], ["other", ["half", "half"]]]) {
  $("#" + group).innerHTML = PROJECTS.filter(p => p.group === group).map((p, i) =>
    `<a class="card ${sizes[i % sizes.length]}" href="#${esc(p.id)}">${picture(p.images[0], PROJECTS.indexOf(p))}<h3>${esc(p.title)}</h3><p>${meta(p)}</p></a>`).join("");
}

const route = () => {
  const id = location.hash.slice(1), i = PROJECTS.findIndex(p => p.id === id), p = PROJECTS[i], view = $("#project");
  const wasOpen = !view.hidden;
  view.hidden = !p;
  $("#site").hidden = !!p;
  document.title = p ? `${p.title}, Geronimo III Pablo` : "Geronimo III Pablo";
  if (!p) {
    if (wasOpen) (id && document.getElementById(id) || $("#top")).scrollIntoView({ behavior: "instant" });
    return;
  }
  const next = PROJECTS[(i + 1) % PROJECTS.length];
  const facts = [["Type", p.type], ["Place", p.place], ["Year", p.year]].filter(f => f[1]);
  view.innerHTML = `<a class="back" href="#work">Back to all work</a><h1 tabindex="-1">${esc(p.title)}</h1>
    <div class="wide">${picture(p.images[0], i)}</div>
    <div class="facts"><dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl><p>${esc(p.text)}</p></div>
    <div class="shots">${p.images.slice(1).map((m, n) => `<figure>${picture(m, i + n + 1)}<figcaption>${esc(m.caption)}</figcaption></figure>`).join("")}</div>
    <a class="next" href="#${esc(next.id)}">Next: ${esc(next.title)}</a>`;
  window.scrollTo({ top: 0, behavior: "instant" });
  view.querySelector("h1").focus({ preventScroll: true });
};
addEventListener("hashchange", route);
route();

/* ---------- Sun study: three columns, lit by the real sun angle at Diliman ----------
   x is east, y is north, z is up. The drawing is an elevation oblique, seen from the south. */
const LAT = 14.65 * Math.PI / 180, LON = 121.07;
const MONTHS = { Mar: [0, -7.5], Jun: [23.44, -1.8], Dec: [-23.44, 2] }; // declination in degrees, equation of time in minutes
let month = "Dec";

const box = (x0, x1, z0, z1) => ({ a: [x0, 0, z0], b: [x1, 24, z1] });
const BOXES = [box(0, 78, 0, 6), box(6, 20, 6, 66), box(32, 46, 6, 66), box(58, 72, 6, 66), box(0, 78, 66, 76)];
const flat = ([x, y, z]) => [18 + x + y * .55, 104 - z - y * .45];
const poly = (pts, fill, extra = "") => `<polygon points="${pts.map(p => flat(p).map(n => n.toFixed(2)).join()).join(" ")}" fill="${fill}" ${extra}/>`;
const corners = (a, b) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]);

const hull = (pts, u, v) => {
  const s = [...pts].sort((p, q) => p[u] - q[u] || p[v] - q[v]);
  const half = list => {
    const h = [];
    for (const p of list) {
      while (h.length > 1) {
        const [o, q] = h.slice(-2);
        if ((q[u] - o[u]) * (p[v] - o[v]) - (q[v] - o[v]) * (p[u] - o[u]) > 0) break;
        h.pop();
      }
      h.push(p);
    }
    return h.slice(0, -1);
  };
  return [...half(s), ...half(s.reverse())];
};

// Shadows that every box throws on the plane where axis k equals c, for boxes on its positive side.
const cast = (k, c, sun, fill, extra) => BOXES.map(({ a, b }) => {
  if (b[k] <= c + 1e-6) return "";
  const lo = [...a]; lo[k] = Math.max(lo[k], c);
  const pts = corners(lo, b).map(p => { const t = (p[k] - c) / sun[k]; return p.map((n, j) => n - sun[j] * t); });
  return poly(hull(pts, (k + 1) % 3, (k + 2) % 3), fill, extra);
}).join("");

const draw = () => {
  const hour = +$("#hour").value, [dec, eot] = MONTHS[month], d = dec * Math.PI / 180;
  const H = (hour + ((LON - 120) * 4 + eot) / 60 - 12) * 15 * Math.PI / 180;
  const sun = [
    -Math.cos(d) * Math.sin(H),
    Math.sin(d) * Math.cos(LAT) - Math.cos(d) * Math.cos(H) * Math.sin(LAT),
    Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(H)
  ];
  const LIT = "#fff", DIM = "#7a1533";
  let clips = "", out = cast(2, 0, sun, "#76a835");
  BOXES.forEach(({ a, b }, i) => {
    const faces = [
      [2, b[2], sun[2], [[a[0], a[1], b[2]], [b[0], a[1], b[2]], [b[0], b[1], b[2]], [a[0], b[1], b[2]]]],
      [0, b[0], sun[0], [[b[0], a[1], a[2]], [b[0], b[1], a[2]], [b[0], b[1], b[2]], [b[0], a[1], b[2]]]],
      [1, a[1], -sun[1], [[a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], a[1], b[2]], [a[0], a[1], b[2]]]]
    ];
    for (const [k, c, facing, pts] of faces) {
      const lit = facing > .001;
      out += poly(pts, lit ? LIT : k === 1 ? "#b04a69" : DIM, 'stroke="#7a1533" stroke-width=".35" stroke-linejoin="round"');
      if (lit && k !== 1) {
        clips += `<clipPath id="c${i}${k}">${poly(pts, "#000")}</clipPath>`;
        out += `<g clip-path="url(#c${i}${k})">${cast(k, c, sun, DIM)}</g>`;
      }
    }
  });
  $("#scene").innerHTML = `<defs>${clips}</defs>${out}`;
  const m = Math.round(hour * 60), h = Math.floor(m / 60);
  const label = `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
  $("#time").textContent = label;
  $("#hour").setAttribute("aria-valuetext", label);
  document.querySelectorAll("[data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === month));
};

let playing = !matchMedia("(prefers-reduced-motion:reduce)").matches;
$("#hour").addEventListener("input", () => { playing = false; draw(); });
document.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => { playing = false; month = b.dataset.m; draw(); }));
if (playing) {
  const start = performance.now();
  const step = now => {
    if (!playing) return;
    const t = Math.min(1, Math.max(0, now - start) / 2200);
    $("#hour").value = 8 + 7.5 * (1 - (1 - t) ** 3);
    draw();
    if (t < 1) requestAnimationFrame(step); else playing = false;
  };
  requestAnimationFrame(step);
}
draw();
}
