
/* =========================================================
   KCAL TIMER GENERATOR
   Version : 1.2
   Engine  : Vanilla JavaScript
   Hosting : GitHub Pages
========================================================= */

"use strict";


/* =========================================================
   01. CONFIGURATION
========================================================= */

const CONFIG = {
    defaultTarget: 235.5,
    defaultDuration: 600,

    defaultColors: {
        circle: "#FFFFFF",
        progress: "#FF8A27",
        background: "#8CCFF4",
        text: "#111827"
    },

    defaultTypography: {
        numberSize: 92,
        labelSize: 25,
        font: "Arial"
    },

    video: {
        fps: 30,
        bitrate: 8000000
    },

    canvasRatios: {
        "1:1": [1080, 1080],
        "16:9": [1920, 1080],
        "9:16": [1080, 1920],
        "4:3": [1440, 1080]
    },

    palettes: [
        "#FF3B30",
        "#FFD60A",
        "#30D158",
        "#003B8E",
        "#64D2FF",
        "#000000",
        "#FFFFFF",
        "#FF8A27",
        "#8AF59A",
        "#BF5AF2",
        "#FF69B4",
        "#8E8E93"
    ]
};


/* =========================================================
   02. APPLICATION STATE
========================================================= */

const state = {
    status: "IDLE",

    target: CONFIG.defaultTarget,
    duration: CONFIG.defaultDuration,

    elapsed: 0,
    startTimestamp: null,
    animationFrame: null,

    kcal: 0,
    progress: 0,

    colors: { ...CONFIG.defaultColors },

    typography: { ...CONFIG.defaultTypography },

    ratio: "1:1",

    recording: false,
    recorder: null,
    recordedChunks: [],
    recordingMime: "",

    exportReady: false
};


/* =========================================================
   03. DOM ELEMENTS
========================================================= */

const DOM = {
    canvas: document.getElementById("timerCanvas"),

    targetInput: document.getElementById("targetKcal"),
    durationInput: document.getElementById("durationMinutes"),

    playButton: document.getElementById("playButton"),
    pauseButton: document.getElementById("pauseButton"),
    resumeButton: document.getElementById("resumeButton"),
    restartButton: document.getElementById("restartButton"),

    numberSize: document.getElementById("numberSize"),
    labelSize: document.getElementById("labelSize"),
    fontSelect: document.getElementById("fontSelect"),

    ratioSelect: document.getElementById("ratioSelect"),

    downloadButton: document.getElementById("downloadButton"),

    notification: document.getElementById("notification"),
    notificationTitle: document.getElementById("notificationTitle"),
    notificationMessage: document.getElementById("notificationMessage"),

    matrixCanvas: document.getElementById("matrixCanvas")
};

const ctx = DOM.canvas?.getContext("2d", {
    alpha: true
});


/* =========================================================
   04. UTILITY FUNCTIONS
========================================================= */

function parseNumber(value) {
    if (typeof value === "number") return value;

    return Number(
        String(value)
            .trim()
            .replace(",", ".")
    );
}


function formatKcal(value) {
    return value.toFixed(1).replace(".", ",");
}


function formatDuration(minutes) {
    return minutes * 60;
}


function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}


function notify(title, message, type = "info") {
    if (!DOM.notification) return;

    DOM.notificationTitle.textContent = title;
    DOM.notificationMessage.textContent = message;

    DOM.notification.dataset.type = type;
    DOM.notification.classList.add("show");

    clearTimeout(notify.timeout);

    notify.timeout = setTimeout(() => {
        DOM.notification.classList.remove("show");
    }, 4500);
}


/* =========================================================
   05. CANVAS INITIALIZATION
========================================================= */

function initCanvas() {
    if (!DOM.canvas || !ctx) {
        console.error("Timer canvas tidak ditemukan.");
        return;
    }

    setCanvasRatio(state.ratio);
    drawTimer();
}


function setCanvasRatio(ratio) {
    const dimensions = CONFIG.canvasRatios[ratio];

    if (!dimensions) return;

    const [width, height] = dimensions;

    DOM.canvas.width = width;
    DOM.canvas.height = height;

    state.ratio = ratio;

    drawTimer();
}


function getCanvasGeometry() {
    const width = DOM.canvas.width;
    const height = DOM.canvas.height;

    const centerX = width / 2;
    const centerY = height / 2;

    const size = Math.min(width, height);

    const radius = size * 0.37;
    const lineWidth = size * 0.025;

    return {
        width,
        height,
        centerX,
        centerY,
        radius,
        lineWidth
    };
}


/* =========================================================
   06. DRAW TIMER
========================================================= */

function drawTimer() {
    if (!ctx || !DOM.canvas) return;

    const {
        width,
        height,
        centerX,
        centerY,
        radius,
        lineWidth
    } = getCanvasGeometry();

    ctx.clearRect(0, 0, width, height);

    // Background
    if (state.colors.background !== "transparent") {
        ctx.fillStyle = state.colors.background;
        ctx.fillRect(0, 0, width, height);
    }

    // Main circle
    ctx.beginPath();
    ctx.arc(
        centerX,
        centerY,
        radius - lineWidth,
        0,
        Math.PI * 2
    );

    ctx.fillStyle = state.colors.circle;
    ctx.fill();

    // Progress ring background
    ctx.beginPath();
    ctx.arc(
        centerX,
        centerY,
        radius,
        0,
        Math.PI * 2
    );

    ctx.strokeStyle = "rgba(120,120,120,0.20)";
    ctx.lineWidth = lineWidth;
    ctx.stroke();

    // Circular progress
    if (state.progress > 0) {
        const startAngle = -Math.PI / 2;

        const endAngle =
            startAngle +
            Math.PI * 2 * state.progress;

        ctx.beginPath();

        ctx.arc(
            centerX,
            centerY,
            radius,
            startAngle,
            endAngle
        );

        ctx.strokeStyle = state.colors.progress;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = "round";
        ctx.stroke();
    }

    // KCAL number
    ctx.fillStyle = state.colors.text;

    ctx.font =
        `700 ${state.typography.numberSize}px "${state.typography.font}"`;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText(
        formatKcal(state.kcal),
        centerX,
        centerY - state.typography.labelSize * 0.35
    );

    // KCAL label
    ctx.font =
        `600 ${state.typography.labelSize}px "${state.typography.font}"`;

    ctx.fillText(
        "KCAL",
        centerX,
        centerY +
        state.typography.numberSize * 0.65
    );
}


/* =========================================================
   07. ACCURATE TIMER ENGINE
========================================================= */

function getElapsedTime() {
    if (state.status === "RUNNING") {
        return Math.min(
            state.elapsed +
            (performance.now() - state.startTimestamp) / 1000,
            state.duration
        );
    }

    return state.elapsed;
}


function updateTimer() {
    if (state.status !== "RUNNING") return;

    // Calculate elapsed time without modifying
    // the accumulated elapsed value every frame.
    const elapsedNow = getElapsedTime();

    state.progress = clamp(
        elapsedNow / state.duration,
        0,
        1
    );

    state.kcal = Math.min(
        state.target * state.progress,
        state.target
    );

    drawTimer();

    if (elapsedNow >= state.duration) {
        completeTimer();
        return;
    }

    state.animationFrame =
        requestAnimationFrame(updateTimer);
}


/* =========================================================
   08. TIMER CONTROLS
========================================================= */

function startTimer() {
    if (
        state.status === "RUNNING" ||
        state.status === "PAUSED"
    ) return;

    const target = parseNumber(DOM.targetInput?.value);
    const minutes = parseNumber(DOM.durationInput?.value);

    if (!Number.isFinite(target) || target <= 0) {
        notify(
            "TARGET TIDAK VALID",
            "Masukkan target KCAL yang lebih besar dari nol.",
            "error"
        );
        return;
    }

    if (!Number.isFinite(minutes) || minutes <= 0) {
        notify(
            "DURASI TIDAK VALID",
            "Masukkan durasi dalam satuan menit.",
            "error"
        );
        return;
    }

    state.target = target;
    state.duration = formatDuration(minutes);

    state.elapsed = 0;
    state.kcal = 0;
    state.progress = 0;

    state.startTimestamp = performance.now();
    state.status = "RUNNING";

    state.exportReady = false;

    drawTimer();

    startRecording();

    updateControlButtons();
    updateTimer();

    notify(
        "TIMER DIMULAI",
        "Perhitungan KCAL sedang berjalan.",
        "success"
    );
}


function pauseTimer() {
    if (state.status !== "RUNNING") return;

    // Save elapsed time exactly once.
    state.elapsed = getElapsedTime();

    // Update final displayed value before pausing.
    state.progress = clamp(
        state.elapsed / state.duration,
        0,
        1
    );

    state.kcal = Math.min(
        state.target * state.progress,
        state.target
    );

    cancelAnimationFrame(state.animationFrame);

    state.animationFrame = null;
    state.startTimestamp = null;
    state.status = "PAUSED";

    pauseRecording();

    drawTimer();
    updateControlButtons();

    notify(
        "TIMER DIJEDA",
        "Perhitungan KCAL berhasil dihentikan sementara.",
        "warning"
    );
}


function resumeTimer() {
    if (state.status !== "PAUSED") return;

    // Resume from accumulated elapsed time.
    state.startTimestamp = performance.now();
    state.status = "RUNNING";

    resumeRecording();

    updateControlButtons();
    updateTimer();

    notify(
        "TIMER DILANJUTKAN",
        "Perhitungan dilanjutkan dari posisi terakhir.",
        "success"
    );
}


function restartTimer() {
    cancelAnimationFrame(state.animationFrame);

    state.animationFrame = null;

    stopRecording(true);

    state.status = "IDLE";

    state.elapsed = 0;
    state.kcal = 0;
    state.progress = 0;

    state.startTimestamp = null;

    state.recordedChunks = [];
    state.exportReady = false;

    drawTimer();
    updateControlButtons();

    notify(
        "TIMER DIULANG",
        "Timer kembali ke kondisi awal.",
        "info"
    );
}


function completeTimer() {
    cancelAnimationFrame(state.animationFrame);

    state.animationFrame = null;

    state.elapsed = state.duration;
    state.kcal = state.target;
    state.progress = 1;

    state.startTimestamp = null;
    state.status = "COMPLETED";

    drawTimer();
    updateControlButtons();

    stopRecording(false);

    notify(
        "TARGET TERCAPAI",
        `Target ${formatKcal(state.target)} KCAL berhasil dicapai.`,
        "success"
    );
}


/* =========================================================
   09. CONTROL BUTTON STATE
========================================================= */

function updateControlButtons() {
    if (DOM.playButton) {
        DOM.playButton.disabled =
            state.status === "RUNNING" ||
            state.status === "PAUSED";
    }

    if (DOM.pauseButton) {
        DOM.pauseButton.disabled =
            state.status !== "RUNNING";
    }

    if (DOM.resumeButton) {
        DOM.resumeButton.disabled =
            state.status !== "PAUSED";
    }

    if (DOM.downloadButton) {
        DOM.downloadButton.disabled =
            !state.exportReady;
    }
}


/* =========================================================
   10. COLOR CUSTOMIZATION
========================================================= */

function changeColor(item, color) {
    const allowedItems = [
        "circle",
        "progress",
        "background",
        "text"
    ];

    if (!allowedItems.includes(item)) return;

    state.colors[item] =
        item === "background" && color === "transparent"
            ? "transparent"
            : color;

    drawTimer();
}


function createColorPalette(container, item) {
    if (!container) return;

    container.innerHTML = "";

    const colors = [...CONFIG.palettes];

    if (item === "background") {
        colors.push("transparent");
    }

    colors.forEach(color => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "color-option";

        button.dataset.color = color;
        button.dataset.item = item;

        if (color === "transparent") {
            button.classList.add("transparent-option");
            button.setAttribute("aria-label", "Transparan");
        } else {
            button.style.backgroundColor = color;
            button.setAttribute("aria-label", color);
        }

        button.addEventListener("click", () => {
            changeColor(item, color);
        });

        container.appendChild(button);
    });
}


/* =========================================================
   11. TYPOGRAPHY CUSTOMIZATION
========================================================= */

function changeNumberSize(size) {
    state.typography.numberSize = clamp(
        Number(size),
        20,
        300
    );

    drawTimer();
}


function changeLabelSize(size) {
    state.typography.labelSize = clamp(
        Number(size),
        10,
        120
    );

    drawTimer();
}


async function changeFont(font) {
    state.typography.font = font;

    if (document.fonts?.load) {
        await document.fonts.load(
            `700 32px "${font}"`
        );
    }

    drawTimer();
}


/* =========================================================
   12. CANVAS VIDEO RECORDING
========================================================= */

function getSupportedVideoFormat() {
    if (!window.MediaRecorder) return null;

    const formats = [
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/webm"
    ];

    return formats.find(type =>
        MediaRecorder.isTypeSupported(type)
    ) || null;
}


function startRecording() {
    if (!DOM.canvas?.captureStream) {
        notify(
            "RECORDING TIDAK DIDUKUNG",
            "Browser tidak mendukung Canvas Capture Stream.",
            "error"
        );
        return;
    }

    const mimeType = getSupportedVideoFormat();

    if (!mimeType) {
        notify(
            "FORMAT TIDAK DIDUKUNG",
            "Browser tidak menyediakan format video yang kompatibel.",
            "error"
        );
        return;
    }

    try {
        const stream = DOM.canvas.captureStream(
            CONFIG.video.fps
        );

        state.recordedChunks = [];
        state.recordingMime = mimeType;

        state.recorder = new MediaRecorder(stream, {
            mimeType,
            videoBitsPerSecond: CONFIG.video.bitrate
        });

        state.recorder.ondataavailable = event => {
            if (event.data && event.data.size > 0) {
                state.recordedChunks.push(event.data);
            }
        };

        state.recorder.onstop = () => {
            stream.getTracks().forEach(track => {
                track.stop();
            });

            if (state.recordedChunks.length > 0) {
                state.exportReady = true;
                updateControlButtons();

                notify(
                    "VIDEO SIAP",
                    "Rekaman selesai dan siap diunduh.",
                    "success"
                );
            }
        };

        state.recorder.onerror = () => {
            state.exportReady = false;

            notify(
                "RECORDING ERROR",
                "Terjadi kesalahan saat merekam video.",
                "error"
            );
        };

        state.recorder.start(250);

        state.recording = true;

    } catch (error) {
        console.error(error);

        notify(
            "GAGAL MEMULAI REKAMAN",
            "Periksa dukungan browser untuk MediaRecorder.",
            "error"
        );
    }
}


function pauseRecording() {
    if (
        state.recorder &&
        state.recorder.state === "recording"
    ) {
        state.recorder.pause();
    }
}


function resumeRecording() {
    if (
        state.recorder &&
        state.recorder.state === "paused"
    ) {
        state.recorder.resume();
    }
}


function stopRecording(discard = false) {
    if (!state.recorder) return;

    const recorder = state.recorder;

    if (discard) {
        state.recordedChunks = [];
        state.exportReady = false;

        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.onerror = null;
    }

    if (recorder.state !== "inactive") {
        recorder.stop();
    }

    state.recording = false;

    if (discard) {
        state.recorder = null;
    }
}


/* =========================================================
   13. VIDEO EXPORT AND DOWNLOAD
========================================================= */

function exportVideo() {
    if (
        !state.exportReady ||
        state.recordedChunks.length === 0
    ) {
        notify(
            "VIDEO BELUM SIAP",
            "Selesaikan timer terlebih dahulu.",
            "warning"
        );
        return;
    }

    const blob = new Blob(
        state.recordedChunks,
        {
            type: state.recordingMime
        }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download =
        `KCAL-TIMER-${Date.now()}.webm`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 10000);

    notify(
        "DOWNLOAD DIMULAI",
        "File video KCAL Timer sedang disimpan.",
        "success"
    );
}


/* =========================================================
   14. MATRIX BACKGROUND ANIMATION
========================================================= */

function initMatrix() {
    const canvas = DOM.matrixCanvas;

    if (!canvas) return;

    const matrixCtx = canvas.getContext("2d");

    if (!matrixCtx) return;

    const characters =
        "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ{}[]<>01";

    const fontSize = 14;

    let columns = 0;
    let drops = [];

    function resize() {
        const dpr = Math.min(
            window.devicePixelRatio || 1,
            2
        );

        canvas.width = window.innerWidth * dpr;
        canvas.height = window.innerHeight * dpr;

        canvas.style.width = `${window.innerWidth}px`;
        canvas.style.height = `${window.innerHeight}px`;

        matrixCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        columns = Math.ceil(
            window.innerWidth / fontSize
        );

        drops = Array.from(
            { length: columns },
            () => Math.random() * -100
        );
    }

    function drawMatrix() {
        matrixCtx.fillStyle = "rgba(2, 8, 14, 0.09)";

        matrixCtx.fillRect(
            0,
            0,
            window.innerWidth,
            window.innerHeight
        );

        matrixCtx.font = `${fontSize}px monospace`;

        for (let i = 0; i < drops.length; i++) {
            const character =
                characters[
                    Math.floor(
                        Math.random() * characters.length
                    )
                ];

            const x = i * fontSize;
            const y = drops[i] * fontSize;

            matrixCtx.fillStyle = "rgba(50, 255, 125, 0.25)";

            matrixCtx.fillText(character, x, y);

            if (
                y > window.innerHeight &&
                Math.random() > 0.985
            ) {
                drops[i] = 0;
            }

            drops[i] += 0.35;
        }

        requestAnimationFrame(drawMatrix);
    }

    resize();

    window.addEventListener("resize", resize);

    drawMatrix();
}


/* =========================================================
   15. EVENT LISTENERS
========================================================= */

function initEventListeners() {

    DOM.playButton?.addEventListener(
        "click",
        startTimer
    );

    DOM.pauseButton?.addEventListener(
        "click",
        pauseTimer
    );

    DOM.resumeButton?.addEventListener(
        "click",
        resumeTimer
    );

    DOM.restartButton?.addEventListener(
        "click",
        restartTimer
    );

    DOM.numberSize?.addEventListener(
        "input",
        event => changeNumberSize(event.target.value)
    );

    DOM.labelSize?.addEventListener(
        "input",
        event => changeLabelSize(event.target.value)
    );

    DOM.fontSelect?.addEventListener(
        "change",
        event => changeFont(event.target.value)
    );

    DOM.ratioSelect?.addEventListener(
        "change",
        event => setCanvasRatio(event.target.value)
    );

    DOM.downloadButton?.addEventListener(
        "click",
        exportVideo
    );

    document.querySelectorAll("[data-color-trigger]")
        .forEach(button => {
            button.addEventListener("click", () => {
                const item =
                    button.dataset.colorTrigger;

                const panel =
                    document.querySelector(
                        `[data-color-panel="${item}"]`
                    );

                panel?.classList.toggle("open");
            });
        });
}


/* =========================================================
   16. APPLICATION INITIALIZATION
========================================================= */

function initApp() {
    initCanvas();

    initMatrix();

    initEventListeners();

    updateControlButtons();

    drawTimer();

    notify(
        "SYSTEM READY",
        "KCAL Timer Generator berhasil diinisialisasi.",
        "success"
    );

    console.log(
        "%c KCAL TIMER GENERATOR ",
        "background:#071426;color:#32D9FF;font-weight:bold;padding:8px;"
    );

    console.log("System status:", state.status);
}


// Start application
document.addEventListener(
    "DOMContentLoaded",
    initApp
);

/* ==========================================
   KCAL TIMER - FIX COLOR & TYPOGRAPHY
========================================== */

const COLOR_OPTIONS = [
  { name: "Red", value: "#FF3030" },
  { name: "Yellow", value: "#FFD600" },
  { name: "Green", value: "#00C853" },
  { name: "Dark Blue", value: "#003B8E" },
  { name: "Light Blue", value: "#8CCFF4" },
  { name: "Black", value: "#000000" },
  { name: "White", value: "#FFFFFF" },
  { name: "Orange", value: "#FF8A27" },
  { name: "Light Green", value: "#8BC34A" },
  { name: "Purple", value: "#9C27B0" },
  { name: "Pink", value: "#FF69B4" },
  { name: "Gray", value: "#808080" }
];


/* ==========================================
   1. CREATE COLOR PALETTE
========================================== */

function createColorPalette(container, item) {
  if (!container) return;

  container.innerHTML = "";

  COLOR_OPTIONS.forEach(color => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "color-option";
    button.style.backgroundColor = color.value;
    button.title = color.name;
    button.setAttribute("aria-label", color.name);

    button.addEventListener("click", () => {
      applyTimerColor(item, color.value);

      container.querySelectorAll(".color-option")
        .forEach(option => option.classList.remove("active"));

      button.classList.add("active");
    });

    container.appendChild(button);
  });

  // Transparan hanya tersedia untuk background.
  if (item === "background") {
    const transparentButton = document.createElement("button");

    transparentButton.type = "button";
    transparentButton.className =
      "color-option transparent-option";

    transparentButton.textContent = "NONE";
    transparentButton.title = "Transparent background";
    transparentButton.setAttribute(
      "aria-label",
      "Transparent background"
    );

    transparentButton.addEventListener("click", () => {
      applyTimerColor(item, "transparent");

      container.querySelectorAll(".color-option")
        .forEach(option => option.classList.remove("active"));

      transparentButton.classList.add("active");
    });

    container.appendChild(transparentButton);
  }
}


/* ==========================================
   2. APPLY COLOR
========================================== */

function applyTimerColor(item, color) {
  if (!state || !state.colors) return;

  if (!["circle", "progress", "background", "text"].includes(item)) {
    return;
  }

  state.colors[item] = color;

  if (typeof drawTimer === "function") {
    drawTimer();
  }

  // Update preview swatch.
  const previewMap = {
    circle: ".circle-preview",
    progress: ".progress-preview",
    background: ".background-preview",
    text: ".text-preview"
  };

  const preview = document.querySelector(previewMap[item]);

  if (preview) {
    if (color === "transparent") {
      preview.style.background =
        "repeating-conic-gradient(#fff 0% 25%, #888 0% 50%) 50% / 12px 12px";
    } else {
      preview.style.background = color;
    }
  }

  if (typeof notify === "function") {
    notify(
      "COLOR UPDATED",
      item.toUpperCase() + " color berhasil diubah.",
      "success"
    );
  }
}


/* ==========================================
   3. COLOR PANEL OPEN / CLOSE
========================================== */

function initializeColorControls() {
  const triggers = document.querySelectorAll(
    "[data-color-trigger]"
  );

  triggers.forEach(trigger => {
    if (trigger.dataset.initialized === "true") return;

    trigger.dataset.initialized = "true";

    trigger.addEventListener("click", () => {
      const panel = trigger.parentElement.querySelector(
        "[data-color-panel]"
      );

      if (!panel) return;

      const isOpen = !panel.hidden;

      // Tutup panel lain terlebih dahulu.
      document.querySelectorAll("[data-color-panel]")
        .forEach(otherPanel => {
          otherPanel.hidden = true;

          const otherTrigger =
            otherPanel.parentElement.querySelector(
              "[data-color-trigger]"
            );

          if (otherTrigger) {
            otherTrigger.setAttribute(
              "aria-expanded",
              "false"
            );
          }
        });

      // Buka panel yang diklik jika sebelumnya tertutup.
      if (!isOpen) {
        panel.hidden = false;

        trigger.setAttribute(
          "aria-expanded",
          "true"
        );
      }
    });
  });

  document.querySelectorAll("[data-color-panel]")
    .forEach(panel => {
      const item = panel.dataset.colorItem;

      createColorPalette(panel, item);
    });
}


/* ==========================================
   4. TYPOGRAPHY CONTROLS
========================================== */

function initializeTypographyControls() {
  const numberSize = document.getElementById("numberSize");
  const labelSize = document.getElementById("labelSize");
  const fontSelect = document.getElementById("fontSelect");

  if (!state.typography) return;

  // NUMBER FONT SIZE
  if (numberSize) {
    numberSize.addEventListener("input", () => {
      const value = Number(numberSize.value);

      if (!Number.isFinite(value)) return;

      state.typography.numberSize = Math.min(
        300,
        Math.max(20, value)
      );

      drawTimer();
    });
  }

  // LABEL FONT SIZE
  if (labelSize) {
    labelSize.addEventListener("input", () => {
      const value = Number(labelSize.value);

      if (!Number.isFinite(value)) return;

      state.typography.labelSize = Math.min(
        150,
        Math.max(10, value)
      );

      drawTimer();
    });
  }

  // FONT FAMILY
  if (fontSelect) {
    fontSelect.addEventListener("change", async () => {
      const selectedFont = fontSelect.value;

      state.typography.font = selectedFont;

      if (document.fonts && selectedFont.includes("Orbitron")) {
        await document.fonts.load('16px "Orbitron"');
      }

      if (document.fonts && selectedFont.includes("Rajdhani")) {
        await document.fonts.load('16px "Rajdhani"');
      }

      drawTimer();

      if (typeof notify === "function") {
        notify(
          "FONT UPDATED",
          "Jenis font berhasil diubah.",
          "success"
        );
      }
    });
  }
}


/* ==========================================
   5. RESTART BUTTON FIX
========================================== */

function initializeRestartButton() {
  const restartButton = document.getElementById(
    "restartButton"
  );

  if (!restartButton) return;

  restartButton.disabled = false;

  restartButton.addEventListener("click", () => {
    if (typeof restartTimer === "function") {
      restartTimer();
    }
  });
}


/* ==========================================
   6. CONTROL BUTTON STATE FIX
========================================== */

function updateControlButtons() {
  const playButton = document.getElementById("playButton");
  const pauseButton = document.getElementById("pauseButton");
  const resumeButton = document.getElementById("resumeButton");
  const restartButton = document.getElementById("restartButton");

  if (!playButton || !pauseButton || !resumeButton || !restartButton) {
    return;
  }

  const status = state.status;

  playButton.disabled = status === "RUNNING" || status === "PAUSED";

  pauseButton.disabled = status !== "RUNNING";

  resumeButton.disabled = status !== "PAUSED";

  // Restart selalu dapat digunakan.
  restartButton.disabled = false;
}


/* ==========================================
   7. INITIALIZE FIXES
========================================== */

function initializeKcalFixes() {
  initializeColorControls();
  initializeTypographyControls();
  initializeRestartButton();

  updateControlButtons();
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeKcalFixes,
    { once: true }
  );
} else {
  initializeKcalFixes();
}
