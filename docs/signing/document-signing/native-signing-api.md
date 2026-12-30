---
sidebar_position: 4
---

# ILM Native API

The ILM Native API signs documents through a document-, code- or custom-signing [Signing Profile](./configuration.md) in one synchronous call. It is the platform's own API for server-side integrations, authorized like any other platform API. To sign digests and build the signature format yourself, see the [raw-signing ILM Native API](../raw-signing/native-signing-api.md). The [API reference](/api/core-native-signing) describes every field.

---

## ILM Native API or CSC

**Use the ILM Native API** when your own server signs documents under the platform's authorization, such as an application that signs the invoices it issues. The caller needs permission to sign with the Signing Profile and with its key, and permission to view the key's token and token profile. At the `TIMESTAMPED` level, the caller needs the same permissions on the key of the profile's timestamp source, because the platform signs the timestamp as the caller.

**Use the CSC API** when a signature is made on behalf of a person, who activates each signature with their own credentials. CSC carries that signature-activation evidence to the key. In this release, the [CSC component](/docs/signserver/csc-component/overview) of the SignServer-based implementation serves it. A document-, code- or custom-signing profile accepts only the ILM Native API.

---

## Activate the Native API on a Signing Profile

The ILM Native API signs with a Signing Profile only once an operator activates it on the profile as a protocol. Until then, every request to sign with the profile is refused. A new profile is therefore never reachable by accident. Activating and deactivating the protocol needs the permission to update the profile. See [Configuration](./configuration.md#the-ilm-native-api).

---

## Sign documents

`POST /api/v1/signing/signingProfiles/{signingProfileUuid}/documents/sign` signs every document of the request with the Signing Profile, at the level the profile fixes. The caller needs the permissions [ILM Native API or CSC](#ilm-native-api-or-csc) lists.

```json
{
  "transferMode": "inline",
  "items": [
    {
      "identifier": "invoice-2026-0001",
      "document": "JVBERi0xLjcKJ..."
    }
  ],
  "signingRequestAttributes": [
    {
      "version": "v3",
      "name": "reason",
      "contentType": "string",
      "content": [{"contentType": "string", "data": "Invoice approved"}]
    }
  ]
}
```

- **`transferMode`** is the [document transfer mode](./overview.md#document-transfer-modes) of every item. In `inline` mode an item carries the document, base64-encoded, in `document`. In `digestOnly` mode it carries the document's digest in `documentDigest`.
- **`items`** are the documents to sign. Each has an `identifier`, unique within the request, which its result repeats.
- **`signingRequestAttributes`** are the values this request sets for the signature. The Signing Profile must allow each of them. An attribute the request leaves out inherits the profile's value. See [Signing request attributes](./signing-request-attributes.md).

The response holds one result for each item, in the order of the request:

```json
{
  "results": [
    {
      "identifier": "invoice-2026-0001",
      "signingRecordUuid": "6b2c5d0e-8a4f-4f63-9d3e-1c7b2a9e4f10",
      "output": "JVBERi0xLjcKJ...",
      "mediaType": "application/pdf"
    }
  ]
}
```

- **`output`** is the signed document, base64-encoded, and **`mediaType`** names its format as the formatting connector reports it.
- **`signingRecordUuid`** identifies the [signing record](../signing-records.md) of the item. It is absent when the profile's record policy records nothing, or when a best-effort record could not be stored.

---

## Batches

One request signs several documents under one Signing Profile and one set of signing request attributes. Core signs them all in one call to the Cryptography Provider.

**A request succeeds or fails as a whole.** When one document is refused or fails, the whole request fails. A refusal of one document names its identifier. A failed request returns no signed document and writes no signing record of its own.

A failed request can still leave traces:

- The key may already have signed, before a later step failed.
- At the `TIMESTAMPED` level, the timestamps already issued stay in the timestamp source's own signing records when its record policy keeps them.
- The platform log records the failure with the serial numbers of those timestamps.

**A retry is a new signing.** It signs the documents again and issues new timestamps.

### Limits

**Items per request.** The platform setting **Max Items per Request** caps the items of one request. An administrator changes it in the [platform settings](/docs/certificate-key/settings/platform#signing-settings). A request over the limit is refused before any document is formatted or signed.

**Document size.** The deployment property `connector.api-client.max-in-memory-size` caps each response Core reads into memory from a connector it reaches directly over REST. A document whose signed form exceeds the limit is refused with a message that names the limit.

---

## Errors

| Status | Meaning |
|---|---|
| `403` | The caller lacks a permission the request needs. |
| `404` | The Signing Profile does not exist. |
| `422` | The request is refused: the profile is disabled, lacks the ILM Native API or does not sign content; a field, an item, a signing request attribute or a document is refused; or a limit is exceeded. |
| `500` | The Signing Profile's configuration cannot sign the request, or a signing record its record policy writes durably cannot be written. |
| `502` | A connector or the signer failed. |
| `503` | A connector or the time source is unavailable. The response says how many seconds to wait before a retry. |

The error code's [problem page](/docs/certificate-key/connectors/error-handling#connector-types) says what to change. The platform log records the connector's `detail`.

---

## Related pages

- [Configuration](./configuration.md) — set up the Signing Profile the ILM Native API signs with
- [Signing request attributes](./signing-request-attributes.md) — what a request may set
- [Signing records](../signing-records.md) — what a signature leaves behind
- [ILM Native API reference](/api/core-native-signing) — the request and response schemas
