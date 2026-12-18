---
sidebar_position: 12
---

# SIGNATURE_PLACEMENT_REJECTED

| Property    | Value |
|-------------|-------|
| HTTP status | `422 Unprocessable Entity` |
| Retryable   | No |
| Error code  | `SIGNATURE_PLACEMENT_REJECTED` |

## Summary

The document cannot hold the visible signature at the place the merged signing attributes select.

## When it occurs

- A content-signing formatting connector answers this code while computing the data to be signed, when the visible signature cannot be drawn where the attributes place it:
  - the named signature field is missing from the document, or is already signed;
  - the page the placement names is missing from the document;
  - the signature overlaps an annotation the page already carries;
  - the signature reaches past the part of its page a viewer displays.

## What the platform does

The platform refuses the signing request as an error in the request, naming the document it refused. The request returns no signing output and writes no signing record. The platform log records the connector's `detail`.

## How to fix

- Place the signature elsewhere: on a page the document has, inside the displayed part of the page, and clear of the page's annotations.
- Test a signature field's position on a sample document before naming the field in a Signing Profile or a request. The connector stamps a named field where the document places it. The field's own page and rectangle therefore decide whether the signature fits.

**For connector developers:** answer this code when the document itself rules out the placement, and [ATTRIBUTES_REJECTED](./ATTRIBUTES_REJECTED.md) when the placement attributes are incomplete or contradictory.

## Example

```json
{
  "type": "https://docs.otilm.com/problems/connector/SIGNATURE_PLACEMENT_REJECTED",
  "title": "Document cannot hold the visible signature at the requested place",
  "status": 422,
  "detail": "placementPage names a page the document lacks.",
  "instance": "/v2/signatureProvider/contentSigning/computeDtbs",
  "errorCode": "SIGNATURE_PLACEMENT_REJECTED",
  "correlationId": "7c9e1b3d5f7a9c1e3b5d7f9a1c3e5b7d",
  "timestamp": "2026-12-14T09:12:41Z",
  "retryable": false
}
```
