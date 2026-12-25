const root = document.documentElement;
const toggle = document.getElementById("theme");
const label = () => { toggle.textContent = root.dataset.theme === "dark" ? "Light" : "Dark"; toggle.setAttribute("aria-label", `Switch to ${toggle.textContent.toLowerCase()} theme`); };
toggle.hidden = false;
label();
toggle.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("theme", root.dataset.theme);
  label();
});

const box = document.getElementById("growth");
const readout = document.getElementById("readout");
const unseal = document.getElementById("unseal");
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function draw({ frozen, points }) {
  const cut = points.findIndex(([date]) => date > frozen);
  const time = points.map(([date]) => Date.parse(date));
  let open = false, at = null, scale;

  const last = () => (open ? points.length : cut) - 1;

  function render(animate) {
    const width = box.clientWidth, height = width < 560 ? 240 : 320;
    const left = 34, right = 58, top = 14, bottom = 30;
    const low = Math.log(0.92), high = Math.log(5.8);
    const x = (t) => left + ((width - left - right) * (t - time[0])) / (time.at(-1) - time[0]);
    const y = (v) => top + ((height - top - bottom) * (high - Math.log(v))) / (high - low);
    scale = { x, y, top, bottom: height - bottom };
    const path = (from, to) => "M" + points.slice(from, to).map(([, v], i) => `${x(time[from + i]).toFixed(1)} ${y(v).toFixed(1)}`).join("L");
    const years = [2021, 2022, 2023, 2024, 2025, 2026].filter((year) => width > 560 || year % 2);
    const edge = x(time[cut - 1]);
    const end = points[last()];
    box.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
      ${[1, 2, 4].map((v) => `<path class="grid" d="M${left} ${y(v)}H${width - right}"/><text x="0" y="${y(v) + 5}">$${v}</text>`).join("")}
      ${years.map((year) => `<text x="${x(Date.UTC(year, 0, 1))}" y="${height - 6}" text-anchor="middle">${year}</text>`).join("")}
      <path class="line-known" d="${path(0, cut)}" fill="none" stroke-width="2.25" stroke-linejoin="round"/>
      ${open
        ? `<path class="line-sealed${animate ? " drawing" : ""}" d="${path(cut - 1, points.length)}" pathLength="1" stroke-dasharray="1" fill="none" stroke-width="2.5" stroke-linejoin="round"/>`
        : `<rect class="cover" x="${edge}" y="${top}" width="${width - right - edge}" height="${height - top - bottom}"/>`}
      <text class="end" x="${(open ? width - right : edge) + 8}" y="${y(end[1]) + 5}">$${end[1].toFixed(2)}</text>
      <g class="hover" visibility="hidden"><path class="cursor"/><circle class="point" r="4.5"/></g>
    </svg>`;
    move(at === null ? null : Math.min(at, last()));
  }

  function move(index) {
    at = index;
    const shown = index ?? last();
    const [date, value] = points[shown];
    const hover = box.querySelector(".hover");
    hover.setAttribute("visibility", index === null ? "hidden" : "visible");
    hover.firstElementChild.setAttribute("d", `M${scale.x(time[shown])} ${scale.top}V${scale.bottom}`);
    hover.lastElementChild.setAttribute("cx", scale.x(time[shown]));
    hover.lastElementChild.setAttribute("cy", scale.y(value));
    box.setAttribute("aria-valuenow", shown);
    box.setAttribute("aria-valuemax", last());
    box.setAttribute("aria-valuetext", `${day.format(time[shown])}, $${value.toFixed(2)}`);
    readout.textContent = index !== null
      ? `${day.format(time[shown])}: $1 had become $${value.toFixed(2)}`
      : open
        ? "The sealed year ended higher, but one year is too short to prove it."
        : "I chose the strategy on the grey part, then opened the last year once.";
  }

  box.addEventListener("pointermove", (event) => {
    const target = event.clientX - box.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i <= last(); i++) if (Math.abs(scale.x(time[i]) - target) < Math.abs(scale.x(time[best]) - target)) best = i;
    move(best);
  });
  box.addEventListener("pointerleave", () => move(null));
  box.addEventListener("blur", () => move(null));
  box.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -4, ArrowDown: -4, ArrowRight: 4, ArrowUp: 4 }[event.key];
    if (event.key === "Home") move(0);
    else if (event.key === "End") move(last());
    else if (step) move(Math.max(0, Math.min(last(), (at ?? last()) + step)));
    else return;
    event.preventDefault();
  });
  unseal.addEventListener("click", () => {
    open = !open;
    at = null;
    unseal.setAttribute("aria-pressed", open);
    unseal.textContent = open ? "Seal it again" : "Open the sealed year";
    render(open);
  });

  box.classList.add("live");
  box.tabIndex = 0;
  box.setAttribute("role", "slider");
  box.setAttribute("aria-label", "Growth of one dollar over time");
  box.setAttribute("aria-valuemin", 0);
  document.getElementById("growth-bar").hidden = false;
  let width = 0;
  new ResizeObserver(() => { if (box.clientWidth !== width) { width = box.clientWidth; render(false); } }).observe(box);
}

// Without this file or the data, the static chart in the page stays.
fetch("growth.json").then((response) => response.json()).then(draw).catch(() => {});
