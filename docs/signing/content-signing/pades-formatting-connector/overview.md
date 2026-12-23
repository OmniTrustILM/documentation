---
sidebar_position: 1
---

# PAdES Formatting Connector

The PAdES Formatting Connector signs PDF documents in the PAdES family, ETSI EN 319 142, through the platform's content signing. A client sends a PDF to a content-signing Signing Profile. The platform signs with the profile's key, and the connector builds the signature structure around the signature value and embeds the signature and its timestamp in the PDF.

## What it connects to

The connector connects to `Core` only, as an inbound connector: `Core` calls it, directly or through a proxy over the message broker, to discover the `signatureFormatting` v2 interface and to format signing requests. It holds no keys, and signing stays with `Core` and the profile's key.

## Supported functions

| Item | Value |
|---|---|
| Interface | `signatureFormatting` v2 with the `contentSigning` feature |
| Signature family | `pades` |
| Signature levels | `SIGNED` (PAdES-B-B) and `TIMESTAMPED` (PAdES-B-T) |
| Transfer mode | `inline`: a PAdES signature is embedded in the PDF it signs, so a signing request carries the document itself |
| Signature algorithms | RSA PKCS#1 v1.5 and RSA-PSS with SHA-256, SHA-384 or SHA-512, ECDSA with SHA-256, SHA-384 or SHA-512, and Ed25519 |

At the `TIMESTAMPED` level, the Signing Profile's `signatureTimestampPlacement` attribute decides where the timestamp goes:

- **`signature`**, the default, adds the token to the signature itself, as an unsigned attribute.
- **`documentTimestamp`** adds the token to the PDF as a document timestamp revision of its own.

## Visible signatures

A signature is invisible unless `visibleSignature` is on. A visible signature shows a caption, an image or both, and it is placed in one of three ways:

| Placement | Attributes | Where the signature appears |
|---|---|---|
| Signature field | `placementFieldId` | In an existing, unsigned signature field of the document, at the field's own page and rectangle |
| Coordinates | `placementPage`, `placementOriginX`, `placementOriginY`, `placementWidth`, `placementHeight` | In a rectangle on the page, measured in points from the top-left corner of the page's media box |
| Anchor | `placementPage`, `placementAlignmentHorizontal`, `placementAlignmentVertical`, optionally `placementZoom` | Aligned to an edge or the center of the page |

The connector refuses a placement that mixes two ways or lacks an attribute its way needs. It also refuses a visible signature that overlaps an annotation of the page or reaches past the part of the page a viewer displays.

## Requirements

- Platform 2.21.0 or later, for content signing.
- A Cryptography Provider that holds the key of the Signing Profile's certificate and signs with one of the algorithms above.
- At the `TIMESTAMPED` level, a timestamping Signing Profile that accepts SHA-512 message imprints. Its tokens must carry their signing certificate and be signed with RSA, ECDSA, Ed25519 or Ed448. The connector asks for every signature timestamp under SHA-512.

## Limitations

- The connector serves the `pades` family only. The other AdES families ship as images of their own.
- A certification signature permits form filling, template instantiation and further signatures, and no attribute selects a stricter level. Only the first signature of a document can certify it.
- The connector checks a timestamp token's message imprint and its signature under the certificate the token carries.
- A signing key with a post-quantum algorithm or Ed448 is refused.
- Run one image version on every replica the platform reaches. [Deployment](/docs/certificate-key/installation-guide/deployment/pades-formatting-connector/deployment#one-image-version-across-a-pool) explains why.

## Further reading

- [Deployment](/docs/certificate-key/installation-guide/deployment/pades-formatting-connector/deployment)
- [Integration guide](./integration-guide.md)
