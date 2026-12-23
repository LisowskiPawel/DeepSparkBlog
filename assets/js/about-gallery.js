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
    const image = document.getElementById(button.getAttribute("aria-controls"));
    if (!image) return;
    const poster = image.src;
    const title = button.parentElement.querySelector("h3").textContent;
    let playing = false;
    function setAction(label) {
      button.textContent = label;
      button.setAttribute("aria-label", `${label}: ${title}`);
    }

    button.hidden = false;
    button.addEventListener("click", async () => {
      if (button.hasAttribute("aria-busy")) return;
      if (playing) {
        image.src = poster;
        playing = false;
        setAction("Play preview");
        return;
      }

      button.setAttribute("aria-busy", "true");
      button.setAttribute("aria-disabled", "true");
      setAction("Loading preview…");
      const animation = new Image();
      animation.src = button.dataset.animation;
      try {
        await animation.decode();
        image.src = animation.src;
        playing = true;
        setAction("Stop preview");
      } catch {
        setAction("Retry preview");
      } finally {
        button.removeAttribute("aria-busy");
        button.removeAttribute("aria-disabled");
      }
    });
  });
})();
