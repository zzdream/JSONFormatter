(() => {
  const STORAGE_KEY = "json-formatter-settings-v1";
  const defaultSettings = {
    theme: "auto",
    language: "zh-CN",
    defaultExpandDepth: 2,
    enableRepair: true,
    showCopyButtons: true
  };
  const I18N = {
    "zh-CN": {
      title: "JSON Formatter",
      subtitle: "这些设置会应用到所有 JSON 页面与 DevTools 面板。",
      theme: "主题",
      language: "语言",
      depth: "默认展开层级",
      repair: "启用错误 JSON 修复",
      copy: "显示复制值按钮",
      save: "保存",
      reset: "重置",
      saved: "已保存",
      saveFailed: "保存失败",
      resetOk: "已恢复默认设置",
      resetFailed: "重置失败",
      loadFailed: "加载失败"
    },
    "en-US": {
      title: "JSON Formatter",
      subtitle: "Settings are applied to all JSON pages and DevTools panel.",
      theme: "Theme",
      language: "Language",
      depth: "Default expand depth",
      repair: "Enable invalid JSON repair",
      copy: "Show value copy button",
      save: "Save",
      reset: "Reset",
      saved: "Saved",
      saveFailed: "Save failed",
      resetOk: "Reset to defaults",
      resetFailed: "Reset failed",
      loadFailed: "Load failed"
    }
  };

  function getRefs() {
    return {
      theme: document.getElementById("theme"),
      language: document.getElementById("language"),
      defaultExpandDepth: document.getElementById("defaultExpandDepth"),
      enableRepair: document.getElementById("enableRepair"),
      showCopyButtons: document.getElementById("showCopyButtons"),
      saveBtn: document.getElementById("saveBtn"),
      resetBtn: document.getElementById("resetBtn"),
      status: document.getElementById("status"),
      titleText: document.getElementById("titleText"),
      subtitleText: document.getElementById("subtitleText"),
      themeLabel: document.getElementById("themeLabel"),
      languageLabel: document.getElementById("languageLabel"),
      depthLabel: document.getElementById("depthLabel"),
      repairLabel: document.getElementById("repairLabel"),
      copyLabel: document.getElementById("copyLabel")
    };
  }

  function t(lang, key) {
    const dict = I18N[lang] || I18N["en-US"];
    return dict[key] || key;
  }

  function getStoredSettings() {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], (result) => {
        resolve({ ...defaultSettings, ...(result[STORAGE_KEY] || {}) });
      });
    });
  }

  function saveStoredSettings(next) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: next }, resolve);
    });
  }

  function renderSettings(refs, data) {
    refs.theme.value = data.theme;
    refs.language.value = data.language;
    refs.defaultExpandDepth.value = String(data.defaultExpandDepth);
    refs.enableRepair.checked = Boolean(data.enableRepair);
    refs.showCopyButtons.checked = Boolean(data.showCopyButtons);
  }

  function collectSettings(refs) {
    return {
      theme: refs.theme.value,
      language: refs.language.value,
      defaultExpandDepth: Number(refs.defaultExpandDepth.value),
      enableRepair: Boolean(refs.enableRepair.checked),
      showCopyButtons: Boolean(refs.showCopyButtons.checked)
    };
  }

  function showStatus(refs, text, isError) {
    refs.status.textContent = text;
    refs.status.style.color = isError ? "#b91c1c" : "#065f46";
  }

  function applyI18n(refs, lang) {
    refs.titleText.textContent = t(lang, "title");
    refs.subtitleText.textContent = t(lang, "subtitle");
    refs.themeLabel.textContent = t(lang, "theme");
    refs.languageLabel.textContent = t(lang, "language");
    refs.depthLabel.textContent = t(lang, "depth");
    refs.repairLabel.textContent = t(lang, "repair");
    refs.copyLabel.textContent = t(lang, "copy");
    refs.saveBtn.textContent = t(lang, "save");
    refs.resetBtn.textContent = t(lang, "reset");
  }

  async function init() {
    const refs = getRefs();
    try {
      const stored = await getStoredSettings();
      renderSettings(refs, stored);
      applyI18n(refs, stored.language);
    } catch (_error) {
      showStatus(refs, t(defaultSettings.language, "loadFailed"), true);
    }

    refs.language.addEventListener("change", () => {
      applyI18n(refs, refs.language.value);
    });

    refs.saveBtn.addEventListener("click", async () => {
      try {
        await saveStoredSettings(collectSettings(refs));
        showStatus(refs, t(refs.language.value, "saved"));
      } catch (_error) {
        showStatus(refs, t(refs.language.value, "saveFailed"), true);
      }
    });

    refs.resetBtn.addEventListener("click", async () => {
      try {
        await saveStoredSettings({ ...defaultSettings });
        renderSettings(refs, defaultSettings);
        applyI18n(refs, defaultSettings.language);
        showStatus(refs, t(defaultSettings.language, "resetOk"));
      } catch (_error) {
        showStatus(refs, t(refs.language.value, "resetFailed"), true);
      }
    });
  }

  init();
})();
