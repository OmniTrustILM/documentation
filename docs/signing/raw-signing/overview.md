---
sidebar_position: 1
---

# Raw signing overview

Raw signing signs digests that the caller computes and returns the bare signature values. The platform builds no signature structure around them. The caller hashes what it signs, and it puts each returned signature into its own format, such as an Authenticode signature, a CMS structure or a JWS. The platform signs with a key it manages and never sees the data behind a digest.

If you are new to signing in the platform, read [Concepts](/docs/signing/concepts) first, then return here to understand what raw signing changes.

---

## Raw signing and content signing

Both workflows sign with a key the platform manages, through the [ILM Native API](./native-signing-api.md). They differ in who builds the signature:

| | Raw signing | [Content signing](../content-signing/overview.md) |
|---|---|---|
| **The caller sends** | A digest for each item | A document, or its digest, for each item |
| **The caller receives** | The signature value | The signed document, in the format of a signature family |
| **Formatting connector** | None | Required. It builds the signature structure |
| **Signature family and level** | None | Fixed by the Signing Profile |
| **Timestamp** | Added by the caller, in its own format | Embedded by the platform at the `TIMESTAMPED` level |
| **Signing request attributes** | None | The ones the Signing Profile allows |
| **Key algorithms** | RSA and ECDSA | The ones the signature family accepts |
| **ILM Native API operation** | `POST …/raw/sign` (`signRaw`) | `POST …/documents/sign` (`signDocument`) |

Use raw signing when a tool builds the signature format itself and needs only a signature value over the digest it computed. Code-signing tools such as Microsoft SignTool work this way, and so do CMS and JWS libraries. Use content signing when the platform should build the signature and embed it in a document format that a formatting connector serves.

---

## What the caller is responsible for

The platform signs any digest of the right length that the Signing Profile admits. It cannot see what the digest stands for, so the caller is responsible for:

- computing each digest with the digest algorithm the Signing Profile's signature algorithm uses;
- building the signature structure, and embedding the signing certificate in it where the format requires;
- adding a timestamp where the format needs one.

The platform verifies every signature against its digest with the signing certificate's public key before it returns any of them. A signature the caller receives therefore verifies against the digest it sent.

Because a raw-signing profile signs whatever digest it receives, its key signs for no other workflow. See [A key serves raw signing only](./configuration.md#a-key-serves-raw-signing-only).

---

## Components

```plantuml
@startuml
skinparam ArrowColor #1573B5
skinparam ComponentBorderColor #1573B5
skinparam defaultFontName sans-serif
skinparam componentStyle rectangle

actor "Client" as Client #F7F7F7
component "Core" as Core #E1F5E0
component "Cryptography\nProvider" as Token #E1F5E0

Client -[#1573B5]-> Core : Sign digests
Core -[#1573B5]-> Token : Sign
@enduml
```

**Core** receives the digests through the [ILM Native API](./native-signing-api.md), checks the request against the Signing Profile, signs and verifies the signatures.

**The Cryptography Provider** holds the key of the Signing Profile's certificate. Its token must be a v2 token whose connector declares data digest signing. Core signs every digest of a request in one call to the Cryptography Provider.

No formatting connector takes part in raw signing.

---

## How a request is signed

```plantuml
@startuml
skinparam defaultFontName sans-serif
participant Client
participant Core
participant "Cryptography\nProvider" as Token

Client -> Core : Sign digests
Core -> Core : Check the request\nagainst the Signing Profile
Core -> Token : Sign all digests
Core -> Core : Verify each signature\nagainst its digest
Core -> Core : Write signing records
Core --> Client : Signatures, signature algorithm\nand certificate chain
@enduml
```

A request succeeds or fails as a whole. Core checks every digest before the key signs, and writes the signing records only after every signature has verified. A refused request therefore leaves no signing record. [ILM Native API](./native-signing-api.md#batches) describes the exceptions.

---

## Where to go next

- [Configuration](./configuration.md) — set up a raw-signing Signing Profile
- [ILM Native API](./native-signing-api.md) — sign digests from a server-side integration, with a code-signing example
- [Signing records](../signing-records.md) — what each signed digest leaves behind
