(() => {
  const marker = "[basecamp-ff-hotkeys]";
  console.log(`${marker} hello world`);

  const sequenceTimeoutMs = 1200;
  const commands = [
    { keys: "g then h", description: "Go to My Readings" },
    { keys: "?", description: "Show/hide hotkeys help" }
  ];
  let pendingKey = null;
  let pendingKeyTimer = null;
  let overlayEl = null;

  function resetSequence() {
    pendingKey = null;
    if (pendingKeyTimer) {
      clearTimeout(pendingKeyTimer);
      pendingKeyTimer = null;
    }
  }

  function isTypingTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    return (
      target.isContentEditable ||
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT"
    );
  }

  function getAccountId() {
    const pathMatch = window.location.pathname.match(/\/(\d+)(?:\/|$)/);
    if (pathMatch) return pathMatch[1];

    const linkWithId = document.querySelector('a[href*=".basecamp.com/"][href*="/my/"]');
    if (linkWithId) {
      const hrefMatch = linkWithId.href.match(/\/(\d+)(?:\/|$)/);
      if (hrefMatch) return hrefMatch[1];
    }

    return null;
  }

  function ensureOverlay() {
    if (overlayEl) return overlayEl;

    const overlay = document.createElement("div");
    overlay.setAttribute("id", "bcff-hotkeys-overlay");
    overlay.setAttribute(
      "style",
      [
        "position: fixed",
        "inset: 0",
        "background: rgba(0, 0, 0, 0.6)",
        "z-index: 2147483647",
        "display: none",
        "align-items: center",
        "justify-content: center",
        "padding: 24px",
        "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
      ].join(";")
    );

    const panel = document.createElement("div");
    panel.setAttribute(
      "style",
      [
        "width: min(520px, 100%)",
        "background: #ffffff",
        "border-radius: 12px",
        "padding: 18px 20px",
        "box-shadow: 0 16px 48px rgba(0, 0, 0, 0.35)"
      ].join(";")
    );

    const title = document.createElement("h2");
    title.textContent = "Basecamp FF hotkeys";
    title.setAttribute(
      "style",
      "margin: 0 0 12px; font-size: 20px; line-height: 1.2; color: #111827"
    );
    panel.appendChild(title);

    const list = document.createElement("ul");
    list.setAttribute("style", "margin: 0; padding: 0; list-style: none");

    commands.forEach((command) => {
      const item = document.createElement("li");
      item.setAttribute(
        "style",
        "display: flex; gap: 12px; align-items: baseline; padding: 8px 0; border-top: 1px solid #e5e7eb"
      );

      const keys = document.createElement("code");
      keys.textContent = command.keys;
      keys.setAttribute(
        "style",
        "display: inline-block; min-width: 120px; font-size: 13px; color: #111827; background: #f3f4f6; border-radius: 6px; padding: 2px 6px"
      );

      const description = document.createElement("span");
      description.textContent = command.description;
      description.setAttribute("style", "font-size: 14px; color: #374151");

      item.appendChild(keys);
      item.appendChild(description);
      list.appendChild(item);
    });

    panel.appendChild(list);
    overlay.appendChild(panel);
    document.documentElement.appendChild(overlay);
    overlayEl = overlay;

    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) hideOverlay();
    });

    return overlayEl;
  }

  function showOverlay() {
    const overlay = ensureOverlay();
    overlay.style.display = "flex";
  }

  function hideOverlay() {
    if (!overlayEl) return;
    overlayEl.style.display = "none";
  }

  function toggleOverlay() {
    const overlay = ensureOverlay();
    const isShown = overlay.style.display !== "none";
    if (isShown) {
      hideOverlay();
      return;
    }
    showOverlay();
  }

  function goToReadings() {
    const accountId = getAccountId();
    if (!accountId) {
      console.warn(`${marker} cannot resolve account id`);
      return;
    }

    const targetUrl = `${window.location.protocol}//${window.location.host}/${accountId}/my/readings`;
    console.log(`${marker} navigate -> ${targetUrl}`);
    window.location.assign(targetUrl);
  }

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;

    const key = event.key.toLowerCase();

    if (key === "?") {
      event.preventDefault();
      resetSequence();
      toggleOverlay();
      return;
    }

    if (key === "escape") {
      hideOverlay();
      resetSequence();
      return;
    }

    if (event.shiftKey) {
      resetSequence();
      return;
    }

    if (!pendingKey && key === "g") {
      pendingKey = "g";
      pendingKeyTimer = window.setTimeout(resetSequence, sequenceTimeoutMs);
      return;
    }

    if (pendingKey === "g" && key === "h") {
      event.preventDefault();
      resetSequence();
      goToReadings();
      return;
    }

    resetSequence();
  });
})();
