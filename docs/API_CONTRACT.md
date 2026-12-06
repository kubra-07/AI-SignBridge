# AI SignBridge — API Contract

## 1. Purpose

This document defines the communication contract between the AI SignBridge frontend and backend.

All team members must follow this contract. Any proposed change must be discussed with the team and documented before implementation.

## 2. Base URL

The frontend must keep the backend URL in one configuration constant named `API_BASE_URL`.

The actual URL will be confirmed when the backend is running.

## 3. Health Endpoint

### Request

- Method: GET
- Endpoint: `/api/health`

### Purpose

Reports whether the API is running and whether the model is ready.

## 4. Prediction Endpoint

### Request

- Method: POST
- Endpoint: `/api/predict`
- Content-Type: `multipart/form-data`
- Required form field: `image`

The frontend must send the uploaded or captured image using the field name `image`.

### Success Response

```json
{
  "success": true,
  "prediction": "<exact class label>",
  "confidence": 0.0
}
```

### Error Response

```json
{
  "success": false,
  "error": "Human-readable message"
}
```

## 5. API Rules

1. The prediction must exactly match a label in Member 1's confirmed class manifest.
2. Confidence must be a JSON number between 0 and 1, never a percentage string.
3. The backend must validate missing, unsupported, corrupt, and oversized uploads.
4. The frontend must handle network errors, non-success HTTP responses, invalid JSON, and backend error messages.
5. Keep `API_BASE_URL` in one frontend configuration constant.
6. Mock predictions are allowed only during early UI development. They must be clearly labelled and must never be presented as real model output.

## 6. Model Handoff Requirements

Member 1 must provide:

- Final model filename
- Runtime and library versions
- Input shape
- Colour order
- Resize method
- Scaling or normalisation method
- Class-index-to-label order

Member 2 must implement exactly the documented preprocessing. No guessing or independent changes are allowed.

If the model cannot load in the backend environment, stop and resolve the runtime or version mismatch. Do not randomly change frameworks or export formats.

## 7. Dictionary Handoff Requirements

- Every displayed dictionary card must correspond to a class in the confirmed class manifest.
- Each card must record its class label, verified image path, example word, and source/attribution.
- If a verified image is unavailable, omit the card or use a clearly labelled placeholder.
- Never substitute an unrelated sign.

## 8. Change Management

Any proposed API change must be discussed with the team first.

After approval:
1. Update this document.
2. Notify all team members.
3. Coordinate the required code changes.

This document is the shared source of truth for frontend-backend communication.
