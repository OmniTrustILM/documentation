---
sidebar_position: 1
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# MRTD SOD Formatting Connector

|  |  |
|---|---|
| Version | `1.0.0` |
| Lifecycle | Preview |
| Support | Official |
| Platform version | `^2.21.0` |
| Image | `hub.omnitrustregistry.com/ilm-private/mrtd-sod-formatting-connector:1.0.0` |
| Helm chart | `oci://hub.omnitrustregistry.com/ilm-helm/mrtd-sod-formatting-connector`, version `1.0.0` |
| Availability | [Available on request](../../../current-versions.md#private-repository) |


The MRTD SOD Formatting Connector lets ILM issue the Document Security Object (EF.SOD) of a machine
readable travel document through native document signing. A client sends the hashes of a travel
document's data groups; ILM signs with the Document Signer key of a Signing Profile; the connector
builds the structure around the signature.

## What it connects to

It connects to ILM Core only, as an inbound connector: Core calls it over HTTP to discover the
`signatureFormatting` v2 interface and to format signing requests. It opens no connection to any
other system; the only outbound traffic is the optional trace export to an OTLP collector.

## What it produces

The Document Security Object defined in ICAO Doc 9303, Eighth Edition (2021), Part 10 (Logical Data
Structure) and Part 12 (Public Key Infrastructure for MRTDs):

- an `LDSSecurityObject` (version 0 for LDS 1.7, version 1 with LDS and Unicode version for
  LDS 1.8) listing the data-group hashes in ascending data-group number;
- wrapped in a CMS SignedData (RFC 5652) version 3 with content type `id-icao-ldsSecurityObject`
  (`2.23.136.1.1.1`), one signer, the Document Signer certificate and no other, no CRLs and no
  unsigned attributes;
- returned either as the EF.SOD file content (application tag `0x77` around the `ContentInfo`) or
  as the bare `ContentInfo`.

The connector is stateless and deterministic: the same request always gives the same bytes, on
every replica. The signing time comes from the platform, never from the connector's clock.

## Supported functions

| Item | Value |
|---|---|
| Interface | `signatureFormatting` v2 with the `contentSigning` feature |
| Signature family | `mrtd-sod` (MRTD Document Security Object) |
| Signature level | `signed` |
| Transfer mode | `inline` |
| Operations offered | `declaration`, attribute listing, `validateProfile`, `computeDtbs`, `embedSignatureValue` |

An SOD carries no timestamp, so the family stops at the `signed` level.

## Requirements

- ILM platform 2.21.0 or later (native document signing).
- A cryptography provider registered in ILM that holds the Document Signer key and signs in data
  mode with one of the algorithms below.
- A Document Signer certificate and key, issued by the country's CSCA.

## Limitations

- The connector receives hashes only. Clients hash the data groups themselves; data-group content,
  biometric data included, never reaches ILM.
- Data groups 1 and 2 are mandatory in every document; at most 16 data groups.
- One running connector serves one family, `mrtd-sod`.
- No CSCA Master List or Deviation List.
- No check of the Document Signer certificate against the ICAO certificate profile (extensions,
  explicit EC parameters). Which keys and certificates a Signing Profile accepts is decided by the
  platform.
- Do not upgrade the connector between the two steps of one signing request; see
  [Deployment](deployment.md).

## Signature algorithms

The algorithm follows from the Document Signer key. The digest is the one the platform pairs with
the algorithm; the connector uses it for the message digest of the signed attributes. The data
groups can be hashed with another algorithm (the Signing Profile's data group hash algorithm).

| Platform codes | CMS standard | Digest | ICAO Doc 9303 today |
|---|---|---|---|
| `SHA256withRSAandMGF1`, `SHA384withRSAandMGF1`, `SHA512withRSAandMGF1` | RFC 4056 | same as in the name | permitted, recommended |
| `SHA256withRSA`, `SHA384withRSA`, `SHA512withRSA` | RFC 5754 | same as in the name | permitted |
| `SHA256withECDSA`, `SHA384withECDSA`, `SHA512withECDSA` | RFC 5754 | same as in the name | permitted |
| `Ed25519` | RFC 8419 | SHA-512 | not permitted |
| `ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87` | RFC 9882 | SHA-512 | not permitted |
| `SLH-DSA-SHA2-128S`, `SLH-DSA-SHA2-128F` | RFC 9814 | SHA-256 | not permitted |
| `SLH-DSA-SHA2-192S`, `SLH-DSA-SHA2-192F`, `SLH-DSA-SHA2-256S`, `SLH-DSA-SHA2-256F` | RFC 9814 | SHA-512 | not permitted |

Only the algorithms ICAO Doc 9303 permits give an SOD that inspection systems accept today. The
others are meant for pilots, post-quantum ones in particular.

ECDSA signature values must be DER `SEQUENCE { r, s }`. For RSA, ECDSA and Ed25519 the connector
verifies the signature with the Document Signer certificate before it embeds it, so a key that does
not match the certificate never produces an SOD. The Go standard library cannot verify ML-DSA and
SLH-DSA signatures, so the connector only checks that the signature has the fixed length of the
parameter set (FIPS 204, FIPS 205) before it embeds it. For these two the signed attributes also
carry the CMS algorithm protection attribute (RFC 6211), as their RFCs recommend.

Not offered: FALCON (no CMS standard) and Ed448 (the platform cannot use it for content signing).

## Further reading

- [Deployment](deployment.md)
- [Integration guide](integration-guide.md)
