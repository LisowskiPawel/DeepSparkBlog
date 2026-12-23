function setupAliasing(widget) {
  const passes = ["Depth", "GBuffer", "SSAO", "Lighting", "Bloom", "Tonemap"];
  const resources = [
    { name: "depth", size: 24, first: 0, last: 3, tone: "code" },
    { name: "gbufAlbedo", size: 24, first: 1, last: 3, tone: "info" },
    { name: "gbufNorm", size: 24, first: 1, last: 3, tone: "teal" },
    { name: "ssao", size: 8, first: 2, last: 3, tone: "warn" },
    { name: "hdr", size: 48, first: 3, last: 5, tone: "danger" },
    { name: "bloom", size: 24, first: 4, last: 5, tone: "pink" },
    { name: "bloomMask", size: 16, first: 4, last: 5, tone: "teal" },
    { name: "ldrScratch", size: 16, first: 5, last: 5, tone: "success" },
  ];

  function blockSize(block) {
    return Math.max(...block.map(resource => resource.size));
  }

  function packResources() {
    const blocks = [];
    for (const resource of resources) {
      const compatible = blocks.filter(block =>
        block.every(other => resource.last < other.first || other.last < resource.first)
      );
      const reusable = compatible.find(block => blockSize(block) >= resource.size) ?? compatible[0];
      if (reusable) reusable.push(resource);
      else blocks.push([resource]);
    }
    return blocks;
  }

  function row(label) {
    const element = document.createElement("div");
    element.className = "alias-row";
    const name = document.createElement("div");
    name.className = "alias-label";
    name.textContent = label;
    const track = document.createElement("div");
    track.className = "alias-track";
    element.append(name, track);
    return { element, track, name };
  }

  const control = widget.querySelector('[data-demo-part="alias-check"]');
  const chart = widget.querySelector('[data-demo-part="alias-chart"]');
  const dedicated = widget.querySelector('[data-demo-part="alias-dedicated"]');
  const reused = widget.querySelector('[data-demo-part="alias-reused"]');
  const savedLabel = widget.querySelector('[data-demo-part="alias-saved"]');
  const reason = widget.querySelector('[data-demo-part="alias-why"]');

  const heading = row("Resource");
  for (const pass of passes) {
    const column = document.createElement("span");
    column.className = "alias-column";
    column.textContent = pass;
    heading.track.append(column);
  }
  chart.append(heading.element);

  const rows = resources.map(() => {
    const { element, track, name } = row("");
    const label = document.createElement("span");
    const allocation = document.createElement("span");
    allocation.className = "alias-allocation";
    name.append(label, allocation);
    chart.append(element);
    return { element, track, label, allocation };
  });

  const bars = new Map(resources.map(resource => {
    const bar = document.createElement("span");
    bar.className = "alias-bar";
    bar.style.setProperty("--resource-tone", `var(--ds-${resource.tone})`);
    bar.style.gridColumn = `${resource.first + 1} / ${resource.last + 2}`;
    bar.title = `${resource.name}: ${passes[resource.first]} through ${passes[resource.last]}`;
    return [resource, bar];
  }));

  const original = resources.reduce((sum, resource) => sum + resource.size, 0);
  const packed = packResources();
  const packedSize = packed.reduce((sum, block) => sum + blockSize(block), 0);
  const saved = original - packedSize;
  const percent = Math.round(saved / original * 100);
  dedicated.querySelector("dd").textContent = `${original} MB`;
  reused.querySelector("dd").textContent = `${packedSize} MB`;
  savedLabel.textContent = `${saved} MB · ${percent}%`;

  function render() {
    const blocks = control.checked ? packed : resources.map(resource => [resource]);
    const tones = ["var(--site-accent)", "var(--ds-info-light)", "var(--ds-teal-light)"];
    heading.name.textContent = control.checked ? "Memory block" : "Resource";
    rows.forEach(({ element, track, label, allocation }, index) => {
      const block = blocks[index];
      element.classList.toggle("alias-row-unused", !block);
      track.replaceChildren();
      label.textContent = control.checked && block ? `Block ${index + 1}` : resources[index].name;
      allocation.textContent = block ? `${blockSize(block)} MB` : `${resources[index].size} MB avoided`;
      const shared = (block?.length ?? 0) > 1;
      element.classList.toggle("alias-row-shared", shared);
      if (shared) element.style.setProperty("--alias-shared-tone", tones[index % tones.length]);
      if (!block) return;
      for (const resource of block) {
        const bar = bars.get(resource);
        bar.textContent = control.checked ? resource.name : "";
        track.append(bar);
      }
    });
    const active = control.checked ? reused : dedicated;
    const other = control.checked ? dedicated : reused;
    other.removeAttribute("aria-current");
    active.setAttribute("aria-current", "true");
    reason.textContent = control.checked
      ? "Eight resources fit in five blocks. The last three rows show the dedicated allocations avoided."
      : "Every transient resource has its own block.";
  }

  control.addEventListener("change", render);
  render();
}

for (const widget of document.querySelectorAll('[data-demo="aliasing"]')) {
  setupAliasing(widget);
}
