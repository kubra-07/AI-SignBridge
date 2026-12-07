# AI SignBridge — Integration Test Plan

## 1. Purpose

This document tracks integration and quality assurance testing.

Tests must be performed only when the relevant component is available.

## 2. Backend Tests

| Test | Expected Result | Status |
|---|---|---|
| GET /api/health | API responds successfully | Pending |
| POST /api/predict with valid image | Valid prediction response | Pending |
| Missing image | Clear error response | Pending |
| Unsupported file | Clear error response | Pending |
| Corrupt image | Clear error response | Pending |
| Image larger than 5 MB | Clear error response | Pending |

## 3. Model Tests

| Test | Expected Result | Status |
|---|---|---|
| Model loads | No loading error | Pending |
| Input preprocessing | Matches model specifications | Pending |
| Class mapping | Correct class label | Pending |
| Confidence | Numeric value between 0 and 1 | Pending |

## 4. Frontend Tests

| Test | Expected Result | Status |
|---|---|---|
| Camera permission | Clear permission handling | Pending |
| Image capture | Image captured successfully | Pending |
| Image upload | Image sent to backend | Pending |
| Prediction display | Label and confidence displayed | Pending |
| Network failure | Helpful error displayed | Pending |

## 5. Dictionary Tests

| Test | Expected Result | Status |
|---|---|---|
| Dictionary opens | Dictionary loads | Pending |
| Class labels | Match confirmed class manifest | Pending |
| Sign images | Correct verified images displayed | Pending |
| Image attribution | Sources recorded | Pending |

## 6. End-to-End Tests

| Test | Expected Result | Status |
|---|---|---|
| Capture image to prediction | Complete workflow succeeds | Pending |
| Upload image to prediction | Complete workflow succeeds | Pending |
| Backend unavailable | Frontend handles failure | Pending |
| Dictionary navigation | Works correctly | Pending |

## 7. Bug Tracking

| Bug ID | Description | Severity | Assigned To | Status |
|---|---|---|---|---|
| None yet | No bugs recorded | - | - | - |

## 8. Release Checklist

- [ ] Model loads successfully
- [ ] Backend endpoints tested
- [ ] Frontend-backend integration tested
- [ ] Dictionary verified
- [ ] Error handling tested
- [ ] End-to-end workflow tested
- [ ] README updated
- [ ] Team approves final build

Only mark tests as passed after actually performing them.
