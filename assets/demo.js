// AirControl live demo: pop bubbles with your finger, right in the browser.
// Uses the same MediaPipe hand model as the app. Loaded only when the visitor
// presses Start, and everything runs locally in the browser.

const stage = document.getElementById("demoStage");
const video = document.getElementById("demoVideo");
const canvas = document.getElementById("demoCanvas");
const overlay = document.getElementById("demoOverlay");
const message = document.getElementById("demoMessage");
const startButton = document.getElementById("demoStart");
const hud = document.getElementById("demoHud");
const hudState = document.getElementById("demoState");
const hudCount = document.getElementById("demoTimer");
const scoreEl = document.getElementById("demoScore");
const scoreText = document.getElementById("demoScoreText");
const steps = Array.from(document.querySelectorAll(".demo-step"));

const AI_BASE = new URL("./ai/", import.meta.url).href;
const CONNECTIONS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];
const PINCH_ON = 0.33;
const PINCH_OFF = 0.48;
const BUBBLE_COUNT = 4;

let landmarker = null;
let stream = null;
let running = false;
let loopId = 0;
let lastVideoTime = -1;
let ctx = null;
let width = 0;
let height = 0;
let dpr = 1;

const state = {
    cursor: null,
    pinched: false,
    score: 0,
    bubbles: [],
    particles: [],
    handSeenAt: 0,
    movedDistance: 0,
    lastCursor: null,
    stepReached: 1,
    lastHandAt: 0
};

let landmarkerPromise = null;
function getLandmarker() {
    if (!landmarkerPromise) {
        landmarkerPromise = loadLandmarker().catch((error) => {
            landmarkerPromise = null;
            throw error;
        });
    }
    return landmarkerPromise;
}

if (stage && startButton) {
    startButton.addEventListener("click", start);

    // Desktop visitors: fetch the AI quietly when the demo comes near, so Start feels instant.
    const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
    const saveData = navigator.connection && navigator.connection.saveData;
    if (!mobile && !saveData && "IntersectionObserver" in window) {
        const pre = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) {
                pre.disconnect();
                getLandmarker().catch(() => {});
            }
        }, { rootMargin: "600px 0px" });
        pre.observe(stage);
    }
}

function setMessage(text, buttonText) {
    message.textContent = text;
    document.getElementById("demoStartLabel").textContent = buttonText || "Start the live demo";
}

async function start() {
    if (running) return;
    startButton.disabled = true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        startButton.disabled = false;
        setMessage("Your browser can't use the camera here. Try the latest Chrome or Edge, or just download the app.", "Try again");
        return;
    }

    try {
        if (!landmarker) {
            setMessage("Loading the hand-tracking AI (a few seconds the first time)...");
            landmarker = await getLandmarker();
        }

        setMessage("Allow the camera when your browser asks...");
        stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: "user" },
            audio: false
        });
        video.srcObject = stream;
        await video.play();
    } catch (error) {
        stopCamera();
        startButton.disabled = false;
        setMessage(explain(error), "Try again");
        return;
    }

    startButton.disabled = false;
    overlay.hidden = true;
    hud.hidden = false;
    stage.classList.add("running");
    running = true;
    resize();
    if (!state.bubbles.length) for (let i = 0; i < BUBBLE_COUNT; i++) state.bubbles.push(newBubble());
    lastVideoTime = -1;
    loopId = requestAnimationFrame(loop);
}

async function loadLandmarker() {
    const vision = await import(AI_BASE + "vision_bundle.mjs");
    const fileset = await vision.FilesetResolver.forVisionTasks(AI_BASE + "wasm");
    const options = (delegate) => ({
        baseOptions: { modelAssetPath: AI_BASE + "hand_landmarker.task", delegate },
        runningMode: "VIDEO",
        numHands: 1,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.6,
        minTrackingConfidence: 0.5
    });
    try {
        return await vision.HandLandmarker.createFromOptions(fileset, options("GPU"));
    } catch (e) {
        return await vision.HandLandmarker.createFromOptions(fileset, options("CPU"));
    }
}

function explain(error) {
    const name = error && error.name;
    if (name === "NotAllowedError" || name === "SecurityError") {
        return "The camera was blocked. Click the camera icon in your browser's address bar, choose Allow, then try again.";
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") {
        return "No camera was found. Connect or switch on a webcam, then try again.";
    }
    if (name === "NotReadableError") {
        return "Another app is using your camera. Close it (Zoom, Teams, the Camera app...) and try again.";
    }
    return "The demo couldn't start in this browser. The full app works on any Windows PC with a webcam.";
}

function stopCamera() {
    running = false;
    stage.classList.remove("running");
    if (ctx) ctx.clearRect(0, 0, width, height);
    cancelAnimationFrame(loopId);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
}

function pause(text) {
    if (!running) return;
    stopCamera();
    hud.hidden = true;
    overlay.hidden = false;
    setMessage(text, "Resume the demo");
}

// Turn the camera off when the demo is not on screen or the tab is hidden.
document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause("Demo paused to turn your camera off.");
});
if ("IntersectionObserver" in window && stage) {
    new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) pause("Demo paused to turn your camera off. Your score is kept.");
    }, { threshold: 0.05 }).observe(stage);
}
window.addEventListener("resize", () => { if (running) resize(); });

function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = stage.clientWidth;
    height = stage.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function newBubble() {
    const r = Math.max(26, Math.min(width, height) * 0.075);
    const hue = [168, 222, 266, 190][Math.floor(Math.random() * 4)];
    return {
        x: r + 20 + Math.random() * (width - 2 * r - 40),
        y: r + 60 + Math.random() * (height - 2 * r - 90),
        r,
        hue,
        phase: Math.random() * Math.PI * 2,
        born: performance.now()
    };
}

function loop(now) {
    if (!running) return;
    loopId = requestAnimationFrame(loop);

    let hand = null;
    if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        try {
            const result = landmarker.detectForVideo(video, now);
            hand = result.landmarks && result.landmarks[0] ? result.landmarks[0] : null;
        } catch (e) {
            hand = null;
        }
        handleHand(hand, now);
    }

    draw(now);
}

// Video is mirrored on screen, so mirror x for landmarks.
const toScreen = (p) => ({ x: (1 - p.x) * width, y: p.y * height });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function handleHand(hand, now) {
    state.hand = hand;
    if (!hand) {
        if (now - state.lastHandAt > 400) {
            state.cursor = null;
            state.pinched = false;
            hudState.textContent = "● Show your hand";
            hudState.classList.remove("live");
        }
        return;
    }

    state.lastHandAt = now;
    if (!state.handSeenAt) state.handSeenAt = now;
    hudState.textContent = "● TRACKING";
    hudState.classList.add("live");

    // Reach: the middle of the camera view covers the whole stage.
    const tip = hand[8];
    const target = {
        x: clamp(((1 - tip.x) - 0.15) / 0.7, 0, 1) * width,
        y: clamp((tip.y - 0.12) / 0.62, 0, 1) * height
    };
    if (!state.cursor) state.cursor = target;
    const speed = dist(target, state.cursor);
    const alpha = clamp(0.25 + speed / 220, 0.25, 0.8);
    state.cursor = {
        x: state.cursor.x + (target.x - state.cursor.x) * alpha,
        y: state.cursor.y + (target.y - state.cursor.y) * alpha
    };
    if (state.lastCursor) state.movedDistance += dist(state.cursor, state.lastCursor);
    state.lastCursor = state.cursor;

    const size = dist(hand[0], hand[9]) || 1e-6;
    const ratio = dist(hand[4], hand[8]) / size;
    const wasPinched = state.pinched;
    if (!state.pinched && ratio < PINCH_ON) state.pinched = true;
    else if (state.pinched && ratio > PINCH_OFF) state.pinched = false;

    if (state.pinched && !wasPinched) click(now);

    if (state.stepReached === 1 && now - state.handSeenAt > 600) setStep(2);
    if (state.stepReached === 2 && state.movedDistance > width * 0.6) setStep(3);
}

function setStep(n) {
    state.stepReached = n;
    steps.forEach((el) => {
        const s = Number(el.dataset.step);
        el.classList.toggle("done", s < n);
        el.classList.toggle("active", s === n);
    });
}

function click(now) {
    const c = state.cursor;
    if (!c) return;
    state.clickAt = now;
    for (let i = 0; i < state.bubbles.length; i++) {
        const b = state.bubbles[i];
        if (dist(c, b) <= b.r * 1.3) {
            burst(b, now);
            state.bubbles[i] = newBubble();
            state.score++;
            scoreEl.textContent = state.score;
            hudCount.textContent = state.score + " popped";
            if (state.stepReached < 4) setStep(4);
            if (state.score === 1) scoreText.textContent = "bubble popped. That was a real click, made in the air.";
            else if (state.score < 5) scoreText.textContent = "bubbles popped. Keep going!";
            else if (state.score < 10) scoreText.textContent = "bubbles popped. You're a natural. Now imagine your whole computer.";
            else scoreText.textContent = "bubbles popped. You're ready for the real thing.";
            break;
        }
    }
}

function burst(b, now) {
    for (let i = 0; i < 18; i++) {
        const a = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
        const v = 1.5 + Math.random() * 3.5;
        state.particles.push({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, born: now, hue: b.hue });
    }
}

function draw(now) {
    ctx.clearRect(0, 0, width, height);

    // Bubbles
    state.bubbles.forEach((b) => {
        const grow = clamp((now - b.born) / 350, 0.05, 1);
        const bob = Math.sin(now / 700 + b.phase) * 6;
        const r = b.r * grow;
        const y = b.y + bob;
        const hover = state.cursor && Math.hypot(state.cursor.x - b.x, state.cursor.y - y) <= b.r * 1.3;
        const g = ctx.createRadialGradient(b.x - r * 0.35, y - r * 0.4, r * 0.1, b.x, y, r);
        g.addColorStop(0, `hsla(${b.hue}, 95%, 82%, 0.95)`);
        g.addColorStop(0.55, `hsla(${b.hue}, 85%, 60%, 0.55)`);
        g.addColorStop(1, `hsla(${b.hue}, 85%, 50%, 0.15)`);
        ctx.beginPath();
        ctx.arc(b.x, y, r * (hover ? 1.1 : 1), 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.shadowColor = `hsla(${b.hue}, 90%, 60%, ${hover ? 0.9 : 0.5})`;
        ctx.shadowBlur = hover ? 36 : 20;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 2;
        ctx.strokeStyle = `hsla(${b.hue}, 100%, 88%, ${hover ? 0.95 : 0.45})`;
        ctx.stroke();
    });

    // Particles
    state.particles = state.particles.filter((p) => now - p.born < 650);
    state.particles.forEach((p) => {
        const t = (now - p.born) / 650;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4 * (1 - t) + 1, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 95%, 75%, ${1 - t})`;
        ctx.fill();
    });

    // Hand skeleton
    if (state.hand) {
        const pts = state.hand.map(toScreen);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(34, 227, 196, 0.55)";
        ctx.beginPath();
        CONNECTIONS.forEach(([a, b]) => { ctx.moveTo(pts[a].x, pts[a].y); ctx.lineTo(pts[b].x, pts[b].y); });
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        pts.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill(); });
    }

    // Cursor
    const c = state.cursor;
    if (c) {
        const sinceClick = state.clickAt ? now - state.clickAt : 1e9;
        if (sinceClick < 400) {
            const t = sinceClick / 400;
            ctx.beginPath();
            ctx.arc(c.x, c.y, 18 + t * 34, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(34, 227, 196, ${1 - t})`;
            ctx.lineWidth = 3;
            ctx.stroke();
        }
        const grad = ctx.createLinearGradient(c.x - 20, c.y - 20, c.x + 20, c.y + 20);
        grad.addColorStop(0, "#22e3c4");
        grad.addColorStop(0.55, "#5b8cff");
        grad.addColorStop(1, "#a66cff");
        ctx.beginPath();
        ctx.arc(c.x, c.y, state.pinched ? 11 : 18, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = grad;
        ctx.shadowColor = "rgba(91, 140, 255, 0.9)";
        ctx.shadowBlur = 18;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(c.x, c.y, state.pinched ? 7 : 4, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
    }
}
