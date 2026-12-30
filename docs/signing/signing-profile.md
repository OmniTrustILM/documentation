---
sidebar_position: 3
---

# Signing Profile

A Signing Profile is the central configuration object for a signing operation in the platform. It declares **what** is being signed (the workflow) and **how** the signing key is used (the scheme). It also binds the workflow's own references, such as the `TSP Profile` that accepts inbound timestamp requests or the timestamp source of a document-signing profile, and the signing records to retain.

---

## Relationships

The diagram below shows what a Signing Profile references and why.

```plantuml
@startuml

skinparam ArrowColor #1573B5
skinparam RectangleBorderColor #1573B5
skinparam RectangleBackgroundColor #E1F5E0
skinparam NoteBackgroundColor #F7F7F7
skinparam defaultFontName sans-serif
skinparam componentStyle rectangle
hide empty members

rectangle "Signing Profile" #1573B5
rectangle "TSP Profile" #E8E8E8
rectangle "Time Quality Configuration" #E8E8E8
rectangle "Timestamp source" #E8E8E8
rectangle "Signature Formatting Connector"
rectangle "Certificate"
rectangle "Token"

"Signing Profile" -[dashed]-> "TSP Profile" : exposes signing profile\nto RFC 3161 compatible clients\n(timestamping only)
"Signing Profile" -[dashed]-> "Time Quality Configuration" : defines required clock accuracy\n(timestamping only)
"Signing Profile" -[dashed]-> "Timestamp source" : issues the signature timestamp\n(document, code and custom signing\nat TIMESTAMPED only)
"Signing Profile" -[dashed]-> "Signature Formatting Connector" : formats the signature\n(not raw signing)
"Signing Profile" --> "Certificate" : signing certificate
"Certificate" --> "Token" : signing key held in

@enduml
```

---

## Configuration

A Signing Profile is configured across several tabs. The tabs shown depend on the selected workflow.

### General

| Field | Required | Description                                                                                                                                                                    |
|---|---|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Name** | Yes | Unique identifier for the profile. Appears in the profile list and is used as part of the signing URL.                                                                         |
| **Description** | No | Free-text description of the profile.                                                                                                                                          |
| **Signing Workflow Type** | Yes | The type of signing operation this profile performs: Timestamping, Document Signing, Code Signing, Custom Signing or Raw Signing. Code Signing is available once a connector declares a family of it. The selected workflow determines which additional tabs are shown. |

### Signing Scheme

| Field | Required | Description |
|---|---|---|
| **Signing Scheme** | Yes | The scheme that determines how the signing key is held and used. [Concepts](./concepts.md#available-configuration) lists the schemes each workflow supports. |
| **Managed Signing Scheme Type** | Yes | The type of managed signing scheme. Currently only Static Key is available — the same long-lived key is reused for every signing operation. |
| **Certificate** | Yes | The certificate linked to the key used to produce the signature. The list is filtered based on the current profile settings — only certificates that conform to the selected workflow are shown. For Timestamping, per RFC 3161, the extended key usage must contain only `id-kp-timeStamping` and the extension must be marked critical. For Document, Code and Custom Signing, see [Signing scheme and certificate](./document-signing/configuration.md#signing-scheme-and-certificate). For Raw Signing, see [Signing scheme and certificate](./raw-signing/configuration.md#signing-scheme-and-certificate). A key that signs for a raw-signing profile serves no other workflow; see [A key serves raw signing only](./raw-signing/configuration.md#a-key-serves-raw-signing-only). |

#### Signing Operation Attributes

Configures how the key of the selected certificate signs. The fields depend on the key's algorithm:

- **RSA**: a signature scheme (PKCS#1 v1.5 or PSS) and a digest algorithm.
- **ECDSA**: a digest algorithm.
- **Post-quantum**, such as ML-DSA or SLH-DSA: none. The key's parameter set is its signature algorithm.

The same fields appear whichever cryptography provider holds the key. When the provider reports the algorithms a key supports, the fields offer only those.

---

### Workflow Properties

The workflow properties tab contains options specific to the selected workflow. Refer to the documentation for your workflow:

- **Timestamping** — see [Timestamping Configuration](./timestamping/configuration.md)
- **Document Signing**, **Code Signing** and **Custom Signing** — see [Document signing configuration](./document-signing/configuration.md)

A raw-signing profile has no workflow properties tab. Its **Require Non-Repudiation** and **Required Extended Key Usages** settings are on the **Signing Scheme** tab; see [Raw signing configuration](./raw-signing/configuration.md).

### Record Policy

Configures whether signing records are created for this profile and what content is captured. Recording can be disabled entirely, or enabled with fine-grained control over which data payloads are stored. For details on the available settings — including content selection, retention period, and persistence mode — see [Signing Records](./signing-records.md).

### Custom Attributes

Displays [custom attributes](../certificate-key/settings/custom-attributes.md) that have been defined for the **Signing Profile** object. Custom attributes can be defined for different object types — only those scoped to Signing Profile appear here. Once defined, they appear on this tab and you can set values for them.

---

## Versioning

A Signing Profile is versioned. Each update is evaluated against three conditions — if any is met, a new version is created; otherwise the current version is updated in place:

1. [Signing records](./signing-records.md) already exist against the current version,
2. The recording policy for signing records has changed, or
3. The workflow or the signing key has changed.

The active version is always the most recent one.

---

## Deletion

A Signing Profile cannot be deleted while it is referenced by other objects or has signing records linked to it. To delete a Signing Profile you must first:

1. Remove all [signing records](./signing-records.md) linked to the profile.
2. Unlink the profile from all objects that reference it — for example, remove it as the default Signing Profile from any [TSP Profile](./timestamping/tsp-profile.md) that references it, or release it as the [timestamp source](./document-signing/configuration.md#timestamp-source) of every profile that names it.

Once all references and records are cleared, the profile can be deleted.

Deleting a profile deletes all its versions, so its key is no longer bound to its workflow. Do not reuse that key for a profile of another workflow; see [A key serves raw signing only](./raw-signing/configuration.md#a-key-serves-raw-signing-only).

---

## Related pages

- [Core API - Signing Profile](/api/core-signing-profile) — OpenAPI specification for managing `Signing Profiles`
- [TSP Profile](./timestamping/tsp-profile.md) — authentication methods and the default Signing Profile
- [Time Quality Configuration](./timestamping/time-quality-configuration.md) — time-source evaluation parameters
- [Signing records](./signing-records.md) — record structure and retention
- [Timestamping request flow](./timestamping/timestamping-flow.md) — how a profile is resolved and used per request
- [Limitations](./timestamping/limitations.md) — dependent-resource deletion behavior
- [Document signing configuration](./document-signing/configuration.md) — the workflow properties of document, code and custom signing
- [Raw signing configuration](./raw-signing/configuration.md) — the key, certificate and key binding of a raw-signing profile
