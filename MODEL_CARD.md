# MODEL CARD - AI SignBridge landmark classifier (ISL alphabet, static fingerspelling)

Status: final for submission. Anything described as "not computed" or "not recorded" was not measured.

## Intended use
Hackathon demo that recognises static Indian Sign Language alphabet handshapes from a webcam. Not a translator: no words, sentences or grammar. It supports only the 26 letters in the dataset, and only as well as the numbers below show.

## Dataset
- RealSign Indian Sign Language Dataset, https://github.com/RealSign62/RealSign-Indian-Sign-Language-Dataset
- Licence: CC0 1.0 Universal. Citation file lists Aaptha Boggaram, Ankith Boggaram, Ashwin Srinivasa Ramanujan, Aryan Sharma, Bharathi R.
- README: 26 classes (A-Z), four signers with different lighting and skin tones. Folders Training (700 pictures per letter), Validation (100), Testing (200), plus a Letters folder of 26 pictures for display (not used).
- Splits: the authors' folders, used as given.
- MediaPipe found a hand in: train 16,699 of 18,200 pictures, validation 2,336 of 2,600, test 4,780 of 5,200. Pictures without a detected hand were dropped.
- Which signer is in which split is not stated in the dataset.

## Classes
A B C D E F G H I J K L M N O P Q R S T U V W X Y Z (index 0-25, alphabetical).

## Input and preprocessing
126 numbers from MediaPipe hand landmarks. Full recipe in HANDOFF.md section 3 (hand sorting, bounding-box centring, scaling, zero padding). Pictures are not mirrored.

## Model
Fully connected network 126 -> 256 (ReLU, dropout 0.3) -> 128 (ReLU, dropout 0.3) -> 26 (softmax). Adam, sparse categorical cross-entropy, batch 64, up to 80 epochs, early stopping on validation accuracy (patience 8, best weights kept), random seed 42. Runtime: Google Colab with TensorFlow/Keras (version printed by the earlier image-model session: TensorFlow 2.21.0, Keras 3.13.2; the landmark training cell did not print its own). Browser inference: plain JavaScript, MediaPipe tasks-vision 0.10.14.

## Evaluation (held-out Testing folder)
- Test accuracy 0.9502 on 4,780 pictures. Running the exported JSON weights in plain numpy gave the same 0.9502.
- Weakest letters (recall): S 0.641, W 0.628, I 0.707. Most common mistakes (true as predicted): I as Y 51, S as Q 45, W as H 30, W as M 22.
- Caveat: this pipeline did not remove duplicate pictures before training. An earlier check on the same dataset found 890 duplicate pictures and 1 picture filed under two letters, and many of the removed duplicates were test pictures that also appeared in training. So 0.9502 may be optimistic. A corrected figure (test pictures whose landmarks also appear in training or validation removed) has not been computed yet.
- Live testing was informal: the five team members tested all 26 letters on the live page, in different rooms and backgrounds, and reported very good results. No per-letter counts or percentages were recorded, so no live accuracy number is claimed here.
- An earlier image-based model (MobileNetV2, `signbridge_realsign.keras`) scored 0.8921 on 4,561 de-duplicated test pictures and about 50% in an informal live test; it is not used by the demo page.

## Limitations
- Only 4 signers, with the lighting and backgrounds of this dataset. Other hands, cameras and rooms may do worse.
- Needs a hand MediaPipe can find. Some pictures and letters were missed often (see HANDOFF.md).
- Letters S, W and I are often confused with others.
- Static handshapes only. Letters that involve movement in ISL are not captured by a single frame.
- The class list is the dataset's 26 letters. The sign shapes have not yet been checked against a trusted ISL reference chart.
