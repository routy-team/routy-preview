"use strict";

(() => {
  const root = document.querySelector("#game-preview");
  if (!root) return;

  const toggle = document.querySelector("#arrange");
  const reset = document.querySelector("#reset-layout");
  const hint = document.querySelector("#arrange-help");
  const feedback = document.querySelector("#feedback");
  const storageKey = "routy-window-layout";
  const windows = Array.from(root.querySelectorAll("[data-game-window]"));
  const padding = 6;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  let layouts = {};
  let gesture;
  let scheduled;

  try {
    layouts = JSON.parse(sessionStorage.getItem(storageKey)) || {};
  } catch {}

  const mode = () => root.dataset.offhand === "true" ? "offhand" : "single";
  const current = () => layouts[mode()] ||= {};

  function save() {
    try { sessionStorage.setItem(storageKey, JSON.stringify(layouts)); } catch {}
  }

  function baseGeometry(panel) {
    const region = (mode() === "single" ? root.querySelector(".game-stage") : panel.closest("[data-game-region]")) || root;
    if (!region || !panel.getClientRects().length) return;
    const bounds = region.getBoundingClientRect();
    const oldTranslate = panel.style.translate;
    const oldScale = panel.style.scale;
    panel.style.translate = "";
    panel.style.scale = "";
    const base = panel.getBoundingClientRect();
    panel.style.translate = oldTranslate;
    panel.style.scale = oldScale;
    if (!base.width || !base.height || !bounds.width || !bounds.height) return;
    return { base, bounds };
  }

  function dimensions(geometry, desiredScale) {
    const { bounds, base } = geometry;
    const maxScale = Math.min(1.65, (bounds.width - 2 * padding) / base.width,
      (bounds.height - 2 * padding) / base.height);
    if (maxScale <= 0) return null;
    const scale = clamp(desiredScale, Math.min(0.65, maxScale), maxScale);
    return {
      scale,
      travelX: Math.max(0, bounds.width - base.width * scale - 2 * padding),
      travelY: Math.max(0, bounds.height - base.height * scale - 2 * padding),
    };
  }

  function apply(panel, record) {
    if (!record) {
      panel.style.translate = "";
      panel.style.scale = "";
      panel.removeAttribute("data-game-placed");
      return;
    }
    const geometry = baseGeometry(panel);
    if (!geometry) return;
    const target = dimensions(geometry, record.scale);
    if (!target) return;
    const left = geometry.bounds.left + padding + record.x * target.travelX;
    const top = geometry.bounds.top + padding + record.y * target.travelY;
    panel.style.translate = (left - geometry.base.left) + "px " + (top - geometry.base.top) + "px";
    panel.style.scale = target.scale;
    panel.setAttribute("data-game-placed", "");
  }

  function refresh() {
    scheduled = undefined;
    if (root.hidden) return;
    const positions = current();
    for (const panel of windows) apply(panel, positions[panel.dataset.gameWindow]);
  }

  function schedule() {
    if (scheduled === undefined) scheduled = requestAnimationFrame(refresh);
  }

  function position(panel, geometry, left, top, desiredScale) {
    const size = dimensions(geometry, desiredScale);
    if (!size) return;
    const record = {
      scale: size.scale,
      x: size.travelX ? clamp((left - geometry.bounds.left - padding) / size.travelX, 0, 1) : 0,
      y: size.travelY ? clamp((top - geometry.bounds.top - padding) / size.travelY, 0, 1) : 0,
    };
    current()[panel.dataset.gameWindow] = record;
    apply(panel, record);
  }

  function endGesture(rollback = false) {
    if (!gesture) return;
    const { panel, handle, pointer, previous } = gesture;
    gesture = undefined;
    if (rollback) {
      const positions = current();
      if (previous) positions[panel.dataset.gameWindow] = previous;
      else delete positions[panel.dataset.gameWindow];
      apply(panel, previous);
    }
    panel.removeAttribute("data-game-moving");
    if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer);
    save();
  }

  function setArranging(enabled) {
    endGesture();
    root.dataset.arranging = enabled ? "true" : "false";
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.textContent = enabled ? "Anordnung fertig" : "Fenster verschieben";
    const guideButton = root.querySelector('[data-game-action="windows"]');
    if (guideButton) {
      guideButton.textContent = enabled ? "Speichern" : "Fenster";
      guideButton.setAttribute("aria-pressed", String(enabled));
    }
    hint.hidden = reset.hidden = !enabled;
    for (const handle of root.querySelectorAll("[data-game-grip],[data-game-resizer]")) {
      handle.tabIndex = enabled ? 0 : -1;
    }
  }

  toggle.addEventListener("click", () => setArranging(root.dataset.arranging !== "true"));
  root.addEventListener("routy:arrange", () => setArranging(root.dataset.arranging !== "true"));
  reset.addEventListener("click", () => {
    endGesture();
    delete layouts[mode()];
    save();
    refresh();
    feedback.textContent = "Die Fensteranordnung dieser Ansicht wurde zurückgesetzt.";
  });

  function startPointer(event, handle, panel, resizing) {
    if (event.button !== 0 || !event.isPrimary || root.dataset.arranging !== "true") return;
    const geometry = baseGeometry(panel);
    if (!geometry) return;
    const rect = panel.getBoundingClientRect();
    const previous = current()[panel.dataset.gameWindow];
    gesture = { panel, handle, pointer: event.pointerId, geometry, rect, previous, resizing,
      startX: event.clientX, startY: event.clientY, scale: rect.width / geometry.base.width };
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(event.pointerId);
    panel.setAttribute("data-game-moving", "");
    event.preventDefault();
  }

  function movePointer(event) {
    if (!gesture || event.pointerId !== gesture.pointer) return;
    const { panel, geometry, rect, resizing, startX, startY, scale } = gesture;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (resizing) {
      const { width, height } = geometry.base;
      const delta = (dx * width + dy * height) / (width ** 2 + height ** 2);
      position(panel, geometry, rect.left, rect.top, scale + delta);
    } else {
      position(panel, geometry, rect.left + dx, rect.top + dy, scale);
    }
  }

  function keyboard(event, panel, resizing) {
    if (root.dataset.arranging !== "true") return;
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    if (!direction) return;
    const geometry = baseGeometry(panel);
    if (!geometry) return;
    event.preventDefault();
    const [dx, dy] = direction;
    const rect = panel.getBoundingClientRect();
    const scale = rect.width / geometry.base.width;
    if (resizing) {
      position(panel, geometry, rect.left, rect.top, scale + (dx + dy) * (event.shiftKey ? 0.15 : 0.05));
    } else {
      const step = event.shiftKey ? 24 : 8;
      position(panel, geometry, rect.left + dx * step, rect.top + dy * step, scale);
    }
    save();
  }

  for (const panel of windows) {
    for (const handle of panel.querySelectorAll("[data-game-grip],[data-game-resizer]")) {
      const resizing = handle.hasAttribute("data-game-resizer");
      handle.addEventListener("pointerdown", (event) => startPointer(event, handle, panel, resizing));
      handle.addEventListener("pointermove", movePointer);
      handle.addEventListener("pointerup", (event) => { if (gesture?.pointer === event.pointerId) endGesture(); });
      handle.addEventListener("pointercancel", (event) => { if (gesture?.pointer === event.pointerId) endGesture(true); });
      handle.addEventListener("lostpointercapture", (event) => { if (gesture?.pointer === event.pointerId) endGesture(); });
      handle.addEventListener("keydown", (event) => keyboard(event, panel, resizing));
    }
  }

  new ResizeObserver(schedule).observe(root);
  const observed = new MutationObserver(schedule);
  observed.observe(root, { attributes: true, attributeFilter: ["data-offhand", "data-resolution", "hidden"] });
  for (const panel of windows) observed.observe(panel, { attributes: true, attributeFilter: ["hidden"] });

  window.RoutyGameLayout = {
    setArranging,
    resetAll() {
      endGesture();
      layouts = {};
      save();
      setArranging(false);
      schedule();
    },
  };
  setArranging(false);
  schedule();
})();
