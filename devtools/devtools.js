(() => {
  const panelName = "JSON Formatter";
  const buffer = [];
  let panelWindow = null;
  let panelCreated = false;

  function sendToPanel(item) {
    if (panelWindow && typeof panelWindow.receiveNetworkPayload === "function") {
      panelWindow.receiveNetworkPayload(item);
      return true;
    }
    return false;
  }

  function flushBuffer() {
    if (!panelWindow) return;
    while (buffer.length > 0) {
      const item = buffer.shift();
      if (!sendToPanel(item)) break;
    }
  }

  function enqueueItem(item) {
    if (!sendToPanel(item)) {
      buffer.push(item);
      if (buffer.length > 100) buffer.shift();
    }
  }

  function parseMaybeJson(text) {
    if (!text || typeof text !== "string") return null;
    const trimmed = text.trim();
    if (!trimmed) return null;
    if (!(trimmed.startsWith("{") || trimmed.startsWith("["))) return null;
    try {
      return JSON.parse(trimmed);
    } catch (_error) {
      return null;
    }
  }

  function toPayload(request, content, parsed) {
    const response = request.response || {};
    const req = request.request || {};
    return {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      method: req.method || "GET",
      url: req.url || "",
      status: response.status || 0,
      data: parsed,
      isJson: parsed !== null,
      size: typeof content === "string" ? content.length : 0,
      mimeType: response.content && response.content.mimeType ? response.content.mimeType : "",
      at: new Date().toISOString()
    };
  }

  function onRequestFinished(request) {
    request.getContent((content) => {
      const data = parseMaybeJson(content);
      const payload = toPayload(request, content, data);
      if (!payload.isJson && payload.status < 400) return;
      enqueueItem(payload);
    });
  }

  function initPanel() {
    if (panelCreated) return;
    panelCreated = true;

    chrome.devtools.panels.create(panelName, "", "devtools/panel.html", (panel) => {
      panel.onShown.addListener((win) => {
        panelWindow = win;
        flushBuffer();
      });
      panel.onHidden.addListener(() => {
        panelWindow = null;
      });
    });
  }

  initPanel();
  chrome.devtools.network.onRequestFinished.addListener(onRequestFinished);
})();
