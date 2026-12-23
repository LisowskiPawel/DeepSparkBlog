(() => {
  const media = [...document.querySelectorAll(".portfolio-card .pf-media")];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const viewport = window.visualViewport;
  const header = document.querySelector(".site-header");
  const settleTime = 240;
  let active;
  let timer;
  let visibilityFrame;

  function viewportBounds() {
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    return {
      left,
      right: left + (viewport?.width ?? document.documentElement.clientWidth),
      top: Math.max(top, header?.getBoundingClientRect().bottom ?? top),
      bottom: top + (viewport?.height ?? document.documentElement.clientHeight),
    };
  }

  function visiblePart(target, view) {
    const rect = target.getBoundingClientRect();
    const left = Math.max(rect.left, view.left);
    const top = Math.max(rect.top, view.top);
    const width = Math.max(0, Math.min(rect.right, view.right) - left);
    const height = Math.max(0, Math.min(rect.bottom, view.bottom) - top);
    // At high zoom a card can be larger than the visible screen.
    const availableWidth = Math.min(rect.width, view.right - view.left);
    const availableHeight = Math.min(rect.height, view.bottom - view.top);
    const coverage = availableWidth > 0 && availableHeight > 0
      ? Math.min(width / availableWidth, height / availableHeight)
      : 0;
    return { coverage, x: left + width / 2, y: top + height / 2 };
  }

  function pause() {
    if (!active) return;
    active.classList.remove("pf-playing");
    active.querySelector("video")?.pause();
    active = undefined;
  }

  async function show(target) {
    const video = target.querySelector("video");
    if (video) {
      if (video.ended || video.error) return;
      if (!video.src) video.src = video.dataset.src;
      try {
        await video.play();
        if (active === target) target.classList.add("pf-video-ready");
        else video.pause();
      } catch {
        // A blocked or failed preview leaves the existing poster in place.
      }
      return;
    }

    if (target.dataset.slidesRequested) return;
    const slides = [...target.querySelectorAll("img[data-src]")];
    if (!slides.length) return;
    target.dataset.slidesRequested = "true";

    try {
      await Promise.all(slides.map((image, index) => {
        image.loading = "eager";
        image.src = image.dataset.src;
        image.style.setProperty("--slide-delay", `${(index + 1) * 3600 / slides.length}ms`);
        return image.decode();
      }));
      target.classList.add("pf-slides-ready");
    } catch {
      // Keep the first frame if a slide could not be decoded.
    }
  }

  function update() {
    if (document.hidden || reducedMotion.matches || document.querySelector("dialog[open]")) {
      pause();
      return;
    }

    const view = viewportBounds();
    const centerY = (view.top + view.bottom) / 2;
    const centerX = (view.left + view.right) / 2;
    const zoomed = (viewport?.scale ?? 1) > 1.01;
    const candidates = media.flatMap((target) => {
      const { coverage, x, y } = visiblePart(target, view);
      if (coverage < .6) return [];

      const distance = Math.round(Math.abs(y - centerY));
      const focused = target.closest(".portfolio-card") === document.activeElement;
      if (!focused && distance > (view.bottom - view.top) / 4) return [];

      const crossDistance = zoomed ? Math.abs(x - centerX) : 0;
      return [{ target, distance, focused, crossDistance, hasVideo: Boolean(target.querySelector("video")) }];
    });
    candidates.sort((a, b) => Number(b.focused) - Number(a.focused) ||
      a.distance - b.distance || a.crossDistance - b.crossDistance ||
      Number(b.hasVideo) - Number(a.hasVideo));

    const next = candidates[0]?.target;
    if (next === active) return;
    pause();
    if (!next) return;

    active = next;
    active.classList.add("pf-playing");
    show(active);
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(update, settleTime);
    if (active && visibilityFrame === undefined) {
      visibilityFrame = requestAnimationFrame(() => {
        visibilityFrame = undefined;
        if (active && visiblePart(active, viewportBounds()).coverage < .4) pause();
      });
    }
  }

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  viewport?.addEventListener("scroll", schedule, { passive: true });
  viewport?.addEventListener("resize", schedule);
  document.addEventListener("focusin", schedule);
  document.addEventListener("focusout", schedule);
  document.addEventListener("visibilitychange", update);
  reducedMotion.addEventListener("change", update);
  schedule();
})();
