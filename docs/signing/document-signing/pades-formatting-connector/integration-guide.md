---
sidebar_position: 2
---

# Integration guide

This guide takes a deployed connector to signed PDF documents. It covers creating a Signing Profile, choosing what a signing request may set, signing through the ILM Native API and verifying the result. [Deployment](/docs/certificate-key/installation-guide/deployment/pades-formatting-connector/deployment) covers installing and registering the connector.

## Create the Signing Profile

Create a Signing Profile with:

- the **Signing Workflow Type** Document Signing;
- this connector as its **Signature Formatting Connector**. The connector declares one family, `pades`, so the platform selects it and hides **Signature Family**;
- the **Signature Level** `SIGNED` or `TIMESTAMPED`;
- a certificate whose key signs with one of the algorithms in the [overview](./overview.md#supported-functions);
- at the `TIMESTAMPED` level, a timestamp source that accepts SHA-512 message imprints;
- the ILM Native API activated, and the profile enabled.

### Signing profile attributes

The operator sets these attributes on the Signing Profile only. A request that carries one is refused.

| Attribute | Default | Effect |
|---|---|---|
| `font` | The connector's built-in font | A TrueType font for the caption of a visible signature. The connector embeds the characters the caption uses and refuses a caption with a character the font cannot draw. |
| `appName` | None | The name of the signing application, recorded in the signature. |
| `signatureTimestampPlacement` | `signature` | Where a `TIMESTAMPED` profile puts the timestamp: `signature` adds it to the signature, and `documentTimestamp` adds it to the PDF as a revision of its own. |

### Signing request attributes

The operator sets these attributes on the Signing Profile too, and a request the profile allows may override them. The profile allows a whole group by the group's name, or one attribute by its own name. The attribute listing in the platform gives each attribute's type and limits.

| Group | Attributes | What they control |
|---|---|---|
| `signature_context` | `reason`, `location`, `contactInfo` | The reason, place and contact the signature records |
| `signer_identity` | `signerName` | The signer's name, which defaults to the name in the signing certificate |
| `signed_attributes` | `commitmentType`, `claimedRoles` | The commitment the signature expresses and the roles the signer claims, bound into the signature |
| `signature_scope` | `signatureScope` | Whether the signature signs the document's current revision (`revision`, the default) or certifies the document (`certification`) |
| `visible_signature_content` | `visibleSignature`, `visibleSignatureText`, `visibleSignatureImage` | Whether the signature is visible, and the caption and image it shows |
| `visible_signature_placement` | `placementFieldId`, `placementPage`, `placementOriginX`, `placementOriginY`, `placementWidth`, `placementHeight`, `placementAlignmentHorizontal`, `placementAlignmentVertical`, `placementZoom` | Where a visible signature appears |
| `visible_signature_style` | `styleTextColor`, `styleTextBackgroundColor`, `styleBackgroundColor`, `stylePadding`, `styleTextWrapping`, `styleTextPosition`, `styleTextHorizontalAlignment`, `styleTextVerticalAlignment`, `styleImageScaling`, `styleDpi` | How a visible signature looks |

**A request in another placement replaces the profile's.** When a request places the visible signature in a way the profile's placement attributes do not fit, the connector drops the profile's placement attributes and uses the request's alone. A request in the same placement overrides the profile's values one by one.

A named signature field carries its own page and rectangle, and the connector stamps the field where the document places it. Check the field's position on a sample document before naming the field in a profile or a request.

## Sign through the ILM Native API

Sign with the Signing Profile through the platform's ILM Native API. The [ILM Native API guide](../native-signing-api.md#sign-documents) describes the request and the response. For this connector:

- each item carries its PDF `inline`, base64-encoded in `document`;
- the result's `output` holds the signed PDF, with `mediaType` `application/pdf`;
- a request that sets the signature's `reason` needs a profile that allows it, by its own name or through the `signature_context` group.

## Verify the output

Save the decoded `output` as `signed.pdf` and check the signature with Poppler's `pdfsig`:

```bash
pdfsig signed.pdf
```

It reports `Signature is Valid.` for each signature. To see a `TIMESTAMPED` signature's timestamp, open the file in a viewer such as Adobe Acrobat.

## Errors and troubleshooting

The connector refuses a request with one of the [connector problem types](/docs/certificate-key/connectors/error-handling#connector-types), which say when each one occurs. For this connector:

- **`SIGNATURE_TIMESTAMP_PLACEMENT_REJECTED`:** for a later revision, set `signatureTimestampPlacement` to `documentTimestamp`. For a token that is too large, use a timestamp source whose tokens fit: the `documentTimestamp` placement reserves the same room.
- **`DOCUMENT_SIGNING_FORBIDDEN`:** `signatureScope` `certification` needs a document without a signature, so sign a signed document with `revision`, the default. A document whose permissions forbid the signature or its timestamp needs a version that permits them.
- **`PARAMETER_UNSUPPORTED`:** for a signing key under a post-quantum algorithm or Ed448, use a key with another algorithm.

Troubleshooting:

- **Every `TIMESTAMPED` signing fails at the timestamp:** the timestamp source does not accept SHA-512 message imprints.
- **The visible signature lands in an unexpected place:** a named signature field decides its own page and rectangle; check the field on a sample document.
- **Signings fail with `CONTEXT_MISMATCH` during an upgrade:** two image versions serve the pool. Finish the rollout, then sign the documents again.
- **More detail:** set `LOG_LEVEL=DEBUG`.
