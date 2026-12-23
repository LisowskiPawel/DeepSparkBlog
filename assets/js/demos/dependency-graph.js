const passes = ["Depth", "GBuffer", "AO Noise", "SSAO", "AO Blur", "Lighting", "Tonemap"];
const outputPass = passes.indexOf("Tonemap");
const aoInput = { from: 4, to: 5, resource: "blurred AO" };
const links = [
  { from: 0, to: 1, resource: "depth" },
  { from: 1, to: 3, resource: "geometry" },
  { from: 2, to: 3, resource: "noise" },
  { from: 3, to: 4, resource: "raw AO" },
  aoInput,
  { from: 1, to: 5, resource: "GBuffer" },
  { from: 0, to: 5, resource: "depth" },
  { from: 5, to: 6, resource: "hdr" },
];

const wide = {
  box: "0 0 748 224",
  width: 108,
  height: 38,
  nodes: [[20, 138], [170, 138], [20, 45], [310, 45], [468, 45], [468, 138], [620, 138]],
  routes: [
    ["M128 157H168", 148, 147],
    ["M224 138V64H308", 263, 54],
    ["M74 45V23H364V43", 218, 15],
    ["M418 64H466", 443, 54],
    ["M522 83V136", 533, 113, "start"],
    ["M278 157H466", 370, 147],
    ["M74 176V202H522V178", 280, 193],
    ["M576 157H618", 597, 147],
  ],
};

const narrow = {
  box: "0 0 310 390",
  width: 102,
  height: 36,
  nodes: [[17, 15], [17, 89], [191, 89], [191, 167], [191, 238], [17, 238], [17, 325]],
  routes: [
    ["M68 51V87", 79, 74, "start"],
    ["M119 107H152V185H189", 148, 99],
    ["M242 125V165", 232, 150, "end"],
    ["M242 203V236", 232, 225, "end"],
    ["M191 256H121", 155, 246],
    ["M68 125V236", 78, 195, "start"],
    ["M42 51V68H10V220H40V236", 17, 214, "start"],
    ["M68 274V323", 78, 306, "start"],
  ],
};

function svgNode(tag, attributes = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function textNode(text, attributes) {
  const node = svgNode("text", attributes);
  node.textContent = text;
  return node;
}

function prerequisites(edges) {
  const counts = passes.map(() => 0);
  for (const edge of edges) counts[edge.to]++;
  return counts;
}

function moveNext(edges, counts, queue, ordered) {
  const pass = queue.shift();
  if (pass === undefined) return;
  ordered.push(pass);
  for (const edge of edges) {
    if (edge.from === pass && --counts[edge.to] === 0) queue.push(edge.to);
  }
  return pass;
}

function cull(edges) {
  const active = new Set([outputPass]);
  const pending = [...active];
  for (const to of pending) {
    for (const edge of edges) {
      if (edge.to !== to || active.has(edge.from)) continue;
      active.add(edge.from);
      pending.push(edge.from);
    }
  }
  return active;
}
function setupGraph(widget, render) {
  const svg = widget.querySelector("svg");
  const arrowId = `${svg.id}-arrow`;
  const defs = svgNode("defs");
  const arrow = svgNode("marker", {
    id: arrowId, viewBox: "0 0 8 8", refX: 7, refY: 4, markerWidth: 6, markerHeight: 6,
    orient: "auto", fill: "var(--site-muted)",
  });
  arrow.append(svgNode("path", { d: "M0 0L8 4 0 8z" }));
  defs.append(arrow);
  let layout;

  function draw(nodeState, edgeState, counts) {
    svg.setAttribute("viewBox", layout.box);
    svg.replaceChildren(defs);

    links.forEach((edge, index) => {
      const [path, x, y, anchor = "middle"] = layout.routes[index];
      const group = svgNode("g", { class: `graph-edge ${edgeState(edge)}` });
      group.append(svgNode("path", { class: "graph-edge-line", d: path, "marker-end": `url(#${arrowId})` }));
      group.append(textNode(edge.resource, { class: "graph-edge-label", x, y, "text-anchor": anchor }));
      svg.append(group);
    });

    passes.forEach((pass, index) => {
      const [x, y] = layout.nodes[index];
      const state = nodeState(index);
      const node = svgNode("g", { class: `graph-node graph-node-${state}` });
      node.append(svgNode("rect", { x, y, rx: 5, width: layout.width, height: layout.height }));
      node.append(textNode(state === "culled" ? `${pass} ×` : pass, { x: x + layout.width / 2, y: y + layout.height / 2 }));
      if (counts?.[index] !== undefined) {
        const badgeX = x + layout.width - 11;
        const badgeY = y + 2;
        node.append(svgNode("rect", { class: "graph-count", x: badgeX - 10, y: badgeY - 10, width: 20, height: 20, rx: 3 }));
        node.append(textNode(counts[index], { class: "graph-count-label", x: badgeX, y: badgeY }));
      }
      svg.append(node);
    });
  }

  function updateLayout() {
    const nextLayout = widget.clientWidth < 650 ? narrow : wide;
    if (layout === nextLayout) return;
    layout = nextLayout;
    render(draw);
  }
  updateLayout();
  new ResizeObserver(updateLayout).observe(widget);
  return draw;
}

function setupSort(widget) {
  const next = widget.querySelector('[data-demo-part="topo-next"]');
  const reset = widget.querySelector("[data-graph-reset]");
  const note = widget.querySelector('[data-demo-part="topo-explain"]');
  const output = widget.querySelector('[data-demo-part="topo-output"]');
  const slots = passes.map((_, index) => {
    const item = document.createElement("li");
    const number = document.createElement("span");
    const name = document.createElement("span");
    number.className = "sort-slot-number";
    number.textContent = index + 1;
    number.setAttribute("aria-hidden", "true");
    name.className = "sort-slot-pass";
    item.append(number, name);
    output.append(item);
    return { item, name };
  });
  let counts = prerequisites(links);
  const initialQueue = counts.flatMap((count, index) => count === 0 ? [index] : []);
  const queue = initialQueue.slice();
  const ordered = [];
  let current;

  function render(draw) {
    draw(
      index => {
        if (index === current) return "current";
        if (ordered.includes(index)) return "done";
        if (queue.includes(index)) return "ready";
        return "waiting";
      },
      edge => edge.from === current ? "graph-edge-traced" : ordered.includes(edge.from) ? "graph-edge-inactive" : "",
      counts.map((count, index) => ordered.includes(index) ? undefined : count),
    );
    slots.forEach(({ item, name }, index) => {
      const pass = ordered[index];
      name.textContent = pass === undefined ? "" : passes[pass];
      item.classList.toggle("sort-slot-latest", pass !== undefined && pass === current);
    });
    next.textContent = queue.length ? `Schedule ${passes[queue[0]]}` : "Schedule complete";
    next.disabled = queue.length === 0;
    reset.disabled = current === undefined;

    if (current === undefined) {
      note.textContent = "Depth and AO Noise are ready. Each badge counts unscheduled prerequisites.";
      return;
    }

    const successors = links.filter(edge => edge.from === current).map(edge => edge.to);
    const newlyReady = successors.filter(id => counts[id] === 0).map(id => passes[id]);
    if (newlyReady.length && !newlyReady.includes(passes[queue[0]])) {
      note.textContent = `${newlyReady.join(", ")} joined the ready queue behind ${passes[queue[0]]}.`;
    } else if (newlyReady.length) {
      const waiting = successors.length > newlyReady.length ? " Other highlighted passes still wait." : "";
      note.textContent = `${passes[current]} added. Ready: ${newlyReady.join(", ")}.${waiting}`;
    } else {
      note.textContent = `${passes[current]} added. ${queue.length ? `Next ready: ${passes[queue[0]]}.` : "All passes are in dependency order."}`;
    }
  }

  const draw = setupGraph(widget, render);
  reset.addEventListener("click", () => {
    counts = prerequisites(links);
    queue.splice(0, queue.length, ...initialQueue);
    ordered.length = 0;
    current = undefined;
    render(draw);
    next.focus({ preventScroll: true });
  });
  next.addEventListener("click", () => {
    current = moveNext(links, counts, queue, ordered);
    render(draw);
    if (next.disabled) reset.focus({ preventScroll: true });
  });
}

function setupCulling(widget) {
  const control = widget.querySelector('[data-demo-part="dag-ssao"]');
  const note = widget.querySelector('[data-demo-part="dag-explain"]');
  const count = widget.querySelector('[data-demo-part="dag-active"]');

  function render(draw) {
    const edges = control.checked ? links : links.filter(edge => edge !== aoInput);
    const active = cull(edges);
    draw(
      index => index === outputPass ? "ready" : active.has(index) ? "live" : "culled",
      edge => {
        if (edge === aoInput) return control.checked ? "graph-edge-traced" : "graph-edge-cut";
        return active.has(edge.to) ? "" : "graph-edge-inactive";
      },
    );
    count.textContent = active.size;
    note.textContent = control.checked
      ? "Lighting uses the finished AO texture. All three AO passes contribute."
      : "Three passes are culled: AO Noise, SSAO, and AO Blur. The main render path stays active.";
  }

  const draw = setupGraph(widget, render);
  control.addEventListener("change", () => render(draw));
}

for (const widget of document.querySelectorAll("[data-graph-demo]")) {
  if (widget.dataset.graphDemo === "sort") setupSort(widget);
  else setupCulling(widget);
}
