"""AI SignBridge - landmark model inference in Python.

Does exactly what the Colab extraction cell and index.html do:
  1. MediaPipe Hand Landmarker (hand_landmarker.task): up to 2 hands, min detection confidence 0.3
  2. features(): sort hands by wrist x (leftmost first); centre x,y on the bounding box of all
     points of all hands; divide x, y AND z by max(box width, box height); zero-pad to
     2 hands x 21 points x 3 values = 126 numbers (hand-major, then point, then x,y,z)
  3. MLP 126 -> 256 (relu) -> 128 (relu) -> 26 (softmax) using signbridge_landmarks_weights.json
     (dropout is training-only and is not applied here)

Usage:   python predict_landmarks.py path/to/image.jpg
Files:   signbridge_landmarks_weights.json and hand_landmarker.task next to this script,
         or set SIGNBRIDGE_WEIGHTS / SIGNBRIDGE_HAND_TASK to their paths.
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
WEIGHTS_PATH = os.environ.get("SIGNBRIDGE_WEIGHTS", os.path.join(HERE, "signbridge_landmarks_weights.json"))
TASK_PATH = os.environ.get("SIGNBRIDGE_HAND_TASK", os.path.join(HERE, "hand_landmarker.task"))

_net = None
_detector = None


def load_net(path=WEIGHTS_PATH):
    with open(path) as f:
        j = json.load(f)
    layers = [(np.array(L["w"], dtype=np.float32), np.array(L["b"], dtype=np.float32))
              for L in j["layers"]]
    return {"classes": j["classes"], "layers": layers}


def get_net():
    global _net
    if _net is None:
        _net = load_net()
    return _net


def features(hands):
    """hands: list of hands, each a list of 21 landmarks with .x .y .z (MediaPipe output).
    Returns 126 float32 numbers, or None if there are no hands."""
    if len(hands) == 0:
        return None
    hs = sorted(hands, key=lambda h: h[0].x)                      # leftmost hand first
    pts = np.array([[[p.x, p.y, p.z] for p in h] for h in hs])    # (n, 21, 3)
    allp = pts.reshape(-1, 3)
    mn, mx = allp[:, :2].min(0), allp[:, :2].max(0)
    center = (mn + mx) / 2
    scale = max((mx - mn).max(), 1e-6)
    pts[:, :, :2] -= center
    pts /= scale
    out = np.zeros((2, 21, 3), dtype=np.float32)
    out[:len(hs)] = pts
    return out.reshape(-1)


def probabilities(x, net):
    h = np.asarray(x, dtype=np.float32)
    for i, (w, b) in enumerate(net["layers"]):
        h = h @ w + b
        if i < len(net["layers"]) - 1:
            h = np.maximum(h, 0)
    h = h - h.max()
    e = np.exp(h)
    return e / e.sum()


def get_detector():
    global _detector
    if _detector is None:
        import mediapipe as mp  # noqa: F401  (imported here so the maths above runs without it)
        from mediapipe.tasks import python as mp_python
        from mediapipe.tasks.python import vision
        options = vision.HandLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=TASK_PATH),
            running_mode=vision.RunningMode.IMAGE,
            num_hands=2,
            min_hand_detection_confidence=0.3)
        _detector = vision.HandLandmarker.create_from_options(options)
    return _detector


def predict_image_bytes(data):
    """data: the raw bytes of a JPEG/PNG image. Returns a dict shaped like the API contract."""
    import cv2
    import mediapipe as mp
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        return {"success": False, "error": "Could not read the image."}
    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    res = get_detector().detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=img))
    x = features(res.hand_landmarks)
    if x is None:
        return {"success": False, "error": "No hand detected. Hold your hand clearly in view."}
    p = probabilities(x, get_net())
    i = int(p.argmax())
    return {"success": True, "prediction": get_net()["classes"][i], "confidence": float(p[i])}


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python predict_landmarks.py path/to/image.jpg")
    with open(sys.argv[1], "rb") as f:
        print(json.dumps(predict_image_bytes(f.read())))
