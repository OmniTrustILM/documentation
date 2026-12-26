---
sidebar_position: 2
---

# Concepts

Native signing is the platform's built-in digital signing capability — it has no dependency on an external signing product such as SignServer. It builds on the same infrastructure and configuration you already have in place.

The platform supports standard signing workflows and, for EU deployments, **qualified electronic signatures and timestamps** under eIDAS, the **ETSI AdES baseline profiles** and the **ETSI EN 319 42x** family. For a full breakdown of which standards apply and how each maps to a platform mechanism, see the standards and compliance page for the relevant workflow: [timestamping](./timestamping/standards-and-compliance.md) or [AdES document signing](./document-signing/standards-and-compliance.md).

:::tip
If you are already using the SignServer-based implementation, it continues to be supported throughout the transition. See [Digital Signing — SignServer](/docs/signserver/introduction).
:::

---

## Components

Native signing is built around a small set of collaborating components. You send your request to Core — Core takes care of the rest, coordinating with the connectors on your behalf.

```plantuml
@startuml
skinparam ArrowColor #1573B5
skinparam ComponentBorderColor #1573B5
skinparam CollectionsBorderColor #1573B5
skinparam NoteBackgroundColor #F7F7F7
skinparam defaultFontName sans-serif
skinparam componentStyle rectangle

actor "Client" as Client #F7F7F7
component "Core" as Core #E1F5E0
component "Signature Formatting\nProvider" as Formatter #E1F5E0
component "Cryptography Provider" as Token #E1F5E0
component "TSP Profile" as TSP #F7F7F7
component "Time Quality\nConfiguration" as TQC #F7F7F7

Client -[#1573B5]-> Core : signing request
Core -[#1573B5,dashed]-> Formatter : format signature\n(not raw signing)
Core -[#1573B5]-> Token : sign
Core -[#1573B5,dashed]-> TSP : timestamping
Core -[#1573B5,dashed]-> TQC : timestamping
@enduml
```

**Core** receives the signing request, validates it, and coordinates with the supporting connectors to produce the response. All orchestration happens here.

**Cryptography Provider** holds and operates the signing key. This is the same connector concept you already know from key management — nothing new here.

**Signature Formatting Provider** assembles the correct data structures before and after Core performs the cryptographic operation. The specific connector implementation depends on the workflow — see the workflow-specific section for details. Raw signing uses none: the client builds the signature structure itself.

:::note
Workflow-specific capabilities are documented separately. Timestamping, for example, includes clock-accuracy enforcement. See the [Timestamping overview](./timestamping/overview.md) for details.
:::

---

## Configuring signing

Signing is configured primarily through the [Signing Profile](./signing-profile.md). To configure it correctly, you need to understand two foundational concepts: **workflows** and **schemes**. A workflow defines *what* the platform signs; a scheme defines *how* it signs it. Together they determine which configuration options and connectors are required on the profile.

## Workflows

A **workflow** defines the type of signing operation the platform performs.

**Timestamping** — Issues RFC 3161 timestamp tokens. The input is a message imprint (hash) from the client; the output is a signed token that cryptographically binds that hash to a trusted point in time. See the [Timestamping overview](./timestamping/overview.md).

**Document signing** — Signs documents in the format of a signature family, such as PAdES for PDF documents. The input is the document; the output is the document signed at the level the Signing Profile fixes. See the [Document signing overview](./document-signing/overview.md).

**Code signing** — Signs software. The workflow becomes available once a connector declares a code-signing family.

**Custom signing** — Signs the data of one application domain, such as the security object of a passport chip. See the [Custom signing overview](./custom-signing/overview.md).

**Raw signing** — Signs digests the client computes. The input is a digest; the output is the bare signature value, which the client puts into its own signature format. See the [Raw signing overview](./raw-signing/overview.md).

---

## Schemes

A **scheme** defines how the signing key is held and used within a workflow.

**Managed · Static Key** — Core uses a long-lived [key](/docs/certificate-key/concept-design/core-components/key) for every signing operation on the profile. The key is managed centrally and never leaves the HSM or token.

---

## Signing Profile

A Signing Profile is the central configuration object for a signing operation. It binds the workflow, the scheme, and the supporting connectors and certificates into a single reusable unit. Each workflow may extend the Signing Profile with additional references specific to that operation type. See the [Signing Profile](./signing-profile.md) page for details.

---

## Available configuration

The platform currently supports the following workflow and scheme combinations:

| Workflow | Scheme |
|---|---|
| **Timestamping** | **Managed · Static Key** |
| **Document signing** | **Managed · Static Key** |
| **Code signing** | **Managed · Static Key** |
| **Custom signing** | **Managed · Static Key** |
| **Raw signing** | **Managed · Static Key** |
