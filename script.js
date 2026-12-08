
/* =====================================================
   BIDYUT IMAGE COMPRESSOR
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
// STATUS MESSAGE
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

$("settings-panel")?.appendChild(statusMessage);

// The HTML section does not have an ID, so insert status
// below the compression settings instead.
if (!statusMessage.parentElement) {
  document.querySelector(".settings-panel")
    ?.appendChild(statusMessage);
}

function showStatus(message, type = "normal") {
  statusMessage.textContent = message;

  if (type === "error") {
    statusMessage.style.color = "var(--danger)";
  } else if (type === "success") {
    statusMessage.style.color = "var(--success)";
  } else {
    statusMessage.style.color = "var(--muted)";
  }
}

// -----------------------------------------------------
// FILE SIZE FORMATTING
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

  const value = bytes / Math.pow(1024, index);

  return `${value.toFixed(index === 0 ? 0 : 2)} ${units[index]}`;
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
// FILE VALIDATION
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
// ADD SELECTED IMAGES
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

    // Avoid adding the same file twice.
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
// SAFE HTML TEXT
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

  compressedImages = compressedImages.filter(
    image => image.id !== id
  );

  renderSelectedImages();
  updateSummary();
  showStatus("Image removed.");
}

// -----------------------------------------------------
// OUTPUT FORMAT
// -----------------------------------------------------

function getOutputFormat(originalType) {
  const selected = formatSelect.value;

  if (selected === "original") {
    return originalType;
  }

  return selected;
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

      // Browsers may fall back to PNG for unsupported
      // canvas export formats. Never mislabel the file.
      if (blob.type !== type) {
        reject(
          new Error(`Your browser could not export ${type}.`)
        );
        return;
      }

      resolve(blob);
    }, type, quality);
  });
}

// -----------------------------------------------------
// COMPRESS ONE IMAGE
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
      throw new Error("Output image dimensions are too large.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d", {
      alpha: true
    });

    if (!context) {
      throw new Error("Canvas is unavailable in this browser.");
    }

    // Smooth resizing.
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    const outputType = getOutputFormat(item.file.type);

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

    const quality = Number(qualitySlider.value) / 100;

    const blob = await canvasToBlob(
      canvas,
      outputType,
      quality
    );

    canvas.width = 0;
    canvas.height = 0;

    const originalName = item.file.name.replace(/\.[^.]+$/, "");
    const extension = getExtension(blob.type);

    const outputFileName =
      `${originalName}-compressed.${extension}`;

    const outputURL = URL.createObjectURL(blob);

    return {
      id: item.id,
      name: outputFileName,
      blob,
      url: outputURL,
      originalSize: item.file.size,
      compressedSize: blob.size,
      width,
      height,
      type: blob.type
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

  // Remove old output previews before creating new ones.
  compressedImages.forEach(item => {
    URL.revokeObjectURL(item.url);
  });

  compressedImages = [];

  summaryPanel.hidden = true;

  let successful = 0;
  const errors = [];

  try {
    for (let index = 0; index < selectedImages.length; index++) {
      const item = selectedImages[index];

      showStatus(
        `Compressing image ${index + 1} of ${selectedImages.length}...`
      );

      try {
        const result = await compressOne(item);
        compressedImages.push(result);
        successful++;
      } catch (error) {
        errors.push(`${item.file.name}: ${error.message}`);
      }
    }

    renderCompressedImages();
    updateSummary();

    if (successful > 0 && errors.length === 0) {
      showStatus(
        `${successful} image(s) compressed successfully.`,
        "success"
      );
    } else if (successful > 0) {
      showStatus(
        `${successful} compressed. Some images failed: ${errors.join(" | ")}`,
        "error"
      );
    } else {
      showStatus(
        `Compression failed: ${errors.join(" | ")}`,
        "error"
      );
    }

  } finally {
    isProcessing = false;
    compressBtn.textContent = "Compress Images";
    compressBtn.disabled = selectedImages.length === 0;
    downloadAllBtn.disabled = compressedImages.length === 0;
  }
}

// -----------------------------------------------------
// COMPRESSED IMAGE RESULTS
// -----------------------------------------------------

function renderCompressedImages() {
  if (compressedImages.length === 0) {
    renderSelectedImages();
    return;
  }

  resultsContainer.innerHTML = compressedImages.map(item => {
    const difference = item.originalSize - item.compressedSize;

    const percentage = item.originalSize > 0
      ? (difference / item.originalSize) * 100
      : 0;

    const savingText = difference > 0
      ? `${percentage.toFixed(1)}% smaller`
      : difference < 0
        ? `${Math.abs(percentage).toFixed(1)}% larger`
        : "No size change";

    const savingClass = difference > 0
      ? "saving-label"
      : "";

    return `
      <article class="result-card">
        <div class="result-card-header">
          <h4>${escapeHTML(item.name)}</h4>
          <p>${item.width} × ${item.height} px · ${escapeHTML(item.type)}</p>
        </div>

        <img
          class="preview-image"
          src="${item.url}"
          alt="Compressed image preview"
        >

        <div class="result-info">
          <div class="size-comparison">
            <span>Original</span>
            <strong>${formatBytes(item.originalSize)}</strong>
          </div>

          <div class="size-comparison">
            <span>Compressed</span>
            <strong>${formatBytes(item.compressedSize)}</strong>
          </div>

          <div class="${savingClass}">
            ${savingText}
          </div>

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
// DOWNLOAD ONE IMAGE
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
// DOWNLOAD ALL IMAGES
// -----------------------------------------------------

async function downloadAll() {
  if (compressedImages.length === 0 || isProcessing) {
    return;
  }

  showStatus(
    "Preparing downloads. Your browser may ask permission for multiple downloads."
  );

  for (let index = 0; index < compressedImages.length; index++) {
    const item = compressedImages[index];

    triggerDownload(item.url, item.name);

    // Small delay between downloads.
    await new Promise(resolve => setTimeout(resolve, 400));
  }

  showStatus("All download requests have been sent.", "success");
}

// -----------------------------------------------------
// SUMMARY CALCULATIONS
// -----------------------------------------------------

function updateSummary() {
  if (compressedImages.length === 0) {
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
  await addFiles(Array.from(event.target.files || []));

  // Allows selecting the same file again after removal.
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
  const files = Array.from(
    event.dataTransfer?.files || []
  );

  await addFiles(files);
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

  compressedImages.forEach(item => {
    URL.revokeObjectURL(item.url);
  });

  selectedImages = [];
  compressedImages = [];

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
    localStorage.setItem("bidyut-compressor-theme", theme);
  } catch {
    // Theme storage is optional.
  }
}

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("light-theme")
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
