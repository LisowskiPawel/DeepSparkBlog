function setupAsync(widget) {
  const passes = [
    { name: "Depth", cost: 2, deps: [] },
    { name: "Shadows", cost: 3, deps: [] },
    { name: "GBuffer", cost: 3, deps: [0] },
    { name: "SSAO", cost: 6, deps: [2], movable: true },
    { name: "Light Cull", cost: 6, deps: [0], movable: true },
    { name: "Lighting", cost: 3, deps: [1, 2, 3, 4] },
    { name: "Tonemap", cost: 2, deps: [5] },
  ];
  const serial = passes.reduce((time, pass) => time + pass.cost, 0);
  const ssao = widget.querySelector('[data-demo-part="async-ssao"]');
  const lightCull = widget.querySelector('[data-demo-part="async-light-cull"]');
  const chart = widget.querySelector('[data-demo-part="async-chart"]');
  const time = widget.querySelector('[data-demo-part="async-time"]');
  const dependencyCount = widget.querySelector('[data-demo-part="async-dependencies"]');
  const note = widget.querySelector('[data-demo-part="async-explain"]');

  function make(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function track(label, kind) {
    const row = make("div", `async-row ${kind}`);
    const lane = make("div", "async-track");
    row.append(make("span", "async-lane", label), lane);
    chart.append(row);
    return lane;
  }

  chart.style.setProperty("--async-cycles", serial);
  function position(element, start, end) {
    element.style.setProperty("--async-start", start + 1);
    element.style.setProperty("--async-end", end + 1);
  }
  const ticks = track("Cycle", "async-ticks");
  for (let cycle = 0; cycle < serial; cycle += 2) {
    const tick = make("span", "async-tick", cycle);
    position(tick, cycle, Math.min(cycle + 2, serial));
    ticks.append(tick);
  }
  const lanes = {
    graphics: track("Graphics", "async-row-graphics"),
    compute: track("Compute", "async-row-compute"),
  };
  const bars = passes.map(pass => {
    const block = make("span", "async-pass", pass.name);
    block.classList.toggle("async-pass-movable", pass.movable === true);
    return block;
  });

  function render() {
    const compute = new Set();
    if (ssao.checked) compute.add(passes.findIndex(pass => pass.name === "SSAO"));
    if (lightCull.checked) compute.add(passes.findIndex(pass => pass.name === "Light Cull"));
    const available = { graphics: 0, compute: 0 };
    const endTimes = [];
    let dependencies = 0;
    passes.forEach((pass, index) => {
      const onCompute = compute.has(index);
      const queue = onCompute ? "compute" : "graphics";
      const start = Math.max(available[queue], ...pass.deps.map(id => endTimes[id]));
      const end = start + pass.cost;
      endTimes[index] = end;
      available[queue] = end;

      const block = bars[index];
      position(block, start, end);
      block.title = `${pass.name} · ${queue} · cycles ${start}–${end}`;
      block.classList.toggle("async-pass-lighting", pass.name === "Lighting" && compute.size > 0);
      lanes[queue].append(block);

      for (const dependency of pass.deps) {
        if (compute.has(dependency) !== onCompute) dependencies++;
      }
    });

    const finish = Math.max(...endTimes);
    const saved = serial - finish;
    time.textContent = `${finish} cycles${saved ? ` · ${saved} saved` : ""}`;
    dependencyCount.textContent = dependencies;
    if (compute.size === 2) {
      note.textContent = `Compute runs both passes in sequence. Lighting still waits for both, so the frame stays at ${serial} cycles.`;
    } else if (ssao.checked) {
      note.textContent = "SSAO overlaps Light Cull. Lighting can start as soon as both finish.";
    } else if (lightCull.checked) {
      note.textContent = "Light Cull overlaps graphics work. Lighting can start as soon as SSAO finishes.";
    } else {
      note.textContent = "Both passes run on Graphics. Move one to Compute to see what can overlap.";
    }
  }

  ssao.addEventListener("change", render);
  lightCull.addEventListener("change", render);
  render();
}

for (const widget of document.querySelectorAll('[data-demo="async"]')) {
  setupAsync(widget);
}
