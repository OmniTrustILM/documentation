---
sidebar_position: 26
---

# Signature Formatting Provider

The Signature Formatting Provider is a connector interface responsible for assembling the data structures involved in a signing operation — building the exact bytes that `Core` must sign, and reconstituting the finished signed object once the signature is available. It holds no keys and performs no cryptographic signing itself; that stays with `Core`.

## Overview

A connector implementing this interface is referenced by a [`Signing Profile`](../../../signing/signing-profile.md) as its **Signature Formatting Connector**. `Core` calls it around the cryptographic operation: to prepare what must be signed, and to assemble the signed result.

Each interface version has its own feature flag, which the connector lists on that version of its `signatureFormatting` interface. Both flags are enforced, so `Core` offers the connector only to Signing Profiles of a workflow it lists.

| Version | Workflow | Feature flag | Operations |
|---|---|---|---|
| v1 | [Timestamping](../../../signing/timestamping/overview.md) | `timestamping` | `formatDtbs` and `formatSigningResponse`, under `/v1/signatureProvider/formatting` |
| v2 | [Document](../../../signing/document-signing/overview.md), code and [custom](../../../signing/custom-signing/overview.md) signing | `contentSigning` | The declaration, the attribute listing and `validateFormattingProfile` under `/v2/signatureProvider/formatting`, and the signing operations under `/v2/signatureProvider/contentSigning` |

## Timestamping (v1)

`Core` calls a v1 Signature Formatting Provider at two points in a signing operation:

1. **`formatDtbs`** — given the values `Core` has gathered for the operation, build the data to be signed (DTBS) and return the byte sequence that must be signed.
2. **`formatSigningResponse`** — after `Core` has signed the DTBS with the profile's managed key, assemble the signature and the formatted structures into the finished signed object.

Each call is independent — the connector receives everything it needs as request input and returns the result of that single step, with nothing carried over from the other call.

An implementation may expose configurable attributes that control optional content in the formatted output. Attributes are set when configuring the connector on the `Signing Profile` and validated through the connector's [Attributes interface](../common-interfaces/attributes-interface.md); an unrecognized attribute name is rejected.

## Document, code and custom signing (v2)

### Declaration

The connector declares the signature families it serves, such as `pades`. Each family names its signature levels, starting at `SIGNED` with no gap, the [document transfer modes](../../../signing/document-signing/overview.md#document-transfer-modes) it accepts and the signature algorithms it supports.

A family also names the workflow type it belongs to: document, code or custom signing. When the family names none, `Core` derives the type from the family code: the code of an AdES format, such as `pades`, belongs to document signing, and any other code to custom signing. A code-signing family therefore has to name its type explicitly.

`Core` reads the declaration when the connector is connected or reconnected. A Signing Profile can select only a family of its own workflow type, at a level the connector declares.
A connector should not move a family to another workflow type, because the signing profiles that use the old family stop signing.

### Attributes

For each operation and family, the connector lists two kinds of attributes:

- **Signing profile attributes**, which only the operator sets, on the Signing Profile.
- **Signing request attributes**, which the operator sets on the Signing Profile and a signing request may override. Only `computeDtbs` lists them.

A signing request attribute may name its permission group in the optional `properties.group`. A Signing Profile allows a group as a whole by the group's name, or any signing request attribute on its own by the attribute's name. [Signing request attributes](../../../signing/document-signing/signing-request-attributes.md) describes how the platform checks and merges them.

### Profile validation

When an operator saves a document-, code- or custom-signing Signing Profile, `Core` calls `validateFormattingProfile` with the profile's attribute values and its allowed signing request attributes. The connector judges whether the values fit together and whether an allowed request can complete them. It answers an unusable profile with errors, which `Core` shows to the operator. It answers a usable one with the document transfer modes it allows. `Core` stores those modes with the profile version.

### Signing operations

```plantuml Document-, code- and custom-signing operations
@startuml
skinparam defaultFontName sans-serif
participant Core
participant "Signature\nFormatting\nConnector" as Connector
participant "Cryptography\nProvider" as Token
participant "Timestamping\nSigning Profile" as TSA

Core -> Connector : computeDtbs
Connector --> Core : Data to be signed,\nformatting context
Core -> Token : Sign
Token --> Core : Signature value
Core -> Connector : embedSignatureValue
Connector --> Core : Document signed at SIGNED
opt Level TIMESTAMPED
  Core -> Connector : computeSignatureTimestampImprint
  Connector --> Core : Message imprint
  Core -> TSA : Issue timestamp
  TSA --> Core : Timestamp token
  Core -> Connector : embedSignatureTimestamp
  Connector --> Core : Document signed at TIMESTAMPED
end
@enduml
```

1. **`computeDtbs`** builds the signature structure and returns the data to be signed, together with a formatting context.
2. **`embedSignatureValue`** replays that context with the signature value and returns the document signed at the `SIGNED` level.
3. **`computeSignatureTimestampImprint`** and **`embedSignatureTimestamp`** run only for a profile at the `TIMESTAMPED` level. The first returns the imprint the timestamp must cover, and the second embeds the timestamp token, which raises the signature to `TIMESTAMPED`.

The connector keeps no state between the calls. Every replica must produce bit-identical results from the same input. It takes the signing time from the request rather than from its own clock. A request that contradicts the formatting context it replays is refused with [`CONTEXT_MISMATCH`](/problems/connector/CONTEXT_MISMATCH). A family the connector does not declare is refused with [`PARAMETER_UNSUPPORTED`](/problems/connector/PARAMETER_UNSUPPORTED). The other refusals are listed in [Error handling](../error-handling.md#connector-types).

## Implementations

| Connector | Workflow | Output |
|---|---|---|
| [Timestamp Formatting Connector](../../../signing/timestamping/timestamp-formatting-connector.md) | Timestamping | RFC 3161 timestamp tokens |
| [PAdES Formatting Connector](../../../signing/document-signing/pades-formatting-connector/overview.md) | Document signing | PAdES signatures in PDF documents |

## Specification

A Signature Formatting Provider implements the [Common Interfaces](../common-interfaces/overview.md) in addition to the formatting operations above.

- [Signature Formatting Provider API](/api/connector-signature-formatting-provider) — v1, for timestamping
- [Signature Formatting Provider v2 API](/api/connector-signature-formatting-provider-v2) — v2, for document, code and custom signing
