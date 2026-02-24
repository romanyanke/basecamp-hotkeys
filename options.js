(function () {
  const defaultSettings = {
    contextMenuHotkey: "q",
    breadcrumbHotkey: "b",
    createActionHotkey: "n",
    recordingHashHighlightEnabled: false,
    vimNavigationEnabled: false
  };
  const contextMenuReservedHotkeys = new Set(["g", "b", "h", "d", "l", "p", "a", "s", "f", "j", "k", "u"]);
  const breadcrumbReservedHotkeys = new Set(["g", "h", "d", "l", "p", "a", "s", "f", "j", "k", "u"]);
  const createActionReservedHotkeys = new Set(["g", "b", "h", "d", "l", "p", "a", "s", "f", "j", "k", "u"]);
  const forbiddenPunctuationHotkeys = new Set(["[", "]", "?", "/"]);
  const contextMenuHotkeyCaptureButton = document.getElementById("context-menu-hotkey-capture");
  const breadcrumbHotkeyCaptureButton = document.getElementById("breadcrumb-hotkey-capture");
  const createActionHotkeyCaptureButton = document.getElementById("create-action-hotkey-capture");
  const recordingHashHighlightEnabledField = document.getElementById("recording-hash-highlight-enabled");
  const vimNavigationEnabledField = document.getElementById("vim-navigation-enabled");
  const resetButton = document.getElementById("reset-button");
  const exportButton = document.getElementById("export-button");
  const importButton = document.getElementById("import-button");
  const importFileField = document.getElementById("import-file");
  const form = document.getElementById("settings-form");
  const statusEl = document.getElementById("status");
  let contextMenuHotkey = defaultSettings.contextMenuHotkey;
  let breadcrumbHotkey = defaultSettings.breadcrumbHotkey;
  let createActionHotkey = defaultSettings.createActionHotkey;
  let hotkeyCaptureMode = null;
  let autosaveTimer = null;

  function getExtensionApi() {
    if (typeof browser !== "undefined") return browser;
    if (typeof chrome !== "undefined") return chrome;
    return null;
  }

  function getContextMenuHotkeyValidationMessage(
    value,
    nextBreadcrumbHotkey = breadcrumbHotkey,
    nextCreateActionHotkey = createActionHotkey
  ) {
    if (typeof value !== "string" || value.length !== 1) {
      return "Hotkey must be a single letter.";
    }

    const key = value.toLowerCase();
    if (!/^[a-z]$/.test(key)) {
      return "Digits and special keys are not allowed.";
    }
    if (key === nextBreadcrumbHotkey || key === nextCreateActionHotkey) {
      return "Hotkeys must be different.";
    }
    if (contextMenuReservedHotkeys.has(key) || forbiddenPunctuationHotkeys.has(key)) {
      return `The "${key}" hotkey is already used and cannot be assigned.`;
    }
    return "";
  }

  function getBreadcrumbHotkeyValidationMessage(
    value,
    nextContextMenuHotkey = contextMenuHotkey,
    nextCreateActionHotkey = createActionHotkey
  ) {
    if (typeof value !== "string" || value.length !== 1) {
      return "Hotkey must be a single letter.";
    }

    const key = value.toLowerCase();
    if (!/^[a-z]$/.test(key)) {
      return "Digits and special keys are not allowed.";
    }
    if (key === nextContextMenuHotkey || key === nextCreateActionHotkey) {
      return "Hotkeys must be different.";
    }
    if (breadcrumbReservedHotkeys.has(key) || forbiddenPunctuationHotkeys.has(key)) {
      return `The "${key}" hotkey is already used and cannot be assigned.`;
    }
    return "";
  }

  function getCreateActionHotkeyValidationMessage(
    value,
    nextContextMenuHotkey = contextMenuHotkey,
    nextBreadcrumbHotkey = breadcrumbHotkey
  ) {
    if (typeof value !== "string" || value.length !== 1) {
      return "Hotkey must be a single letter.";
    }

    const key = value.toLowerCase();
    if (!/^[a-z]$/.test(key)) {
      return "Digits and special keys are not allowed.";
    }
    if (key === nextContextMenuHotkey || key === nextBreadcrumbHotkey) {
      return "Hotkeys must be different.";
    }
    if (createActionReservedHotkeys.has(key) || forbiddenPunctuationHotkeys.has(key)) {
      return `The "${key}" hotkey is already used and cannot be assigned.`;
    }
    return "";
  }

  function normalizeContextMenuHotkey(
    value,
    nextBreadcrumbHotkey = breadcrumbHotkey,
    nextCreateActionHotkey = createActionHotkey
  ) {
    if (typeof value !== "string") return defaultSettings.contextMenuHotkey;
    const normalized = value.trim().toLowerCase();
    if (getContextMenuHotkeyValidationMessage(normalized, nextBreadcrumbHotkey, nextCreateActionHotkey)) {
      return defaultSettings.contextMenuHotkey;
    }
    return normalized;
  }

  function normalizeBreadcrumbHotkey(
    value,
    nextContextMenuHotkey = contextMenuHotkey,
    nextCreateActionHotkey = createActionHotkey
  ) {
    if (typeof value !== "string") return defaultSettings.breadcrumbHotkey;
    const normalized = value.trim().toLowerCase();
    if (getBreadcrumbHotkeyValidationMessage(normalized, nextContextMenuHotkey, nextCreateActionHotkey)) {
      return defaultSettings.breadcrumbHotkey;
    }
    return normalized;
  }

  function normalizeCreateActionHotkey(
    value,
    nextContextMenuHotkey = contextMenuHotkey,
    nextBreadcrumbHotkey = breadcrumbHotkey
  ) {
    if (typeof value !== "string") return defaultSettings.createActionHotkey;
    const normalized = value.trim().toLowerCase();
    if (getCreateActionHotkeyValidationMessage(normalized, nextContextMenuHotkey, nextBreadcrumbHotkey)) {
      return defaultSettings.createActionHotkey;
    }
    return normalized;
  }

  function normalizeRecordingHashHighlightEnabled(value) {
    return value === true;
  }

  function normalizeVimNavigationEnabled(value) {
    return value === true;
  }

  function normalizeSettings(rawSettings) {
    const source = rawSettings && typeof rawSettings === "object" ? rawSettings : {};
    const normalizedCreateActionHotkey = normalizeCreateActionHotkey(
      source.createActionHotkey,
      defaultSettings.contextMenuHotkey,
      defaultSettings.breadcrumbHotkey
    );
    let normalizedBreadcrumbHotkey = normalizeBreadcrumbHotkey(
      source.breadcrumbHotkey,
      defaultSettings.contextMenuHotkey,
      normalizedCreateActionHotkey
    );
    const normalizedContextMenuHotkey = normalizeContextMenuHotkey(
      source.contextMenuHotkey,
      normalizedBreadcrumbHotkey,
      normalizedCreateActionHotkey
    );
    normalizedBreadcrumbHotkey = normalizeBreadcrumbHotkey(
      source.breadcrumbHotkey,
      normalizedContextMenuHotkey,
      normalizedCreateActionHotkey
    );
    const finalCreateActionHotkey = normalizeCreateActionHotkey(
      source.createActionHotkey,
      normalizedContextMenuHotkey,
      normalizedBreadcrumbHotkey
    );
    return {
      contextMenuHotkey: normalizedContextMenuHotkey,
      breadcrumbHotkey: normalizedBreadcrumbHotkey,
      createActionHotkey: finalCreateActionHotkey,
      recordingHashHighlightEnabled: normalizeRecordingHashHighlightEnabled(
        source.recordingHashHighlightEnabled
      ),
      vimNavigationEnabled: normalizeVimNavigationEnabled(source.vimNavigationEnabled)
    };
  }

  function renderHotkeyCaptureButton() {
    const contextMenuCapturing = hotkeyCaptureMode === "contextMenu";
    const breadcrumbCapturing = hotkeyCaptureMode === "breadcrumb";
    const createActionCapturing = hotkeyCaptureMode === "createAction";

    contextMenuHotkeyCaptureButton.textContent =
      contextMenuCapturing
        ? "Press any letter… (Esc to cancel)"
        : `Press to change (current: ${contextMenuHotkey})`;
    breadcrumbHotkeyCaptureButton.textContent =
      breadcrumbCapturing
        ? "Press any letter… (Esc to cancel)"
        : `Press to change (current: ${breadcrumbHotkey})`;
    createActionHotkeyCaptureButton.textContent =
      createActionCapturing
        ? "Press any letter… (Esc to cancel)"
        : `Press to change (current: ${createActionHotkey})`;

    contextMenuHotkeyCaptureButton.classList.toggle("is-capturing", contextMenuCapturing);
    breadcrumbHotkeyCaptureButton.classList.toggle("is-capturing", breadcrumbCapturing);
    createActionHotkeyCaptureButton.classList.toggle("is-capturing", createActionCapturing);
    contextMenuHotkeyCaptureButton.setAttribute("aria-pressed", contextMenuCapturing ? "true" : "false");
    breadcrumbHotkeyCaptureButton.setAttribute("aria-pressed", breadcrumbCapturing ? "true" : "false");
    createActionHotkeyCaptureButton.setAttribute("aria-pressed", createActionCapturing ? "true" : "false");
  }

  function applySettingsToForm(settings) {
    contextMenuHotkey = settings.contextMenuHotkey;
    breadcrumbHotkey = settings.breadcrumbHotkey;
    createActionHotkey = settings.createActionHotkey;
    hotkeyCaptureMode = null;
    renderHotkeyCaptureButton();
    recordingHashHighlightEnabledField.checked = settings.recordingHashHighlightEnabled;
    vimNavigationEnabledField.checked = settings.vimNavigationEnabled;
  }

  function getSettingsFromForm() {
    return normalizeSettings({
      contextMenuHotkey,
      breadcrumbHotkey,
      createActionHotkey,
      recordingHashHighlightEnabled: recordingHashHighlightEnabledField.checked,
      vimNavigationEnabled: vimNavigationEnabledField.checked
    });
  }

  function readSettings(callback) {
    const ext = getExtensionApi();
    if (!ext || !ext.storage || !ext.storage.sync) {
      callback(new Error("Storage API is unavailable in this browser context."));
      return;
    }

    ext.storage.sync.get(defaultSettings, (result) => {
      const runtimeError = ext.runtime && ext.runtime.lastError;
      if (runtimeError) {
        callback(new Error(runtimeError.message));
        return;
      }
      callback(null, normalizeSettings(result));
    });
  }

  function writeSettings(settings, callback) {
    const ext = getExtensionApi();
    if (!ext || !ext.storage || !ext.storage.sync) {
      callback(new Error("Storage API is unavailable in this browser context."));
      return;
    }

    ext.storage.sync.set(settings, () => {
      const runtimeError = ext.runtime && ext.runtime.lastError;
      if (runtimeError) {
        callback(new Error(runtimeError.message));
        return;
      }
      callback(null);
    });
  }

  function saveSettingsFromForm(successMessage) {
    const normalizedSettings = getSettingsFromForm();
    applySettingsToForm(normalizedSettings);
    writeSettings(normalizedSettings, (error) => {
      if (error) {
        showStatus(`Failed to save settings: ${error.message}`, true);
        return;
      }
      if (successMessage) {
        showStatus(successMessage);
      }
    });
  }

  function scheduleAutosave() {
    if (autosaveTimer) {
      clearTimeout(autosaveTimer);
    }
    autosaveTimer = setTimeout(() => {
      autosaveTimer = null;
      saveSettingsFromForm("Settings saved.");
    }, 150);
  }

  function showStatus(text, isError) {
    statusEl.textContent = text;
    statusEl.style.color = isError ? "#b91c1c" : "#0f766e";
  }

  function loadSettings() {
    readSettings((error, settings) => {
      if (error) {
        applySettingsToForm(defaultSettings);
        showStatus(`Failed to load settings: ${error.message}`, true);
        return;
      }
      applySettingsToForm(settings);
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
  });

  contextMenuHotkeyCaptureButton.addEventListener("click", () => {
    hotkeyCaptureMode = "contextMenu";
    renderHotkeyCaptureButton();
    contextMenuHotkeyCaptureButton.focus();
  });

  breadcrumbHotkeyCaptureButton.addEventListener("click", () => {
    hotkeyCaptureMode = "breadcrumb";
    renderHotkeyCaptureButton();
    breadcrumbHotkeyCaptureButton.focus();
  });

  createActionHotkeyCaptureButton.addEventListener("click", () => {
    hotkeyCaptureMode = "createAction";
    renderHotkeyCaptureButton();
    createActionHotkeyCaptureButton.focus();
  });

  window.addEventListener(
    "keydown",
    (event) => {
      if (!hotkeyCaptureMode) return;

      event.preventDefault();
      event.stopPropagation();

      if (event.key === "Escape") {
        hotkeyCaptureMode = null;
        renderHotkeyCaptureButton();
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        hotkeyCaptureMode = null;
        renderHotkeyCaptureButton();
        window.alert("Hotkey must be a single letter without modifiers.");
        return;
      }

      const nextKey = String(event.key || "").toLowerCase();
      let reason = "";
      if (hotkeyCaptureMode === "contextMenu") {
        reason = getContextMenuHotkeyValidationMessage(nextKey);
      } else if (hotkeyCaptureMode === "breadcrumb") {
        reason = getBreadcrumbHotkeyValidationMessage(nextKey);
      } else {
        reason = getCreateActionHotkeyValidationMessage(nextKey);
      }
      const capturedField = hotkeyCaptureMode;
      hotkeyCaptureMode = null;
      if (reason) {
        renderHotkeyCaptureButton();
        window.alert(reason);
        return;
      }

      if (capturedField === "contextMenu") {
        contextMenuHotkey = nextKey;
      } else if (capturedField === "breadcrumb") {
        breadcrumbHotkey = nextKey;
      } else {
        createActionHotkey = nextKey;
      }
      renderHotkeyCaptureButton();
      scheduleAutosave();
    },
    true
  );

  recordingHashHighlightEnabledField.addEventListener("change", scheduleAutosave);
  vimNavigationEnabledField.addEventListener("change", scheduleAutosave);

  resetButton.addEventListener("click", () => {
    const defaults = normalizeSettings(defaultSettings);
    applySettingsToForm(defaults);
    writeSettings(defaults, (error) => {
      if (error) {
        showStatus(`Failed to reset settings: ${error.message}`, true);
        return;
      }
      showStatus("Settings reset to defaults.");
    });
  });

  exportButton.addEventListener("click", () => {
    readSettings((error, settings) => {
      if (error) {
        showStatus(`Failed to export settings: ${error.message}`, true);
        return;
      }

      const payload = {
        version: 1,
        settings
      };
      const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], {
        type: "application/json"
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "basecamp-hotkeys-settings.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showStatus("Settings exported.");
    });
  });

  importButton.addEventListener("click", () => {
    importFileField.click();
  });

  importFileField.addEventListener("change", () => {
    const [file] = importFileField.files || [];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "");
        const raw = JSON.parse(text);
        const imported = raw && typeof raw === "object" && raw.settings ? raw.settings : raw;
        const normalized = normalizeSettings(imported);
        applySettingsToForm(normalized);
        writeSettings(normalized, (error) => {
          if (error) {
            showStatus(`Failed to import settings: ${error.message}`, true);
            return;
          }
          showStatus("Settings imported.");
        });
      } catch (error) {
        showStatus(`Failed to import settings: ${error.message}`, true);
      } finally {
        importFileField.value = "";
      }
    };
    reader.onerror = () => {
      showStatus("Failed to read selected file.", true);
      importFileField.value = "";
    };
    reader.readAsText(file);
  });

  loadSettings();
})();
