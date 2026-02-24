(() => {
  const marker = "[basecamp-hotkeys]";
  const labelLayerDefaultZIndex = "2147483646";
  const labelLayerBelowMenuZIndex = "4";
  const defaultBadgeCss = `
.bcff-hotkey-badge {
  position: absolute;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--color-theme, var(--color-ink));
  color: #ffffff;
  font: 600 12px/20px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  text-align: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}
`.trim();
  const defaultContextMenuHotkey = "q";
  const defaultBreadcrumbHotkey = "b";
  const defaultCreateActionHotkey = "n";
  const defaultRecordingHashHighlightEnabled = false;
  const defaultVimNavigationEnabled = true;
  const vimScrollStepPx = 72;
  const contextMenuReservedHotkeys = new Set(["g", "b", "h", "d", "l", "p", "a", "s", "f", "j", "k", "u"]);
  const breadcrumbReservedHotkeys = new Set(["g", "h", "d", "l", "p", "a", "s", "f", "j", "k", "u"]);
  const createActionReservedHotkeys = new Set(["g", "b", "h", "d", "l", "p", "a", "s", "f", "j", "k", "u"]);

  const sequenceTimeoutMs = 1200;
  const createActionTopZonePx = 220;
  const articleHotkeys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
  const maxLabelCandidates = articleHotkeys.length * 4;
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
  let contextMenuHotkey = defaultContextMenuHotkey;
  let breadcrumbHotkey = defaultBreadcrumbHotkey;
  let createActionHotkey = defaultCreateActionHotkey;
  let badgeCss = defaultBadgeCss;
  let recordingHashHighlightEnabled = defaultRecordingHashHighlightEnabled;
  let vimNavigationEnabled = defaultVimNavigationEnabled;
  let pendingKey = null;
  let pendingKeyTimer = null;
  let overlayEl = null;
  let labelLayerEl = null;
  let badgeStyleEl = null;
  let recordingHighlightStyleEl = null;
  let highlightedRecordingEl = null;
  let highlightedRecordingId = null;
  let recordingHighlightRaf = null;
  let recordingHighlightRetryTimer = null;
  let recordingHighlightRetryCount = 0;
  let lastSyncedThemeColor = null;
  let lastSyncedInkColor = null;
  let labeledItems = [];
  let relabelRaf = null;
  let breadcrumbModeActive = false;

  function getCommands() {
    const commands = [
      { keys: "g then h", description: "Go to My Readings" },
      { keys: "g then b", description: "Go to My Bookmarks" },
      { keys: "g then d", description: "Go to Home (Projects)" },
      { keys: "g then l", description: "Go to Lineup" },
      { keys: "g then p", description: "Go to Pings" },
      { keys: "g then a", description: "Go to Activity" },
      { keys: "g then s", description: "Go to My Stuff" },
      { keys: "g then f", description: "Go to Find" },
      { keys: breadcrumbHotkey, description: "Toggle breadcrumbs mode" },
      { keys: "1..9,0 (in breadcrumbs mode)", description: "Open breadcrumb link by index" },
      { keys: contextMenuHotkey, description: "Open page options menu (perma-toolbar)" },
      { keys: createActionHotkey, description: "Open first visible Add/New action" },
      { keys: "1..9,0", description: "Open visible item by label" },
      { keys: "[ / ]", description: "History back/forward" },
      { keys: "esc", description: "Clear focus and return to hotkeys mode" },
      { keys: "?", description: "Show/hide hotkeys help" }
    ];
    if (vimNavigationEnabled) {
      commands.push(
        { keys: "j / k", description: "Scroll down/up a little" },
        { keys: "d / u", description: "Scroll half page down/up" }
      );
    }
    return commands;
  }

  function normalizeContextMenuHotkey(value) {
    if (typeof value !== "string") return defaultContextMenuHotkey;
    const normalized = value.trim().toLowerCase();
    if (!/^[a-z]$/.test(normalized)) return defaultContextMenuHotkey;
    if (normalized === breadcrumbHotkey || normalized === createActionHotkey) return defaultContextMenuHotkey;
    if (contextMenuReservedHotkeys.has(normalized)) return defaultContextMenuHotkey;
    return normalized;
  }

  function normalizeBreadcrumbHotkey(value) {
    if (typeof value !== "string") return defaultBreadcrumbHotkey;
    const normalized = value.trim().toLowerCase();
    if (!/^[a-z]$/.test(normalized)) return defaultBreadcrumbHotkey;
    if (normalized === contextMenuHotkey || normalized === createActionHotkey) return defaultBreadcrumbHotkey;
    if (breadcrumbReservedHotkeys.has(normalized)) return defaultBreadcrumbHotkey;
    return normalized;
  }

  function normalizeCreateActionHotkey(value) {
    if (typeof value !== "string") return defaultCreateActionHotkey;
    const normalized = value.trim().toLowerCase();
    if (!/^[a-z]$/.test(normalized)) return defaultCreateActionHotkey;
    if (normalized === contextMenuHotkey || normalized === breadcrumbHotkey) {
      return defaultCreateActionHotkey;
    }
    if (createActionReservedHotkeys.has(normalized)) return defaultCreateActionHotkey;
    return normalized;
  }

  function normalizeRecordingHashHighlightEnabled(value) {
    return value === true;
  }

  function normalizeVimNavigationEnabled(value) {
    return value === true;
  }

  function normalizeBadgeCss(value) {
    if (typeof value !== "string") return defaultBadgeCss;
    const normalized = value.trim();
    return normalized || defaultBadgeCss;
  }

  function readBasecampThemeColors() {
    const rootStyles = window.getComputedStyle(document.documentElement);
    const themeColor = (rootStyles.getPropertyValue("--color-theme") || "").trim();
    const inkColor = (rootStyles.getPropertyValue("--color-ink") || "").trim();
    return { themeColor, inkColor };
  }

  function syncBasecampThemeColorsToSettings() {
    const ext = getExtensionApi();
    if (!ext || !ext.storage || !ext.storage.sync) return;

    const { themeColor, inkColor } = readBasecampThemeColors();
    if (!themeColor && !inkColor) return;
    if (themeColor === lastSyncedThemeColor && inkColor === lastSyncedInkColor) return;

    lastSyncedThemeColor = themeColor;
    lastSyncedInkColor = inkColor;
    ext.storage.sync.set(
      {
        basecampThemeColor: themeColor,
        basecampInkColor: inkColor
      },
      () => {
        // Intentionally ignore runtime errors: this sync is best-effort.
      }
    );
  }

  function getExtensionApi() {
    if (typeof browser !== "undefined") return browser;
    if (typeof chrome !== "undefined") return chrome;
    return null;
  }

  function openOptionsPage() {
    try {
      const ext = getExtensionApi();
      if (!ext || !ext.runtime) return false;
      if (!ext.runtime.id) return false;
      if (typeof ext.runtime.openOptionsPage === "function") {
        ext.runtime.openOptionsPage();
        return true;
      }
      if (typeof ext.runtime.getURL === "function") {
        const optionsUrl = ext.runtime.getURL("options.html");
        window.open(optionsUrl, "_blank", "noopener,noreferrer");
        return true;
      }
      return false;
    } catch (error) {
      console.warn("Failed to open extension settings:", error);
      return false;
    }
  }

  function setContextMenuHotkey(value) {
    const nextHotkey = normalizeContextMenuHotkey(value);
    if (nextHotkey === contextMenuHotkey) return;
    contextMenuHotkey = nextHotkey;
    if (overlayEl) {
      overlayEl.remove();
      overlayEl = null;
    }
    scheduleArticleRelabelBurst();
  }

  function setBreadcrumbHotkey(value) {
    const nextHotkey = normalizeBreadcrumbHotkey(value);
    if (nextHotkey === breadcrumbHotkey) return;
    breadcrumbHotkey = nextHotkey;
    if (overlayEl) {
      overlayEl.remove();
      overlayEl = null;
    }
    scheduleArticleRelabelBurst();
  }

  function setCreateActionHotkey(value) {
    const nextHotkey = normalizeCreateActionHotkey(value);
    if (nextHotkey === createActionHotkey) return;
    createActionHotkey = nextHotkey;
    if (overlayEl) {
      overlayEl.remove();
      overlayEl = null;
    }
    scheduleArticleRelabelBurst();
  }

  function ensureBadgeStyleElement() {
    if (badgeStyleEl) return badgeStyleEl;
    const styleEl = document.createElement("style");
    styleEl.setAttribute("id", "bcff-hotkey-badge-style");
    document.documentElement.appendChild(styleEl);
    badgeStyleEl = styleEl;
    return badgeStyleEl;
  }

  function setBadgeCss(value) {
    const nextCss = normalizeBadgeCss(value);
    if (nextCss === badgeCss && badgeStyleEl) return;
    badgeCss = nextCss;
    ensureBadgeStyleElement().textContent = badgeCss;
    scheduleArticleRelabelBurst();
  }

  function setRecordingHashHighlightEnabled(value) {
    const nextValue = normalizeRecordingHashHighlightEnabled(value);
    if (nextValue === recordingHashHighlightEnabled) return;
    recordingHashHighlightEnabled = nextValue;

    if (!recordingHashHighlightEnabled) {
      if (recordingHighlightRetryTimer) {
        window.clearTimeout(recordingHighlightRetryTimer);
        recordingHighlightRetryTimer = null;
      }
      if (recordingHighlightRaf) {
        window.cancelAnimationFrame(recordingHighlightRaf);
        recordingHighlightRaf = null;
      }
      recordingHighlightRetryCount = 0;
      clearRecordingHashHighlight();
      return;
    }

    scheduleRecordingHashHighlight();
  }

  function setVimNavigationEnabled(value) {
    vimNavigationEnabled = normalizeVimNavigationEnabled(value);
  }

  function loadSettings() {
    const ext = getExtensionApi();
    if (!ext || !ext.storage || !ext.storage.sync) return;
    ext.storage.sync.get(
      {
        contextMenuHotkey: defaultContextMenuHotkey,
        breadcrumbHotkey: defaultBreadcrumbHotkey,
        createActionHotkey: defaultCreateActionHotkey,
        badgeCss: defaultBadgeCss,
        basecampThemeColor: "",
        basecampInkColor: "",
        recordingHashHighlightEnabled: defaultRecordingHashHighlightEnabled,
        vimNavigationEnabled: defaultVimNavigationEnabled
      },
      (result) => {
        const runtimeError = ext.runtime && ext.runtime.lastError;
        if (runtimeError) {
          console.warn(`${marker} failed to load settings: ${runtimeError.message}`);
          return;
        }
        setContextMenuHotkey(result.contextMenuHotkey);
        setBreadcrumbHotkey(result.breadcrumbHotkey);
        setCreateActionHotkey(result.createActionHotkey);
        setBadgeCss(result.badgeCss);
        lastSyncedThemeColor = typeof result.basecampThemeColor === "string"
          ? result.basecampThemeColor
          : null;
        lastSyncedInkColor = typeof result.basecampInkColor === "string"
          ? result.basecampInkColor
          : null;
        syncBasecampThemeColorsToSettings();
        setRecordingHashHighlightEnabled(result.recordingHashHighlightEnabled);
        setVimNavigationEnabled(result.vimNavigationEnabled);
      }
    );
  }

  function subscribeToSettingsChanges() {
    const ext = getExtensionApi();
    if (!ext || !ext.storage || !ext.storage.onChanged || !ext.storage.onChanged.addListener) return;
    ext.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "sync" && areaName !== "local") return;
      if (changes.contextMenuHotkey) {
        setContextMenuHotkey(changes.contextMenuHotkey.newValue);
      }
      if (changes.breadcrumbHotkey) {
        setBreadcrumbHotkey(changes.breadcrumbHotkey.newValue);
      }
      if (changes.createActionHotkey) {
        setCreateActionHotkey(changes.createActionHotkey.newValue);
      }
      if (changes.badgeCss) {
        setBadgeCss(changes.badgeCss.newValue);
      }
      if (changes.recordingHashHighlightEnabled) {
        setRecordingHashHighlightEnabled(changes.recordingHashHighlightEnabled.newValue);
      }
      if (changes.vimNavigationEnabled) {
        setVimNavigationEnabled(changes.vimNavigationEnabled.newValue);
      }
    });
  }

  function scrollByPx(deltaY) {
    window.scrollBy({ top: deltaY, left: 0, behavior: "smooth" });
  }

  function scrollHalfPage(direction) {
    const halfPage = Math.max(120, Math.round(window.innerHeight * 0.5));
    scrollByPx(direction * halfPage);
  }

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
        `z-index: ${labelLayerDefaultZIndex}`
      ].join(";")
    );
    document.documentElement.appendChild(layer);
    labelLayerEl = layer;
    return labelLayerEl;
  }

  function ensureRecordingHighlightStyle() {
    if (recordingHighlightStyleEl) return recordingHighlightStyleEl;
    const styleEl = document.createElement("style");
    styleEl.setAttribute("id", "bcff-recording-highlight-style");
    styleEl.textContent = `
      .bcff-recording-highlight {
        background: linear-gradient(180deg, rgba(255, 231, 138, 0.45), rgba(255, 231, 138, 0.18));
        border-radius: 10px;
        outline: 2px solid rgba(245, 158, 11, 0.7);
        outline-offset: 3px;
        transition: background-color 220ms ease, outline-color 220ms ease;
      }
    `;
    document.documentElement.appendChild(styleEl);
    recordingHighlightStyleEl = styleEl;
    return recordingHighlightStyleEl;
  }

  function clearRecordingHashHighlight() {
    if (highlightedRecordingEl) {
      highlightedRecordingEl.classList.remove("bcff-recording-highlight");
    }
    highlightedRecordingEl = null;
    highlightedRecordingId = null;
  }

  function getRecordingIdFromHash() {
    const hash = (window.location.hash || "").replace(/^#/, "");
    const byDoubleUnderscore = hash.match(/^__recording_(\d+)$/);
    if (byDoubleUnderscore) return byDoubleUnderscore[1];
    const bySinglePrefix = hash.match(/^recording_(\d+)$/);
    if (bySinglePrefix) return bySinglePrefix[1];
    return null;
  }

  function findRecordingElementById(recordingId) {
    if (!recordingId) return null;
    const direct = document.getElementById(`recording_${recordingId}`);
    if (direct) return direct;
    const anchor = document.getElementById(`__recording_${recordingId}`);
    if (anchor) {
      const article = anchor.closest("article.thread-entry.recording");
      if (article) return article;
    }
    return document.querySelector(`article.thread-entry.recording[data-recording-id="${recordingId}"]`);
  }

  function applyRecordingHashHighlight() {
    if (!recordingHashHighlightEnabled) {
      clearRecordingHashHighlight();
      return false;
    }

    const recordingId = getRecordingIdFromHash();
    if (!recordingId) {
      clearRecordingHashHighlight();
      return false;
    }

    if (
      highlightedRecordingEl &&
      highlightedRecordingId === recordingId &&
      highlightedRecordingEl.isConnected
    ) {
      return true;
    }

    const target = findRecordingElementById(recordingId);
    if (!target) {
      clearRecordingHashHighlight();
      return false;
    }

    ensureRecordingHighlightStyle();
    if (highlightedRecordingEl && highlightedRecordingEl !== target) {
      highlightedRecordingEl.classList.remove("bcff-recording-highlight");
    }
    highlightedRecordingEl = target;
    highlightedRecordingId = recordingId;
    highlightedRecordingEl.classList.add("bcff-recording-highlight");
    return true;
  }

  function queueRecordingHashHighlight(withRetry = false) {
    if (!recordingHashHighlightEnabled) return;
    if (recordingHighlightRaf) return;
    recordingHighlightRaf = window.requestAnimationFrame(() => {
      recordingHighlightRaf = null;
      const applied = applyRecordingHashHighlight();
      if (!withRetry) return;
      if (applied) return;
      if (!getRecordingIdFromHash()) return;
      if (recordingHighlightRetryCount >= 5) return;
      recordingHighlightRetryCount += 1;
      if (recordingHighlightRetryTimer) {
        window.clearTimeout(recordingHighlightRetryTimer);
      }
      recordingHighlightRetryTimer = window.setTimeout(() => {
        queueRecordingHashHighlight(true);
      }, 140);
    });
  }

  function scheduleRecordingHashHighlight() {
    if (!recordingHashHighlightEnabled) {
      clearRecordingHashHighlight();
      return;
    }
    if (recordingHighlightRetryTimer) {
      window.clearTimeout(recordingHighlightRetryTimer);
      recordingHighlightRetryTimer = null;
    }
    recordingHighlightRetryCount = 0;
    queueRecordingHashHighlight(true);
  }

  function hasVisibleExpandedToolbarMenu() {
    const expandedSheets = document.querySelectorAll(".nav-menu__sheet.expanded_content");
    return Array.from(expandedSheets).some((sheet) => isElementVisible(sheet));
  }

  function getTopOcclusionBoundary() {
    const mainNav = document.querySelector('nav[aria-label="Main"]');
    if (!mainNav || !isElementVisible(mainNav)) return 0;
    const rect = mainNav.getBoundingClientRect();
    if (rect.bottom <= 0) return 0;
    return Math.max(0, Math.ceil(rect.bottom));
  }

  function isElementVisible(element) {
    if (!element || !element.isConnected) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) return false;
    const style = window.getComputedStyle(element);
    return style.visibility !== "hidden" && style.display !== "none";
  }

  function isNativeJumpMenuOpen() {
    const jumpSheet = document.querySelector(".modal-sheet--jump-menu");
    if (jumpSheet && isElementVisible(jumpSheet)) return true;

    const jumpInput = document.querySelector("input.jump-menu__input-field");
    if (jumpInput && isElementVisible(jumpInput)) return true;

    const active = document.activeElement;
    if (active && active.classList && active.classList.contains("jump-menu__input-field")) return true;

    return false;
  }

  function isBlockingDialogOpen() {
    const modalNodes = Array.from(
      document.querySelectorAll("bc-modal[opened], .modal-sheet, [role='dialog'][aria-modal='true']")
    );
    for (const node of modalNodes) {
      if (!isElementVisible(node)) continue;
      if (node.closest("bc-modal.stack--modal")) continue;
      return true;
    }
    return false;
  }

  function getVisibleBlockingDialogElement() {
    const modalNodes = Array.from(
      document.querySelectorAll("bc-modal[opened], .modal-sheet, [role='dialog'][aria-modal='true']")
    );
    for (const node of modalNodes) {
      if (!isElementVisible(node)) continue;
      if (node.closest("bc-modal.stack--modal")) continue;
      return node;
    }
    return null;
  }

  function closeBlockingDialog() {
    const dialog = getVisibleBlockingDialogElement();
    if (!dialog) return false;
    if (isTypingTarget(document.activeElement)) return false;

    const closeCandidates = Array.from(
      dialog.querySelectorAll(
        [
          "button[aria-label*='close' i]",
          "a[aria-label*='close' i]",
          "button[title*='close' i]",
          "a[title*='close' i]",
          ".modal-sheet__close"
        ].join(", ")
      )
    );
    const visibleClose = closeCandidates.find((el) => isElementVisible(el));
    if (visibleClose) {
      visibleClose.click();
      return true;
    }

    const cancelCandidates = Array.from(dialog.querySelectorAll("a, button"));
    const cancelControl = cancelCandidates.find((el) => {
      if (!isElementVisible(el)) return false;
      const text = (el.textContent || "").trim().toLowerCase();
      return text === "cancel";
    });
    if (cancelControl) {
      cancelControl.click();
      return true;
    }

    return false;
  }

  function getPrimaryLinkFromArticle(article) {
    return article.querySelector(":scope > a[href]");
  }

  function isProjectsHomePage() {
    return /^\/\d+\/projects\/?$/.test(window.location.pathname);
  }

  function isMyBookmarksPage() {
    return /^\/\d+\/my\/bookmarks\/?$/.test(window.location.pathname);
  }

  function isMyAssignmentsPage() {
    return /^\/\d+\/my\/assignments\/?$/.test(window.location.pathname);
  }

  function isProjectDetailsPage() {
    return /^\/\d+\/projects\/\d+\/?$/.test(window.location.pathname);
  }

  function isTodoSetPage() {
    return /^\/\d+\/buckets\/\d+\/todosets\/\d+\/?$/.test(window.location.pathname);
  }

  function isKanbanBoardPage() {
    return /^\/\d+\/buckets\/\d+\/card_tables\/\d+\/?$/.test(window.location.pathname);
  }

  function isKanbanColumnPage() {
    return /^\/\d+\/buckets\/\d+\/card_tables\/columns\/\d+\/?$/.test(window.location.pathname);
  }

  function getVisibleArticlesWithLinks() {
    const articles = Array.from(document.querySelectorAll("article"));
    const result = [];

    for (const article of articles) {
      if (!isElementVisible(article)) continue;
      const link = getPrimaryLinkFromArticle(article);
      if (!link) continue;
      result.push({ source: "readings", targetEl: article, article, link });
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function getVisiblePermaToolbar() {
    const asides = Array.from(document.querySelectorAll("aside.perma-toolbar"));
    return asides.find((aside) => isElementVisible(aside)) || null;
  }

  function getToolbarToggle(toolbar) {
    if (!toolbar) return null;
    return (
      toolbar.querySelector("button.action-sheet__expansion-toggle") ||
      toolbar.querySelector('button[aria-label="Options menu"]')
    );
  }

  function getToolbarContent(toolbar) {
    if (!toolbar) return null;
    return toolbar.querySelector(".action-sheet__content");
  }

  function isToolbarMenuOpen(toolbar) {
    const toggle = getToolbarToggle(toolbar);
    const content = getToolbarContent(toolbar);
    if (!toggle || !content) return false;
    if (toggle.getAttribute("aria-expanded") === "true") return true;
    return isElementVisible(content);
  }

  function openToolbarMenu() {
    const toolbar = getVisiblePermaToolbar();
    if (!toolbar) return false;
    if (isToolbarMenuOpen(toolbar)) return true;
    const toggle = getToolbarToggle(toolbar);
    if (!toggle) return false;
    toggle.click();
    return true;
  }

  function closeToolbarMenu() {
    const toolbar = getVisiblePermaToolbar();
    if (!toolbar || !isToolbarMenuOpen(toolbar)) return false;

    const closeButton =
      toolbar.querySelector("button.action-sheet__close") ||
      toolbar.querySelector('button[aria-label="Close menu"]');
    if (closeButton && isElementVisible(closeButton)) {
      closeButton.click();
      return true;
    }

    const toggle = getToolbarToggle(toolbar);
    if (toggle) {
      toggle.click();
      return true;
    }

    return false;
  }

  function toggleToolbarMenu() {
    const toolbar = getVisiblePermaToolbar();
    if (!toolbar) return false;
    if (isToolbarMenuOpen(toolbar)) {
      return closeToolbarMenu();
    }
    return openToolbarMenu();
  }

  function getVisibleToolbarMenuItems() {
    const toolbar = getVisiblePermaToolbar();
    if (!toolbar || !isToolbarMenuOpen(toolbar)) return [];

    const content = getToolbarContent(toolbar);
    if (!content) return [];

    const candidates = Array.from(
      content.querySelectorAll("a.action-sheet__action, button.action-sheet__action")
    );
    const result = [];

    for (const item of candidates) {
      if (!isElementVisible(item)) continue;
      result.push({ source: "menu", targetEl: item, link: item });
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function getVisibleCreateActionTarget() {
    const main = document.querySelector("main");
    if (!main) return null;
    const topOcclusionBoundary = getTopOcclusionBoundary();
    const maxTopPx = topOcclusionBoundary + createActionTopZonePx;

    const candidates = Array.from(main.querySelectorAll("a[href], button"));
    const matches = [];
    const seenKeys = new Set();
    for (const candidate of candidates) {
      if (!isElementVisible(candidate)) continue;
      if (candidate.closest(".action-sheet, .action-list, .recording-breadcrumb__jump-menu")) continue;

      const text = (candidate.textContent || "").trim();
      const ariaLabel = (candidate.getAttribute("aria-label") || "").trim();
      const label = text || ariaLabel;
      if (!label) continue;

      const href = candidate.tagName === "A" ? (candidate.getAttribute("href") || "") : "";
      const matchesText = /^(add|new)\b/i.test(label);
      const matchesNewHref = /\/new(?:[/?#]|$)/i.test(href);
      if (!matchesText && !matchesNewHref) continue;

      const rect = candidate.getBoundingClientRect();
      if (rect.top < topOcclusionBoundary || rect.top > maxTopPx) continue;
      const dedupeKey = `${candidate.tagName}:${href || label}:${Math.round(rect.top)}:${Math.round(rect.left)}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      matches.push({ candidate, rect });
    }

    if (matches.length === 0) return null;
    matches.sort((a, b) => {
      if (Math.abs(a.rect.top - b.rect.top) > 4) return a.rect.top - b.rect.top;
      return a.rect.left - b.rect.left;
    });

    return matches[0].candidate;
  }

  function openVisibleCreateAction() {
    const target = getVisibleCreateActionTarget();
    if (!target) return false;
    target.click();
    return true;
  }

  function getBreadcrumbHotkeyItems() {
    const links = getBreadcrumbLinks();
    return links.slice(0, maxLabelCandidates).map((link) => ({
      source: "breadcrumb",
      targetEl: link,
      link
    }));
  }

  function createHotkeyBadge(text, topPx, leftPx) {
    const label = document.createElement("div");
    label.className = "bcff-hotkey-badge";
    label.textContent = text;
    label.setAttribute(
      "style",
      [
        `top: ${topPx}px`,
        `left: ${leftPx}px`
      ].join(";")
    );
    return label;
  }

  function renderContextMenuHotkeyBadge(layer, topOcclusionBoundary) {
    const toolbar = getVisiblePermaToolbar();
    if (!toolbar) return;
    const toggle = getToolbarToggle(toolbar);
    if (!toggle || !isElementVisible(toggle)) return;

    const rect = toggle.getBoundingClientRect();
    const topPx = Math.max(8, rect.top + Math.min(16, Math.max(6, rect.height / 2 - 10)));
    const leftPx = Math.max(8, rect.left - 30);
    if (topPx < topOcclusionBoundary) return;

    layer.appendChild(createHotkeyBadge(contextMenuHotkey.toUpperCase(), topPx, leftPx));
  }

  function renderBreadcrumbModeEntryBadge(layer, topOcclusionBoundary) {
    if (breadcrumbModeActive) return;
    const breadcrumbNav = getBreadcrumbNav();
    if (!breadcrumbNav || !isElementVisible(breadcrumbNav)) return;
    const links = getBreadcrumbLinks();
    if (links.length === 0) return;

    const rect = breadcrumbNav.getBoundingClientRect();
    const topPx = Math.max(8, rect.top + Math.min(18, Math.max(8, rect.height / 2 - 10)));
    const leftPx = Math.min(window.innerWidth - 34, Math.max(8, rect.right + 8));
    if (topPx < topOcclusionBoundary) return;

    layer.appendChild(createHotkeyBadge(breadcrumbHotkey.toUpperCase(), topPx, leftPx));
  }

  function renderCreateActionHotkeyBadge(layer, topOcclusionBoundary) {
    const target = getVisibleCreateActionTarget();
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const topPx = Math.max(8, rect.top + Math.min(18, Math.max(8, rect.height / 2 - 10)));
    const leftPx = Math.max(8, rect.left - 30);
    if (topPx < topOcclusionBoundary) return;

    layer.appendChild(createHotkeyBadge(createActionHotkey.toUpperCase(), topPx, leftPx));
  }

  function getVisibleProjectLinks() {
    const stackModal = document.querySelector("bc-modal.stack--modal");
    const modalIsOpen = Boolean(stackModal && isElementVisible(stackModal));
    const container = modalIsOpen ? stackModal : document.querySelector("main");
    if (!container) return [];

    const selector = modalIsOpen
      ? 'a.card__link[href*="/projects/"], a.card__link[href*="/stacks/"]'
      : 'a.card__link[href*="/projects/"], a.card__link[href*="/stacks/"], a.stack__modal-link[href*="/stacks/"]';
    const result = [];
    const seenHrefs = new Set();
    const links = Array.from(container.querySelectorAll(selector));

    for (const link of links) {
      if (!isElementVisible(link)) continue;
      if (seenHrefs.has(link.href)) continue;
      seenHrefs.add(link.href);
      result.push({ source: "projects", targetEl: link, link });
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function getVisibleProjectToolLinks() {
    const articles = Array.from(
      document.querySelectorAll(".project-tools > article.card--app.card--docked")
    );
    const result = [];

    for (const article of articles) {
      if (!isElementVisible(article)) continue;
      const link = article.querySelector("a.card__link[href]");
      if (!link || !isElementVisible(link)) continue;
      result.push({ source: "project-tools", targetEl: article, link });
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function getVisibleKanbanColumnLinks() {
    const links = Array.from(document.querySelectorAll('main a[href*="/card_tables/columns/"]'));
    const seenHrefs = new Set();
    const filtered = [];

    for (const link of links) {
      if (!isElementVisible(link)) continue;
      if (link.getAttribute("href")?.includes("/edit")) continue;
      if (link.classList.contains("action-list__action")) continue;
      if (link.closest(".action-list, .action-sheet, .recording-breadcrumb__jump-menu")) continue;
      if (seenHrefs.has(link.href)) continue;

      const text = (link.textContent || "").trim();
      if (!text) continue;
      seenHrefs.add(link.href);
      filtered.push(link);
    }

    const tailMatcher = /^(shape up|not now|done)\b/i;
    const ordered = filtered.sort((a, b) => {
      const aText = (a.textContent || "").trim();
      const bText = (b.textContent || "").trim();
      const aTail = tailMatcher.test(aText) ? 1 : 0;
      const bTail = tailMatcher.test(bText) ? 1 : 0;
      if (aTail !== bTail) return aTail - bTail;

      const ar = a.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      if (Math.abs(ar.top - br.top) > 4) return ar.top - br.top;
      return ar.left - br.left;
    });

    return ordered.slice(0, maxLabelCandidates).map((link) => ({
      source: "kanban-board",
      targetEl: link,
      link
    }));
  }

  function getVisibleKanbanCardLinks() {
    const links = Array.from(document.querySelectorAll('main a.kanban-card__link[href*="/card_tables/cards/"]'));
    const result = [];
    const seenHrefs = new Set();

    for (const link of links) {
      if (!isElementVisible(link)) continue;
      if (seenHrefs.has(link.href)) continue;
      seenHrefs.add(link.href);
      result.push({ source: "kanban-column", targetEl: link, link });
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function getVisibleBookmarkLinks() {
    const container = document.querySelector("main");
    if (!container) return [];
    const links = Array.from(container.querySelectorAll("a[href]"));
    const result = [];
    const seenHrefs = new Set();

    for (const link of links) {
      if (!isElementVisible(link)) continue;
      if (seenHrefs.has(link.href)) continue;
      const text = (link.textContent || "").trim();
      if (!text) continue;
      seenHrefs.add(link.href);
      result.push({ source: "bookmarks", targetEl: link, link });
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function getVisibleAssignmentsTabs() {
    const tabs = Array.from(document.querySelectorAll("main .tabs a.tabs__item[href]"));
    const result = [];
    const seenHrefs = new Set();

    for (const tab of tabs) {
      if (!isElementVisible(tab)) continue;
      if (seenHrefs.has(tab.href)) continue;
      const text = (tab.textContent || "").trim();
      if (!text) continue;
      seenHrefs.add(tab.href);
      result.push({ source: "assignments-tab", targetEl: tab, link: tab });
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function getVisibleAssignmentsItemLinks() {
    const links = Array.from(document.querySelectorAll("main a[href]"));
    const result = [];
    const seenHrefs = new Set();

    for (const link of links) {
      if (!isElementVisible(link)) continue;
      if (link.closest(".tabs")) continue;
      if (link.classList.contains("todo__note")) continue;
      if (link.classList.contains("todo__comment")) continue;
      if (link.classList.contains("comments-balloon")) continue;
      if (link.classList.contains("todo__unassigned-unscheduled")) continue;
      if (link.classList.contains("todo__schedule")) continue;
      if (link.getAttribute("href")?.includes("/accountability_form/")) continue;
      if (link.getAttribute("href")?.includes("/my/assignments/completed")) continue;
      if (link.getAttribute("href")?.includes("schedule=true")) continue;
      if ((link.getAttribute("description") || "").toLowerCase().includes("change the schedule")) continue;
      if (
        link.previousElementSibling &&
        (link.previousElementSibling.className || "").toLowerCase().includes("calendar")
      ) {
        continue;
      }

      const text = (link.textContent || "").trim();
      if (!text) continue;
      if (text === "Note") continue;
      if (text === "Assign/Schedule…") continue;
      if (/^(mon|tue|wed|thu|fri|sat|sun),?\s+[a-z]{3}\s+\d{1,2}$/i.test(text)) continue;
      if (/^[a-z]{3}\s+\d{1,2},\s+\d{4}$/i.test(text)) continue;

      if (seenHrefs.has(link.href)) continue;
      seenHrefs.add(link.href);

      const targetEl =
        link.closest("label.checkbox") ||
        link.closest("li") ||
        link;
      result.push({ source: "assignments-item", targetEl, link });
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function getVisibleTodoSetTodoLinks() {
    const links = Array.from(document.querySelectorAll('main span.checkbox__content > a[href*="/todos/"]'));
    const result = [];
    const seenTodoIds = new Set();

    for (const link of links) {
      if (!isElementVisible(link)) continue;
      if (link.classList.contains("todo__note")) continue;
      if (link.classList.contains("todo__comment")) continue;
      if (link.classList.contains("comments-balloon")) continue;
      if (link.getAttribute("href")?.includes("/edit")) continue;

      const text = (link.textContent || "").trim();
      if (!text) continue;

      const todoIdMatch = link.href.match(/\/todos\/(\d+)(?:[/?#]|$)/);
      if (!todoIdMatch) continue;
      const todoId = todoIdMatch[1];
      if (seenTodoIds.has(todoId)) continue;
      seenTodoIds.add(todoId);

      const targetEl =
        link.closest("label.checkbox") ||
        link.closest("li") ||
        link.closest("article") ||
        link;
      result.push({ source: "todoset-todo", targetEl, link });
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function getVisibleTodoSetListLinks() {
    const links = Array.from(
      document.querySelectorAll('main h3.todolist__title a.todolist__permalink[href*="/todolists/"]')
    );
    const result = [];
    const seenHrefs = new Set();

    for (const link of links) {
      if (!isElementVisible(link)) continue;
      if (seenHrefs.has(link.href)) continue;
      const text = (link.textContent || "").trim();
      if (!text) continue;
      seenHrefs.add(link.href);
      result.push({ source: "todoset-list", targetEl: link, link });
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function getVisibleHotkeyItems() {
    if (isNativeJumpMenuOpen()) {
      return [];
    }

    if (breadcrumbModeActive) {
      return getBreadcrumbHotkeyItems();
    }

    const menuItems = getVisibleToolbarMenuItems();
    if (menuItems.length > 0) {
      return menuItems;
    }

    if (isKanbanColumnPage()) {
      return getVisibleKanbanCardLinks();
    }

    if (isKanbanBoardPage()) {
      return getVisibleKanbanColumnLinks();
    }

    if (isMyAssignmentsPage()) {
      const tabs = getVisibleAssignmentsTabs();
      const items = getVisibleAssignmentsItemLinks();
      return [...tabs, ...items].slice(0, maxLabelCandidates);
    }

    if (isTodoSetPage()) {
      const todoLinks = getVisibleTodoSetTodoLinks();
      if (todoLinks.length > 0) return todoLinks;
      return getVisibleTodoSetListLinks();
    }

    if (isMyBookmarksPage()) {
      return getVisibleBookmarkLinks();
    }

    if (isProjectDetailsPage()) {
      return getVisibleProjectToolLinks();
    }
    if (isProjectsHomePage()) {
      return getVisibleProjectLinks();
    }
    return getVisibleArticlesWithLinks();
  }

  function renderHotkeyLabels() {
    const layer = ensureLabelLayer();
    layer.style.zIndex = hasVisibleExpandedToolbarMenu()
      ? labelLayerBelowMenuZIndex
      : labelLayerDefaultZIndex;
    layer.textContent = "";
    labeledItems = [];
    if (isBlockingDialogOpen()) {
      return;
    }
    const topOcclusionBoundary = getTopOcclusionBoundary();

    const visibleItems = getVisibleHotkeyItems();
    const itemsForLabeling = [];
    visibleItems.forEach((item) => {
      const rect = item.targetEl.getBoundingClientRect();
      const isProjectsItem = item.source === "projects" || item.source === "project-tools";
      const isMenuItem = item.source === "menu";
      const isAssignmentsTab = item.source === "assignments-tab";
      const isBreadcrumb = item.source === "breadcrumb";
      const topPx = isProjectsItem
        ? Math.max(8, rect.top )
        : isMenuItem
        ? Math.max(8, rect.top + 8)
        : isAssignmentsTab
        ? Math.max(8, rect.top - 12)
        : isBreadcrumb
        ? Math.max(8, rect.top + Math.min(18, Math.max(8, rect.height / 2 - 10)))
        : Math.max(8, rect.top + Math.min(18, Math.max(8, rect.height / 2 - 10)));
      const leftPx = isProjectsItem
        ? Math.max(8, rect.left)
        : isMenuItem
        ? Math.max(8, rect.left - 28)
        : isAssignmentsTab
        ? Math.max(8, rect.left + rect.width / 2 - 10)
        : isBreadcrumb
        ? Math.max(8, rect.left - 30)
        : Math.max(8, rect.left - 30);
      if (topPx < topOcclusionBoundary) return;
      itemsForLabeling.push({ item, topPx, leftPx });
    });

    itemsForLabeling.slice(0, articleHotkeys.length).forEach((entry, index) => {
      const digit = articleHotkeys[index];
      const { item, topPx, leftPx } = entry;
      const label = createHotkeyBadge(digit, topPx, leftPx);

      layer.appendChild(label);
      labeledItems.push({ digit, ...item });
    });

    renderContextMenuHotkeyBadge(layer, topOcclusionBoundary);
    renderBreadcrumbModeEntryBadge(layer, topOcclusionBoundary);
    renderCreateActionHotkeyBadge(layer, topOcclusionBoundary);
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
      renderHotkeyLabels();
    });
  }

  function scheduleArticleRelabelBurst() {
    scheduleArticleRelabel();
    [80, 180, 320, 500].forEach((delayMs) => {
      window.setTimeout(scheduleArticleRelabel, delayMs);
    });
  }

  function openLabeledItem(digit) {
    const entry = labeledItems.find((item) => item.digit === digit);
    if (!entry) return false;

    if (entry.source === "readings") {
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

    if (entry.source === "projects") {
      const href = (entry.link.getAttribute("href") || entry.link.href || "").trim();
      if (/\/stacks\/\d+(?:[/?#]|$)/.test(href)) {
        const eventBase = { bubbles: true, cancelable: true, composed: true, view: window };
        if (typeof PointerEvent === "function") {
          entry.link.dispatchEvent(
            new PointerEvent("pointerdown", {
              ...eventBase,
              pointerId: 1,
              pointerType: "mouse",
              isPrimary: true,
              button: 0,
              buttons: 1
            })
          );
          entry.link.dispatchEvent(
            new PointerEvent("pointerup", {
              ...eventBase,
              pointerId: 1,
              pointerType: "mouse",
              isPrimary: true,
              button: 0,
              buttons: 0
            })
          );
        }
        entry.link.dispatchEvent(new MouseEvent("mousedown", { ...eventBase, button: 0, buttons: 1 }));
        entry.link.dispatchEvent(new MouseEvent("mouseup", { ...eventBase, button: 0, buttons: 0 }));
        entry.link.dispatchEvent(new MouseEvent("click", { ...eventBase, button: 0, buttons: 0 }));
        scheduleArticleRelabelBurst();
        return true;
      }
    }

    entry.link.click();
    return true;
  }

  function closeOpenProjectsStack() {
    if (!isProjectsHomePage()) return false;
    const closeLink = document.querySelector("bc-modal.stack--modal a.stack__close");
    if (!closeLink || !isElementVisible(closeLink)) return false;
    closeLink.click();
    return true;
  }

  function getBreadcrumbNav() {
    return (
      document.querySelector('main nav[aria-label="Breadcrumb"]') ||
      document.querySelector('main nav[aria-label*="breadcrumb" i]') ||
      document.querySelector('nav[aria-label="Breadcrumb"]') ||
      document.querySelector('nav[aria-label*="breadcrumb" i]')
    );
  }

  function getBreadcrumbLinks() {
    const breadcrumbNav = getBreadcrumbNav();
    if (!breadcrumbNav) return [];

    const candidates = Array.from(breadcrumbNav.querySelectorAll("a[href]"));
    const result = [];
    const seenHrefs = new Set();

    const sortedCandidates = candidates
      .filter((link) => {
        if (!isElementVisible(link)) return false;
        const text = (link.textContent || "").trim();
        if (!text) return false;
        if (link.classList.contains("recording-breadcrumb__jump-action")) return false;
        return true;
      })
      .sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        if (Math.abs(ra.top - rb.top) > 4) return ra.top - rb.top;
        return ra.left - rb.left;
      });

    for (const link of sortedCandidates) {
      if (!isElementVisible(link)) continue;
      if (seenHrefs.has(link.href)) continue;
      seenHrefs.add(link.href);
      result.push(link);
      if (result.length >= maxLabelCandidates) break;
    }

    return result;
  }

  function openBreadcrumbByDigit(digit) {
    const index = articleHotkeys.indexOf(digit);
    if (index < 0) return false;
    const links = getBreadcrumbLinks();
    const targetLink = links[index];
    if (!targetLink) return false;
    window.location.assign(targetLink.href);
    return true;
  }

  function enterBreadcrumbMode() {
    if (getBreadcrumbLinks().length === 0) return false;
    if (breadcrumbModeActive) return true;
    breadcrumbModeActive = true;
    scheduleArticleRelabelBurst();
    return true;
  }

  function exitBreadcrumbMode() {
    if (!breadcrumbModeActive) return false;
    breadcrumbModeActive = false;
    scheduleArticleRelabelBurst();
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
        "padding: max(8px, min(24px, 3vh))",
        "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
      ].join(";")
    );

    const panel = document.createElement("div");
    panel.setAttribute(
      "style",
      [
        "width: min(520px, calc(100vw - 16px))",
        "max-height: calc(100vh - 16px)",
        "background: #ffffff",
        "border-radius: 12px",
        "padding: 18px 20px",
        "box-shadow: 0 16px 48px rgba(0, 0, 0, 0.35)",
        "display: flex",
        "flex-direction: column",
        "overflow: hidden"
      ].join(";")
    );

    const title = document.createElement("h2");
    title.textContent = "Basecamp hotkeys";
    title.setAttribute(
      "style",
      "margin: 0 0 12px; font-size: 20px; line-height: 1.2; color: #111827"
    );
    panel.appendChild(title);

    const list = document.createElement("ul");
    list.setAttribute(
      "style",
      "margin: 0; padding: 0; list-style: none; overflow: auto; min-height: 0; flex: 1 1 auto"
    );

    getCommands().forEach((command) => {
      const item = document.createElement("li");
      item.setAttribute(
        "style",
        "display: flex; gap: 10px; align-items: flex-start; flex-wrap: wrap; padding: 8px 0; border-top: 1px solid #e5e7eb"
      );

      const keys = document.createElement("code");
      keys.textContent = command.keys;
      keys.setAttribute(
        "style",
        "display: inline-block; min-width: 88px; font-size: 13px; color: #111827; background: #f3f4f6; border-radius: 6px; padding: 2px 6px"
      );

      const description = document.createElement("span");
      description.textContent = command.description;
      description.setAttribute("style", "font-size: 14px; color: #374151; flex: 1 1 220px");

      item.appendChild(keys);
      item.appendChild(description);
      list.appendChild(item);
    });

    panel.appendChild(list);

    const ext = getExtensionApi();
    if (ext && ext.runtime) {
      const settingsWrap = document.createElement("p");
      settingsWrap.setAttribute(
        "style",
        "margin: 10px 0 0; padding-top: 10px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #374151; flex: 0 0 auto"
      );

      const settingsButton = document.createElement("button");
      settingsButton.type = "button";
      settingsButton.textContent = "Open extension settings";
      settingsButton.setAttribute(
        "style",
        [
          "border: 0",
          "background: transparent",
          "padding: 0",
          "color: #1d4ed8",
          "text-decoration: underline",
          "font-size: 14px",
          "cursor: pointer"
        ].join(";")
      );
      settingsButton.addEventListener("click", () => {
        openOptionsPage();
      });

      settingsWrap.appendChild(settingsButton);
      panel.appendChild(settingsWrap);
    }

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

  function goToAccountRoute(route) {
    const accountId = getAccountId();
    if (!accountId) {
      console.warn(`${marker} cannot resolve account id`);
      return;
    }

    const targetUrl = `${window.location.protocol}//${window.location.host}/${accountId}/${route}`;
    console.log(`${marker} navigate -> ${targetUrl}`);
    window.location.assign(targetUrl);
  }

  ensureBadgeStyleElement().textContent = badgeCss;
  loadSettings();
  subscribeToSettingsChanges();
  syncBasecampThemeColorsToSettings();
  scheduleRecordingHashHighlight();
  renderHotkeyLabels();
  window.addEventListener("scroll", scheduleArticleRelabel, { passive: true });
  window.addEventListener("resize", scheduleArticleRelabel);
  window.addEventListener("hashchange", scheduleRecordingHashHighlight);
  const articleObserver = new MutationObserver(() => {
    scheduleArticleRelabel();
    if (recordingHashHighlightEnabled && window.location.hash.includes("recording_")) {
      queueRecordingHashHighlight();
    }
  });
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
      if (isNativeJumpMenuOpen()) return;
      if (closeBlockingDialog()) {
        event.preventDefault();
        return;
      }
      closeOpenProjectsStack();
      closeToolbarMenu();
      hideOverlay();
      exitBreadcrumbMode();
      resetSequence();
      clearFocusAndSelection();
      event.preventDefault();
    },
    true
  );

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey) return;
    if (isNativeJumpMenuOpen()) return;
    if (isTypingTarget(event.target)) return;

    if (!event.altKey && !event.shiftKey) {
      const digit = digitByCode[event.code];
      if (!digit) {
        // Continue to other hotkeys if this key is not a digit.
      } else {
        if (breadcrumbModeActive) {
          event.preventDefault();
          const openedBreadcrumb = openBreadcrumbByDigit(digit);
          if (openedBreadcrumb) {
            exitBreadcrumbMode();
          }
          return;
        }

        const opened = openLabeledItem(digit);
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

    if (key === contextMenuHotkey) {
      event.preventDefault();
      resetSequence();
      const toggled = toggleToolbarMenu();
      if (toggled) {
        scheduleArticleRelabelBurst();
      }
      return;
    }

    if (key === createActionHotkey) {
      event.preventDefault();
      resetSequence();
      const opened = openVisibleCreateAction();
      if (opened) {
        scheduleArticleRelabelBurst();
      }
      return;
    }

    if (key === "[") {
      event.preventDefault();
      resetSequence();
      window.history.back();
      return;
    }

    if (key === "]") {
      event.preventDefault();
      resetSequence();
      window.history.forward();
      return;
    }

    if (key === "escape") {
      hideOverlay();
      exitBreadcrumbMode();
      resetSequence();
      return;
    }

    if (vimNavigationEnabled && !pendingKey) {
      if (key === "j") {
        event.preventDefault();
        scrollByPx(vimScrollStepPx);
        return;
      }

      if (key === "k") {
        event.preventDefault();
        scrollByPx(-vimScrollStepPx);
        return;
      }

      if (key === "d") {
        event.preventDefault();
        scrollHalfPage(1);
        return;
      }

      if (key === "u") {
        event.preventDefault();
        scrollHalfPage(-1);
        return;
      }
    }

    if (!pendingKey && key === "g") {
      pendingKey = "g";
      pendingKeyTimer = window.setTimeout(resetSequence, sequenceTimeoutMs);
      return;
    }

    if (key === breadcrumbHotkey && pendingKey !== "g") {
      event.preventDefault();
      resetSequence();
      if (breadcrumbModeActive) {
        exitBreadcrumbMode();
      } else {
        enterBreadcrumbMode();
      }
      return;
    }

    if (pendingKey === "g" && key === "h") {
      event.preventDefault();
      resetSequence();
      goToReadings();
      return;
    }

    if (pendingKey === "g" && key === "b") {
      event.preventDefault();
      resetSequence();
      goToAccountRoute("my/bookmarks");
      return;
    }

    if (pendingKey === "g" && key === "d") {
      event.preventDefault();
      resetSequence();
      goToProjects();
      return;
    }

    if (pendingKey === "g" && key === "l") {
      event.preventDefault();
      resetSequence();
      goToAccountRoute("lineup");
      return;
    }

    if (pendingKey === "g" && key === "p") {
      event.preventDefault();
      resetSequence();
      goToAccountRoute("circles");
      return;
    }

    if (pendingKey === "g" && key === "a") {
      event.preventDefault();
      resetSequence();
      goToAccountRoute("reports/progress");
      return;
    }

    if (pendingKey === "g" && key === "s") {
      event.preventDefault();
      resetSequence();
      goToAccountRoute("my/assignments");
      return;
    }

    if (pendingKey === "g" && key === "f") {
      event.preventDefault();
      resetSequence();
      goToAccountRoute("search");
      return;
    }

    resetSequence();
  });
})();
