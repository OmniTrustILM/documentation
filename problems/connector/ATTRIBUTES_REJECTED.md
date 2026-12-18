---
sidebar_position: 9
---

# ATTRIBUTES_REJECTED

| Property    | Value |
|-------------|-------|
| HTTP status | `422 Unprocessable Entity` |
| Retryable   | No |
| Error code  | `ATTRIBUTES_REJECTED` |

## Summary

The connector refuses the signing attributes: a signing request attribute is undeclared or invalid, or the values merged from the Signing Profile and the request are incomplete or contradictory.

## When it occurs

A content-signing formatting connector answers this code when:

- a request carries a signing request attribute the connector does not declare, carries one attribute twice, or carries a value of the wrong type;
- the merged values cannot be used together, such as a visible signature with neither text nor an image, or a placement that mixes two placement modes;
- the connector cannot draw what the values ask for, such as text with a character the Signing Profile's font has no glyph for.

## What the platform does

The platform refuses the signing request as an error in the request, naming the document it refused. The request returns no signing output and writes no signing record. The platform log records the connector's `detail`.

## How to fix

- Correct the attributes the refusal names, in the request or on the Signing Profile.

**For connector developers:** name every refused attribute in one answer, so that a caller can correct them all at once.

## Example

```json
{
  "type": "https://docs.otilm.com/problems/connector/ATTRIBUTES_REJECTED",
  "title": "Signing request attribute is undeclared or invalid, or the merged values are incomplete or contradictory",
  "status": 422,
  "detail": "visibleSignature is true, but neither visibleSignatureText nor visibleSignatureImage is set.",
  "instance": "/v2/signatureProvider/contentSigning/computeDtbs",
  "errorCode": "ATTRIBUTES_REJECTED",
  "correlationId": "9d1f3a5c7e9b1d3f5a7c9e1b3d5f7a9c",
  "timestamp": "2026-12-14T09:19:53Z",
  "retryable": false
}
```
