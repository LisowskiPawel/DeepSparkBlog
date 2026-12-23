(() => {
  const media = [...document.querySelectorAll(".portfolio-card .pf-media")];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const settleTime = 240;
  let active;
  let timer;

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
    if (document.hidden || reducedMotion.matches) {
      pause();
      return;
    }

    const center = window.innerHeight / 2;
    const candidates = media.flatMap((target) => {
      const { top, bottom, height } = target.getBoundingClientRect();
      const visible = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
      if (height <= 0 || visible < height * .6) return [];

      const distance = Math.abs(top + height / 2 - center);
      const focused = target.closest(".portfolio-card") === document.activeElement;
      if (!focused && distance > center * .5) return [];

      return [{ target, distance, focused, hasVideo: Boolean(target.querySelector("video")) }];
    });
    candidates.sort((a, b) => Number(b.focused) - Number(a.focused) ||
      a.distance - b.distance || Number(b.hasVideo) - Number(a.hasVideo));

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
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.target === active && entry.intersectionRatio < .4)) pause();
      schedule();
    }, { threshold: [.4, .6] });
    media.forEach((target) => observer.observe(target));
  }

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  document.addEventListener("focusin", schedule);
  document.addEventListener("focusout", schedule);
  document.addEventListener("visibilitychange", update);
  reducedMotion.addEventListener("change", update);
  schedule();
})();
