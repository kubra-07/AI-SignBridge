/* ============ AI SignBridge — script ============ */
const $ = (id) => document.getElementById(id);

const imageInput = $("imageInput");
const preview = $("preview");
const camera = $("camera");
const captureCanvas = $("captureCanvas");
const viewport = $("viewport");

const startCamera = $("startCamera");
const stopCamera = $("stopCamera");
const captureImage = $("captureImage");
const predictButton = $("predictButton");
const autoCaptureToggle = $("autoCaptureToggle");
const addLetter = $("addLetter");

const prediction = $("prediction");
const confidence = $("confidence");
const letterBig = $("letterBig");
const confBar = $("confBar");

const builtWord = $("builtWord");
const wordDisplay = $("wordDisplay");
const backspace = $("backspace");
const clearWord = $("clearWord");
const speakWord = $("speakWord");

const API_BASE_URL = "https://ai-signbridge.onrender.com";
// Where the dictionary images live. Leave "" when this site hosts /assets itself.
const ASSET_BASE = window.SIGNBRIDGE_ASSET_BASE || "";

let selectedImage = null;
let currentPrediction = null;
let word = "";
let cameraStream = null;
let autoCaptureEnabled = false;
let autoCaptureBusy = false;

/* ---------- helpers ---------- */
let toastTimer;
function toast(msg, isErr = false) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.toggle("err", isErr);
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2800);
}

function setStatus(text, isErr = false) {
    prediction.textContent = text;
    prediction.classList.toggle("err", isErr);
}

function resetResult(msg = "Waiting for an image") {
    currentPrediction = null;
    addLetter.disabled = true;
    letterBig.textContent = "?";
    letterBig.classList.remove("hit");
    letterBig.classList.add("idle");
    confidence.textContent = "--";
    confBar.style.width = "0%";
    setStatus(msg);
}

function showMedia(kind) {
    // kind: "video" | "image" | null
    camera.style.display = kind === "video" ? "block" : "none";
    preview.style.display = kind === "image" ? "block" : "none";
    viewport.classList.toggle("has-media", !!kind);
    $("recBadge").hidden = kind !== "video";
    $("landmarkCanvas").style.display = kind === "video" ? "block" : "none";
}

function renderWord() {
    builtWord.innerHTML = "";
    [...word].forEach((ch) => {
        const s = document.createElement("span");
        s.className = "ch";
        s.textContent = ch;
        builtWord.appendChild(s);
    });
    wordDisplay.classList.toggle("has-text", word.length > 0);
}

/* ---------- tabs ---------- */
const tabs = document.querySelectorAll(".tab");
function setTab(name) {
    tabs.forEach((t) => {
        const on = t.dataset.tab === name;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on);
    });
    $("dropzone").hidden = name !== "upload";
    $("cameraControls").hidden = name !== "camera";
}
tabs.forEach((t) => t.addEventListener("click", () => setTab(t.dataset.tab)));
setTab("camera");

/* ---------- image select (upload + drag/drop) ---------- */
function useFile(file) {
    if (!file || !file.type.startsWith("image/")) {
        toast("Please choose an image file.", true);
        return;
    }
    selectedImage = file;
    resetResult("Image ready — press Recognise sign");
    if (preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src);
    preview.src = URL.createObjectURL(file);
    showMedia("image");
}

imageInput.addEventListener("change", () => useFile(imageInput.files[0]));

const dropzone = $("dropzone");
["dragenter", "dragover"].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add("drag"); }));
["dragleave", "drop"].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove("drag"); }));
dropzone.addEventListener("drop", (e) => useFile(e.dataTransfer.files[0]));

/* ---------- camera ---------- */
startCamera.addEventListener("click", async () => {
    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
        camera.srcObject = cameraStream;
        await camera.play();
        showMedia("video");
        captureImage.disabled = false;
        toast("Camera is live");
    } catch (error) {
        toast("Camera access failed. Allow permission and try again.", true);
    }
});

captureImage.addEventListener("click", () => {
    if (!cameraStream) { toast("Start the camera first.", true); return; }
    if (camera.readyState < 2 || !camera.videoWidth) { toast("Camera is not ready yet.", true); return; }

    captureCanvas.width = camera.videoWidth;
    captureCanvas.height = camera.videoHeight;
    captureCanvas.getContext("2d").drawImage(camera, 0, 0, captureCanvas.width, captureCanvas.height);

    captureCanvas.toBlob((blob) => {
        if (!blob) { toast("Unable to capture image. Try again.", true); return; }
        selectedImage = new File([blob], "camera-capture.jpg", { type: "image/jpeg" });
        resetResult("Image captured — press Recognise sign");
        if (preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src);
        preview.src = URL.createObjectURL(blob);
        showMedia("image");
        toast("Frame captured");
    }, "image/jpeg");
});

stopCamera.addEventListener("click", () => {
    if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
        cameraStream = null;
    }
    camera.srcObject = null;
    captureImage.disabled = true;
    showMedia(selectedImage ? "image" : null);
});

/* ---------- recognise ---------- */
predictButton.addEventListener("click", async () => {
    if (!selectedImage) { toast("Upload or capture an image first.", true); return; }

    predictButton.disabled = true;
    predictButton.classList.add("loading");
    $("scanline").classList.add("on");
    resetResult("Sending image to backend… (first request can take a moment)");

    try {
        const formData = new FormData();
        formData.append("image", selectedImage);

        const response = await fetch(`${API_BASE_URL}/api/predict`, { method: "POST", body: formData });
        const result = await response.json();

        if (!response.ok || !result.success) throw new Error(result.error || "Prediction failed.");

        if (result.mock === true) {
            letterBig.classList.remove("idle");
            letterBig.textContent = result.prediction;
            setStatus("Backend connected — MOCK prediction. The real AI model is not connected yet.");
            confidence.textContent = "--";
            currentPrediction = null;
            addLetter.disabled = true;
        } else {
            letterBig.classList.remove("idle");
            letterBig.textContent = result.prediction;
            letterBig.classList.remove("hit");
            void letterBig.offsetWidth; // restart animation
            letterBig.classList.add("hit");
            const pct = result.confidence * 100;
            confidence.textContent = `${pct.toFixed(1)}%`;
            confBar.style.width = `${Math.min(100, pct)}%`;
            setStatus(`Recognised sign for â€œ${result.prediction}â€`);
            currentPrediction = result.prediction;
            addLetter.disabled = false;
        }
        $("apiStatus").className = "nav-status ok";
        $("apiStatusText").textContent = "Backend online";
    } catch (error) {
        setStatus("Backend connection failed: " + error.message, true);
        toast("Recognition failed", true);
    } finally {
        predictButton.disabled = false;
        autoCaptureBusy = false;
        predictButton.classList.remove("loading");
        $("scanline").classList.remove("on");
    }
});

autoCaptureToggle.addEventListener("click", () => {
    autoCaptureEnabled = !autoCaptureEnabled;
    autoCaptureToggle.textContent = `Auto Capture: ${autoCaptureEnabled ? "ON" : "OFF"}`;
    autoCaptureToggle.setAttribute("aria-pressed", String(autoCaptureEnabled));
    toast(autoCaptureEnabled ? "Automatic capture enabled" : "Automatic capture disabled");
});

window.addEventListener("signbridge:stable-hand", () => {
    if (!autoCaptureEnabled || !cameraStream || !camera.srcObject ||
        autoCaptureBusy || predictButton.disabled) return;

    autoCaptureBusy = true;

    captureCanvas.width = camera.videoWidth;
    captureCanvas.height = camera.videoHeight;
    captureCanvas.getContext("2d").drawImage(
        camera, 0, 0, captureCanvas.width, captureCanvas.height
    );

    captureCanvas.toBlob((blob) => {
        if (!blob) {
            autoCaptureBusy = false;
            toast("Automatic capture failed. Try again.", true);
            return;
        }

        selectedImage = new File([blob], "automatic-capture.jpg", {
            type: "image/jpeg"
        });

        toast("Sign detected — recognising automatically");
        predictButton.click();
    }, "image/jpeg", 0.9);
});
/* ---------- word builder ---------- */
function addCurrentLetter() {
    if (!currentPrediction) return;
    word += currentPrediction;
    renderWord();
    toast(`Added â€œ${currentPrediction}â€`);
}
addLetter.addEventListener("click", addCurrentLetter);
backspace.addEventListener("click", () => { word = word.slice(0, -1); renderWord(); });
clearWord.addEventListener("click", () => { word = ""; renderWord(); });

speakWord.addEventListener("click", () => {
    if (!word.trim()) { toast("Build a word first.", true); return; }
    if (!("speechSynthesis" in window)) { toast("Text-to-speech isn't supported in this browser.", true); return; }
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-IN";
    speechSynthesis.speak(utterance);
});

document.addEventListener("keydown", (e) => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea") return;
    if (e.key === "Enter" && !addLetter.disabled) { e.preventDefault(); addCurrentLetter(); }
    if (e.key === "Backspace" && word) { word = word.slice(0, -1); renderWord(); }
});

addLetter.disabled = true;
captureImage.disabled = true;

/* ---------- dictionary ---------- */
const dictionary = $("dictGrid");
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

alphabet.forEach((letter) => {
    const card = document.createElement("div");
    card.className = "dictionary-card";
    card.dataset.letter = letter;
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Enlarge sign for letter ${letter}`);

    const heading = document.createElement("h3");
    heading.textContent = letter;

    const image = document.createElement("img");
    image.src = `${ASSET_BASE}assets/dictionary/sign_images/${letter}.jpg`;
    image.alt = `Indian Sign Language sign for letter ${letter}`;
    image.loading = "lazy";

    card.append(image, heading);
    dictionary.appendChild(card);

    const open = () => openLightbox(image.src, letter);
    card.addEventListener("click", open);
    card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });

    // 3D tilt
    card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(700px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-4px)`;
    });
    card.addEventListener("mouseleave", () => (card.style.transform = ""));
});

// search / jump
$("dictSearch").addEventListener("input", (e) => {
    const q = e.target.value.trim().toUpperCase();
    let shown = 0;
    dictionary.querySelectorAll(".dictionary-card").forEach((c) => {
        const hit = !q || c.dataset.letter === q;
        c.classList.toggle("hide", !hit);
        c.classList.toggle("match", !!q && hit);
        if (hit) shown++;
    });
    $("dictCount").textContent = `${shown} / 26`;
});

// lightbox
const lightbox = $("lightbox");
function openLightbox(src, letter) {
    $("lbImg").src = src;
    $("lbImg").alt = `Sign for ${letter}`;
    $("lbCap").textContent = letter;
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
}
function closeLightbox() { lightbox.hidden = true; document.body.style.overflow = ""; }
$("lbClose").addEventListener("click", closeLightbox);
lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lightbox.hidden) closeLightbox(); });

/* ---------- marquee ---------- */
const track = $("marqueeTrack");
const run = alphabet.map((l) => `<span>${l}</span>`).join("");
track.innerHTML = run + run;

/* ---------- reveal on scroll ---------- */
const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

/* ---------- nav: scrolled + active link ---------- */
const nav = $("nav");
addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 20), { passive: true });
const links = [...document.querySelectorAll(".nav-links a")];
const secObs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
        if (en.isIntersecting) links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id));
    });
}, { rootMargin: "-45% 0px -50% 0px" });
document.querySelectorAll(".panel-section").forEach((s) => secObs.observe(s));

/* ---------- custom cursor ---------- */
const dot = $("cursorDot");
addEventListener("mousemove", (e) => {
    dot.classList.add("on");
    dot.style.left = e.clientX + "px";
    dot.style.top = e.clientY + "px";
}, { passive: true });
document.querySelectorAll("a, button, .dictionary-card, label").forEach((el) => {
    el.addEventListener("mouseenter", () => dot.classList.add("big"));
    el.addEventListener("mouseleave", () => dot.classList.remove("big"));
});

/* ---------- backend status (Render free tier may be asleep) ---------- */
(async function checkBackend() {
    const box = $("apiStatus"), txt = $("apiStatusText");
    box.className = "nav-status wait";
    txt.textContent = "Waking backend…";
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000);
    try {
        await fetch(API_BASE_URL + "/", { mode: "no-cors", signal: ctrl.signal });
        box.className = "nav-status ok";
        txt.textContent = "Backend online";
    } catch (e) {
        box.className = "nav-status bad";
        txt.textContent = "Backend offline";
    } finally {
        clearTimeout(timer);
    }
})();


