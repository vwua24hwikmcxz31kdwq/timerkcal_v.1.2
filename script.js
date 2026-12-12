
/* =====================================================
   KCAL TIMER GENERATOR
   JavaScript - Complete Version 2.1
   ===================================================== */

"use strict";

/* =====================================================
   1. CONFIGURATION
===================================================== */

const CONFIG = {
    welcomeDuration: 5000,
    welcomeFadeDuration: 850,

    defaultTarget: 235.5,
    defaultDuration: 10,
    defaultRatio: "1:1",

    ratios: {
        "1:1": { width: 1080, height: 1080 },
        "16:9": { width: 1920, height: 1080 },
        "9:16": { width: 1080, height: 1920 },
        "4:3": { width: 1440, height: 1080 }
    },

    colors: {
        red: [
            "#ff0000", "#ff3333", "#cc0000", "#ff6666",
            "#990000", "#ff8080", "#e60026", "#ff1744",
            "#b71c1c", "#ff5252", "#d50000", "#ff8a80"
        ],

        yellow: [
            "#ffff00", "#ffeb3b", "#fbc02d", "#ffc107",
            "#fff176", "#f9a825", "#ffca28", "#fdd835",
            "#fff59d", "#ffea00", "#ffd600", "#f57f17"
        ],

        green: [
            "#00ff00", "#00cc00", "#008000", "#4caf50",
            "#00e676", "#00c853", "#76ff03", "#64dd17",
            "#2e7d32", "#8bc34a", "#a5d6a7", "#00ff88"
        ],

        darkblue: [
            "#000080", "#000066", "#001f5b", "#003366",
            "#002244", "#0d47a1", "#123456", "#191970",
            "#00008b", "#003399", "#001144", "#0a192f"
        ],

        lightblue: [
            "#00bfff", "#03a9f4", "#29b6f6", "#40c4ff",
            "#81d4fa", "#80deea", "#00e5ff", "#18ffff",
            "#4fc3f7", "#039be5", "#b3e5fc", "#00ccff"
        ],

        black: [
            "#000000", "#111111", "#151515", "#202020",
            "#252525", "#303030", "#080808", "#181818",
            "#212121", "#292929", "#101010", "#383838"
        ],

        white: [
            "#ffffff", "#eeeeee", "#dddddd", "#f5f5f5",
            "#fafafa", "#e0e0e0", "#cccccc", "#f0f0f0",
            "#fffafa", "#f8f8ff", "#e6e6e6", "#ffffff"
        ],

        orange: [
            "#ff9800", "#ff5722", "#ff6d00", "#ffab00",
            "#ff9100", "#ff7043", "#ff8f00", "#ff3d00",
            "#e65100", "#ffa726", "#ffcc80", "#ffb74d"
        ],

        lightgreen: [
            "#8bc34a", "#9ccc65", "#aed581", "#c5e1a5",
            "#b2ff59", "#ccff90", "#76ff03", "#aeea00",
            "#dcedc8", "#7cb342", "#a5d6a7", "#c6ff00"
        ],

        purple: [
            "#800080", "#9c27b0", "#673ab7", "#7e57c2",
            "#b388ff", "#aa00ff", "#6200ea", "#8e24aa",
            "#4a148c", "#d500f9", "#ce93d8", "#9575cd"
        ],

        pink: [
            "#ff69b4", "#ff1493", "#f50057", "#ff4081",
            "#f48fb1", "#f8bbd0", "#ec407a", "#ff80ab",
            "#c2185b", "#ff5ca8", "#ffb6c1", "#f06292"
        ],

        gray: [
            "#808080", "#9e9e9e", "#bdbdbd", "#616161",
            "#757575", "#424242", "#aaaaaa", "#d6d6d6",
            "#555555", "#888888", "#eeeeee", "#333333"
        ]
    }
};


/* =====================================================
   2. APPLICATION STATE
===================================================== */

const state = {
    status: "IDLE",

    target: CONFIG.defaultTarget,
    duration: CONFIG.defaultDuration,

    elapsed: 0,
    startTimestamp: null,
    animationFrame: null,

    kcal: 0,
    progress: 0,

    ratio: CONFIG.defaultRatio,

    colors: {
        background: "transparent",
        circle: "#080808",
        progress: "#00d9ff",
        text: "#ffffff"
    },

    typography: {
        numberSize: 92,
        labelSize: 25,
        font: "Arial"
    },

    recording: false,
    recorder: null,
    recordingStream: null,
    recordedChunks: [],
    recordingMime: ""
};


/* =====================================================
   3. DOM ELEMENTS
===================================================== */

// Elemen ukuran typography.
// Deklarasi ini harus berada di luar object DOM.

const numberSizeValue =
    document.getElementById("numberSizeValue");

const labelSizeValue =
    document.getElementById("labelSizeValue");


const DOM = {
    canvas: document.getElementById("timerCanvas"),

    target: document.getElementById("targetKcal"),
    duration: document.getElementById("durationMinutes"),

    play: document.getElementById("playButton"),
    pause: document.getElementById("pauseButton"),
    resume: document.getElementById("resumeButton"),
    restart: document.getElementById("restartButton"),

    numberSize: document.getElementById("numberSize"),
    labelSize: document.getElementById("labelSize"),
    font: document.getElementById("fontSelect"),

    ratio: document.getElementById("ratioSelect"),
    download: document.getElementById("downloadButton"),

    notification: document.getElementById("notification"),
    notificationTitle: document.getElementById("notificationTitle"),
    notificationMessage: document.getElementById("notificationMessage"),

    matrixCanvas: document.getElementById("matrixCanvas")
};


const ctx = DOM.canvas
    ? DOM.canvas.getContext("2d", { alpha: true })
    : null;


/* =====================================================
   4. UTILITY FUNCTIONS
===================================================== */

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}


function formatKcal(value) {
    return value.toFixed(1).replace(".", ",");
}


function getFontName(font) {
    const safeFonts = [
        "Arial",
        "Verdana",
        "Tahoma",
        "Georgia",
        "Impact",
        "Courier New",
        "Orbitron",
        "Rajdhani"
    ];

    return safeFonts.includes(font) ? font : "Arial";
}


function getCanvasRatio() {
    return CONFIG.ratios[state.ratio] || CONFIG.ratios["1:1"];
}


function notify(title, message) {
    if (!DOM.notification) return;

    if (DOM.notificationTitle) {
        DOM.notificationTitle.textContent = title;
    }

    if (DOM.notificationMessage) {
        DOM.notificationMessage.textContent = message;
    }

    DOM.notification.classList.add("show");

    clearTimeout(notify.timeout);

    notify.timeout = setTimeout(() => {
        DOM.notification.classList.remove("show");
    }, 3000);
}


/* =====================================================
   5. WELCOME SCREEN
===================================================== */

function initWelcomeScreen() {
    const welcome = document.getElementById("welcomeScreen");

    if (!welcome) return;

    const progressBar = welcome.querySelector(
        ".welcome-progress-bar"
    );

    if (progressBar) {
        progressBar.style.animation = "none";

        void progressBar.offsetWidth;

        progressBar.style.animation =
            `welcomeProgress ${CONFIG.welcomeDuration}ms linear forwards`;
    }

    setTimeout(() => {
        welcome.classList.add("hide");

        setTimeout(() => {
            welcome.remove();
        }, CONFIG.welcomeFadeDuration);

    }, CONFIG.welcomeDuration);
}


/* =====================================================
   6. CANVAS SETUP
===================================================== */

function initCanvas() {
    if (!DOM.canvas || !ctx) {
        throw new Error("Elemen timerCanvas tidak ditemukan.");
    }

    DOM.canvas.width = 1080;
    DOM.canvas.height = 1080;

    drawTimer();
}


function setCanvasRatio() {
    const dimensions = getCanvasRatio();

    if (!DOM.canvas) return;

    DOM.canvas.width = dimensions.width;
    DOM.canvas.height = dimensions.height;

    drawTimer();
}


/* =====================================================
   7. DRAW TIMER
===================================================== */

function drawTimer() {
    if (!ctx || !DOM.canvas) return;

    const width = DOM.canvas.width;
    const height = DOM.canvas.height;

    const centerX = width / 2;
    const centerY = height / 2;

    const size = Math.min(width, height);

    const radius = size * 0.36;
    const lineWidth = size * 0.045;

    ctx.clearRect(0, 0, width, height);

    // BACKGROUND

    if (state.colors.background !== "transparent") {
        ctx.fillStyle = state.colors.background;

        ctx.fillRect(0, 0, width, height);
    }

    // MAIN CIRCLE

    ctx.beginPath();

    ctx.arc(
        centerX,
        centerY,
        radius,
        0,
        Math.PI * 2
    );

    ctx.fillStyle = state.colors.circle;
    ctx.fill();

    // BASE RING

    ctx.beginPath();

    ctx.arc(
        centerX,
        centerY,
        radius,
        -Math.PI / 2,
        Math.PI * 1.5
    );

    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.lineWidth = lineWidth;
    ctx.stroke();

    // PROGRESS RING

    if (state.progress > 0) {
        const endAngle =
            -Math.PI / 2 +
            Math.PI * 2 * clamp(state.progress, 0, 1);

        ctx.beginPath();

        ctx.arc(
            centerX,
            centerY,
            radius,
            -Math.PI / 2,
            endAngle
        );

        ctx.strokeStyle = state.colors.progress;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = "round";

        ctx.shadowColor = state.colors.progress;
        ctx.shadowBlur = size * 0.025;

        ctx.stroke();

        ctx.shadowBlur = 0;
    }

    // TEXT SETTINGS

    const font = getFontName(state.typography.font);

    const scale = size / 1080;

    const numberText = formatKcal(state.kcal);
    const labelText = "KCAL";

    const requestedNumberSize =
        state.typography.numberSize * scale;

    const requestedLabelSize =
        state.typography.labelSize * scale;

    // NUMBER SIZE

    ctx.font = `800 ${requestedNumberSize}px "${font}"`;

    const measuredNumberWidth =
        ctx.measureText(numberText).width;

    const maxNumberWidth = radius * 1.55;

    const numberFontSize =
        measuredNumberWidth > maxNumberWidth
            ? requestedNumberSize *
              (maxNumberWidth / measuredNumberWidth)
            : requestedNumberSize;

    ctx.font = `800 ${numberFontSize}px "${font}"`;

    const numberMetrics = ctx.measureText(numberText);

    const numberAscent =
        numberMetrics.actualBoundingBoxAscent ||
        numberFontSize * 0.75;

    const numberDescent =
        numberMetrics.actualBoundingBoxDescent ||
        numberFontSize * 0.2;

    const numberHeight =
        numberAscent + numberDescent;

    // LABEL SIZE

    ctx.font = `900 ${requestedLabelSize}px "${font}"`;

    const labelMetrics = ctx.measureText(labelText);

    const labelAscent =
        labelMetrics.actualBoundingBoxAscent ||
        requestedLabelSize * 0.75;

    const labelDescent =
        labelMetrics.actualBoundingBoxDescent ||
        requestedLabelSize * 0.2;

    const labelHeight =
        labelAscent + labelDescent;

    // AUTOMATIC TEXT SPACING

    const gap = Math.max(
        size * 0.025,
        requestedLabelSize * 0.45
    );

    const totalTextHeight =
        numberHeight + gap + labelHeight;

    const textTop =
        centerY - totalTextHeight / 2;

    const numberBaseline =
        textTop + numberAscent;

    const labelBaseline =
        textTop +
        numberHeight +
        gap +
        labelAscent;

    // DRAW NUMBER

    ctx.save();

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    ctx.font = `800 ${numberFontSize}px "${font}"`;

    ctx.fillStyle = state.colors.text;

    ctx.shadowColor = "rgba(0,207,255,0.35)";
    ctx.shadowBlur = size * 0.012;

    ctx.fillText(
        numberText,
        centerX,
        numberBaseline
    );

    ctx.restore();

    // DRAW KCAL LABEL

    ctx.save();

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    ctx.font = `900 ${requestedLabelSize}px "${font}"`;

    ctx.fillStyle = state.colors.text;

    ctx.lineJoin = "round";

    ctx.strokeStyle = "rgba(0,0,0,0.65)";

    ctx.lineWidth = Math.max(
        2 * scale,
        requestedLabelSize * 0.08
    );

    ctx.shadowColor = "rgba(0,207,255,0.5)";
    ctx.shadowBlur = size * 0.018;

    ctx.strokeText(
        labelText,
        centerX,
        labelBaseline
    );

    ctx.fillText(
        labelText,
        centerX,
        labelBaseline
    );

    ctx.restore();
}


/* =====================================================
   8. TIMER ENGINE
===================================================== */

function updateTimer(timestamp) {
    if (state.status !== "RUNNING") return;

    if (state.startTimestamp === null) {
        state.startTimestamp = timestamp - state.elapsed;
    }

    state.elapsed = timestamp - state.startTimestamp;

    const durationMs = state.duration * 60 * 1000;

    state.elapsed = clamp(
        state.elapsed,
        0,
        durationMs
    );

    state.progress = durationMs > 0
        ? state.elapsed / durationMs
        : 0;

    state.kcal = state.target * state.progress;

    drawTimer();

    if (state.elapsed >= durationMs) {
        completeTimer();
        return;
    }

    state.animationFrame =
        requestAnimationFrame(updateTimer);
}


function startTimer() {
    if (state.status === "RUNNING") return;

    const target = Number(DOM.target?.value);
    const duration = Number(DOM.duration?.value);

    if (!Number.isFinite(target) || target <= 0) {
        notify(
            "INPUT ERROR",
            "Masukkan target KCAL yang valid."
        );

        return;
    }

    if (!Number.isFinite(duration) || duration <= 0) {
        notify(
            "INPUT ERROR",
            "Masukkan durasi yang valid."
        );

        return;
    }

    state.target = target;
    state.duration = duration;

    state.elapsed = 0;
    state.kcal = 0;
    state.progress = 0;

    state.startTimestamp = null;
    state.status = "RUNNING";

    state.animationFrame =
        requestAnimationFrame(updateTimer);

    updateControlButtons();

    notify(
        "TIMER STARTED",
        "Timer mulai berjalan."
    );
}


function pauseTimer() {
    if (state.status !== "RUNNING") return;

    state.status = "PAUSED";

    cancelAnimationFrame(state.animationFrame);

    state.animationFrame = null;
    state.startTimestamp = null;

    updateControlButtons();

    notify(
        "TIMER PAUSED",
        "Timer berhasil dijeda."
    );
}


function resumeTimer() {
    if (state.status !== "PAUSED") return;

    state.status = "RUNNING";
    state.startTimestamp = null;

    state.animationFrame =
        requestAnimationFrame(updateTimer);

    updateControlButtons();

    notify(
        "TIMER RESUMED",
        "Timer dilanjutkan."
    );
}


function restartTimer() {
    if (state.animationFrame !== null) {
        cancelAnimationFrame(state.animationFrame);
    }

    state.animationFrame = null;

    state.status = "IDLE";

    state.elapsed = 0;
    state.startTimestamp = null;

    state.kcal = 0;
    state.progress = 0;

    drawTimer();

    updateControlButtons();

    notify(
        "TIMER RESTARTED",
        "Timer kembali ke awal."
    );
}


function completeTimer() {
    if (state.animationFrame !== null) {
        cancelAnimationFrame(state.animationFrame);
    }

    state.animationFrame = null;

    state.status = "COMPLETED";

    state.elapsed = state.duration * 60 * 1000;

    state.kcal = state.target;
    state.progress = 1;

    drawTimer();

    updateControlButtons();

    notify(
        "TIMER COMPLETED",
        "Target KCAL berhasil tercapai."
    );
}


/* =====================================================
   9. CONTROL BUTTONS
===================================================== */

function updateControlButtons() {
    if (DOM.play) {
        DOM.play.disabled =
            state.status !== "IDLE";
    }

    if (DOM.pause) {
        DOM.pause.disabled =
            state.status !== "RUNNING";
    }

    if (DOM.resume) {
        DOM.resume.disabled =
            state.status !== "PAUSED";
    }

    if (DOM.restart) {
        DOM.restart.disabled = false;
    }
}


/* =====================================================
   10. COLOR PALETTE
===================================================== */

function createColorPalette() {
    const panels = document.querySelectorAll(
        "[data-color-panel]"
    );

    panels.forEach(panel => {
        const category = panel.dataset.colorPanel;
        const item = panel.dataset.colorItem || category;

        panel.innerHTML = "";

        // TRANSPARENT OPTION

        if (item === "background") {
            const transparentButton =
                document.createElement("button");

            transparentButton.type = "button";

            transparentButton.className =
                "color-option transparent-option";

            transparentButton.title = "Transparent";

            transparentButton.setAttribute(
                "aria-label",
                "Transparent background"
            );

            transparentButton.addEventListener("click", () => {
                setColor(item, "transparent");
            });

            panel.appendChild(transparentButton);
        }

        // COLOR OPTIONS

        const colors = CONFIG.colors[category] || [];

        colors.forEach(color => {
            const button =
                document.createElement("button");

            button.type = "button";

            button.className = "color-option";

            button.style.backgroundColor = color;

            button.title = color;

            button.setAttribute(
                "aria-label",
                color
            );

            button.addEventListener("click", () => {
                setColor(item, color);
            });

            panel.appendChild(button);
        });
    });
}


function setColor(type, color) {
    if (
        !Object.prototype.hasOwnProperty.call(
            state.colors,
            type
        )
    ) {
        return;
    }

    state.colors[type] = color;

    drawTimer();

    document.querySelectorAll(
        "[data-color-panel]"
    ).forEach(panel => {
        const item =
            panel.dataset.colorItem ||
            panel.dataset.colorPanel;

        if (item !== type) return;

        panel.querySelectorAll(
            ".color-option"
        ).forEach(button => {
            const selected =
                type === "background" &&
                color === "transparent"
                    ? button.classList.contains(
                        "transparent-option"
                    )
                    : button.title === color;

            button.classList.toggle(
                "active",
                selected
            );
        });
    });
}


function initializeColorControls() {
    createColorPalette();

    document.querySelectorAll(
        "[data-color-trigger]"
    ).forEach(trigger => {
        trigger.addEventListener("click", () => {
            const target =
                trigger.dataset.colorTrigger;

            document.querySelectorAll(
                "[data-color-panel]"
            ).forEach(panel => {
                const item =
                    panel.dataset.colorItem ||
                    panel.dataset.colorPanel;

                if (item === target) {
                    panel.classList.toggle("open");
                } else {
                    panel.classList.remove("open");
                }
            });
        });
    });
}


/* =====================================================
   11. TYPOGRAPHY CONTROLS
===================================================== */

function initializeTypographyControls() {

    // NUMBER SIZE

    if (DOM.numberSize) {
        state.typography.numberSize =
            Number(DOM.numberSize.value) || 92;

        if (numberSizeValue) {
            numberSizeValue.textContent =
                `${state.typography.numberSize} px`;
        }

        DOM.numberSize.addEventListener("input", () => {
            state.typography.numberSize = clamp(
                Number(DOM.numberSize.value),
                20,
                300
            );

            if (numberSizeValue) {
                numberSizeValue.textContent =
                    `${state.typography.numberSize} px`;
            }

            drawTimer();
        });
    }

    // LABEL SIZE

    if (DOM.labelSize) {
        state.typography.labelSize =
            Number(DOM.labelSize.value) || 25;

        if (labelSizeValue) {
            labelSizeValue.textContent =
                `${state.typography.labelSize} px`;
        }

        DOM.labelSize.addEventListener("input", () => {
            state.typography.labelSize = clamp(
                Number(DOM.labelSize.value),
                10,
                150
            );

            if (labelSizeValue) {
                labelSizeValue.textContent =
                    `${state.typography.labelSize} px`;
            }

            drawTimer();
        });
    }

    // FONT FAMILY

    if (DOM.font) {
        state.typography.font =
            getFontName(DOM.font.value);

        DOM.font.addEventListener("change", () => {
            state.typography.font =
                getFontName(DOM.font.value);

            drawTimer();
        });
    }
}


/* =====================================================
   12. RATIO SELECTOR
===================================================== */

function initializeRatioControls() {
    if (!DOM.ratio) return;

    DOM.ratio.value = state.ratio;

    DOM.ratio.addEventListener("change", () => {
        const selected = DOM.ratio.value;

        if (!CONFIG.ratios[selected]) return;

        state.ratio = selected;

        setCanvasRatio();

        notify(
            "RATIO UPDATED",
            `Rasio video: ${selected}`
        );
    });
}


/* =====================================================
   13. VIDEO EXPORT
===================================================== */

function getSupportedVideoMime() {
    if (!window.MediaRecorder) return "";

    const formats = [
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/webm"
    ];

    return formats.find(type =>
        MediaRecorder.isTypeSupported(type)
    ) || "";
}


function startRecording() {
    if (!DOM.canvas) return;

    if (
        !window.MediaRecorder ||
        typeof DOM.canvas.captureStream !== "function"
    ) {
        notify(
            "EXPORT ERROR",
            "Browser tidak mendukung video recording."
        );

        return;
    }

    const mimeType = getSupportedVideoMime();

    if (!mimeType) {
        notify(
            "EXPORT ERROR",
            "Format video tidak didukung browser."
        );

        return;
    }

    try {
        state.recordedChunks = [];

        state.recordingMime = mimeType;

        const stream = DOM.canvas.captureStream(30);

        state.recordingStream = stream;

        const recorder = new MediaRecorder(stream, {
            mimeType: mimeType
        });

        state.recorder = recorder;

        recorder.ondataavailable = event => {
            if (event.data && event.data.size > 0) {
                state.recordedChunks.push(event.data);
            }
        };

        recorder.onstop = () => {
            if (state.recordedChunks.length > 0) {
                const blob = new Blob(
                    state.recordedChunks,
                    {
                        type: state.recordingMime
                    }
                );

                const url = URL.createObjectURL(blob);

                const link =
                    document.createElement("a");

                link.href = url;

                link.download = "kcal-timer.webm";

                document.body.appendChild(link);

                link.click();

                link.remove();

                setTimeout(() => {
                    URL.revokeObjectURL(url);
                }, 1000);

                notify(
                    "EXPORT COMPLETE",
                    "Video berhasil dibuat."
                );
            }

            cleanupRecording();
        };

        recorder.onerror = error => {
            console.error(
                "Recording error:",
                error
            );

            notify(
                "RECORDING ERROR",
                "Terjadi kesalahan saat merekam."
            );

            cleanupRecording();
        };

        recorder.start(250);

        state.recording = true;

        updateExportButton();

        notify(
            "RECORDING",
            "Perekaman timer dimulai."
        );

    } catch (error) {
        console.error(error);

        cleanupRecording();

        notify(
            "EXPORT ERROR",
            "Gagal memulai perekaman."
        );
    }
}


function stopRecording() {
    if (
        !state.recorder ||
        state.recorder.state === "inactive"
    ) {
        return;
    }

    state.recorder.stop();

    state.recording = false;

    updateExportButton();
}


function cleanupRecording() {
    if (state.recordingStream) {
        state.recordingStream
            .getTracks()
            .forEach(track => track.stop());
    }

    state.recordingStream = null;
    state.recorder = null;
    state.recording = false;

    updateExportButton();
}


function updateExportButton() {
    if (!DOM.download) return;

    DOM.download.textContent = state.recording
        ? "STOP & DOWNLOAD"
        : "EXPORT VIDEO";
}


/* =====================================================
   14. MATRIX BACKGROUND
===================================================== */

function initMatrix() {
    const canvas = DOM.matrixCanvas;

    if (!canvas) return;

    const matrixCtx = canvas.getContext("2d");

    if (!matrixCtx) return;

    const characters =
        "01アイウエオカキクケコサシスセソ";

    const fontSize = 14;

    let columns = 0;
    let drops = [];

    function resizeMatrix() {
        const ratio = window.devicePixelRatio || 1;

        canvas.width =
            window.innerWidth * ratio;

        canvas.height =
            window.innerHeight * ratio;

        canvas.style.width =
            `${window.innerWidth}px`;

        canvas.style.height =
            `${window.innerHeight}px`;

        matrixCtx.setTransform(
            ratio,
            0,
            0,
            ratio,
            0,
            0
        );

        columns = Math.ceil(
            window.innerWidth / fontSize
        );

        drops = Array.from(
            { length: columns },
            () => Math.random() * -100
        );
    }

    function drawMatrix() {
        matrixCtx.fillStyle =
            "rgba(0, 0, 0, 0.08)";

        matrixCtx.fillRect(
            0,
            0,
            window.innerWidth,
            window.innerHeight
        );

        matrixCtx.fillStyle =
            "rgba(0, 255, 120, 0.35)";

        matrixCtx.font =
            `${fontSize}px monospace`;

        for (let i = 0; i < drops.length; i++) {
            const character =
                characters[
                    Math.floor(
                        Math.random() * characters.length
                    )
                ];

            matrixCtx.fillText(
                character,
                i * fontSize,
                drops[i] * fontSize
            );

            if (
                drops[i] * fontSize >
                    window.innerHeight &&
                Math.random() > 0.975
            ) {
                drops[i] = 0;
            }

            drops[i] += 0.5;
        }
    }

    resizeMatrix();

    window.addEventListener(
        "resize",
        resizeMatrix
    );

    setInterval(drawMatrix, 50);
}


/* =====================================================
   15. EVENT LISTENERS
===================================================== */

function initEventListeners() {

    DOM.play?.addEventListener(
        "click",
        startTimer
    );

    DOM.pause?.addEventListener(
        "click",
        pauseTimer
    );

    DOM.resume?.addEventListener(
        "click",
        resumeTimer
    );

    DOM.restart?.addEventListener(
        "click",
        restartTimer
    );

    DOM.download?.addEventListener(
        "click",
        () => {
            if (state.recording) {
                stopRecording();
            } else {
                startRecording();
            }
        }
    );

    // BUTTON PRESS EFFECT

    document.querySelectorAll(
        ".neon-button"
    ).forEach(button => {
        button.addEventListener("click", () => {
            button.classList.add("button-pressed");

            setTimeout(() => {
                button.classList.remove(
                    "button-pressed"
                );
            }, 150);
        });
    });

    // KEYBOARD SHORTCUTS

    document.addEventListener(
        "keydown",
        event => {
            if (
                event.target instanceof HTMLInputElement ||
                event.target instanceof HTMLSelectElement ||
                event.target instanceof HTMLTextAreaElement
            ) {
                return;
            }

            if (event.code === "Space") {
                event.preventDefault();

                if (state.status === "IDLE") {
                    startTimer();
                } else if (state.status === "RUNNING") {
                    pauseTimer();
                } else if (state.status === "PAUSED") {
                    resumeTimer();
                }
            }

            if (
                event.key.toLowerCase() === "r"
            ) {
                restartTimer();
            }
        }
    );
}


/* =====================================================
   16. INITIALIZE APPLICATION
===================================================== */

function initApp() {

    console.log(
        "Initializing KCAL TIMER GENERATOR..."
    );

    // WELCOME SCREEN

    initWelcomeScreen();

    // CANVAS

    initCanvas();

    // COLOR SETTINGS

    initializeColorControls();

    // TYPOGRAPHY SETTINGS

    initializeTypographyControls();

    // VIDEO RATIO

    initializeRatioControls();

    // MATRIX BACKGROUND

    initMatrix();

    // EVENT LISTENERS

    initEventListeners();

    // INITIAL STATE

    updateControlButtons();

    updateExportButton();

    drawTimer();

    notify(
        "SYSTEM READY",
        "KCAL TIMER GENERATOR siap digunakan."
    );

    console.log(
        "KCAL TIMER GENERATOR v2.1 initialized successfully."
    );
}


/* =====================================================
   17. START APPLICATION
===================================================== */

function startApplication() {
    try {
        initApp();

    } catch (error) {
        console.error(
            "KCAL TIMER INITIALIZATION ERROR:",
            error
        );

        const welcome =
            document.getElementById("welcomeScreen");

        if (welcome) {
            welcome.remove();
        }

        alert(
            "KCAL TIMER mengalami kesalahan saat dimuat. " +
            "Buka Console browser untuk melihat detail error."
        );
    }
}


if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        startApplication,
        { once: true }
    );

} else {
    startApplication();
}
