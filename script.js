
/* =========================================================
   KCAL TIMER GENERATOR
   Version : 1.3 - Integrated Fix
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
    recordingStream: null,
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

const ctx = DOM.canvas?.getContext("2d", { alpha: true });

/* =========================================================
   04. FONT CONFIGURATION
========================================================= */

const FONT_MAP = {
    "Arial": "Arial, sans-serif",
    "Verdana": "Verdana, sans-serif",
    "Tahoma": "Tahoma, sans-serif",
    "Georgia": "Georgia, serif",
    "Impact": "Impact, sans-serif",
    "Courier New": "'Courier New', monospace",
    "Orbitron": "'Orbitron', sans-serif",
    "Rajdhani": "'Rajdhani', sans-serif"
};

function normalizeFont(value) {
    if (!value) return FONT_MAP.Arial;

    const cleaned = String(value)
        .replace(/['"]/g, "")
        .trim();

    // Mendukung value HTML lama, misalnya:
    // 'Orbitron, sans-serif'
    const fontName = Object.keys(FONT_MAP).find(name =>
        cleaned.toLowerCase().startsWith(name.toLowerCase())
    );

    return fontName ? FONT_MAP[fontName] : FONT_MAP.Arial;
}

function getFontName(value) {
    const cleaned = String(value || "")
        .replace(/['"]/g, "")
        .trim();

    return Object.keys(FONT_MAP).find(name =>
        cleaned.toLowerCase().startsWith(name.toLowerCase())
    ) || "Arial";
}

function loadGoogleFont(fontName) {
    if (!["Orbitron", "Rajdhani"].includes(fontName)) {
        return Promise.resolve();
    }

    const fontId = `google-font-${fontName.toLowerCase()}`;

    if (!document.getElementById(fontId)) {
        const link = document.createElement("link");

        link.id = fontId;
        link.rel = "stylesheet";
        link.href = fontName === "Orbitron"
            ? "https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&display=swap"
            : "https://fonts.googleapis.com/css2?family=Rajdhani:wght@400;500;600;700&display=swap";

        document.head.appendChild(link);
    }

    if (document.fonts?.load) {
        return document.fonts.load(`700 32px "${fontName}"`)
            .catch(() => {});
    }

    return Promise.resolve();
}

/* =========================================================
   05. UTILITY FUNCTIONS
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
    return Number(value).toFixed(1).replace(".", ",");
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function notify(title, message, type = "info") {
    if (!DOM.notification) return;

    if (DOM.notificationTitle) {
        DOM.notificationTitle.textContent = title;
    }

    if (DOM.notificationMessage) {
        DOM.notificationMessage.textContent = message;
    }

    DOM.notification.dataset.type = type;
    DOM.notification.classList.add("show");

    clearTimeout(notify.timeout);

    notify.timeout = setTimeout(() => {
        DOM.notification.classList.remove("show");
    }, 4500);
}

/* =========================================================
   06. CANVAS INITIALIZATION
========================================================= */

function initCanvas() {
    if (!DOM.canvas || !ctx) {
        console.error("Timer canvas tidak ditemukan.");
        return;
    }

    const selectedRatio = DOM.ratioSelect?.value || "1:1";

    setCanvasRatio(
        CONFIG.canvasRatios[selectedRatio]
            ? selectedRatio
            : "1:1"
    );
}

function setCanvasRatio(ratio) {
    const dimensions = CONFIG.canvasRatios[ratio];

    if (!dimensions || !DOM.canvas) return;

    const [width, height] = dimensions;

    DOM.canvas.width = width;
    DOM.canvas.height = height;

    state.ratio = ratio;

    drawTimer();
}

function getCanvasGeometry() {
    const width = DOM.canvas.width;
    const height = DOM.canvas.height;

    const size = Math.min(width, height);

    return {
        width,
        height,
        centerX: width / 2,
        centerY: height / 2,
        radius: size * 0.37,
        lineWidth: size * 0.025
    };
}

/* =========================================================
   07. DRAW TIMER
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

    // Progress ring
    if (state.progress > 0) {
        const startAngle = -Math.PI / 2;
        const endAngle =
            startAngle + Math.PI * 2 * state.progress;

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

    // Pastikan font selalu dibaca dari state terbaru.
    const fontFamily = normalizeFont(state.typography.font);

    ctx.save();

    ctx.fillStyle = state.colors.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Angka KCAL
    ctx.font =
        `700 ${state.typography.numberSize}px ${fontFamily}`;

    ctx.fillText(
        formatKcal(state.kcal),
        centerX,
        centerY - state.typography.labelSize * 0.35
    );

    // Label KCAL
    ctx.font =
        `600 ${state.typography.labelSize}px ${fontFamily}`;

    ctx.fillText(
        "KCAL",
        centerX,
        centerY + state.typography.numberSize * 0.65
    );

    ctx.restore();
}

/* =========================================================
   08. TIMER ENGINE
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
   09. TIMER CONTROLS
========================================================= */

function startTimer() {
    if (
        state.status === "RUNNING" ||
        state.status === "PAUSED"
    ) {
        return;
    }

    const target = parseNumber(DOM.targetInput?.value);
    const minutes = parseNumber(DOM.durationInput?.value);

    if (!Number.isFinite(target) || target <= 0) {
        notify(
            "TARGET TIDAK VALID",
            "Masukkan target KCAL lebih besar dari nol.",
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
    state.duration = minutes * 60;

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

    state.elapsed = getElapsedTime();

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
        "Perhitungan KCAL dihentikan sementara.",
        "warning"
    );
}

function resumeTimer() {
    if (state.status !== "PAUSED") return;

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

    // Hentikan dan buang rekaman yang sedang berlangsung.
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
   10. BUTTON STATES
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

    // Tombol restart selalu aktif.
    if (DOM.restartButton) {
        DOM.restartButton.disabled = false;
    }

    if (DOM.downloadButton) {
        DOM.downloadButton.disabled = !state.exportReady;
    }
}

/* =========================================================
   11. COLOR CUSTOMIZATION
========================================================= */

function changeColor(item, color) {
    const allowedItems = [
        "circle",
        "progress",
        "background",
        "text"
    ];

    if (!allowedItems.includes(item)) return;

    state.colors[item] = color;

    drawTimer();
    updateColorPreview(item, color);
}

function updateColorPreview(item, color) {
    const previewMap = {
        circle: ".circle-preview",
        progress: ".progress-preview",
        background: ".background-preview",
        text: ".text-preview"
    };

    const preview = document.querySelector(previewMap[item]);

    if (!preview) return;

    if (color === "transparent") {
        preview.style.background =
            "repeating-conic-gradient(#fff 0% 25%, #888 0% 50%) 50% / 12px 12px";
    } else {
        preview.style.background = color;
    }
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
            button.textContent = "NONE";
            button.setAttribute("aria-label", "Transparan");
        } else {
            button.style.backgroundColor = color;
            button.setAttribute("aria-label", color);
            button.title = color;
        }

        button.addEventListener("click", () => {
            changeColor(item, color);

            container.querySelectorAll(".color-option")
                .forEach(option => option.classList.remove("active"));

            button.classList.add("active");

            notify(
                "COLOR UPDATED",
                `Warna ${item.toUpperCase()} berhasil diubah.`,
                "success"
            );
        });

        container.appendChild(button);
    });
}

function initializeColorControls() {
    document.querySelectorAll("[data-color-panel]")
        .forEach(panel => {
            const item =
                panel.dataset.colorItem ||
                panel.dataset.colorPanel;

            if (item) {
                createColorPalette(panel, item);
            }
        });

    document.querySelectorAll("[data-color-trigger]")
        .forEach(trigger => {
            trigger.addEventListener("click", () => {
                const item = trigger.dataset.colorTrigger;

                const panel = document.querySelector(
                    `[data-color-item="${item}"]`
                ) || document.querySelector(
                    `[data-color-panel="${item}"]`
                );

                if (!panel) return;

                const willOpen = panel.hidden ||
                    !panel.classList.contains("open");

                // Tutup panel lainnya.
                document.querySelectorAll("[data-color-panel]")
                    .forEach(otherPanel => {
                        otherPanel.hidden = true;
                        otherPanel.classList.remove("open");
                    });

                if (willOpen) {
                    panel.hidden = false;
                    panel.classList.add("open");
                }

                trigger.setAttribute(
                    "aria-expanded",
                    String(willOpen)
                );
            });
        });
}

/* =========================================================
   12. TYPOGRAPHY CUSTOMIZATION
========================================================= */

function changeNumberSize(size) {
    const value = Number(size);

    if (!Number.isFinite(value)) return;

    state.typography.numberSize = clamp(value, 20, 300);

    drawTimer();
}

function changeLabelSize(size) {
    const value = Number(size);

    if (!Number.isFinite(value)) return;

    state.typography.labelSize = clamp(value, 10, 150);

    drawTimer();
}

async function changeFont(font) {
    const fontName = getFontName(font);

    state.typography.font = FONT_MAP[fontName];

    await loadGoogleFont(fontName);

    drawTimer();

    notify(
        "FONT UPDATED",
        `Jenis font berhasil diubah menjadi ${fontName}.`,
        "success"
    );
}

function initializeTypographyControls() {
    if (DOM.numberSize) {
        DOM.numberSize.value =
            state.typography.numberSize;

        DOM.numberSize.addEventListener("input", event => {
            changeNumberSize(event.target.value);
        });
    }

    if (DOM.labelSize) {
        DOM.labelSize.value =
            state.typography.labelSize;

        DOM.labelSize.addEventListener("input", event => {
            changeLabelSize(event.target.value);
        });
    }

    if (DOM.fontSelect) {
        const initialFont = getFontName(DOM.fontSelect.value);

        state.typography.font = FONT_MAP[initialFont];

        DOM.fontSelect.addEventListener("change", event => {
            changeFont(event.target.value);
        });

        loadGoogleFont(initialFont).then(drawTimer);
    }
}

/* =========================================================
   13. VIDEO RECORDING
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
        const stream = DOM.canvas.captureStream(CONFIG.video.fps);

        state.recordingStream = stream;
        state.recordedChunks = [];
        state.recordingMime = mimeType;

        const recorder = new MediaRecorder(stream, {
            mimeType,
            videoBitsPerSecond: CONFIG.video.bitrate
        });

        state.recorder = recorder;

        recorder.ondataavailable = event => {
            if (event.data?.size > 0) {
                state.recordedChunks.push(event.data);
            }
        };

        recorder.onstop = () => {
            stream.getTracks().forEach(track => track.stop());

            if (state.recordingStream === stream) {
                state.recordingStream = null;
            }

            if (state.recorder === recorder) {
                state.recorder = null;
            }

            state.recording = false;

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

        recorder.onerror = error => {
            console.error("Recording error:", error);

            state.recording = false;
            state.exportReady = false;

            notify(
                "RECORDING ERROR",
                "Terjadi kesalahan saat merekam video.",
                "error"
            );
        };

        recorder.start(250);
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
    const recorder = state.recorder;
    const stream = state.recordingStream;

    if (discard) {
        state.recordedChunks = [];
        state.exportReady = false;

        if (recorder) {
            recorder.ondataavailable = null;
            recorder.onstop = null;
            recorder.onerror = null;
        }

        // Hentikan semua track agar tidak tertinggal.
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }

        if (recorder && recorder.state !== "inactive") {
            try {
                recorder.stop();
            } catch (error) {
                console.warn("Recorder sudah berhenti.", error);
            }
        }

        state.recorder = null;
        state.recordingStream = null;
        state.recording = false;

        updateControlButtons();
        return;
    }

    if (recorder && recorder.state !== "inactive") {
        recorder.stop();
    } else if (stream) {
        stream.getTracks().forEach(track => track.stop());
        state.recordingStream = null;
        state.recording = false;
    }
}

/* =========================================================
   14. VIDEO EXPORT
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

    const blob = new Blob(state.recordedChunks, {
        type: state.recordingMime || "video/webm"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `KCAL-TIMER-${Date.now()}.webm`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 10000);

    notify(
        "DOWNLOAD DIMULAI",
        "File video KCAL Timer sedang disimpan.",
        "success"
    );
}

/* =========================================================
   15. MATRIX BACKGROUND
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
    let matrixAnimationFrame = null;

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = window.innerWidth * dpr;
        canvas.height = window.innerHeight * dpr;

        canvas.style.width = `${window.innerWidth}px`;
        canvas.style.height = `${window.innerHeight}px`;

        matrixCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        columns = Math.ceil(window.innerWidth / fontSize);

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
                characters[Math.floor(Math.random() * characters.length)];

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

        matrixAnimationFrame = requestAnimationFrame(drawMatrix);
    }

    resize();
    window.addEventListener("resize", resize);
    drawMatrix();
}

/* =========================================================
   16. EVENT LISTENERS
========================================================= */

function initEventListeners() {
    DOM.playButton?.addEventListener("click", startTimer);
    DOM.pauseButton?.addEventListener("click", pauseTimer);
    DOM.resumeButton?.addEventListener("click", resumeTimer);
    DOM.restartButton?.addEventListener("click", restartTimer);

    DOM.ratioSelect?.addEventListener("change", event => {
        setCanvasRatio(event.target.value);
    });

    DOM.downloadButton?.addEventListener("click", exportVideo);
}

/* =========================================================
   17. APPLICATION INITIALIZATION
========================================================= */

function initApp() {
    initCanvas();

    initializeColorControls();
    initializeTypographyControls();

    initEventListeners();
    initMatrix();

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

// Pastikan inisialisasi hanya berjalan satu kali.
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp, {
        once: true
    });
} else {
    initApp();
}
