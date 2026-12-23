(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function loadSlides(gallery) {
    if (reducedMotion.matches || gallery.dataset.loaded) return;
    gallery.dataset.loaded = "true";

    const slides = [...gallery.querySelectorAll("img")];
    Promise.all(slides.map((image) => {
      if (image.dataset.src) {
        image.loading = "eager";
        image.src = image.dataset.src;
      }
      return image.decode();
    })).then(() => gallery.classList.add("pf-animated"))
      .catch(() => {
        const firstDecoded = slides.find((image) => image.naturalWidth > 0);
        firstDecoded?.classList.add("pf-static");
      });
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        target.classList.toggle("pf-visible", isIntersecting);
        if (isIntersecting) loadSlides(target);
      }
    });
    document.querySelectorAll(".pf-slides").forEach((gallery) => observer.observe(gallery));
  }

  document.querySelectorAll(".pf-preview-button").forEach((button) => {
    const image = button.parentElement.querySelector(".pf-gif-poster");
    const poster = image.src;
    button.hidden = false;
    button.addEventListener("click", async () => {
      if (button.getAttribute("aria-pressed") === "true") {
        image.src = poster;
        button.setAttribute("aria-pressed", "false");
        button.textContent = "Play preview";
        return;
      }

      button.disabled = true;
      button.textContent = "Loading preview…";
      const animation = new Image();
      animation.src = button.dataset.animation;
      try {
        await animation.decode();
        image.src = animation.src;
        button.setAttribute("aria-pressed", "true");
        button.textContent = "Stop preview";
      } catch {
        button.textContent = "Retry preview";
      } finally {
        button.disabled = false;
      }
    });
  });
})();
