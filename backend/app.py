
from flask import Flask, jsonify, request
from PIL import Image, UnidentifiedImageError
from flask_cors import CORS

from model.predict_landmarks import predict_image_bytes

app = Flask(__name__)
CORS(app)

# Limit each request to 5 MB.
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
        "model_ready": True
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

        # Rewind after verification before reading image bytes.
        image.stream.seek(0)

    except (UnidentifiedImageError, OSError, ValueError):
        return jsonify({
            "success": False,
            "error": "The uploaded file is not a valid image."
        }), 400

    try:
        result = predict_image_bytes(image.read())

        if not result.get("success"):
            return jsonify(result), 422

        return jsonify(result), 200

    except Exception:
        app.logger.exception("AI prediction failed")
        return jsonify({
            "success": False,
            "error": "AI prediction failed. Please try again."
        }), 500


if __name__ == "__main__":
    app.run(debug=True)
