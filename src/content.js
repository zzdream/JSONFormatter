(() => {
  const APP_FLAG = "data-json-formatter-mounted";
  const STORAGE_KEY = "json-formatter-settings-v1";
  const DEFAULT_SETTINGS = {
    theme: "auto",
    language: "zh-CN",
    defaultExpandDepth: 2,
    enableRepair: true,
    showCopyButtons: true
  };
  const settings = { ...DEFAULT_SETTINGS };
  const I18N = {
    "zh-CN": {
      title: "JSON Interface Formatter v0.5",
      expandAll: "全部展开",
      collapseAll: "全部折叠",
      copyJson: "复制 JSON",
      toggleTheme: "切换主题",
      copy: "复制",
      copiedRoot: "已复制根节点值",
      copiedAt: "已复制节点值: {path}",
      fullCopied: "已复制完整 JSON",
      copyFailed: "复制失败，可能被浏览器权限拦截",
      themeTip: "主题: {theme}",
      repaired: "检测到 JSON 格式问题，已自动修复。",
      synced: "已同步 popup 设置",
      arrayLabel: "数组",
      objectLabel: "对象"
    },
    "en-US": {
      title: "JSON Interface Formatter v0.5",
      expandAll: "Expand all",
      collapseAll: "Collapse all",
      copyJson: "Copy JSON",
      toggleTheme: "Toggle theme",
      copy: "Copy",
      copiedRoot: "Copied root value",
      copiedAt: "Copied value at {path}",
      fullCopied: "Full JSON copied",
      copyFailed: "Copy failed. Clipboard permission may be blocked.",
      themeTip: "Theme: {theme}",
      repaired: "Invalid JSON detected and repaired automatically.",
      synced: "Settings synced from popup",
      arrayLabel: "Array",
      objectLabel: "Object"
    }
  };

  let rootJsonData = null;
  let rootJsonText = "";
  let isMounted = false;

  function applySettingsPatch(source) {
    if (!source || typeof source !== "object") return;
    if (["auto", "light", "dark"].includes(source.theme)) settings.theme = source.theme;
    if (["zh-CN", "en-US"].includes(source.language)) settings.language = source.language;
    if ([1, 2, 3, 4].includes(source.defaultExpandDepth)) settings.defaultExpandDepth = source.defaultExpandDepth;
    if (typeof source.enableRepair === "boolean") settings.enableRepair = source.enableRepair;
    if (typeof source.showCopyButtons === "boolean") settings.showCopyButtons = source.showCopyButtons;
  }

  function t(key, values) {
    const dict = I18N[settings.language] || I18N["en-US"];
    let text = dict[key] || key;
    if (values) {
      Object.entries(values).forEach(([name, value]) => {
        text = text.replace(`{${name}}`, String(value));
      });
    }
    return text;
  }

  function hasChromeStorage() {
    return typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  }

  function loadFromChromeStorage() {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], (result) => {
        resolve(result[STORAGE_KEY] || null);
      });
    });
  }

  function saveToChromeStorage(next) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: next }, resolve);
    });
  }

  async function loadSettings() {
    try {
      if (hasChromeStorage()) {
        applySettingsPatch(await loadFromChromeStorage());
        return;
      }
      const cached = localStorage.getItem(STORAGE_KEY);
      if (!cached) return;
      applySettingsPatch(JSON.parse(cached));
    } catch (_error) {
      // Ignore broken local cache.
    }
  }

  async function saveSettings() {
    if (hasChromeStorage()) {
      await saveToChromeStorage({ ...settings });
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }

  function watchSettingsChange() {
    if (!hasChromeStorage()) return;
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local" || !changes[STORAGE_KEY] || !isMounted) return;
      const prevSnapshot = JSON.stringify(settings);
      Object.assign(settings, DEFAULT_SETTINGS);
      applySettingsPatch(changes[STORAGE_KEY].newValue);
      if (JSON.stringify(settings) === prevSnapshot) return;
      applyTheme();
      rerenderTree();
      rerenderToolbar();
      showToast(t("synced"));
    });
  }

  function isLikelyJsonContentType() {
    const contentType = (document.contentType || "").toLowerCase();
    return contentType.includes("application/json") || contentType.includes("+json");
  }

  function getRawResponseText() {
    const body = document.body;
    if (!body) return "";

    if (body.children.length === 1 && body.firstElementChild && body.firstElementChild.tagName === "PRE") {
      return body.firstElementChild.textContent || "";
    }

    if (isLikelyJsonContentType()) {
      return body.innerText || body.textContent || "";
    }

    const text = (body.innerText || body.textContent || "").trim();
    if (!text) return "";
    if (text.startsWith("{") || text.startsWith("[")) return text;
    return "";
  }

  function tryParseJson(rawText) {
    try {
      return { ok: true, data: JSON.parse(rawText), repaired: false };
    } catch (_error) {
      if (settings.enableRepair) {
        const repaired = repairInvalidJson(rawText);
        if (repaired.ok) return { ok: true, data: repaired.data, repaired: true };
      }
      return { ok: false };
    }
  }

  function repairInvalidJson(rawText) {
    try {
      const noBom = rawText.replace(/^\uFEFF/, "");
      const noComments = noBom.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
      const noTrailingComma = noComments.replace(/,\s*([}\]])/g, "$1");
      const fixedSingleQuoteKey = noTrailingComma.replace(/'([^'\\]*(?:\\.[^'\\]*)*)'\s*:/g, "\"$1\":");
      const fixedSingleQuoteValue = fixedSingleQuoteKey.replace(/:\s*'([^'\\]*(?:\\.[^'\\]*)*)'/g, ": \"$1\"");
      return { ok: true, data: JSON.parse(fixedSingleQuoteValue) };
    } catch (_error) {
      return { ok: false };
    }
  }

  function clearPage() {
    document.documentElement.setAttribute(APP_FLAG, "true");
    document.body.innerHTML = "";
    document.body.classList.add("jf-body");
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === "string") el.textContent = text;
    return el;
  }

  function primitiveType(value) {
    if (value === null) return "null";
    if (typeof value === "string") return "string";
    if (typeof value === "number") return "number";
    if (typeof value === "boolean") return "boolean";
    return "unknown";
  }

  function formatPrimitive(value) {
    if (typeof value === "string") return `"${value}"`;
    return String(value);
  }

  function getValueByPath(data, path) {
    let current = data;
    for (const segment of path) {
      if (current === null || current === undefined) return undefined;
      current = current[segment];
    }
    return current;
  }

  async function copyText(text, successMessage) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMessage);
    } catch (_error) {
      showToast(t("copyFailed"), true);
    }
  }

  function showToast(message, isError) {
    const existing = document.querySelector(".jf-toast");
    if (existing) existing.remove();
    const toast = createEl("div", `jf-toast${isError ? " jf-toast-error" : ""}`, message);
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.classList.add("jf-toast-hide");
      setTimeout(() => toast.remove(), 200);
    }, 1500);
  }

  function makeCopyButton(handler) {
    const btn = createEl("button", "jf-copy-btn", t("copy"));
    btn.type = "button";
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      handler();
    });
    return btn;
  }

  function makePrimitiveLine(key, value, path) {
    const line = createEl("div", "jf-line");
    if (key !== null) {
      line.appendChild(createEl("span", "jf-key", `"${key}"`));
      line.appendChild(createEl("span", "jf-colon", ": "));
    }
    const type = primitiveType(value);
    line.appendChild(createEl("span", `jf-value jf-${type}`, formatPrimitive(value)));
    if (settings.showCopyButtons) {
      line.appendChild(makeCopyButton(() => copyText(JSON.stringify(value, null, 2), t("copiedAt", { path: path.join(".") || "root" }))));
    }
    return line;
  }

  function makeContainerNode(key, value, depth, path) {
    const isArray = Array.isArray(value);
    const entries = isArray ? value.map((item, index) => [String(index), item]) : Object.entries(value);

    const details = createEl("details", "jf-node");
    details.open = depth < settings.defaultExpandDepth;

    const summary = createEl("summary", "jf-summary");
    if (key !== null) {
      summary.appendChild(createEl("span", "jf-key", `"${key}"`));
      summary.appendChild(createEl("span", "jf-colon", ": "));
    }
    summary.appendChild(createEl("span", "jf-struct", isArray ? t("arrayLabel") : t("objectLabel")));
    summary.appendChild(createEl("span", "jf-count", ` (${entries.length})`));
    if (settings.showCopyButtons) {
      summary.appendChild(
        makeCopyButton(() => {
          const currentValue = getValueByPath(rootJsonData, path);
          copyText(JSON.stringify(currentValue, null, 2), path.length ? t("copiedAt", { path: path.join(".") }) : t("copiedRoot"));
        })
      );
    }
    details.appendChild(summary);

    const childWrap = createEl("div", "jf-children");
    for (const [childKey, childValue] of entries) {
      childWrap.appendChild(renderNode(childKey, childValue, depth + 1, path.concat(childKey)));
    }
    details.appendChild(childWrap);

    return details;
  }

  function renderNode(key, value, depth, path) {
    const wrapper = createEl("div", "jf-item");
    const isContainer = value !== null && typeof value === "object";

    if (!isContainer) {
      wrapper.appendChild(makePrimitiveLine(key, value, path));
      return wrapper;
    }

    wrapper.appendChild(makeContainerNode(key, value, depth, path));
    return wrapper;
  }

  function createToolbar(rootData) {
    const bar = createEl("div", "jf-toolbar");
    const title = createEl("div", "jf-title", t("title"));
    bar.appendChild(title);

    const actions = createEl("div", "jf-actions");
    const btnExpand = createEl("button", "jf-btn", t("expandAll"));
    const btnCollapse = createEl("button", "jf-btn", t("collapseAll"));

    btnExpand.addEventListener("click", () => {
      document.querySelectorAll(".jf-node").forEach((node) => {
        node.open = true;
      });
    });

    btnCollapse.addEventListener("click", () => {
      document.querySelectorAll(".jf-node").forEach((node) => {
        node.open = false;
      });
    });

    actions.appendChild(btnExpand);
    actions.appendChild(btnCollapse);

    const btnCopyJson = createEl("button", "jf-btn", t("copyJson"));
    btnCopyJson.addEventListener("click", () => copyText(rootJsonText, t("fullCopied")));
    actions.appendChild(btnCopyJson);

    const btnTheme = createEl("button", "jf-btn", t("toggleTheme"));
    btnTheme.addEventListener("click", () => {
      settings.theme = settings.theme === "dark" ? "light" : "dark";
      applyTheme();
      saveSettings();
      showToast(t("themeTip", { theme: settings.theme }));
    });
    actions.appendChild(btnTheme);

    bar.appendChild(actions);
    return bar;
  }

  function rerenderToolbar() {
    if (!rootJsonData) return;
    const old = document.querySelector(".jf-toolbar");
    if (!old) return;
    old.replaceWith(createToolbar(rootJsonData));
  }

  function applyTheme() {
    const root = document.documentElement;
    root.classList.remove("jf-theme-dark", "jf-theme-light");
    if (settings.theme === "auto") {
      if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        root.classList.add("jf-theme-dark");
      } else {
        root.classList.add("jf-theme-light");
      }
      return;
    }
    root.classList.add(settings.theme === "dark" ? "jf-theme-dark" : "jf-theme-light");
  }

  function rerenderTree() {
    if (!rootJsonData) return;
    const oldTree = document.querySelector(".jf-tree");
    if (!oldTree) return;
    const tree = createEl("section", "jf-tree");
    tree.appendChild(renderNode(null, rootJsonData, 0, []));
    oldTree.replaceWith(tree);
  }

  function mountApp(parsedData, repaired) {
    clearPage();
    rootJsonData = parsedData;
    rootJsonText = JSON.stringify(parsedData, null, 2);
    applyTheme();

    const app = createEl("main", "jf-app");
    app.appendChild(createToolbar(parsedData));

    if (repaired) {
      const repairedTip = createEl("div", "jf-tip", t("repaired"));
      app.appendChild(repairedTip);
    }

    const tree = createEl("section", "jf-tree");
    tree.appendChild(renderNode(null, parsedData, 0, []));
    app.appendChild(tree);

    document.body.appendChild(app);
    isMounted = true;
  }

  async function init() {
    if (!document.body) return;
    if (document.documentElement.getAttribute(APP_FLAG) === "true") return;
    await loadSettings();
    watchSettingsChange();

    const rawText = getRawResponseText().trim();
    if (!rawText) return;

    const parsed = tryParseJson(rawText);
    if (!parsed.ok) return;

    mountApp(parsed.data, parsed.repaired);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      init();
    }, { once: true });
  } else {
    init();
  }
})();
