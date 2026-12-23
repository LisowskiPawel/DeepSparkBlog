const sidebars = [...document.querySelectorAll(".site-toc")];
const [sidebar] = sidebars;
const header = document.querySelector(".site-header");
const sections = new Map();

for (const toc of sidebars) {
  for (const link of toc.querySelectorAll("a[href^='#']")) {
    const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    if (!target) continue;
    if (!sections.has(target)) sections.set(target, []);
    sections.get(target).push(link);
  }
}

let current;
let pending = false;

function update() {
  pending = false;
  const readingLine = Math.max(0, header?.getBoundingClientRect().bottom ?? 0) + 48;
  let visible;
  for (const target of sections.keys()) {
    if (target.getBoundingClientRect().top > readingLine) break;
    visible = target;
  }

  const page = document.documentElement;
  if (window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 2) {
    for (const target of sections.keys()) visible = target;
  }
  if (visible === current) return;

  for (const link of sections.get(current) ?? []) link.removeAttribute("aria-current");
  current = visible;
  for (const link of sections.get(current) ?? []) {
    link.setAttribute("aria-current", "location");
    if (!sidebar.contains(link) || sidebar.clientHeight === 0) continue;

    const bounds = sidebar.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.top < bounds.top) sidebar.scrollTop += item.top - bounds.top;
    else if (item.bottom > bounds.bottom) sidebar.scrollTop += item.bottom - bounds.bottom;
  }
}

function scheduleUpdate() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(update);
}

window.addEventListener("scroll", scheduleUpdate, { passive: true });
window.addEventListener("resize", scheduleUpdate);
window.addEventListener("hashchange", scheduleUpdate);
window.addEventListener("pageshow", scheduleUpdate);
update();
