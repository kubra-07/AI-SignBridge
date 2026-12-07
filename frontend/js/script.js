const imageInput = document.getElementById("imageInput");
const preview = document.getElementById("preview");
const camera = document.getElementById("camera");
const captureCanvas = document.getElementById("captureCanvas");

const startCamera = document.getElementById("startCamera");
const stopCamera = document.getElementById("stopCamera");
const captureImage = document.getElementById("captureImage");
const predictButton = document.getElementById("predictButton");
const addLetter = document.getElementById("addLetter");

const prediction = document.getElementById("prediction");
const confidence = document.getElementById("confidence");
const predictionResult = document.getElementById("predictionResult");

const builtWord = document.getElementById("builtWord");
const backspace = document.getElementById("backspace");
const clearWord = document.getElementById("clearWord");
const speakWord = document.getElementById("speakWord");

let selectedImage = null;
let currentPrediction = null;
let word = "";
let cameraStream = null;

// Show selected image
imageInput.addEventListener("change", () => {
    const file = imageInput.files[0];

    if (!file) return;

    selectedImage = file;
    currentPrediction = null;
    addLetter.disabled = true;

    preview.src = URL.createObjectURL(file);
    preview.style.display = "block";

    prediction.textContent = "Image selected. Prediction will be available when the AI backend is connected.";
    confidence.textContent = "";
});

// Start webcam
startCamera.addEventListener("click", async () => {
    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: true
        });

        camera.srcObject = cameraStream;
        await camera.play();
        camera.style.display = "block";
        captureImage.disabled = false;

    } catch (error) {
        alert("Camera access failed. Please allow camera permission and try again.");
    }
});

// Capture one image
captureImage.addEventListener("click", async () => {
    if (!cameraStream) {
        alert("Please start the camera first.");
        return;
    }

    if (camera.readyState < 2 || !camera.videoWidth) {
        alert("Camera is not ready yet. Please wait a moment.");
        return;
    }

    captureCanvas.width = camera.videoWidth;
    captureCanvas.height = camera.videoHeight;

    const context = captureCanvas.getContext("2d");

    context.drawImage(
        camera,
        0,
        0,
        captureCanvas.width,
        captureCanvas.height
    );

    captureCanvas.toBlob((blob) => {
        if (!blob) {
            alert("Unable to capture image. Please try again.");
            return;
        }

        selectedImage = new File(
            [blob],
            "camera-capture.jpg",
            { type: "image/jpeg" }
        );

        currentPrediction = null;
        addLetter.disabled = true;

        preview.src = URL.createObjectURL(blob);
        preview.style.display = "block";

        prediction.textContent = "Image captured successfully!";
        confidence.textContent = "";
    }, "image/jpeg");
});

// Prediction placeholder until backend is connected

const API_BASE_URL = "https://ai-signbridge.onrender.com";

predictButton.addEventListener("click", async () => {
    if (!selectedImage) {
        alert("Please upload or capture an image first.");
        return;
    }

    predictButton.disabled = true;
    prediction.textContent = "Sending image to backend...";
    confidence.textContent = "";
    currentPrediction = null;
    addLetter.disabled = true;

    try {
        const formData = new FormData();
        formData.append("image", selectedImage);

        const response = await fetch(`${API_BASE_URL}/api/predict`, {
            method: "POST",
            body: formData
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.error || "Prediction failed.");
        }

        if (result.mock === true) {
            prediction.textContent =
                "Backend connected successfully! MOCK prediction: " +
                result.prediction +
                ". Real AI model is not connected yet.";

            confidence.textContent = "";
            currentPrediction = null;
            addLetter.disabled = true;
        } else {
            prediction.textContent = result.prediction;
            confidence.textContent =
                `Confidence: ${(result.confidence * 100).toFixed(1)}%`;

            currentPrediction = result.prediction;
            addLetter.disabled = false;
        }

    } catch (error) {
        prediction.textContent =
            "Backend connection failed: " + error.message;
        confidence.textContent = "";
    } finally {
        predictButton.disabled = false;
    }
});


// Add predicted letter to word
addLetter.addEventListener("click", () => {
    if (!currentPrediction) return;

    word += currentPrediction;
    builtWord.textContent = word;
});

// Remove last letter
backspace.addEventListener("click", () => {
    word = word.slice(0, -1);
    builtWord.textContent = word;
});

// Clear word
clearWord.addEventListener("click", () => {
    word = "";
    builtWord.textContent = "";
});

// Speak built word
speakWord.addEventListener("click", () => {
    if (!word.trim()) {
        alert("Build a word first.");
        return;
    }

    if (!("speechSynthesis" in window)) {
        alert("Text-to-speech is not supported in this browser.");
        return;
    }

    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-IN";
    speechSynthesis.speak(utterance);
});

// Disable Add Letter until a real prediction is received
addLetter.disabled = true;
captureImage.disabled = true;
// Stop webcam
stopCamera.addEventListener("click", () => {
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    camera.srcObject = null;
    camera.style.display = "none";
    captureImage.disabled = true;
});


// Sign Dictionary - Display A to Z
const dictionary = document.getElementById("dictionary");

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

alphabet.forEach((letter) => {
    const card = document.createElement("div");
    card.className = "dictionary-card";

    const heading = document.createElement("h3");
    heading.textContent = letter;

    const image = document.createElement("img");
    image.src = `assets/dictionary/sign_images/${letter}.jpg`;
    image.alt = `Indian Sign Language sign for letter ${letter}`;
    image.loading = "lazy";

    card.appendChild(heading);
    card.appendChild(image);

    dictionary.appendChild(card);
});

