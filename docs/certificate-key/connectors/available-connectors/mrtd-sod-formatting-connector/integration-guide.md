---
sidebar_position: 3
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Integration guide

This guide takes a deployed connector to signed Document Security Objects: register the connector,
create a Signing Profile, send data-group hashes through the ILM native signing API and verify the
result. [Deployment](deployment.md) covers installing the connector.

## Register the connector

- **Operator:** the `Connector` resource registers the connector with ILM Core when it starts.
- **Helm or any other installation:** add a connector in ILM with the connector's URL (for
  example `http://ilm-mrtd-sod-formatting-connector.ilm.svc.cluster.local:8080`) and
  authentication type none.

ILM reads `/v2/info`, finds the `signatureFormatting` v2 interface and stores the declared
`mrtd-sod` family. A connector the operator registers starts in the state waiting for approval;
an administrator approves it before it can be used. A connector an administrator adds is
connected at once.

## Create the Signing Profile

Create a content-signing Signing Profile with:

- the signature format supplied by this connector, family `mrtd-sod`, level `signed`;
- the Document Signer key and certificate in a cryptography provider; the key decides the
  signature algorithm, see the algorithm table in the [overview](overview.md#signature-algorithms);
- the ILM Native API activated, and the profile enabled.

The connector declares these signing profile attributes, all on `computeDtbs`. There are no signing
request attributes: a signing request cannot change the structure. Attributes with a list of values have
no preset value; choose each one. The recommended value is listed first.

| Attribute | Label | Values | Required | Effect |
|---|---|---|---|---|
| `ldsVersion` | LDS version | `0108`, `0107` | yes | `0108` gives `LDSSecurityObject` version 1 with `ldsVersionInfo` (LDS and Unicode version); `0107` gives version 0 without it. |
| `unicodeVersion` | Unicode version | six digits, for example `040000` | with `0108` | Unicode version recorded in `ldsVersionInfo`. Ignored for `0107`. |
| `dataGroupHashAlgorithm` | Data group hash algorithm | `SHA-256`, `SHA-384`, `SHA-512`, `SHA-224` | yes | Algorithm the client hashes the data groups with (`LDSSecurityObject.hashAlgorithm`). Independent of the signature digest. |
| `signerIdentifier` | Signer identifier | `issuerAndSerialNumber`, `subjectKeyIdentifier` | yes | How the `SignerInfo` names the Document Signer certificate (`SignerInfo` version 1 or 3). `subjectKeyIdentifier` needs that extension in the certificate. |
| `includeSigningTime` | Include signing time | `true`, `false`; preset `true` | yes | Adds the signing-time signed attribute, set to the time ILM signs at. |
| `outputFormat` | Output format | `efSod`, `cms` | yes | `efSod` returns the EF.SOD file content, the `ContentInfo` inside application tag `0x77`, media type `application/octet-stream`. `cms` returns the bare `ContentInfo`, media type `application/cms`. |

Two rules cannot be expressed in attribute metadata. On a signing request, `computeDtbs` refuses a
profile that breaks one with `ATTRIBUTES_REJECTED`:

- `unicodeVersion` is required with LDS version `0108`; also checked when the profile is saved,
  where `validateProfile` answers HTTP 200 with each broken rule in `errors`;
- `signerIdentifier` `subjectKeyIdentifier` needs a Document Signer certificate with the subject
  key identifier extension; checked on every signing request only, because the profile validation
  ILM runs at save does not pass the certificate.

Fixed by the standard and not configurable: SignedData version 3, DER encoding, the Document Signer
certificate embedded and no other certificate, no CRLs, no unsigned attributes, one signer.

## The input document

Each travel document is one inline document: UTF-8 JSON listing the hash of each data group.

```json
{
  "version": 1,
  "dataGroups": [
    { "number": 1,  "hash": "ZVkM5Qf02fQFdQ3eDT9hUcQc+wR0opYRSfYiMFt2A80=" },
    { "number": 2,  "hash": "KrfwG3xeE81KyEvcOH6jkqbhKG8RsuvBFEpTDYjceps=" },
    { "number": 14, "hash": "4oLHqUFqiCyCQ8qLkPCXmcH+LVCLBa5f0jdIDd1kE9w=" }
  ]
}
```

Rules; a document that breaks one is refused with `DOCUMENT_MALFORMED` and a detail naming the
field:

- the document is at most 4 KiB (4096 bytes) of valid UTF-8 JSON, with nothing after the JSON
  value;
- `version` is the integer `1`;
- unknown members and duplicate members are refused, at every level;
- `dataGroups` has 2 to 16 entries; each `number` is an integer from 1 to 16, without duplicates;
- data groups 1 and 2 are present;
- each `hash` is standard, padded base64 without whitespace, and decodes to exactly the output
  length of the profile's data group hash algorithm (32 bytes for SHA-256).

The order of the entries does not matter; the SOD lists the hashes in ascending data-group number.

## Sign through the native API

Send the documents to the Signing Profile; one request signs a batch, one SOD per item, in request
order. Each `document` is the base64 of one input document:

```http
POST /api/v1/signing/signingProfiles/{signingProfileUuid}/documents/sign
Content-Type: application/json

{
  "transferMode": "inline",
  "items": [
    { "identifier": "passport-0001", "document": "eyJ2ZXJzaW9uIjoxLCJkYXRhR3JvdXBzIjpbeyJudW1iZXIiOjEsImhhc2gi…" },
    { "identifier": "passport-0002", "document": "eyJ2ZXJzaW9uIjoxLCJkYXRhR3JvdXBzIjpbeyJudW1iZXIiOjEsImhhc2gi…" }
  ]
}
```

```json
{
  "results": [
    {
      "identifier": "passport-0001",
      "signingRecordUuid": "…",
      "output": "d4IDdzCCA3MGCSqGSIb3DQEHAqCCA2QwggNgAgEDMQ0wCwYJYIZIAWUDBAID…",
      "mediaType": "application/octet-stream"
    },
    {
      "identifier": "passport-0002",
      "signingRecordUuid": "…",
      "output": "d4IDdzCCA3MGCSqGSIb3DQEHAqCCA2QwggNgAgEDMQ0wCwYJYIZIAWUDBAID…",
      "mediaType": "application/octet-stream"
    }
  ]
}
```

The request is authenticated like any other ILM API call. It succeeds or fails as a whole: when
the connector refuses one document, ILM answers 422 and returns no SOD. `output` is the EF.SOD
(it starts with `0x77`, base64 `d4`) or, with output format `cms`, the `ContentInfo`.

For each item ILM calls `computeDtbs`, which builds the `LDSSecurityObject` and the signed
attributes, signs the signed attributes with the Document Signer key, and calls
`embedSignatureValue`, which checks the signature and assembles the SignedData. The connector keeps
nothing between the two calls; the formatting context it returns carries what the second call
needs.

## Verify the output

Verify with OpenSSL 3.5 or later (needed for Ed25519, ML-DSA and SLH-DSA; 3.0 is enough for RSA
and ECDSA), with the CSCA certificate in `csca.pem`. Save the decoded `output` as `sod.bin`.

An EF.SOD starts with the `0x77` header, which OpenSSL does not read; remove it first. With output
format `cms`, use the output as `sod.der` directly.

```bash
hl=$(openssl asn1parse -inform DER -in sod.bin | head -1 | sed -E 's/.*hl= *([0-9]+).*/\1/')
tail -c +$((hl+1)) sod.bin > sod.der
```

Verify the signature and the certificate chain, and extract the `LDSSecurityObject`:

```bash
openssl cms -verify -inform DER -binary -CAfile csca.pem -in sod.der -out lds.der
```

OpenSSL prints `CMS Verification successful`. List the data-group numbers and hashes, and the
LDS and Unicode version with LDS 1.8:

```bash
openssl asn1parse -inform DER -in lds.der
```

Show the SignedData structure: version 3, content type `2.23.136.1.1.1`, one certificate, no CRLs,
one signer, no unsigned attributes:

```bash
openssl cms -cmsout -print -inform DER -in sod.der
```

`unsuitable certificate purpose` comes from the S/MIME signing purpose that `openssl cms -verify`
checks by default: the Document Signer certificate lacks the `digitalSignature` key usage, or its
extended key usage excludes S/MIME. That check is not part of verifying an SOD; add `-purpose any`
to verify without it.

## Errors and troubleshooting

The connector answers errors as RFC 9457 problems with an `errorCode`; the `detail` names the field
or the rule. Through the native API, ILM reports a refused document as 422 with a general message
that names the item, for example `Item 'passport-0002': Document cannot be parsed as the declared
format`; the connector's `detail` is in the ILM Core log, in the warning that starts with
`Refusing to sign content for signing profile`.

An `ATTRIBUTES_REJECTED` problem lists one cause per attribute it refuses, profile or signing
request attribute, in the format the platform's
[connector error handling](https://docs.otilm.com/docs/certificate-key/connectors/error-handling)
describes. The connector checks the request in stages, so fixing one refusal can reveal another.

| Error code | Status | Cause | What to change |
|---|---|---|---|
| `BAD_REQUEST` | 400 | The connector cannot read the request. | Fix the client that calls the connector. |
| `VALIDATION_FAILED` | 422 | A required field is missing or has the wrong type; the signer certificate chain is empty or its first certificate is not a base64 X.509 certificate; the signature value is empty or not base64; an ECDSA signature value is not a strict DER `SEQUENCE { r, s }`; the signature does not verify with the Document Signer certificate; an ML-DSA or SLH-DSA signature value does not have the length of its parameter set. | Check that the cryptography provider returns DER ECDSA signatures and that the profile's key belongs to its certificate. |
| `PARAMETER_UNSUPPORTED` | 422 | The request asks for something the `mrtd-sod` family does not declare, such as a level above `signed`, or the Document Signer key does not fit the signature algorithm. | Use inline transfer and a key whose algorithm is in the [overview](overview.md#signature-algorithms) table; keep the profile at level `signed`. |
| `ATTRIBUTES_REJECTED` | 422 | A signing profile attribute is missing, has an unsupported value or a content type the attribute does not take, is sent twice, or is an attribute version other than v3 that the SDK knows, such as v2; `unicodeVersion` is missing with `0108` or is not six digits; `subjectKeyIdentifier` with a certificate that has no subject key identifier; a signing request attribute was sent. | Correct the Signing Profile; do not send signing request attributes. |
| `DOCUMENT_MALFORMED` | 422 | The document breaks a rule of [the input document](#the-input-document) or is not base64; the formatting context cannot be read, for example because the connector was upgraded between compute and embed, or is not one compute produced: its signer certificate does not fit the algorithm, or its LDS security object or signed attributes differ from the ones compute builds. | Fix the document the client sends; retry a signing that spanned an upgrade. |
| `CONTEXT_MISMATCH` | 422 | `embedSignatureValue` names another signature algorithm than the formatting context. | The platform must embed with the algorithm it computed with; report it. |
| `INTERNAL_SERVER_ERROR` | 500 | An unexpected encoding failure in the connector. | Report it with the connector log record of the request. |

Troubleshooting:

- **Every request fails with `PARAMETER_UNSUPPORTED` naming the key:** the Document Signer key
  does not fit the algorithm, for example an EC key with `SHA256withRSA`, or ML-DSA-44 with
  `ML-DSA-65`.
- **Inspection systems reject the SOD although OpenSSL verifies it:** check the signature algorithm
  against the "ICAO Doc 9303 today" column of the [overview](overview.md#signature-algorithms).
- **ML-DSA or SLH-DSA SODs do not verify:** the connector cannot verify these signatures and only
  checks their length; verify the output with OpenSSL 3.5 or later and check the provider's key.
- **The connector does not appear as usable in ILM:** it waits for approval, or (operator) it runs
  outside the platform namespace and Core cannot reach it.
- **More detail:** set `LOG_LEVEL=DEBUG`. Each operation writes one record with the family,
  operation, signature algorithm, data-group numbers and outcome, never hashes, certificates or
  signatures.
