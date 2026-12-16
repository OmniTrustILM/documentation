---
sidebar_position: 7
---

# KEY_TYPE_NOT_LISTABLE

| Property    | Value |
|-------------|-------|
| HTTP status | `422 Unprocessable Entity` |
| Retryable   | No |
| Error code  | `KEY_TYPE_NOT_LISTABLE` |

## Summary

The connector cannot list keys of the requested type on the token.

## When it occurs

- A [Cryptography Provider v2](/docs/certificate-key/connectors/provider-interfaces/cryptography-provider-v2#key-listing) connector answers it to a key listing or a key resolution for a key type it does not list.

## What the platform does

The platform refuses the listing or the onboarding and names this code. No key is added to the inventory.

The platform lists only key pairs. This answer therefore means that the connector does not list key pairs on this token.

## How to fix

- Create the keys through the platform instead, or onboard them through a connector that lists key pairs.

**For connector developers:** refuse every key type you do not list with this code, on both operations. A connector whose tokens cannot list keys at all declares `unlistableToken` instead.

## Example

```json
{
  "type": "https://docs.otilm.com/problems/connector/cryptography/KEY_TYPE_NOT_LISTABLE",
  "title": "Key type cannot be listed on this token",
  "status": 422,
  "detail": "This connector lists key pairs only.",
  "instance": "/v2/cryptographyProvider/keys/list",
  "errorCode": "KEY_TYPE_NOT_LISTABLE",
  "correlationId": "2c4e6a8b0d1f3a5c7e9b1d3f5a7c9e0b",
  "timestamp": "2026-12-12T10:15:30Z",
  "retryable": false
}
```
