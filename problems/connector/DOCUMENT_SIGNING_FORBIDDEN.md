---
sidebar_position: 14
---

# DOCUMENT_SIGNING_FORBIDDEN

| Property    | Value |
|-------------|-------|
| HTTP status | `422 Unprocessable Entity` |
| Retryable   | No |
| Error code  | `DOCUMENT_SIGNING_FORBIDDEN` |

## Summary

The document forbids the signature or the signature timestamp the request asks for.

## When it occurs

A content-signing formatting connector answers this code when:

- the document's permissions do not admit a new signature;
- the request asks for a certification signature on a document that already carries a signature, because only the first signature of a document may certify the document;
- the document's permissions do not admit the timestamp of a `TIMESTAMPED` signature.

## What the platform does

The platform refuses the signing request as an error in the request, naming the document it refused. The request returns no signing output and writes no signing record. The platform log records the connector's `detail`.

## How to fix

- Sign a document whose permissions admit a new signature.
- To sign a document that already carries a signature, sign it as an approval rather than a certification.

## Example

```json
{
  "type": "https://docs.otilm.com/problems/connector/DOCUMENT_SIGNING_FORBIDDEN",
  "title": "Document forbids the requested signature",
  "status": 422,
  "detail": "Only the first signature in a PDF may certify it, and this document already carries one.",
  "instance": "/v2/signatureProvider/contentSigning/computeDtbs",
  "errorCode": "DOCUMENT_SIGNING_FORBIDDEN",
  "correlationId": "1b3d5f7a9c1e3b5d7f9a1c3e5b7d9f1a",
  "timestamp": "2026-12-14T09:15:02Z",
  "retryable": false
}
```
