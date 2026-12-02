"use strict";

const layerNames = { primary: "Chữ nổi", secondary: "Chữ mờ" };
const alignments = ["left", "center", "right"];
const frames = {
  portrait: [1080, 1440],
  square: [1080, 1080],
  story: [1080, 1920]
};
const fonts = {
  sans: '"Quicksand", "Century Gothic", "Noto Sans Display", "Arial", sans-serif',
  serif: '"Georgia", "Noto Serif", serif',
  mono: '"Noto Sans Mono", "Courier New", monospace'
};
const defaultState = {
  text: "",
  overrides: {},
  alignment: "left",
  background: "#260707",
  ratio: "portrait",
  styles: {
    primary: { font: "sans", weight: "400", color: "#fff3ed", opacity: 100 },
    secondary: { font: "sans", weight: "370", color: "#c6bfb8", opacity: 60 }
  }
};

const q = (selector) => document.querySelector(selector);
const qa = (selector) => [...document.querySelectorAll(selector)];
const source = q("#source");
const clearTextButton = q("#clear-text");
const poster = q("#poster");
const stage = q(".stage");
const exportButton = q("#export");
const lineDialog = q("#line-dialog");
const styleDialog = q("#style-dialog");
const resetDialog = q("#reset-dialog");
const shareDialog = q("#share-dialog");
const shareButton = q("#share-ready");
const customBackground = q("#custom-background");
const ratio = q("#ratio");
const copyLayer = q("#copy-layer");
const transparencyField = q("#transparent");
const segmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter("vi", { granularity: "grapheme" })
  : null;

const storageKey = "hai-sac-studio:document:v1";
let state = restore();
let mode = "all";
let selectedStyle = "primary";
let toastTimer;
let animation;
let preparedImage;

function restore() {
  const defaults = structuredClone(defaultState);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved) return defaults;
    const secondary = { ...defaults.styles.secondary, ...saved.styles?.secondary };
    if (secondary.color === "#e5c6bf" && secondary.opacity === 58) {
      secondary.color = defaults.styles.secondary.color;
      secondary.opacity = defaults.styles.secondary.opacity;
      if (secondary.font === "sans" && secondary.weight === "300") {
        secondary.weight = defaults.styles.secondary.weight;
      }
    }
    return {
      ...defaults,
      alignment: alignments.includes(saved.alignment) ? saved.alignment : defaults.alignment,
      background: typeof saved.background === "string" ? saved.background : defaults.background,
      ratio: Object.hasOwn(frames, saved.ratio) ? saved.ratio : defaults.ratio,
      styles: {
        primary: { ...defaults.styles.primary, ...saved.styles?.primary },
        secondary
      }
    };
  } catch {
    return defaults;
  }
}

function persist() {
  const { alignment, background, ratio, styles } = state;
  try {
    localStorage.setItem(storageKey, JSON.stringify({ alignment, background, ratio, styles }));
  } catch { /* Editing works without storage. */ }
}

function notify(message) {
  const toast = q("#toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2500);
}

function rows() {
  let next = 0;
  return state.text.split("\n").map((text, index) => {
    const content = text.trim();
    if (!content) return { text: "", index };
    const detected = next++ % 2 === 0 ? "primary" : "secondary";
    return { text: content, index, layer: state.overrides[index] ?? detected };
  });
}

// Keep selected styles on existing lines when an edit inserts or removes other lines.
function carryOverrides(before, after, overrides) {
  const oldLines = before.split("\n");
  const newLines = after.split("\n");
  const result = {};
  const keep = (from, to) => {
    if (overrides[from] && newLines[to].trim()) result[to] = overrides[from];
  };
  let first = 0;
  while (first < oldLines.length && first < newLines.length && oldLines[first] === newLines[first]) {
    keep(first, first);
    first++;
  }
  let oldEnd = oldLines.length - 1;
  let newEnd = newLines.length - 1;
  while (oldEnd >= first && newEnd >= first && oldLines[oldEnd] === newLines[newEnd]) {
    keep(oldEnd--, newEnd--);
  }
  let oldIndex = first;
  let newIndex = first;
  while (oldIndex <= oldEnd && newIndex <= newEnd) keep(oldIndex++, newIndex++);
  return result;
}

function fontSpec(style, size) {
  return style.weight + " " + size + "px " + fonts[style.font];
}

function graphemes(text) {
  return segmenter ? Array.from(segmenter.segment(text), (item) => item.segment) : Array.from(text);
}

function wrap(context, text, maxWidth) {
  const lines = [];
  let current = "";
  for (const word of text.split(/\s+/u)) {
    const next = current ? current + " " + word : word;
    if (context.measureText(next).width <= maxWidth) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    if (context.measureText(word).width <= maxWidth) continue;
    current = "";
    for (const char of graphemes(word)) {
      if (current && context.measureText(current + char).width > maxWidth) {
        lines.push(current);
        current = "";
      }
      current += char;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function layout(context, content, width, height, layer) {
  const left = Math.round(width * (layer === "secondary" ? 0.15 : 0.104));
  function calculate(size) {
    const items = [];
    let cursor = 0;
    let previous;
    for (const row of content) {
      if (!row.text) {
        cursor += size * 0.93;
        previous = undefined;
        continue;
      }
      const style = state.styles[row.layer];
      context.font = fontSpec(style, size);
      const lines = wrap(context, row.text, width - 2 * left);
      if (items.length && previous) cursor += size * (row.layer === previous ? 0 : 0.57);
      for (const line of lines) {
        items.push({ line, layer: row.layer, position: cursor });
        cursor += size * 1.22;
      }
      previous = row.layer;
    }
    return { items, size, height: cursor };
  }

  let low = 1;
  let high = layer === "secondary" ? 42 : 43;
  while (low < high) {
    const middle = Math.ceil((high + low) / 2);
    if (calculate(middle).height <= height * 0.78) low = middle;
    else high = middle - 1;
  }
  const fit = calculate(low);
  return { ...fit, x: left, y: (height - fit.height) / 2 + fit.size * 0.64 };
}

function artRows(layer) {
  const content = rows().filter((row) => layer === "all" || !row.text || row.layer === layer);
  const first = content.findIndex((row) => row.text);
  if (first === -1) return [];
  while (!content.at(-1).text) content.pop();
  return content.slice(first);
}

function paint(canvas, layer, transparent) {
  const [width, height] = frames[state.ratio];
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d");
  context.globalAlpha = 1;
  context.clearRect(0, 0, width, height);
  if (!transparent) {
    context.fillStyle = state.background;
    context.fillRect(0, 0, width, height);
  }

  const layoutLayer = transparent ? "all" : layer;
  const content = artRows(layoutLayer);
  if (!content.length) return;
  const fit = layout(context, content, width, height, layoutLayer);
  const anchors = { left: fit.x, center: width / 2, right: width - fit.x };
  context.textBaseline = "middle";
  context.textAlign = state.alignment;
  for (const item of fit.items) {
    if (layer !== "all" && item.layer !== layer) continue;
    const style = state.styles[item.layer];
    context.font = fontSpec(style, fit.size);
    context.fillStyle = style.color;
    context.globalAlpha = style.opacity / 100;
    context.fillText(item.line, anchors[state.alignment], fit.y + item.position);
  }
  context.globalAlpha = 1;
}

function resizePoster() {
  const [width, height] = frames[state.ratio];
  const roomWidth = Math.max(1, stage.clientWidth - 52);
  const roomHeight = Math.max(1, stage.clientHeight - (mode === "all" ? 54 : 104));
  const scale = Math.min(roomWidth / width, roomHeight / height);
  poster.style.width = Math.floor(width * scale) + "px";
  poster.style.height = Math.floor(height * scale) + "px";
}

function refresh() {
  const content = rows().filter((row) => row.text);
  const currentViewHasText = content.some((row) => mode === "all" || row.layer === mode);
  const [width, height] = frames[state.ratio];
  q("#line-count").textContent = content.length + " dòng";
  q("#char-count").textContent = source.value.length + " / 2.500";
  clearTextButton.hidden = !source.value;
  q("#dimensions").textContent = width + " × " + height;
  q("#alternate").disabled = !content.length;
  q("#edit-lines").disabled = !content.length;
  exportButton.disabled = !currentViewHasText;
  q("#layer-actions").hidden = mode === "all";
  copyLayer.disabled = !currentViewHasText;
  poster.setAttribute("aria-label", currentViewHasText
    ? "Ảnh xem trước — " + (layerNames[mode] ?? "hai kiểu chữ")
    : "Ảnh xem trước — chưa có văn bản");
  for (const button of qa("[data-mode]")) {
    const selected = button.dataset.mode === mode;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", selected);
  }
  for (const button of qa("[data-align]")) {
    const selected = button.dataset.align === state.alignment;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", selected);
  }
  let namedBackground = false;
  for (const button of qa("[data-background]")) {
    const selected = button.dataset.background === state.background;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", selected);
    namedBackground ||= selected;
  }
  customBackground.parentElement.classList.toggle("selected", !namedBackground);
  for (const button of qa("[data-style]")) {
    const style = state.styles[button.dataset.style];
    const swatch = button.querySelector(".style-swatch");
    const glyph = button.querySelector(".style-sample");
    swatch.style.backgroundColor = style.color;
    swatch.style.opacity = style.opacity / 100;
    glyph.style.fontFamily = fonts[style.font];
    glyph.style.fontWeight = style.weight;
    glyph.style.color = style.color;
    glyph.style.opacity = style.opacity / 100;
  }
  cancelAnimationFrame(animation);
  animation = requestAnimationFrame(() => {
    const transparent = mode !== "all" && transparencyField.checked;
    poster.classList.toggle("checkerboard", transparent);
    paint(poster, mode, transparent);
    resizePoster();
  });
}

function update() {
  persist();
  refresh();
}

function syncFields() {
  source.value = state.text;
  ratio.value = state.ratio;
  customBackground.value = state.background;
  refresh();
}

source.addEventListener("input", () => {
  state.overrides = carryOverrides(state.text, source.value, state.overrides);
  state.text = source.value;
  refresh();
});

clearTextButton.addEventListener("click", () => {
  state.text = "";
  state.overrides = {};
  source.value = "";
  source.focus();
  refresh();
});

q("#alternate").addEventListener("click", () => {
  state.overrides = {};
  mode = "all";
  update();
  notify("Đã tách xen kẽ hai kiểu chữ.");
});

q("#edit-lines").addEventListener("click", () => {
  const choices = [];
  for (const row of rows().filter((item) => item.text)) {
    const label = document.createElement("label");
    label.className = "line-choice";
    const labelText = document.createElement("span");
    labelText.textContent = row.text;
    labelText.title = row.text;
    const select = document.createElement("select");
    for (const [value, name] of Object.entries(layerNames)) {
      select.add(new Option(name, value));
    }
    select.value = row.layer;
    select.addEventListener("change", () => {
      state.overrides[row.index] = select.value;
      update();
    });
    label.append(labelText, select);
    choices.push(label);
  }
  q("#line-list").replaceChildren(...choices);
  lineDialog.showModal();
});

const styleInputs = {
  font: q("#font"),
  weight: q("#weight"),
  color: q("#style-color"),
  opacity: q("#opacity")
};

for (const button of qa("[data-style]")) {
  button.addEventListener("click", () => {
    selectedStyle = button.dataset.style;
    q("#style-title").textContent = layerNames[selectedStyle];
    for (const [property, field] of Object.entries(styleInputs)) {
      field.value = state.styles[selectedStyle][property];
    }
    q("#opacity-value").value = styleInputs.opacity.value + "%";
    styleDialog.showModal();
  });
}
for (const [property, field] of Object.entries(styleInputs)) {
  field.addEventListener("input", () => {
    state.styles[selectedStyle][property] = property === "opacity" ? Number(field.value) : field.value;
    q("#opacity-value").value = styleInputs.opacity.value + "%";
    update();
  });
}

for (const button of qa("[data-mode]")) {
  button.addEventListener("click", () => {
    mode = button.dataset.mode;
    refresh();
  });
}
transparencyField.addEventListener("change", refresh);
const mascot = q("#mascot");
const mascotToggle = q("#mascot-toggle");
mascotToggle.addEventListener("click", () => {
  const paused = mascot.classList.toggle("is-paused");
  mascotToggle.setAttribute("aria-pressed", paused);
});

for (const button of qa("[data-align]")) {
  button.addEventListener("click", () => {
    state.alignment = button.dataset.align;
    update();
  });
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* Fall back to the selection method. */ }
  }
  const field = document.createElement("textarea");
  field.value = text;
  field.style.position = "fixed";
  field.style.left = "-9999px";
  document.body.append(field);
  field.select();
  try { return document.execCommand("copy"); }
  catch { return false; }
  finally {
    field.remove();
    copyLayer.focus();
  }
}

copyLayer.addEventListener("click", async () => {
  const text = rows().filter((row) => row.layer === mode).map((row) => row.text).join("\n");
  if (text) {
    const ok = await copyText(text);
    notify(ok ? "Đã sao chép văn bản." : "Trình duyệt chưa cho phép sao chép văn bản.");
  }
});

for (const button of qa("[data-background]")) {
  button.addEventListener("click", () => {
    state.background = button.dataset.background;
    customBackground.value = state.background;
    update();
  });
}
customBackground.addEventListener("input", () => {
  state.background = customBackground.value;
  update();
});
ratio.addEventListener("change", () => {
  state.ratio = ratio.value;
  update();
});

q("#reset").addEventListener("click", () => {
  resetDialog.returnValue = "";
  resetDialog.showModal();
});
resetDialog.addEventListener("close", () => {
  if (resetDialog.returnValue !== "reset") return;
  state = structuredClone(defaultState);
  mode = "all";
  transparencyField.checked = false;
  persist();
  syncFields();
  notify("Đã đặt lại bản chỉnh sửa.");
});

const posterFontReady = document.fonts.load(fontSpec(defaultState.styles.primary, 43), "V/M Studio – Văn bản tiếng Việt Ğ")
  .catch(() => []);

function downloadImage(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  notify("Đã tạo ảnh PNG.");
}

function offerImage(blob, filename) {
  if (typeof navigator.share === "function" && typeof navigator.canShare === "function") {
    const file = new File([blob], filename, { type: "image/png" });
    if (navigator.canShare({ files: [file] })) {
      preparedImage = file;
      q("#share-filename").textContent = filename;
      shareDialog.showModal();
      return;
    }
  }
  downloadImage(blob, filename);
}

shareButton.addEventListener("click", async () => {
  if (!preparedImage) return;
  shareButton.disabled = true;
  try {
    await navigator.share({ files: [preparedImage] });
    shareDialog.close();
  } catch (error) {
    if (error.name !== "AbortError") {
      notify("Chưa mở được bảng chia sẻ. Bạn có thể tải PNG.");
    }
  } finally {
    shareButton.disabled = false;
  }
});

q("#download-ready").addEventListener("click", () => {
  if (!preparedImage) return;
  downloadImage(preparedImage, preparedImage.name);
  shareDialog.close();
});
shareDialog.addEventListener("close", () => { preparedImage = undefined; });

exportButton.addEventListener("click", async () => {
  const layer = mode;
  const transparent = layer !== "all" && transparencyField.checked;
  await posterFontReady;
  const canvas = document.createElement("canvas");
  paint(canvas, layer, transparent);
  const filenames = { all: "anh-ghep", primary: "chu-noi", secondary: "chu-mo" };
  canvas.toBlob((blob) => {
    if (!blob) {
      notify("Không thể tạo ảnh. Vui lòng thử lại.");
      return;
    }
    offerImage(blob, "vm-studio-" + filenames[layer] + ".png");
  }, "image/png");
});

new ResizeObserver(resizePoster).observe(stage);
posterFontReady.then(refresh);
persist();
syncFields();
