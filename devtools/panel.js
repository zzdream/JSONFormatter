(() => {
  const STORAGE_KEY = "json-formatter-settings-v1";
  const CHILDREN_BATCH_SIZE = 200;
  const MAX_REQUESTS = 300;

  const I18N = {
    "zh-CN": {
      empty: "请在页面触发 Network 请求，JSON 响应会显示在这里。",
      noMatch: "没有匹配筛选条件的请求。",
      nonJson: "当前请求不是 JSON 响应，无法结构化展示。",
      copied: "已复制 JSON",
      exported: "已导出 JSON 文件",
      baselineSet: "已设置基线请求",
      diffMissing: "请先选择基线和当前请求",
      diffSame: "Diff: 结构一致",
      diffResult: "Diff: 新增 {add} / 删除 {del} / 修改 {chg}",
      listTitle: "JSON 请求列表",
      panelTitle: "JSON Formatter DevTools",
      expandAll: "全部展开",
      collapseAll: "全部折叠",
      copyJson: "复制 JSON",
      exportJson: "导出 JSON",
      toggleTheme: "切换主题",
      setBaseline: "设为基线",
      diff: "对比",
      clear: "清空",
      filterUrl: "按 URL 过滤...",
      methodAll: "方法: 全部",
      statusAll: "状态: 全部",
      copyPath: "复制路径",
      copyValue: "复制值",
      loadMore: "加载更多 ({current}/{total})",
      chars: "字符"
    },
    "en-US": {
      empty: "Open Network requests. JSON responses will appear here.",
      noMatch: "No requests match current filters.",
      nonJson: "The selected request is not a JSON response.",
      copied: "JSON copied",
      exported: "JSON exported",
      baselineSet: "Baseline request selected",
      diffMissing: "Please select baseline and current request",
      diffSame: "Diff: no structural changes",
      diffResult: "Diff: added {add} / removed {del} / changed {chg}",
      listTitle: "JSON Requests",
      panelTitle: "JSON Formatter DevTools",
      expandAll: "Expand all",
      collapseAll: "Collapse all",
      copyJson: "Copy JSON",
      exportJson: "Export JSON",
      toggleTheme: "Toggle theme",
      setBaseline: "Set baseline",
      diff: "Diff",
      clear: "Clear",
      filterUrl: "Filter by URL...",
      methodAll: "Method: all",
      statusAll: "Status: all",
      copyPath: "Copy Path",
      copyValue: "Copy Value",
      loadMore: "Load more ({current}/{total})",
      chars: "chars"
    }
  };

  const state = {
    requests: [],
    selectedId: "",
    baselineId: "",
    lang: "zh-CN",
    filters: {
      text: "",
      method: "",
      status: ""
    },
    settings: {
      theme: "auto",
      defaultExpandDepth: 2,
      language: "zh-CN"
    }
  };

  const refs = {
    requestList: document.getElementById("requestList"),
    jsonTree: document.getElementById("jsonTree"),
    emptyState: document.getElementById("emptyState"),
    expandAllBtn: document.getElementById("expandAllBtn"),
    collapseAllBtn: document.getElementById("collapseAllBtn"),
    copyJsonBtn: document.getElementById("copyJsonBtn"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    toggleThemeBtn: document.getElementById("toggleThemeBtn"),
    setBaselineBtn: document.getElementById("setBaselineBtn"),
    diffBtn: document.getElementById("diffBtn"),
    searchInput: document.getElementById("searchInput"),
    methodFilter: document.getElementById("methodFilter"),
    statusFilter: document.getElementById("statusFilter"),
    errorState: document.getElementById("errorState"),
    diffInfo: document.getElementById("diffInfo"),
    metaInfo: document.getElementById("metaInfo"),
    panelTitle: document.getElementById("panelTitle"),
    listTitle: document.getElementById("listTitle"),
    clearBtn: document.getElementById("clearBtn")
  };

  function t(key, values) {
    const dict = I18N[state.lang] || I18N["en-US"];
    let text = dict[key] || key;
    if (values) {
      Object.entries(values).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, String(v));
      });
    }
    return text;
  }

  function showInfoMessage(text) {
    refs.errorState.style.display = "none";
    refs.emptyState.style.display = "block";
    refs.emptyState.textContent = text;
  }

  function showErrorMessage(text) {
    refs.errorState.style.display = "block";
    refs.errorState.textContent = text;
  }

  function hideErrorMessage() {
    refs.errorState.style.display = "none";
    refs.errorState.textContent = "";
  }

  function applyTheme() {
    document.documentElement.classList.remove("dark");
    const theme = state.settings.theme;
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
      return;
    }
    if (theme === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      document.documentElement.classList.add("dark");
    }
  }

  function primitiveType(value) {
    if (value === null) return "null";
    return typeof value;
  }

  function primitiveText(value) {
    if (typeof value === "string") return `"${value}"`;
    return String(value);
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === "string") el.textContent = text;
    return el;
  }

  function escapePathSegment(segment, isArrayIndex) {
    if (isArrayIndex) return `[${segment}]`;
    return /^[a-zA-Z_$][\w$]*$/.test(segment) ? `.${segment}` : `["${segment.replace(/"/g, "\\\"")}"]`;
  }

  function pathToJsonPath(path) {
    if (!path || path.length === 0) return "$";
    let out = "$";
    path.forEach((seg) => {
      const isIndex = /^\d+$/.test(seg);
      out += escapePathSegment(seg, isIndex);
    });
    return out;
  }

  function copyText(text) {
    return navigator.clipboard.writeText(text);
  }

  function makeSmallButton(text, handler, className) {
    const btn = createEl("button", `p-small-btn${className ? ` ${className}` : ""}`, text);
    btn.type = "button";
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      handler();
    });
    return btn;
  }

  function renderNode(key, value, depth, path) {
    const wrap = createEl("div", "p-item");
    if (value === null || typeof value !== "object") {
      const line = createEl("div", "p-line");
      if (key !== null) line.appendChild(createEl("span", "p-key", `"${key}": `));
      line.appendChild(createEl("span", `p-value ${primitiveType(value)}`, primitiveText(value)));
      const jsonPath = pathToJsonPath(path);
      line.appendChild(createEl("span", "p-path", jsonPath));
      line.appendChild(makeSmallButton(t("copyPath"), () => copyText(jsonPath)));
      line.appendChild(makeSmallButton(t("copyValue"), () => copyText(JSON.stringify(value, null, 2))));
      wrap.appendChild(line);
      return wrap;
    }

    const isArray = Array.isArray(value);
    const entries = isArray ? value.map((v, i) => [String(i), v]) : Object.entries(value);

    const details = createEl("details", "p-node");
    details.open = depth < state.settings.defaultExpandDepth;
    const summary = createEl("summary", "");
    if (key !== null) summary.appendChild(createEl("span", "p-key", `"${key}": `));
    summary.appendChild(createEl("span", "", `${isArray ? "Array" : "Object"} (${entries.length})`));
    const jsonPath = pathToJsonPath(path);
    summary.appendChild(createEl("span", "p-path", jsonPath));
    summary.appendChild(makeSmallButton(t("copyPath"), () => copyText(jsonPath)));
    summary.appendChild(makeSmallButton(t("copyValue"), () => copyText(JSON.stringify(value, null, 2))));
    details.appendChild(summary);

    const children = createEl("div", "p-children");
    let renderedCount = 0;

    const renderNextChunk = () => {
      const next = entries.slice(renderedCount, renderedCount + CHILDREN_BATCH_SIZE);
      next.forEach(([childKey, childValue]) => {
        children.appendChild(renderNode(childKey, childValue, depth + 1, path.concat(childKey)));
      });
      renderedCount += next.length;
      if (renderedCount >= entries.length) {
        if (loadMoreBtn) loadMoreBtn.remove();
        return;
      }
      loadMoreBtn.textContent = t("loadMore", { current: renderedCount, total: entries.length });
    };

    const loadMoreBtn = makeSmallButton(t("loadMore", { current: 0, total: entries.length }), renderNextChunk, "p-load-more");
    renderNextChunk();
    if (renderedCount < entries.length) children.appendChild(loadMoreBtn);
    details.appendChild(children);
    wrap.appendChild(details);
    return wrap;
  }

  function filteredRequests() {
    return state.requests.filter((item) => {
      if (state.filters.text && !item.url.toLowerCase().includes(state.filters.text)) return false;
      if (state.filters.method && item.method !== state.filters.method) return false;
      if (state.filters.status) {
        if (state.filters.status === "2xx" && (item.status < 200 || item.status >= 300)) return false;
        if (state.filters.status === "4xx" && (item.status < 400 || item.status >= 500)) return false;
        if (state.filters.status === "5xx" && (item.status < 500 || item.status >= 600)) return false;
      }
      return true;
    });
  }

  function getSelected() {
    return state.requests.find((item) => item.id === state.selectedId) || null;
  }

  function renderTree() {
    const selected = getSelected();
    refs.jsonTree.innerHTML = "";
    refs.metaInfo.textContent = "";
    refs.diffInfo.style.display = "none";
    refs.diffInfo.textContent = "";
    if (!selected) {
      showInfoMessage(state.requests.length > 0 ? t("noMatch") : t("empty"));
      hideErrorMessage();
      return;
    }
    refs.emptyState.style.display = "none";
    refs.metaInfo.textContent = `${selected.method} | ${selected.status} | ${selected.url}`;
    if (!selected.isJson) {
      showErrorMessage(t("nonJson"));
      return;
    }
    hideErrorMessage();
    refs.jsonTree.appendChild(renderNode(null, selected.data, 0, []));
  }

  function renderList() {
    refs.requestList.innerHTML = "";
    filteredRequests().forEach((item) => {
      const btn = createEl("button", `p-request-item${item.id === state.selectedId ? " active" : ""}`);
      btn.type = "button";

      const url = createEl("div", "p-request-url", item.url);
      const meta = createEl("div", "p-request-meta", `${item.method} | ${item.status} | ${item.size} ${t("chars")}`);
      btn.appendChild(url);
      btn.appendChild(meta);

      btn.addEventListener("click", () => {
        state.selectedId = item.id;
        renderList();
        renderTree();
      });
      refs.requestList.appendChild(btn);
    });
  }

  async function copySelectedJson() {
    const selected = getSelected();
    if (!selected) return;
    await navigator.clipboard.writeText(JSON.stringify(selected.data, null, 2));
  }

  async function loadSettings() {
    if (!(chrome && chrome.storage && chrome.storage.local)) return;
    const result = await new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], resolve);
    });
    const cached = result[STORAGE_KEY];
    if (!cached || typeof cached !== "object") return;
    if (["auto", "light", "dark"].includes(cached.theme)) state.settings.theme = cached.theme;
    if ([1, 2, 3, 4].includes(cached.defaultExpandDepth)) state.settings.defaultExpandDepth = cached.defaultExpandDepth;
    if (["zh-CN", "en-US"].includes(cached.language)) state.settings.language = cached.language;
    state.lang = state.settings.language;
  }

  async function saveTheme(theme) {
    state.settings.theme = theme;
    applyTheme();
    if (chrome && chrome.storage && chrome.storage.local) {
      const result = await new Promise((resolve) => chrome.storage.local.get([STORAGE_KEY], resolve));
      const merged = { ...(result[STORAGE_KEY] || {}), theme };
      await new Promise((resolve) => chrome.storage.local.set({ [STORAGE_KEY]: merged }, resolve));
    }
  }

  function showDiffResult(summary) {
    refs.diffInfo.style.display = "block";
    refs.diffInfo.textContent = summary;
  }

  function diffValues(base, next, result) {
    if (base === next) return;
    const baseType = Object.prototype.toString.call(base);
    const nextType = Object.prototype.toString.call(next);
    if (baseType !== nextType) {
      result.changed += 1;
      return;
    }
    if (base === null || next === null || typeof base !== "object" || typeof next !== "object") {
      result.changed += 1;
      return;
    }
    const baseKeys = Object.keys(base);
    const nextKeys = Object.keys(next);
    baseKeys.forEach((key) => {
      if (!(key in next)) result.removed += 1;
    });
    nextKeys.forEach((key) => {
      if (!(key in base)) result.added += 1;
    });
    baseKeys.forEach((key) => {
      if (key in next) diffValues(base[key], next[key], result);
    });
  }

  function runDiff() {
    const base = state.requests.find((item) => item.id === state.baselineId);
    const current = getSelected();
    if (!base || !current || !base.isJson || !current.isJson) {
      showDiffResult(t("diffMissing"));
      return;
    }
    const result = { added: 0, removed: 0, changed: 0 };
    diffValues(base.data, current.data, result);
    if (result.added === 0 && result.removed === 0 && result.changed === 0) {
      showDiffResult(t("diffSame"));
      return;
    }
    showDiffResult(t("diffResult", { add: result.added, del: result.removed, chg: result.changed }));
  }

  function exportSelectedJson() {
    const selected = getSelected();
    if (!selected || !selected.isJson) return;
    const blob = new Blob([JSON.stringify(selected.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `json-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showDiffResult(t("exported"));
  }

  function applyI18n() {
    refs.panelTitle.textContent = t("panelTitle");
    refs.listTitle.textContent = t("listTitle");
    refs.expandAllBtn.textContent = t("expandAll");
    refs.collapseAllBtn.textContent = t("collapseAll");
    refs.copyJsonBtn.textContent = t("copyJson");
    refs.exportJsonBtn.textContent = t("exportJson");
    refs.toggleThemeBtn.textContent = t("toggleTheme");
    refs.setBaselineBtn.textContent = t("setBaseline");
    refs.diffBtn.textContent = t("diff");
    refs.clearBtn.textContent = t("clear");
    refs.searchInput.placeholder = t("filterUrl");
    if (refs.methodFilter.options[0]) refs.methodFilter.options[0].textContent = t("methodAll");
    if (refs.statusFilter.options[0]) refs.statusFilter.options[0].textContent = t("statusAll");
    if (state.requests.length === 0) refs.emptyState.textContent = t("empty");
  }

  function wireActions() {
    refs.expandAllBtn.addEventListener("click", () => {
      document.querySelectorAll(".p-node").forEach((node) => {
        node.open = true;
      });
    });

    refs.collapseAllBtn.addEventListener("click", () => {
      document.querySelectorAll(".p-node").forEach((node) => {
        node.open = false;
      });
    });

    refs.copyJsonBtn.addEventListener("click", () => {
      copySelectedJson().then(() => showDiffResult(t("copied")));
    });

    refs.exportJsonBtn.addEventListener("click", exportSelectedJson);

    refs.toggleThemeBtn.addEventListener("click", () => {
      const next = state.settings.theme === "dark" ? "light" : "dark";
      saveTheme(next);
    });

    refs.setBaselineBtn.addEventListener("click", () => {
      if (!state.selectedId) return;
      state.baselineId = state.selectedId;
      showDiffResult(t("baselineSet"));
    });

    refs.diffBtn.addEventListener("click", runDiff);

    refs.searchInput.addEventListener("input", () => {
      state.filters.text = refs.searchInput.value.trim().toLowerCase();
      if (!filteredRequests().some((item) => item.id === state.selectedId)) state.selectedId = "";
      renderList();
      renderTree();
    });
    refs.methodFilter.addEventListener("change", () => {
      state.filters.method = refs.methodFilter.value;
      if (!filteredRequests().some((item) => item.id === state.selectedId)) state.selectedId = "";
      renderList();
      renderTree();
    });
    refs.statusFilter.addEventListener("change", () => {
      state.filters.status = refs.statusFilter.value;
      if (!filteredRequests().some((item) => item.id === state.selectedId)) state.selectedId = "";
      renderList();
      renderTree();
    });

    refs.clearBtn.addEventListener("click", () => {
      state.requests = [];
      state.selectedId = "";
      state.baselineId = "";
      renderList();
      renderTree();
    });
  }

  window.receiveNetworkPayload = (payload) => {
    if (!payload || typeof payload !== "object") return;
    state.requests.unshift(payload);
    if (state.requests.length > MAX_REQUESTS) state.requests.pop();
    if (payload.fromNetworkSelection) {
      state.selectedId = payload.id;
    } else if (!state.selectedId) {
      state.selectedId = payload.id;
    }
    if (!state.selectedId) state.selectedId = payload.id;
    renderList();
    renderTree();
  };

  async function init() {
    await loadSettings();
    applyTheme();
    applyI18n();
    wireActions();
    showInfoMessage(t("empty"));
  }

  init();
})();
