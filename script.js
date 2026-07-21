const canvas = document.querySelector("#wheel");
const ctx = canvas.getContext("2d");
const slotCountInput = document.querySelector("#slotCount");
const applyCountButton = document.querySelector("#applyCount");
const startButton = document.querySelector("#startButton");
const shuffleButton = document.querySelector("#shuffleButton");
const resetButton = document.querySelector("#resetButton");
const clearButton = document.querySelector("#clearButton");
const exportButton = document.querySelector("#exportButton");
const importButton = document.querySelector("#importButton");
const importFile = document.querySelector("#importFile");
const itemsList = document.querySelector("#itemsList");
const resultText = document.querySelector("#resultText");
const boostText = document.querySelector("#boostText");
const statusText = document.querySelector("#statusText");
const remainingCount = document.querySelector("#remainingCount");

const MAX_SLOTS = 60;
const PRESET_VERSION = 1;
const TAU = Math.PI * 2;
const POINTER_ANGLE = -Math.PI / 2;
const SPIN_DURATION_MIN = 16800;
const SPIN_DURATION_VARIANCE = 3600;
const SPIN_EXTRA_TURNS_MIN = 5;
const SPIN_EXTRA_TURNS_VARIANCE = 3;

let items = [];
let activeNames = [];
let nameColors = new Map();
let initialItems = [];
let rotation = -Math.PI / 2;
let isSpinning = false;
let hasDrawn = false;
let pendingWinnerName = "";
let animationId = 0;

function createItems(count) {
  const colors = uniqueColors(count);
  return Array.from({ length: count }, (_, index) => ({
    id: makeId(),
    name: `項目 ${index + 1}`,
    color: colors[index],
  }));
}

function makeId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function uniqueColors(count) {
  if (count <= 0) return [];

  const palette = [
    "hsl(356 76% 54%)",
    "hsl(207 82% 45%)",
    "hsl(141 62% 38%)",
    "hsl(38 91% 48%)",
    "hsl(276 61% 52%)",
    "hsl(184 78% 36%)",
    "hsl(24 85% 51%)",
    "hsl(327 67% 50%)",
    "hsl(92 58% 39%)",
    "hsl(231 62% 55%)",
    "hsl(16 72% 42%)",
    "hsl(168 65% 32%)",
    "hsl(48 88% 42%)",
    "hsl(301 56% 46%)",
    "hsl(198 72% 34%)",
    "hsl(118 50% 42%)",
    "hsl(347 64% 44%)",
    "hsl(259 68% 60%)",
    "hsl(31 74% 38%)",
    "hsl(176 62% 43%)",
    "hsl(69 67% 36%)",
    "hsl(215 70% 58%)",
    "hsl(334 59% 39%)",
    "hsl(151 55% 45%)",
    "hsl(8 80% 59%)",
    "hsl(286 49% 38%)",
    "hsl(191 66% 52%)",
    "hsl(81 52% 47%)",
    "hsl(222 54% 36%)",
    "hsl(42 82% 56%)",
    "hsl(351 71% 62%)",
    "hsl(203 69% 57%)",
    "hsl(133 49% 48%)",
    "hsl(33 86% 58%)",
    "hsl(268 54% 63%)",
    "hsl(186 60% 47%)",
    "hsl(12 67% 55%)",
    "hsl(319 55% 58%)",
    "hsl(101 48% 45%)",
    "hsl(239 52% 64%)",
    "hsl(4 58% 45%)",
    "hsl(158 52% 41%)",
    "hsl(54 73% 48%)",
    "hsl(292 47% 54%)",
    "hsl(210 59% 40%)",
    "hsl(125 43% 37%)",
    "hsl(342 52% 49%)",
    "hsl(250 49% 52%)",
    "hsl(27 61% 44%)",
    "hsl(173 55% 50%)",
    "hsl(74 58% 42%)",
    "hsl(219 62% 49%)",
    "hsl(330 48% 44%)",
    "hsl(146 46% 52%)",
    "hsl(18 73% 63%)",
    "hsl(281 43% 45%)",
    "hsl(194 57% 60%)",
    "hsl(87 45% 53%)",
    "hsl(229 47% 43%)",
    "hsl(45 78% 62%)",
  ];
  const offset = randomIndex(palette.length);
  const colors = Array.from({ length: count }, (_, index) => (
    palette[(offset + index) % palette.length] || fallbackColor(index, count)
  ));

  return spreadOrder(colors);
}

function fallbackColor(index, count) {
  const hue = (index * (360 / count)) % 360;
  return `hsl(${hue.toFixed(1)} 74% 46%)`;
}

function shuffle(source) {
  const array = [...source];
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function spreadOrder(source) {
  const result = [];
  const used = new Set();
  const step = Math.max(1, Math.floor(source.length / 2));
  let index = 0;

  while (result.length < source.length) {
    while (used.has(index)) {
      index = (index + 1) % source.length;
    }

    result.push(source[index]);
    used.add(index);
    index = (index + step) % source.length;
  }

  return result;
}

function setSlotCount() {
  if (isSpinning || pendingWinnerName) return;

  const nextCount = clamp(Number(slotCountInput.value) || 1, 1, MAX_SLOTS);
  if (!confirm("枠数を反映すると、現在の盤面と抽選状況がリセットされます。続行しますか？")) {
    slotCountInput.value = String(items.length || nextCount);
    return;
  }

  slotCountInput.value = String(nextCount);
  const previous = items.map((item) => item.name);
  const colors = uniqueColors(nextCount);

  items = Array.from({ length: nextCount }, (_, index) => ({
    id: makeId(),
    name: previous[index] || `項目 ${index + 1}`,
    color: colors[index],
  }));
  syncColorsByName();
  saveInitialItems();
  activeNames = uniqueNamesFromItems();
  hasDrawn = false;
  pendingWinnerName = "";

  resultText.textContent = "スタートを押してください";
  boostText.textContent = "";
  rotation = -Math.PI / 2;
  render();
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function syncColorsByName() {
  const names = uniqueNamesFromItems();
  const currentNames = new Set(names);
  nameColors.forEach((_, name) => {
    if (!currentNames.has(name)) {
      nameColors.delete(name);
    }
  });

  const availableColors = uniqueColors(Math.max(names.length, MAX_SLOTS));
  const usedColors = new Set(
    names
      .map((name) => nameColors.get(name))
      .filter(Boolean)
  );

  names.forEach((name) => {
    if (nameColors.has(name)) return;

    const existing = items.find((item) => normalizedItemName(item) === name)?.color;
    const color = existing || availableColors.find((candidate) => !usedColors.has(candidate)) || fallbackColor(usedColors.size, MAX_SLOTS);
    nameColors.set(name, color);
    usedColors.add(color);
  });

  items = items.map((item, index) => {
    const name = normalizedItemName(item, index);
    return { ...item, name, color: nameColors.get(name) };
  });
}

function cloneItems(source) {
  return source.map((item) => ({ ...item }));
}

function sanitizePresetItems(source) {
  if (!Array.isArray(source)) {
    throw new Error("items が見つかりません。");
  }

  if (!source.length) {
    throw new Error("項目が空です。");
  }

  const count = clamp(source.length, 1, MAX_SLOTS);
  const colors = uniqueColors(count);

  return source.slice(0, MAX_SLOTS).map((item, index) => ({
    id: makeId(),
    name: String(item?.name || "").trim().slice(0, 32) || `項目 ${index + 1}`,
    color: isCssColor(String(item?.color || "")) ? item.color : colors[index],
  }));
}

function isCssColor(value) {
  if (!value) return false;
  const option = new Option().style;
  option.color = value;
  return option.color !== "";
}

function makePresetData() {
  syncColorsByName();

  return {
    app: "roulette",
    version: PRESET_VERSION,
    exportedAt: new Date().toISOString(),
    items: items.map((item) => ({
      name: normalizedItemName(item),
      color: item.color,
    })),
  };
}

function exportPreset() {
  if (isSpinning || pendingWinnerName || !items.length) return;

  const preset = makePresetData();
  const blob = new Blob([JSON.stringify(preset, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

  link.href = URL.createObjectURL(blob);
  link.download = `roulette-preset-${timestamp}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);

  statusText.textContent = "プリセットを書き出しました";
}

function requestImportPreset() {
  if (isSpinning || pendingWinnerName) return;
  importFile.click();
}

function importPreset(file) {
  if (!file || isSpinning || pendingWinnerName) return;

  const reader = new FileReader();

  reader.addEventListener("load", () => {
    try {
      const preset = JSON.parse(String(reader.result || ""));
      const nextItems = sanitizePresetItems(preset.items);

      if (!confirm("プリセットを読み込むと、現在の盤面と抽選状況がリセットされます。続行しますか？")) {
        return;
      }

      items = nextItems;
      nameColors = new Map();
      syncColorsByName();
      saveInitialItems();
      slotCountInput.value = String(items.length);
      activeNames = uniqueNamesFromItems();
      hasDrawn = false;
      pendingWinnerName = "";
      rotation = -Math.PI / 2;
      resultText.textContent = "スタートを押してください";
      boostText.textContent = "";
      render();
      statusText.textContent = "プリセットを読み込みました";
    } catch (error) {
      alert(`プリセットを読み込めませんでした。${error.message}`);
    } finally {
      importFile.value = "";
    }
  });

  reader.addEventListener("error", () => {
    alert("プリセットファイルを読み込めませんでした。");
    importFile.value = "";
  });

  reader.readAsText(file);
}

function saveInitialItems() {
  initialItems = cloneItems(items);
}

function restoreInitialItems() {
  items = cloneItems(initialItems);
  syncColorsByName();
}

function namesFromItems() {
  return items.map((item, index) => normalizedItemName(item, index));
}

function uniqueNamesFromItems() {
  return [...new Set(namesFromItems())];
}

function normalizedItemName(item, index = 0) {
  return item.name.trim() || `項目 ${index + 1}`;
}

function randomActiveName() {
  return activeNames[randomIndex(activeNames.length)];
}

function randomIndex(length) {
  if (length <= 0) return 0;

  if (globalThis.crypto?.getRandomValues) {
    const maxUint32 = 0x100000000;
    const limit = maxUint32 - (maxUint32 % length);
    const buffer = new Uint32Array(1);

    do {
      globalThis.crypto.getRandomValues(buffer);
    } while (buffer[0] >= limit);

    return buffer[0] % length;
  }

  return Math.floor(Math.random() * length);
}

function normalizeAngle(angle) {
  return ((angle % TAU) + TAU) % TAU;
}

function itemIndexAtPointer() {
  if (!items.length) return -1;

  const slice = TAU / items.length;
  const angleOnWheel = normalizeAngle(POINTER_ANGLE - rotation);
  return Math.min(items.length - 1, Math.floor(angleOnWheel / slice));
}

function drawWheel() {
  const { width, height } = canvas;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) / 2 - 18;

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(cx, cy);

  if (!items.length) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.fillStyle = "#dce3da";
    ctx.fill();
    ctx.restore();
    return;
  }

  const slice = TAU / items.length;

  items.forEach((item, index) => {
    const start = rotation + index * slice;
    const end = start + slice;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = item.color;
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.86)";
    ctx.lineWidth = 5;
    ctx.stroke();

    drawLabel(item.name, start + slice / 2, radius, slice);
  });

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.restore();
}

function drawLabel(name, angle, radius, slice) {
  ctx.save();
  ctx.rotate(angle);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0,0,0,0.34)";
  ctx.shadowBlur = 6;
  ctx.font = `800 ${labelSize(slice)}px Inter, sans-serif`;

  const maxWidth = radius * 0.68;
  const label = fitText(name, maxWidth);
  ctx.fillText(label, radius - 34, 0, maxWidth);
  ctx.restore();
}

function labelSize(slice) {
  if (items.length <= 6) return 31;
  if (items.length <= 10) return 25;
  if (items.length <= 16) return 20;
  return Math.max(13, Math.floor((slice / TAU) * 430));
}

function fitText(text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

function renderItems() {
  itemsList.replaceChildren();

  items.forEach((item, index) => {
    const row = document.createElement("label");
    row.className = "item-row";

    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = item.color;
    swatch.setAttribute("aria-hidden", "true");

    const input = document.createElement("input");
    input.value = item.name;
    input.disabled = isSpinning || hasDrawn;
    input.maxLength = 32;
    input.setAttribute("aria-label", `${index + 1}番目の項目名`);
    input.addEventListener("input", () => {
      item.name = input.value.trim() || `項目 ${index + 1}`;
      activeNames = uniqueNamesFromItems();
      remainingCount.textContent = String(activeNames.length);
      drawWheel();
    });
    input.addEventListener("change", () => {
      item.name = input.value.trim() || `項目 ${index + 1}`;
      syncColorsByName();
      activeNames = uniqueNamesFromItems();
      saveInitialItems();
      render();
    });

    row.append(swatch, input);
    itemsList.append(row);
  });
}

function render() {
  remainingCount.textContent = String(activeNames.length);
  startButton.disabled = isSpinning || Boolean(pendingWinnerName) || items.length === 0 || activeNames.length === 0;
  slotCountInput.disabled = isSpinning || Boolean(pendingWinnerName);
  applyCountButton.disabled = isSpinning || Boolean(pendingWinnerName);
  shuffleButton.disabled = isSpinning || !pendingWinnerName;
  shuffleButton.textContent = "再抽選";
  resetButton.disabled = isSpinning;
  clearButton.disabled = isSpinning;
  exportButton.disabled = isSpinning || Boolean(pendingWinnerName) || items.length === 0;
  importButton.disabled = isSpinning || Boolean(pendingWinnerName);
  statusText.textContent = isSpinning
    ? "抽選中です"
    : pendingWinnerName
      ? "再抽選で次の盤面へ"
    : hasDrawn
      ? `残り ${activeNames.length} 候補`
      : "名前を編集できます";
  drawWheel();
  renderItems();
}

function spin() {
  if (isSpinning || !items.length || !activeNames.length) return;

  syncColorsByName();
  activeNames = uniqueNamesFromItems();
  saveInitialItems();
  isSpinning = true;
  resultText.textContent = "抽選中...";
  boostText.textContent = "";
  render();

  const duration = SPIN_DURATION_MIN + randomIndex(SPIN_DURATION_VARIANCE);
  const start = performance.now();
  const startRotation = rotation;
  const extraTurns = SPIN_EXTRA_TURNS_MIN + randomIndex(SPIN_EXTRA_TURNS_VARIANCE);
  const targetIndex = randomIndex(items.length);
  const slice = TAU / items.length;
  const targetCenter = targetIndex * slice + slice / 2;
  const currentAngle = normalizeAngle(startRotation);
  const targetRotation = normalizeAngle(POINTER_ANGLE - targetCenter);
  const forwardDelta = normalizeAngle(targetRotation - currentAngle);
  const finalRotation = startRotation + forwardDelta + extraTurns * TAU;

  function frame(now) {
    const progress = clamp((now - start) / duration, 0, 1);
    rotation = startRotation + (finalRotation - startRotation) * easeOutCubic(progress);
    drawWheel();

    if (progress < 1) {
      animationId = requestAnimationFrame(frame);
      return;
    }

    finishSpin();
  }

  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(frame);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 5);
}

function normalizeAngle(angle) {
  return ((angle % TAU) + TAU) % TAU;
}

function finishSpin() {
  const winnerIndex = itemIndexAtPointer();
  const winner = items[winnerIndex];
  const winnerName = winner?.name;
  resultText.textContent = winnerName ? `当たり: ${winnerName}` : "終了しました";
  hasDrawn = true;
  pendingWinnerName = winnerName || "";
  activeNames = activeNames.filter((name) => name !== winnerName);
  isSpinning = false;
  render();

  if (!activeNames.length) {
    resultText.textContent = winnerName ? `最後の当たり: ${winnerName}` : "すべて抽選済みです";
    statusText.textContent = "リセットできます";
    startButton.disabled = true;
  }
}

function prepareNextRound() {
  if (isSpinning || !pendingWinnerName) return;

  if (activeNames.length) {
    const replacementNames = [];
    items = items.map((item) => {
      if (item.name !== pendingWinnerName) return item;

      const replacementName = randomActiveName();
      replacementNames.push(replacementName);
      return { ...item, name: replacementName };
    });
    syncColorsByName();
    rotation = -Math.PI / 2;
    resultText.textContent = "スタートを押してください";
    boostText.textContent = `確率上昇！ ${[...new Set(replacementNames)].join("、")}`;
  } else {
    items = [];
    boostText.textContent = "";
  }

  pendingWinnerName = "";
  render();
}

function reset(shouldConfirm = true) {
  if (isSpinning) return;
  if (shouldConfirm && !confirm("項目名と色はそのまま、抽選状況だけスタート前に戻します。続行しますか？")) {
    return;
  }

  restoreInitialItems();
  slotCountInput.value = String(items.length || 1);
  activeNames = uniqueNamesFromItems();
  hasDrawn = false;
  pendingWinnerName = "";
  rotation = -Math.PI / 2;
  resultText.textContent = "スタートを押してください";
  boostText.textContent = "";
  render();
}

function clearAll(shouldConfirm = true) {
  if (isSpinning) return;
  if (shouldConfirm && !confirm("項目名・色・抽選状況をすべて初期化します。続行しますか？")) {
    return;
  }

  const count = clamp(Number(slotCountInput.value) || 6, 1, MAX_SLOTS);
  slotCountInput.value = String(count);
  items = createItems(count);
  nameColors = new Map();
  syncColorsByName();
  saveInitialItems();
  activeNames = uniqueNamesFromItems();
  hasDrawn = false;
  pendingWinnerName = "";
  rotation = -Math.PI / 2;
  resultText.textContent = "スタートを押してください";
  boostText.textContent = "";
  render();
}

applyCountButton.addEventListener("click", setSlotCount);
slotCountInput.addEventListener("change", setSlotCount);
startButton.addEventListener("click", spin);
shuffleButton.addEventListener("click", () => {
  prepareNextRound();
});
resetButton.addEventListener("click", () => reset());
clearButton.addEventListener("click", () => clearAll());
exportButton.addEventListener("click", exportPreset);
importButton.addEventListener("click", requestImportPreset);
importFile.addEventListener("change", () => {
  importPreset(importFile.files?.[0]);
});

clearAll(false);
