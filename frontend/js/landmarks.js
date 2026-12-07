import {
    HandLandmarker,
    FilesetResolver,
    DrawingUtils
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm";

const video = document.getElementById("camera");
const canvas = document.getElementById("landmarkCanvas");
const ctx = canvas.getContext("2d");

let landmarker = null;
let drawingUtils = null;
let animationId = null;
let lastVideoTime = -1;

let previousLandmarks = null;
let stableSince = null;
let captureLocked = false;

const STABLE_TIME = 500;
const MOVEMENT_LIMIT = 0.012;
const RESET_MOVEMENT = 0.035;

async function initializeTracker() {
    if (landmarker) return;

    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );

    landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
            modelAssetPath: new URL("../hand_landmarker.task", import.meta.url).href
        },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: 0.3
    });

    drawingUtils = new DrawingUtils(ctx);
}

function checkHandStability(hands) {
    if (!hands.length) {
        previousLandmarks = null;
        stableSince = null;
        captureLocked = false;
        return;
    }

    const current = hands[0];

    if (!previousLandmarks) {
        previousLandmarks = current.map(p => ({ x: p.x, y: p.y }));
        stableSince = performance.now();
        return;
    }

    let movement = 0;

    for (let i = 0; i < current.length; i++) {
        const dx = current[i].x - previousLandmarks[i].x;
        const dy = current[i].y - previousLandmarks[i].y;
        movement += Math.hypot(dx, dy);
    }

    movement /= current.length;

    previousLandmarks = current.map(p => ({ x: p.x, y: p.y }));

    if (movement > RESET_MOVEMENT) {
        stableSince = null;
        captureLocked = false;
        return;
    }

    if (movement > MOVEMENT_LIMIT) {
    stableSince = null;
    captureLocked = false;
    return;
}

    if (stableSince === null) {
        stableSince = performance.now();
        return;
    }

    if (!captureLocked && performance.now() - stableSince >= STABLE_TIME) {
        captureLocked = true;
        window.dispatchEvent(new CustomEvent("signbridge:stable-hand"));
    }
}

async function trackHands() {
    if (!video.srcObject || video.readyState < 2) {
        stopTracking();
        return;
    }

    try {
        await initializeTracker();

        if (video.videoWidth && video.videoHeight) {
            if (canvas.width !== video.videoWidth ||
                canvas.height !== video.videoHeight) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
            }
        }

        if (video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;

            const result = landmarker.detectForVideo(video, video.currentTime * 1000);

            ctx.clearRect(0, 0, canvas.width, canvas.height);

            for (const landmarks of result.landmarks) {
                drawingUtils.drawConnectors(
                    landmarks,
                    HandLandmarker.HAND_CONNECTIONS,
                    { color: "#00ff00", lineWidth: 2 }
                );

                drawingUtils.drawLandmarks(
                    landmarks,
                    { color: "#ff3b30", radius: 2 }
                );
            }

            checkHandStability(result.landmarks);
        }
    } catch (error) {
        console.error("MediaPipe tracking error:", error);
        stopTracking();
        return;
    }

    animationId = requestAnimationFrame(trackHands);
}

function startTracking() {
    if (animationId !== null) return;

    canvas.style.display = "block";
    lastVideoTime = -1;
    previousLandmarks = null;
    stableSince = null;
    captureLocked = false;
    animationId = requestAnimationFrame(trackHands);
}

function stopTracking() {
    if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.style.display = "none";
    lastVideoTime = -1;
    previousLandmarks = null;
    stableSince = null;
    captureLocked = false;
}

video.addEventListener("playing", startTracking);
video.addEventListener("pause", stopTracking);
video.addEventListener("emptied", stopTracking);
