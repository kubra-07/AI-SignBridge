# HANDOFF - AI SignBridge model (Member 1)

Status: final for submission, written from the Colab notebook export and index.html. Anything described as "not yet" or "not recorded" was not measured.

## 1. Which model is final?
There are two models in Drive. **Proposed final: the landmark model.** Member 4 must confirm.

| Model | Files | Held-out test | Status |
|---|---|---|---|
| Landmark model (used by the live demo page) | `hand_landmarker.task`, `signbridge_landmarks_weights.json`, `class_manifest_landmarks.json` | 0.9502 on 4,780 images (see caveat in MODEL_CARD.md) | proposed final |
| Image model (MobileNetV2) | `signbridge_realsign.keras`, `class_manifest_realsign.json` | 0.8921 on 4,561 images; about 50% in an informal live test | backup, not used by the demo page |

If the landmark model is final, Member 2 does not need the `.keras` files.

## 2. How the landmark model works
1. MediaPipe Hand Landmarker (`hand_landmarker.task`, float16 v1) finds up to 2 hands, 21 points each (x, y, z).
2. `features()` turns them into 126 numbers (below).
3. A small network (126 -> 256 relu -> 128 relu -> 26 softmax) gives 26 probabilities, one per letter. Weights are in `signbridge_landmarks_weights.json`.

## 3. The 126 numbers (exact recipe, identical in Colab, `index.html` and `predict_landmarks.py`)
- Sort the hands by the x of their first point (wrist), leftmost first. Keep at most 2.
- Take x and y of every point of every hand; find the bounding box. centre = middle of the box.
- scale = max(box width, box height), at least 1e-6.
- For every point: x = (x - centre_x) / scale, y = (y - centre_y) / scale, z = z / scale. (z is only divided, not centred.)
- Layout: 2 hands x 21 points x 3 values, flattened in that order (hand 1 point 0 x,y,z, point 1 x,y,z, ...). If only one hand is found, the second hand's 63 values are zeros.
- Images are used in their original orientation (no mirroring). The page only mirrors the picture on screen. Its "Flip input left-right" box is off by default.

## 4. Extraction settings
- MediaPipe tasks API, IMAGE mode, `num_hands=2`, `min_hand_detection_confidence=0.3`.
- Training images read with OpenCV (`cv2.imread`), BGR converted to RGB.
- Model file source: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task` (7,819,105 bytes).
- Browser page: `@mediapipe/tasks-vision` **0.10.14** (script and WASM, loaded from jsdelivr, so the page needs internet).
- Python MediaPipe version used for training: **not recorded** (the notebook ran `pip install mediapipe` unpinned and the cell that prints the version did not succeed). The landmark values come from the `.task` file, which is the same file in Colab and in the page.

## 5. Class order
Alphabetical A-Z, index 0 = A ... 25 = Z. The weights JSON has a `classes` list. Note `class_manifest_landmarks.json` is a plain list of 26 letters (not an object with a `classes` key, unlike `class_manifest_realsign.json`).

## 6. Input and output
- Page (`index.html`): continuous webcam only (no image upload). `features(hands, flip)` takes MediaPipe `landmarks`; `predict(x)` takes a Float32Array of 126 numbers and returns 26 probabilities.
- Page behaviour: probabilities are averaged over the last 6 frames. A letter is added to the sentence after it has been the top guess for the hold time (default 1.5 s) with confidence at least 70% (both adjustable). Buttons: Space, Backspace, Clear, Speak (browser text-to-speech, en-IN if available), Add letter now. It also has an "Accuracy test" panel.
- Python (`predict_landmarks.py`): `predict_image_bytes(data)` takes the bytes of one JPEG/PNG and returns
  `{"success": true, "prediction": "A", "confidence": 0.93}` or `{"success": false, "error": "No hand detected. ..."}`.

## 7. How to run
**Browser demo** (no Python packages): put `index.html`, `signbridge_landmarks_weights.json` and `hand_landmarker.task` in one folder, open a terminal there and run `python -m http.server 8000`, then open `http://localhost:8000` in Chrome. Opening the file by double-click will not work. Internet is needed for the MediaPipe script.

**Python route**: `pip install -r requirements.txt`, put the weights JSON and `hand_landmarker.task` next to `predict_landmarks.py` (or set `SIGNBRIDGE_WEIGHTS` / `SIGNBRIDGE_HAND_TASK`), then `python predict_landmarks.py path/to/image.jpg`.

## 8. What was checked
- Plain-numpy run of the exported weights JSON on the test landmarks: accuracy 0.9502, same as the Keras model.
- `predict_landmarks.features()` gave identical output to the Colab `features()` on 150 random dummy hands, and the numpy forward pass matched a reference. The MediaPipe imports in the script exist in mediapipe 0.10.33. **Not yet checked:** the script on a real image against the real weights (the live page was used for real-image testing instead).

## 9. Sample input and expected prediction - not yet recorded
To create one: run `python predict_landmarks.py` on a picture from `Testing/A` of the dataset and note the file name, the expected letter and the output.

## 10. Known issues
- MediaPipe finds no hand in some pictures (about 8-10% of dataset pictures were dropped in training and testing). Misses were most common for B, V, D, O, Z, C, U, G; in a 52-picture check, misses were on I, J and P.
- Weakest letters in the test set: S (recall 0.641), W (0.628), I (0.707). Common mistakes: I as Y (51), S as Q (45), W as H (30), W as M (22).
- Live testing was informal: five team members tested all 26 letters on the page in different rooms and backgrounds and reported very good results. No counts were recorded, so no live accuracy number is claimed.
- Differences from the frozen MVP in the playbook (Member 4 to decide): the page uses continuous webcam instead of one still frame, predicts in the browser instead of calling `POST /api/predict`, and adds letters automatically after a hold instead of only on an Add Letter click.
