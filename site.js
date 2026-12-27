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
const FIELDS = [["#1257cf", "#fff"], ["#f5643d", "#071d49"], ["#bfe2f7", "#071d49"], ["#fff", "#1257cf"], ["#071d49", "#fff"]];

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
}
