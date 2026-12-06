from flask import Flask, jsonify, request
from PIL import Image, UnidentifiedImageError
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# Limit each request to 5 MB for this demo.
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024


@app.errorhandler(413)
def file_too_large(_error):
    return jsonify({
        "success": False,
        "error": "Image is too large. The limit is 5 MB."
    }), 413


@app.get("/api/health")
def health():
    return jsonify({
        "success": True,
        "api": "running",
        "model_ready": False
    })


@app.post("/api/predict")
def predict():
    image = request.files.get("image")

    if image is None or image.filename == "":
        return jsonify({
            "success": False,
            "error": "Please upload an image."
        }), 400

    try:
        with Image.open(image.stream) as picture:
            picture.verify()
    except (UnidentifiedImageError, OSError, ValueError):
        return jsonify({
            "success": False,
            "error": "The uploaded file is not a valid image."
        }), 400

    return jsonify({
        "success": True,
        "prediction": "MOCK ONLY",
        "confidence": 0.0,
        "mock": True
    })


if __name__ == "__main__":
    app.run(debug=True)