(() => {
  const marker = "[basecamp-ff-hotkeys]";
  console.log(`${marker} hello world`);

  const sequenceTimeoutMs = 1200;
  let pendingKey = null;
  let pendingKeyTimer = null;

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
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (isTypingTarget(event.target)) return;

    const key = event.key.toLowerCase();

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
