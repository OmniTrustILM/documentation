---
sidebar_position: 11
---

# CONTEXT_MISMATCH

| Property    | Value |
|-------------|-------|
| HTTP status | `422 Unprocessable Entity` |
| Retryable   | No |
| Error code  | `CONTEXT_MISMATCH` |

## Summary

The request contradicts the formatting context it replays from an earlier step of the same signing operation, such as a signature algorithm that differs from the one the context committed to. The request is well formed: what changed is the platform's own state between the two steps.

## When it occurs

A content-signing formatting connector answers this code when:

- the request to embed a signature value names a different signature algorithm than the formatting context returned when the data to be signed was computed;
- a visible signature, drawn again from the replayed context, no longer produces the bytes that were signed;
- the timestamp token to embed covers an imprint other than the one `computeSignatureTimestampImprint` returned.

## What the platform does

The signing request fails as a fault between the platform and the connector, and the caller receives a gateway error. The request returns no signing output and writes no signing record. The platform log records the connector's `detail`.

## How to fix

- Sign the document again. If the error repeats, report it together with the platform log entry for the failed step.
- Run one image version of the connector across all its replicas, because both steps draw the visible signature. A rolling upgrade can send the two steps of one request to different versions.

**For connector developers:** answer this code, not [VALIDATION_FAILED](../common/VALIDATION_FAILED.md), when a well-formed request contradicts the context it replays.

## Example

```json
{
  "type": "https://docs.otilm.com/problems/connector/CONTEXT_MISMATCH",
  "title": "Request contradicts the context it replays",
  "status": 422,
  "detail": "The signature algorithm differs from the one the formatting context committed to.",
  "instance": "/v2/signatureProvider/contentSigning/embedSignatureValue",
  "errorCode": "CONTEXT_MISMATCH",
  "correlationId": "3c5e7a9d1f3b5d7f9a1c3e5b7d9f1a3c",
  "timestamp": "2026-10-14T09:11:57Z",
  "retryable": false
}
```
