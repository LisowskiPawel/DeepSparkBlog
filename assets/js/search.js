(() => {
  const button = document.getElementById("search-button");
  const dialog = document.getElementById("search-wrapper");
  if (!button || !dialog) return;

  const input = dialog.querySelector("#search-query");
  const status = dialog.querySelector("#search-status");
  const results = dialog.querySelector("#search-results");
  const mobileMenu = document.querySelector(".site-mobile-menu");
  const menuButton = mobileMenu?.querySelector("summary");
  let searchIndex;
  let previousFocus;
  let searchVersion = 0;

  function getIndex() {
    searchIndex ??= fetch(dialog.dataset.index)
      .then((response) => {
        if (!response.ok) throw new Error("Search index unavailable");
        return response.json();
      })
      .then((pages) => new Fuse(pages, {
        ignoreLocation: true,
        threshold: 0.3,
        keys: [
          { name: "title", weight: 4 },
          { name: "description", weight: 2 },
          { name: "text", weight: 1 },
        ],
      }))
      .catch((error) => {
        searchIndex = undefined;
        throw error;
      });
    return searchIndex;
  }

  function show(trigger) {
    if (dialog.open) return;
    if (mobileMenu) mobileMenu.open = false;
    previousFocus = mobileMenu?.contains(trigger) ? menuButton : trigger === document.body ? button : trigger;
    searchVersion++;
    input.value = "";
    status.textContent = "";
    results.replaceChildren();
    dialog.showModal();
  }

  async function renderResults() {
    const version = ++searchVersion;
    const query = input.value.trim();
    results.replaceChildren();
    status.textContent = "";
    if (!query) return;

    status.textContent = "Searching…";
    try {
      const index = await getIndex();
      if (!dialog.open || version !== searchVersion) return;

      const matches = index.search(query, { limit: 10 });
      status.textContent = matches.length
        ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}`
        : "No results found.";

      for (const { item } of matches) {
        const row = document.createElement("li");
        const link = document.createElement("a");
        const title = document.createElement("strong");
        link.href = item.url;
        title.textContent = item.title;
        link.append(title);
        if (item.description) {
          const description = document.createElement("span");
          description.textContent = item.description;
          link.append(description);
        }
        row.append(link);
        results.append(row);
      }
    } catch {
      if (dialog.open && version === searchVersion) {
        status.textContent = "Search is unavailable. Try again or browse Articles.";
      }
    }
  }

  button.addEventListener("click", () => show(button));
  input.addEventListener("input", renderResults);
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    searchVersion++;
    previousFocus?.focus({ preventScroll: true });
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  document.addEventListener("click", (event) => {
    if (mobileMenu?.open && !mobileMenu.contains(event.target)) mobileMenu.open = false;
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === "Escape" && (dialog.open || mobileMenu?.open)) {
      event.preventDefault();
      if (dialog.open) dialog.close();
      else {
        mobileMenu.open = false;
        menuButton.focus();
      }
      return;
    }

    if (event.key === "/" && !dialog.open && !event.target.matches("input, textarea, [contenteditable]")) {
      event.preventDefault();
      show(document.activeElement);
      return;
    }

    if (!dialog.open || !["ArrowDown", "ArrowUp"].includes(event.key)) return;

    const links = [...results.querySelectorAll("a")];
    const current = links.indexOf(document.activeElement);
    if (!links.length || (current === -1 && document.activeElement !== input)) return;

    event.preventDefault();
    if (event.key === "ArrowDown") links[Math.min(current + 1, links.length - 1)].focus();
    else if (current > 0) links[current - 1].focus();
    else input.focus();
  });
})();
