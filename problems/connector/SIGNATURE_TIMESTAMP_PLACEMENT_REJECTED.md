---
sidebar_position: 13
---

# SIGNATURE_TIMESTAMP_PLACEMENT_REJECTED

| Property    | Value |
|-------------|-------|
| HTTP status | `422 Unprocessable Entity` |
| Retryable   | No |
| Error code  | `SIGNATURE_TIMESTAMP_PLACEMENT_REJECTED` |

## Summary

The signature cannot hold its timestamp at the placement the Signing Profile selects.

## When it occurs

- A content-signing formatting connector answers this code while raising a signature to the `TIMESTAMPED` level with the timestamp placed inside the signature. The signature cannot take the timestamp when a later revision of the document follows the signature, or when the room reserved inside the signature cannot hold the timestamp token.

## What the platform does

The signing request fails as an error of the Signing Profile's configuration. The request returns no signing output and writes no signing record. The platform log records the connector's `detail`.

## How to fix

- For a document with a later revision, select on the Signing Profile a placement of the signature timestamp that adds the timestamp to the document as a revision of its own, where the connector offers one.
- For a timestamp token too large for the room the connector reserves, use a timestamp source whose tokens fit.

## Example

```json
{
  "type": "https://docs.otilm.com/problems/connector/SIGNATURE_TIMESTAMP_PLACEMENT_REJECTED",
  "title": "Signature cannot hold its timestamp at the requested placement",
  "status": 422,
  "detail": "The document has a revision after the signature, so the signature cannot take its timestamp.",
  "instance": "/v2/signatureProvider/contentSigning/computeSignatureTimestampImprint",
  "errorCode": "SIGNATURE_TIMESTAMP_PLACEMENT_REJECTED",
  "correlationId": "5f7a9c1e3b5d7f9a1c3e5b7d9f1a3c5e",
  "timestamp": "2026-12-14T09:17:26Z",
  "retryable": false
}
```
