
/* =====================================================
   BIDYUT IMAGE COMPRESSOR
   Smart Compression Engine
   Compress • Optimize • Save
   Created by Bidyut Kalita
   BIDYUTSCREATIONS
   ===================================================== */

"use strict";

const $ = (id) => document.getElementById(id);

// Elements
const imageInput = $("imageInput");
const dropZone = $("dropZone");
const qualitySlider = $("qualitySlider");
const qualityValue = $("qualityValue");
const formatSelect = $("formatSelect");
const resizeSelect = $("resizeSelect");
const compressBtn = $("compressBtn");
const resetBtn = $("resetBtn");
const downloadAllBtn = $("downloadAllBtn");
const resultsContainer = $("resultsContainer");
const imageCount = $("imageCount");
const summaryPanel = $("summaryPanel");
const originalTotal = $("originalTotal");
const compressedTotal = $("compressedTotal");
const savedTotal = $("savedTotal");
const savedPercent = $("savedPercent");
const themeToggle = $("themeToggle");

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
];

let selectedImages = [];
let compressedImages = [];
let isProcessing = false;

// -----------------------------------------------------
// STATUS
// -----------------------------------------------------

const statusMessage = document.createElement("p");

statusMessage.id = "statusMessage";
statusMessage.setAttribute("role", "status");
statusMessage.setAttribute("aria-live", "polite");

statusMessage.style.cssText = `
  margin-top: 14px;
  font-size: 13px;
  color: var(--muted);
`;

document.querySelector(".settings-panel")
  ?.appendChild(statusMessage);

function showStatus(message, type = "normal") {
  statusMessage.textContent = message;

  statusMessage.style.color =
    type === "error" ? "var(--danger)" :
    type === "success" ? "var(--success)" :
    "var(--muted)";
}

// -----------------------------------------------------
// FILE SIZE
// -----------------------------------------------------

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 Bytes";
  }

  const units = ["Bytes", "KB", "MB", "GB"];

  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  return `${(bytes / Math.pow(1024, index))
    .toFixed(index === 0 ? 0 : 2)} ${units[index]}`;
}

// -----------------------------------------------------
// HTML SAFETY
// -----------------------------------------------------

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// -----------------------------------------------------
// IMAGE LOADING
// -----------------------------------------------------

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      resolve({
        image,
        url,
        width: image.naturalWidth,
        height: image.naturalHeight
      });
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Unable to read this image."));
    };

    image.src = url;
  });
}

// -----------------------------------------------------
// VALIDATION
// -----------------------------------------------------

function validateFile(file) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return "Unsupported format. Use JPG, PNG or WebP.";
  }

  if (file.size > MAX_FILE_SIZE) {
    return "Image exceeds the 20 MB file-size limit.";
  }

  if (file.size === 0) {
    return "This file is empty.";
  }

  return null;
}

// -----------------------------------------------------
// ADD IMAGES
// -----------------------------------------------------

async function addFiles(files) {
  if (isProcessing) return;

  let added = 0;
  const errors = [];

  for (const file of files) {
    const error = validateFile(file);

    if (error) {
      errors.push(`${file.name}: ${error}`);
      continue;
    }

    const duplicate = selectedImages.some(item =>
      item.file.name === file.name &&
      item.file.size === file.size &&
      item.file.lastModified === file.lastModified
    );

    if (duplicate) continue;

    try {
      const loaded = await loadImage(file);

      if (
        !loaded.width ||
        !loaded.height ||
        loaded.width * loaded.height > MAX_PIXELS
      ) {
        URL.revokeObjectURL(loaded.url);
        errors.push(`${file.name}: Image dimensions are too large.`);
        continue;
      }

      selectedImages.push({
        id: crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
        file,
        originalURL: loaded.url,
        width: loaded.width,
        height: loaded.height
      });

      added++;

    } catch (error) {
      errors.push(`${file.name}: ${error.message}`);
    }
  }

  // New selection invalidates previous results.
  clearCompressedResults();

  renderSelectedImages();

  if (errors.length) {
    showStatus(errors.join(" | "), "error");
  } else if (added) {
    showStatus(`${added} image(s) added successfully.`, "success");
  } else {
    showStatus("No new images were added.");
  }
}

// -----------------------------------------------------
// CLEAR OLD RESULTS
// -----------------------------------------------------

function clearCompressedResults() {
  compressedImages.forEach(item => {
    URL.revokeObjectURL(item.url);
  });

  compressedImages = [];

  summaryPanel.hidden = true;
  downloadAllBtn.disabled = true;
}

// -----------------------------------------------------
// IMAGE COUNT
// -----------------------------------------------------

function updateImageCount() {
  const count = selectedImages.length;

  imageCount.textContent =
    `${count} image${count === 1 ? "" : "s"}`;

  compressBtn.disabled = count === 0 || isProcessing;
}

// -----------------------------------------------------
// SELECTED IMAGE PREVIEWS
// -----------------------------------------------------

function renderSelectedImages() {
  updateImageCount();

  if (selectedImages.length === 0) {
    resultsContainer.innerHTML = `
      <div class="empty-state">
        <div>🖼️</div>
        <p>Your selected images will appear here.</p>
      </div>
    `;
    return;
  }

  resultsContainer.innerHTML = selectedImages.map(item => `
    <article class="result-card">
      <div class="result-card-header">
        <h4>${escapeHTML(item.file.name)}</h4>
        <p>
          Original: ${formatBytes(item.file.size)}
          · ${item.width} × ${item.height} px
        </p>
      </div>

      <img
        class="preview-image"
        src="${item.originalURL}"
        alt="Original image preview"
      >

      <div class="result-info">
        <div class="size-comparison">
          <span>Original image</span>
          <strong>${formatBytes(item.file.size)}</strong>
        </div>

        <button
          class="secondary-button remove-image"
          data-id="${item.id}"
          type="button"
        >
          Remove Image
        </button>
      </div>
    </article>
  `).join("");

  resultsContainer.querySelectorAll(".remove-image")
    .forEach(button => {
      button.addEventListener("click", () => {
        removeImage(button.dataset.id);
      });
    });
}

// -----------------------------------------------------
// REMOVE IMAGE
// -----------------------------------------------------

function removeImage(id) {
  if (isProcessing) return;

  const item = selectedImages.find(image => image.id === id);

  if (item) {
    URL.revokeObjectURL(item.originalURL);
  }

  selectedImages = selectedImages.filter(
    image => image.id !== id
  );

  clearCompressedResults();

  renderSelectedImages();
  updateSummary();

  showStatus("Image removed.");
}

// -----------------------------------------------------
// OUTPUT FORMAT
// -----------------------------------------------------

function getOutputFormat(originalType) {
  const selected = formatSelect.value;

  return selected === "original"
    ? originalType
    : selected;
}

function getExtension(type) {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";

  return "jpg";
}

// -----------------------------------------------------
// CANVAS EXPORT
// -----------------------------------------------------

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) {
        reject(new Error("Image export failed."));
        return;
      }

      if (blob.type !== type) {
        reject(new Error(
          `Your browser could not export ${type}.`
        ));
        return;
      }

      resolve(blob);
    }, type, quality);
  });
}

// -----------------------------------------------------
// SMART QUALITY CANDIDATES
// -----------------------------------------------------

function getQualityCandidates(startQuality) {
  const start = Math.max(
    0.1,
    Math.min(1, startQuality)
  );

  const candidates = [];

  // Test the requested quality first.
  candidates.push(start);

  // Then progressively lower quality.
  for (
    let quality = start - 0.10;
    quality >= 0.20;
    quality -= 0.10
  ) {
    candidates.push(Number(quality.toFixed(2)));
  }

  if (!candidates.includes(0.15)) {
    candidates.push(0.15);
  }

  return [...new Set(candidates)];
}

// -----------------------------------------------------
// SMART IMAGE COMPRESSION
// -----------------------------------------------------

async function compressOne(item) {
  const loaded = await loadImage(item.file);

  try {
    const resize = resizeSelect.value;

    const scale = resize === "original"
      ? 1
      : Number(resize) / 100;

    const width = Math.max(
      1,
      Math.round(item.width * scale)
    );

    const height = Math.max(
      1,
      Math.round(item.height * scale)
    );

    if (width * height > MAX_PIXELS) {
      throw new Error("Output dimensions are too large.");
    }

    const outputType = getOutputFormat(item.file.type);

    const canvas = document.createElement("canvas");

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d", {
      alpha: true
    });

    if (!context) {
      throw new Error("Canvas is unavailable.");
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    // JPEG does not support transparency.
    if (outputType === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
    }

    context.drawImage(
      loaded.image,
      0,
      0,
      width,
      height
    );

    const requestedQuality =
      Number(qualitySlider.value) / 100;

    let bestBlob = null;

    // PNG ignores the quality parameter.
    // JPG and WebP receive multiple quality tests.
    const candidates = outputType === "image/png"
      ? [undefined]
      : getQualityCandidates(requestedQuality);

    for (const quality of candidates) {
      const blob = await canvasToBlob(
        canvas,
        outputType,
        quality
      );

      if (!bestBlob || blob.size < bestBlob.size) {
        bestBlob = blob;
      }
    }

    canvas.width = 0;
    canvas.height = 0;

    if (!bestBlob) {
      throw new Error("Unable to generate compressed image.");
    }

    const resized =
      width !== item.width ||
      height !== item.height;

    const converted = outputType !== item.file.type;

    // IMPORTANT:
    // If no resizing or conversion was requested,
    // never return a larger file as a compressed result.
    if (
      !resized &&
      !converted &&
      bestBlob.size >= item.file.size
    ) {
      bestBlob = item.file;
    }

    const originalName = item.file.name.replace(/\.[^.]+$/, "");
    const extension = getExtension(bestBlob.type);

    const outputFileName =
      `${originalName}-compressed.${extension}`;

    const outputURL = URL.createObjectURL(bestBlob);

    const difference = item.file.size - bestBlob.size;

    let resultMessage = "";

    if (difference > 0) {
      resultMessage = "Successfully reduced file size";
    } else if (difference < 0) {
      resultMessage = "Output is larger than original";
    } else {
      resultMessage = "No file-size reduction";
    }

    return {
      id: item.id,
      name: outputFileName,
      blob: bestBlob,
      url: outputURL,

      originalSize: item.file.size,
      compressedSize: bestBlob.size,

      width,
      height,
      type: bestBlob.type,

      resized,
      converted,

      isOriginal: bestBlob === item.file,
      resultMessage
    };

  } finally {
    URL.revokeObjectURL(loaded.url);
  }
}

// -----------------------------------------------------
// COMPRESS ALL IMAGES
// -----------------------------------------------------

async function compressImages() {
  if (isProcessing || selectedImages.length === 0) {
    return;
  }

  isProcessing = true;

  compressBtn.disabled = true;
  downloadAllBtn.disabled = true;
  compressBtn.textContent = "Compressing...";

  clearCompressedResults();

  const errors = [];

  try {
    for (
      let index = 0;
      index < selectedImages.length;
      index++
    ) {
      const item = selectedImages[index];

      showStatus(
        `Processing image ${index + 1} of ${selectedImages.length}...`
      );

      try {
        const result = await compressOne(item);
        compressedImages.push(result);

      } catch (error) {
        errors.push(`${item.file.name}: ${error.message}`);
      }
    }

    renderCompressedImages();
    updateSummary();

    if (compressedImages.length && !errors.length) {
      showStatus(
        "Processing completed successfully.",
        "success"
      );
    } else if (compressedImages.length) {
      showStatus(
        `Some images could not be processed: ${errors.join(" | ")}`,
        "error"
      );
    } else {
      showStatus(
        `Processing failed: ${errors.join(" | ")}`,
        "error"
      );
    }

  } finally {
    isProcessing = false;

    compressBtn.textContent = "Compress Images";
    compressBtn.disabled = selectedImages.length === 0;

    downloadAllBtn.disabled =
      compressedImages.length === 0;
  }
}

// -----------------------------------------------------
// COMPRESSED IMAGE RESULTS
// -----------------------------------------------------

function renderCompressedImages() {
  if (!compressedImages.length) {
    renderSelectedImages();
    return;
  }

  resultsContainer.innerHTML = compressedImages.map(item => {
    const difference =
      item.originalSize - item.compressedSize;

    const percentage = item.originalSize > 0
      ? (difference / item.originalSize) * 100
      : 0;

    const savingText = difference > 0
      ? `${percentage.toFixed(1)}% smaller`
      : difference < 0
        ? `${Math.abs(percentage).toFixed(1)}% larger`
        : "No size change";

    const statusClass = difference > 0
      ? "saving-label"
      : "";

    const operation = [
      item.converted ? "Format converted" : "",
      item.resized ? "Resized" : "",
      item.isOriginal ? "Original preserved" : ""
    ].filter(Boolean).join(" · ");

    return `
      <article class="result-card">

        <div class="result-card-header">
          <h4>${escapeHTML(item.name)}</h4>

          <p>
            ${item.width} × ${item.height} px
            · ${escapeHTML(item.type)}
          </p>
        </div>

        <img
          class="preview-image"
          src="${item.url}"
          alt="Processed image preview"
        >

        <div class="result-info">

          <div class="size-comparison">
            <span>Original</span>
            <strong>${formatBytes(item.originalSize)}</strong>
          </div>

          <div class="size-comparison">
            <span>Output</span>
            <strong>${formatBytes(item.compressedSize)}</strong>
          </div>

          <div class="${statusClass}">
            ${savingText}
          </div>

          <p class="result-operation">
            ${escapeHTML(operation || item.resultMessage)}
          </p>

          <div class="result-actions">
            <button
              class="primary-button download-one"
              data-id="${item.id}"
              type="button"
            >
              Download
            </button>
          </div>

        </div>

      </article>
    `;
  }).join("");

  resultsContainer.querySelectorAll(".download-one")
    .forEach(button => {
      button.addEventListener("click", () => {
        downloadOne(button.dataset.id);
      });
    });
}

// -----------------------------------------------------
// DOWNLOAD ONE
// -----------------------------------------------------

function triggerDownload(url, filename) {
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function downloadOne(id) {
  const item = compressedImages.find(
    image => image.id === id
  );

  if (!item) return;

  triggerDownload(item.url, item.name);
}

// -----------------------------------------------------
// DOWNLOAD ALL
// -----------------------------------------------------

async function downloadAll() {
  if (!compressedImages.length || isProcessing) {
    return;
  }

  showStatus(
    "Preparing downloads. Your browser may ask permission for multiple downloads."
  );

  for (
    let index = 0;
    index < compressedImages.length;
    index++
  ) {
    const item = compressedImages[index];

    triggerDownload(item.url, item.name);

    await new Promise(resolve =>
      setTimeout(resolve, 400)
    );
  }

  showStatus("All download requests have been sent.", "success");
}

// -----------------------------------------------------
// SUMMARY
// -----------------------------------------------------

function updateSummary() {
  if (!compressedImages.length) {
    summaryPanel.hidden = true;
    downloadAllBtn.disabled = true;
    return;
  }

  const originalSize = compressedImages.reduce(
    (total, item) => total + item.originalSize,
    0
  );

  const outputSize = compressedImages.reduce(
    (total, item) => total + item.compressedSize,
    0
  );

  const saved = originalSize - outputSize;

  const percentage = originalSize > 0
    ? (saved / originalSize) * 100
    : 0;

  originalTotal.textContent = formatBytes(originalSize);
  compressedTotal.textContent = formatBytes(outputSize);

  savedTotal.textContent = saved >= 0
    ? formatBytes(saved)
    : `-${formatBytes(Math.abs(saved))}`;

  savedPercent.textContent =
    `${percentage.toFixed(1)}%`;

  summaryPanel.hidden = false;
  downloadAllBtn.disabled = false;
}

// -----------------------------------------------------
// QUALITY SLIDER
// -----------------------------------------------------

qualitySlider.addEventListener("input", () => {
  qualityValue.textContent =
    `${qualitySlider.value}%`;
});

// -----------------------------------------------------
// FILE INPUT
// -----------------------------------------------------

imageInput.addEventListener("change", async event => {
  await addFiles(
    Array.from(event.target.files || [])
  );

  imageInput.value = "";
});

// -----------------------------------------------------
// DRAG AND DROP
// -----------------------------------------------------

["dragenter", "dragover"].forEach(eventName => {
  dropZone.addEventListener(eventName, event => {
    event.preventDefault();
    event.stopPropagation();

    dropZone.classList.add("drag-over");
  });
});

["dragleave", "drop"].forEach(eventName => {
  dropZone.addEventListener(eventName, event => {
    event.preventDefault();
    event.stopPropagation();

    dropZone.classList.remove("drag-over");
  });
});

dropZone.addEventListener("drop", async event => {
  await addFiles(
    Array.from(event.dataTransfer?.files || [])
  );
});

// -----------------------------------------------------
// BUTTON EVENTS
// -----------------------------------------------------

compressBtn.addEventListener("click", compressImages);

downloadAllBtn.addEventListener("click", downloadAll);

// -----------------------------------------------------
// RESET ALL
// -----------------------------------------------------

function resetAll() {
  if (isProcessing) return;

  selectedImages.forEach(item => {
    URL.revokeObjectURL(item.originalURL);
  });

  clearCompressedResults();

  selectedImages = [];

  imageInput.value = "";

  qualitySlider.value = 80;
  qualityValue.textContent = "80%";

  formatSelect.value = "original";
  resizeSelect.value = "original";

  summaryPanel.hidden = true;

  renderSelectedImages();

  showStatus("All images and settings have been reset.");
}

resetBtn.addEventListener("click", resetAll);

// -----------------------------------------------------
// DARK / LIGHT THEME
// -----------------------------------------------------

function setTheme(theme) {
  document.body.classList.toggle(
    "light-theme",
    theme === "light"
  );

  themeToggle.textContent =
    theme === "light" ? "🌙" : "☀️";

  themeToggle.setAttribute(
    "aria-label",
    theme === "light"
      ? "Switch to dark theme"
      : "Switch to light theme"
  );

  try {
    localStorage.setItem(
      "bidyut-compressor-theme",
      theme
    );
  } catch {
    // Theme storage is optional.
  }
}

themeToggle.addEventListener("click", () => {
  const nextTheme =
    document.body.classList.contains("light-theme")
      ? "dark"
      : "light";

  setTheme(nextTheme);
});

try {
  const savedTheme = localStorage.getItem(
    "bidyut-compressor-theme"
  );

  setTheme(savedTheme === "light" ? "light" : "dark");

} catch {
  setTheme("dark");
}

// -----------------------------------------------------
// CURRENT YEAR
// -----------------------------------------------------

$("currentYear").textContent = new Date().getFullYear();

// -----------------------------------------------------
// INITIAL STATE
// -----------------------------------------------------

renderSelectedImages();
updateSummary();

showStatus("Ready. Select images to begin.");
