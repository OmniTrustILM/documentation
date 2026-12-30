---
sidebar_position: 5
---

# AdES standards and compliance

This page covers the signature families that produce Advanced Electronic Signatures (AdES) as the European Union defines them, such as PAdES, which the [PAdES Formatting Connector](./pades-formatting-connector/overview.md) serves. A family of another kind follows its own standards, which its connector's documentation lists. [Available connectors](/docs/certificate-key/connectors/available-connectors) lists the formatting connectors.

The page lists the standards that the AdES families implement. It maps each requirement to the platform mechanism that meets it and to the page that documents the mechanism.

The references below are cited by their latest published editions and by topic. The page describes what the platform implements. Formal conformance is the outcome of a conformity assessment by an accredited body.

---

## Regulatory context: advanced and qualified signatures

In the EU, **Regulation (EU) No 910/2014 (eIDAS)** defines electronic signatures, which a natural person makes, and electronic seals, which a legal person makes. It sets two assurance levels above the basic one:

- An **advanced** signature or seal is uniquely linked to its signatory and capable of identifying the signatory. It is created with data under the signatory's sole control, and it is linked to the signed data so that any later change is detectable.
- A **qualified** signature or seal is an advanced one created on a qualified signature or seal creation device and based on a qualified certificate. A qualified electronic signature has the legal effect of a handwritten signature.

An AdES family produces the formats that the ETSI baseline profiles define. Whether a signature is also qualified depends on the certificate and on the device that holds the key, which the operator chooses on the Signing Profile.

---

## Signature levels

Each AdES family follows its ETSI baseline profile. The platform's [signature levels](./overview.md#families-and-levels) correspond to the baseline levels:

| Platform level | Baseline level | What the signature carries |
|---|---|---|
| `SIGNED` | B-B | The signature, its signed attributes and a reference to the signing certificate |
| `TIMESTAMPED` | B-T | The B-B signature and a timestamp over the signature value, which proves that the signature existed at that time |

The highest level an AdES family reaches is B-T.

---

## Normative references

| Reference | Title | What it governs in the platform |
|---|---|---|
| Regulation (EU) No 910/2014 (eIDAS) | Electronic identification and trust services | Advanced and qualified signatures and seals; their legal effect |
| ETSI EN 319 102-1 | Procedures for creation and validation of AdES digital signatures | Signature creation and the classes of signature levels |
| ETSI EN 319 142-1 | PAdES digital signatures: building blocks and PAdES baseline signatures | The PAdES family and its B-B and B-T levels |
| ETSI TS 119 312 | Cryptographic Suites | Digest and signature algorithms |
| ETSI EN 319 412 (parts 1–5) | Certificate Profiles | The signing certificate and its qualified statements |
| ETSI EN 319 401 | General Policy Requirements for Trust Service Providers | Records of operation and the evidence they keep |
| IETF RFC 5652 | Cryptographic Message Syntax (CMS) | The signature structure of CMS-based families, such as PAdES |
| IETF RFC 3161 | Internet X.509 PKI Time-Stamp Protocol (TSP) | The timestamp token of the B-T level |
| IETF RFC 5280 | Internet X.509 PKI Certificate and CRL Profile | Key usage and extended key usage of the signing certificate |
| IETF RFC 9336 | X.509 Certificate General-Purpose Extended Key Usage (EKU) for Document Signing | The document-signing purpose a profile can require |

RFCs are available at `https://www.rfc-editor.org/`. ETSI deliverables are available from the ETSI standards portal, and eIDAS is published in the Official Journal of the European Union.

---

## Requirement → implementation map

| Requirement | Standard | Platform mechanism | Documented on |
|---|---|---|---|
| The signature is linked to the signed data, so that any later change is detectable | eIDAS (advanced signature); the family's baseline profile | The formatting connector builds the signature structure over the document, and Core signs it with the key of the profile's certificate | [Document signing overview](./overview.md#components) |
| The signing certificate is fit for signing | RFC 5280; ETSI EN 319 412 | The certificate eligibility check runs when the profile is saved and at each signing. A profile can also require `nonRepudiation` and extended key usage OIDs, such as the document-signing purpose of RFC 9336 | [Configuration](./configuration.md#signing-scheme-and-certificate) |
| Digest and signature algorithms are suitable | ETSI TS 119 312 | Each family declares the signature algorithms it supports, and a profile accepts only a certificate whose key the family can sign with | [Configuration](./configuration.md#workflow-properties), [Signature Formatting Provider](/docs/certificate-key/connectors/provider-interfaces/signature-formatting-provider#document-code-and-custom-signing-v2) |
| The B-T level proves when the signature existed | ETSI EN 319 142-1 (B-T); RFC 3161 | The profile's timestamp source issues a token over the signature value, and the formatting connector embeds it in the signature | [Document signing overview](./overview.md#timestamp-source), [Configuration](./configuration.md#timestamp-source) |
| Signatures can be evidenced later | ETSI EN 319 401 (records of operation) | Signing records with a configurable record policy. A record of a `TIMESTAMPED` signature also identifies its timestamp tokens | [Configuration](./configuration.md#signing-records), [Signing Records](../signing-records.md) |

---

## Related pages

- [Document signing overview](./overview.md) — families, levels and the request flow
- [Configuration](./configuration.md) — the signing certificate, the workflow properties and the timestamp source
- [ILM Native API](./native-signing-api.md) — signing documents from a server-side integration
- [Timestamping standards and compliance](../timestamping/standards-and-compliance.md) — the standards behind the timestamp source
