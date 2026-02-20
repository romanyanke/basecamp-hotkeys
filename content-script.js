(() => {
  const marker = "[basecamp-ff-hotkeys]";
  console.log(`${marker} hello world`);

  const sequenceTimeoutMs = 1200;
  const articleHotkeys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
  const digitByCode = {
    Digit1: "1",
    Digit2: "2",
    Digit3: "3",
    Digit4: "4",
    Digit5: "5",
    Digit6: "6",
    Digit7: "7",
    Digit8: "8",
    Digit9: "9",
    Digit0: "0",
    Numpad1: "1",
    Numpad2: "2",
    Numpad3: "3",
    Numpad4: "4",
    Numpad5: "5",
    Numpad6: "6",
    Numpad7: "7",
    Numpad8: "8",
    Numpad9: "9",
    Numpad0: "0"
  };
  const commands = [
    { keys: "g then h", description: "Go to My Readings" },
    { keys: "g then d", description: "Go to Home (Projects)" },
    { keys: "1..9,0", description: "Open visible notification by label" },
    { keys: "esc", description: "Clear focus and return to hotkeys mode" },
    { keys: "?", description: "Show/hide hotkeys help" }
  ];
  let pendingKey = null;
  let pendingKeyTimer = null;
  let overlayEl = null;
  let labelLayerEl = null;
  let labeledArticles = [];
  let relabelRaf = null;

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

  function ensureLabelLayer() {
    if (labelLayerEl) return labelLayerEl;

    const layer = document.createElement("div");
    layer.setAttribute("id", "bcff-hotkey-label-layer");
    layer.setAttribute(
      "style",
      [
        "position: fixed",
        "inset: 0",
        "pointer-events: none",
        "z-index: 2147483646"
      ].join(";")
    );
    document.documentElement.appendChild(layer);
    labelLayerEl = layer;
    return labelLayerEl;
  }

  function isElementVisible(element) {
    if (!element || !element.isConnected) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) return false;
    const style = window.getComputedStyle(element);
    return style.visibility !== "hidden" && style.display !== "none";
  }

  function getPrimaryLinkFromArticle(article) {
    return article.querySelector(":scope > a[href]");
  }

  function getVisibleArticlesWithLinks() {
    const articles = Array.from(document.querySelectorAll("article"));
    const result = [];

    for (const article of articles) {
      if (!isElementVisible(article)) continue;
      const link = getPrimaryLinkFromArticle(article);
      if (!link) continue;
      result.push({ article, link });
      if (result.length >= articleHotkeys.length) break;
    }

    return result;
  }

  function renderArticleLabels() {
    const layer = ensureLabelLayer();
    layer.textContent = "";
    labeledArticles = [];

    const visibleArticles = getVisibleArticlesWithLinks();
    visibleArticles.forEach(({ article, link }, index) => {
      const digit = articleHotkeys[index];
      const rect = article.getBoundingClientRect();

      const label = document.createElement("div");
      label.textContent = digit;
      label.setAttribute(
        "style",
        [
          "position: absolute",
          `top: ${Math.max(8, rect.top + Math.min(18, Math.max(8, rect.height / 2 - 10)))}px`,
          `left: ${Math.max(8, rect.left - 30)}px`,
          "min-width: 20px",
          "height: 20px",
          "padding: 0 6px",
          "border-radius: 999px",
          "background: var(--color-theme, var(--color-ink))",
          "color: #ffffff",
          "font: 600 12px/20px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          "text-align: center",
          "box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3)"
        ].join(";")
      );

      layer.appendChild(label);
      labeledArticles.push({ digit, article, link });
    });
  }

  function findMarkAsReadButton(article) {
    if (!article) return null;
    const buttons = Array.from(article.querySelectorAll("button"));
    return (
      buttons.find((button) => {
        const text = (button.textContent || "").trim();
        const label = (button.getAttribute("aria-label") || "").trim();
        const title = (button.getAttribute("title") || "").trim();
        const combined = `${text} ${label} ${title}`;
        return combined.includes("Mark as read");
      }) || null
    );
  }

  function scheduleArticleRelabel() {
    if (relabelRaf) return;
    relabelRaf = window.requestAnimationFrame(() => {
      relabelRaf = null;
      renderArticleLabels();
    });
  }

  function openLabeledArticle(digit) {
    const entry = labeledArticles.find((item) => item.digit === digit);
    if (!entry) return false;

    const markAsReadButton = findMarkAsReadButton(entry.article);
    if (markAsReadButton) {
      markAsReadButton.click();
      window.setTimeout(() => {
        window.location.assign(entry.link.href);
      }, 40);
      return true;
    }

    window.location.assign(entry.link.href);
    return true;
  }

  function clearFocusAndSelection() {
    const active = document.activeElement;
    if (
      active &&
      active !== document.body &&
      active !== document.documentElement &&
      typeof active.blur === "function"
    ) {
      active.blur();
    }

    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      selection.removeAllRanges();
    }

    const focusTarget = document.querySelector("main") || document.body || document.documentElement;
    if (focusTarget && typeof focusTarget.focus === "function") {
      const hadTabindex = focusTarget.hasAttribute("tabindex");
      if (!hadTabindex) {
        focusTarget.setAttribute("tabindex", "-1");
      }
      focusTarget.focus({ preventScroll: true });
      if (!hadTabindex) {
        focusTarget.removeAttribute("tabindex");
      }
    }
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

  function goToProjects() {
    const accountId = getAccountId();
    if (!accountId) {
      console.warn(`${marker} cannot resolve account id`);
      return;
    }

    const targetUrl = `${window.location.protocol}//${window.location.host}/${accountId}/projects`;
    console.log(`${marker} navigate -> ${targetUrl}`);
    window.location.assign(targetUrl);
  }

  renderArticleLabels();
  window.addEventListener("scroll", scheduleArticleRelabel, { passive: true });
  window.addEventListener("resize", scheduleArticleRelabel);
  const articleObserver = new MutationObserver(scheduleArticleRelabel);
  articleObserver.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true
  });

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key.toLowerCase() !== "escape") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      hideOverlay();
      resetSequence();
      clearFocusAndSelection();
      event.preventDefault();
    },
    true
  );

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey) return;
    if (isTypingTarget(event.target)) return;

    if (!event.altKey && !event.shiftKey) {
      const digit = digitByCode[event.code];
      if (!digit) {
        // Continue to other hotkeys if this key is not a digit.
      } else {
        const opened = openLabeledArticle(digit);
        if (opened) {
          event.preventDefault();
          resetSequence();
        }
        return;
      }
    }

    if (event.altKey) {
      return;
    }

    if (event.shiftKey) {
      const shiftedKey = event.key;
      if (shiftedKey !== "?") {
        resetSequence();
        return;
      }
    }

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

    if (pendingKey === "g" && key === "d") {
      event.preventDefault();
      resetSequence();
      goToProjects();
      return;
    }

    resetSequence();
  });
})();
