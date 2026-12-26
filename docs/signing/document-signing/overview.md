---
sidebar_position: 1
---

# Document signing overview

Document signing signs a document and returns it signed in the format of a signature family. A PDF signed in the PAdES family, for example, carries its signature inside the PDF. The platform signs with a key it manages, and a formatting connector builds the signature structure around the signature value.

If you are new to signing in the platform, read [Concepts](/docs/signing/concepts) first, then return here to understand what document signing adds on top.

---

## Families and levels

A **signature family** is a signature format, such as PAdES. The formatting connector declares the families it serves and the signature levels each family reaches.

A **signature level** says what a signature contains. Each level contains the one before it:

| Level | What the signature contains |
|---|---|
| `SIGNED` | The signature over the document |
| `TIMESTAMPED` | The signature and a timestamp proving that the signature existed at that time |

A document-signing [Signing Profile](../signing-profile.md) fixes one family and one level. Every signature it produces reaches that level. A signing request carries no level. A caller that needs another level uses another Signing Profile.

## Document transfer modes

A **document transfer mode** says how a signing request carries a document. In `inline` mode the request carries the document itself. In `digestOnly` mode it carries only the document's digest, so the document never leaves the caller. A family declares the modes it accepts, and the connector can narrow them for each Signing Profile when the profile is saved. A family that embeds the signature in the document, such as PAdES, accepts `inline` only.

## Timestamp source

A Signing Profile at the `TIMESTAMPED` level names a **timestamp source**: a Signing Profile of the Timestamping workflow. The platform issues the signature's timestamp from it in-process, without an RFC 3161 request. The source's record policy decides whether the timestamp also lands in the source's own [signing records](../signing-records.md). The source needs no TSP Profile. It must be enabled, use the Managed · Static Key scheme and have a default TSA policy OID.

[Configuration](./configuration.md#timestamp-source) describes what naming a source holds in place.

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
component "Formatting\nconnector" as Formatter #E1F5E0
component "Cryptography\nProvider" as Token #E1F5E0
component "Timestamp\nsource" as TSA #F7F7F7

Client -[#1573B5]-> Core : Sign documents
Core -[#1573B5]-> Formatter : Format signature
Core -[#1573B5]-> Token : Sign
Core -[#1573B5,dashed]-> TSA : Issue timestamp\n(TIMESTAMPED only)
@enduml
```

**Core** receives the documents through the [ILM Native API](./native-signing-api.md), checks the request against the Signing Profile and runs the signing.

**The formatting connector** implements the [Signature Formatting Provider v2](/docs/certificate-key/connectors/provider-interfaces/signature-formatting-provider#document-code-and-custom-signing-v2). It builds the signature structure, embeds the signature value and, at the `TIMESTAMPED` level, embeds the timestamp. The [PAdES Formatting Connector](./pades-formatting-connector/overview.md), for example, serves the PAdES family.

**The Cryptography Provider** holds the key of the Signing Profile's certificate. Core signs every document of a request in one call to the Cryptography Provider.

---

## How a request is signed

```plantuml
@startuml
skinparam defaultFontName sans-serif
participant Client
participant Core
participant "Formatting\nconnector" as Connector
participant "Cryptography\nProvider" as Token
participant "Timestamp\nsource" as TSA

Client -> Core : Sign documents
Core -> Core : Check the request\nagainst the Signing Profile
loop Each document
  Core -> Connector : Compute data to be signed
end
Core -> Token : Sign all documents
loop Each document
  Core -> Connector : Embed signature value
  opt Level TIMESTAMPED
    Core -> Connector : Compute timestamp imprint
    Core -> TSA : Issue timestamp
    Core -> Connector : Embed timestamp
  end
end
Core -> Core : Write signing records
Core --> Client : Signed documents
@enduml
```

A request succeeds or fails as a whole. Core writes the signing records only after every document is signed. A failed request therefore leaves no signing record of its own. [ILM Native API](./native-signing-api.md#batches) describes what a failed request leaves behind.

---

## Where to go next

- [Configuration](./configuration.md) — set up a document-signing Signing Profile
- [Signing request attributes](./signing-request-attributes.md) — let a request vary the signature within limits the operator sets
- [ILM Native API](./native-signing-api.md) — sign documents from a server-side integration
- [AdES standards and compliance](./standards-and-compliance.md) — the standards the AdES families implement
- [Custom signing](../custom-signing/overview.md) — sign the data of one application domain
- [Raw signing](../raw-signing/overview.md) — sign digests and build the signature format in your own tool, such as a code-signing tool
