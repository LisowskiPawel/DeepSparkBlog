function setupBarriers(widget) {
  const resources = [
    { name: "depth", format: "D32F" },
    { name: "gbufAlbedo", format: "RGBA8" },
    { name: "gbufNormals", format: "RGBA8" },
    { name: "ssaoResult", format: "R8" },
    { name: "hdr", format: "RGBA16F" },
    { name: "backbuffer", format: "RGBA8" },
  ];
  const passes = [
    { name: "Depth prepass", reads: [], writes: [0] },
    { name: "GBuffer", reads: [0], writes: [1, 2] },
    { name: "SSAO", reads: [0, 2], writes: [3] },
    { name: "Lighting", reads: [0, 1, 2, 3], writes: [4] },
    { name: "Material overlay", reads: [1], writes: [4] },
    { name: "Tonemap", reads: [4], writes: [5] },
    { name: "Present", reads: [5], writes: [] },
  ];
  const states = {
    undefined: ["Undefined"],
    color: ["Color target", "success"],
    depth: ["Depth target", "code"],
    read: ["Shader read", "warn"],
    present: ["Present", "danger"],
  };
  const body = widget.querySelector('[data-demo-part="barrier-tbody"]');
  const next = widget.querySelector('[data-demo-part="barrier-next"]');
  const reset = widget.querySelector('[data-demo-part="barrier-reset"]');
  const note = widget.querySelector('[data-demo-part="barrier-step"]');
  let current, step, transitions, reused;

  const rows = resources.map(resource => {
    const row = document.createElement("tr");
    const name = document.createElement("td");
    const format = document.createElement("span");
    format.className = "barrier-format";
    format.textContent = resource.format;
    name.append(resource.name, format);
    const stateCell = document.createElement("td");
    const state = document.createElement("span");
    const detail = document.createElement("span");
    state.className = "barrier-state";
    detail.className = "barrier-detail";
    stateCell.append(state, detail);
    row.append(name, stateCell);
    body.append(row);
    return { row, state, detail };
  });

  function render(touched = new Map()) {
    rows.forEach(({ row, state, detail }, index) => {
      const used = touched.has(index);
      const before = touched.get(index);
      const changed = used && before !== current[index];
      const [label, tone] = states[current[index]];
      state.textContent = label;
      if (tone) state.style.setProperty("--state-tone", `var(--ds-${tone})`);
      else state.style.removeProperty("--state-tone");
      row.classList.toggle("used", used);
      row.classList.toggle("transition", changed);
      detail.textContent = changed ? `from ${states[before][0].toLowerCase()}` : used ? "unchanged" : "";
    });
    updateControls();
  }

  function updateControls() {
    next.disabled = step >= passes.length;
    next.textContent = next.disabled ? "Frame complete" : `Process ${passes[step].name}`;
    reset.disabled = step === 0;
  }

  function clear() {
    current = ["undefined", "undefined", "undefined", "undefined", "undefined", "present"];
    step = 0;
    transitions = 0;
    reused = 0;
    note.textContent = "Process a pass. Watch its resource states change.";
    render();
  }

  next.addEventListener("click", () => {
    const pass = passes[step++];
    const reads = pass.reads.map(index => [index, pass.name === "Present" ? "present" : "read"]);
    const writes = pass.writes.map(index => [index, resources[index].format === "D32F" ? "depth" : "color"]);
    const touched = new Map();
    let changes = 0;
    for (const [index, required] of [...reads, ...writes]) {
      const before = current[index];
      touched.set(index, before);
      current[index] = required;
      if (before !== required) changes++;
    }
    const unchanged = touched.size - changes;
    transitions += changes;
    reused += unchanged;
    const summary = step === passes.length
      ? `Frame total: ${transitions} transitions, ${reused} uses kept their state.`
      : `${changes} changed, ${unchanged} reused.`;
    note.textContent = `${step} of ${passes.length} · ${pass.name}. ${summary}`;
    render(touched);
    if (next.disabled) reset.focus({ preventScroll: true });

  });
  reset.addEventListener("click", () => {
    clear();
    next.focus({ preventScroll: true });
  });
  clear();
}

for (const widget of document.querySelectorAll('[data-demo="barriers"]')) {
  setupBarriers(widget);
}
