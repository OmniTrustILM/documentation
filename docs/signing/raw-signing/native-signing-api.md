---
sidebar_position: 3
---

# ILM Native API

The ILM Native API signs digests through a raw-signing [Signing Profile](./configuration.md) in one synchronous call. It is the platform's own API for server-side integrations, authorized like any other platform API. To sign documents instead, see the [document-signing ILM Native API](../document-signing/native-signing-api.md).

---

## Before you start

The Signing Profile must be enabled, and an operator must have activated the ILM Native API on it. See [Enabling the profile and the ILM Native API](./configuration.md#enabling-the-profile-and-the-ilm-native-api).

The caller needs:

- `sign` on `signingProfiles`, for the Signing Profile;
- `sign` on `keys`, for the key of the profile's certificate;
- `detail` on `tokens` and on `tokenProfiles`, for the key's token and token profile.

To read the signing certificate before signing, as [Pin the signing certificate](#pin-the-signing-certificate) and the example do, the caller also needs `detail` on `signingProfiles` and on `certificates`.

A missing key permission is reported only after the request passes its other checks. [Key permissions](./configuration.md#key-permissions) explains why `sign` on a key needs care.

---

## Sign digests

`POST /api/v1/signing/signingProfiles/{signingProfileUuid}/raw/sign`, the operation `signRaw`, signs every digest of the request with the Signing Profile.

```json
{
  "signatureInputMode": "dataDigest",
  "digestAlgorithm": "SHA-256",
  "certificateFingerprint": "0f6a1c3e9b2d4f8a7c5e3b1d9f0a2c4e6b8d0f1a3c5e7b9d2f4a6c8e0b1d3f5a",
  "items": [
    {
      "identifier": "installer-x64",
      "data": "uU0nuZNNPgilLlLX2n2r+sSE7+N6U4DukIj3rOLvzek="
    }
  ]
}
```

- **`signatureInputMode`** is required and must be `dataDigest`: each item is a digest. The `data` mode is refused.
- **`digestAlgorithm`** is required and must be the digest algorithm of the profile's signature algorithm: `SHA-256`, `SHA-384` or `SHA-512`. See [Signature and digest algorithm](./configuration.md#signature-and-digest-algorithm).
- **`items`** is a required, nonempty list of digests to sign. Each has an `identifier`, unique within the request, 1 to 255 characters and without control characters, which its result repeats. Its `data` is the digest, base64-encoded, and must be as long as `digestAlgorithm` produces: 32, 48 or 64 bytes.
- **`certificateFingerprint`** is optional. It names the signing certificate the caller expects, as the SHA-256 of its DER encoding in 64 hexadecimal characters, in either case. See [Pin the signing certificate](#pin-the-signing-certificate).

The response holds the signature algorithm, the signing certificate chain and one result for each item, in the order of the request:

```json
{
  "signatureAlgorithm": "SHA256withRSA",
  "signerCertificateChain": [
    "MIIFfTCCA2WgAwIBAgIU...",
    "MIIFazCCA1OgAwIBAgIU..."
  ],
  "results": [
    {
      "identifier": "installer-x64",
      "signingRecordUuid": "6b2c5d0e-8a4f-4f63-9d3e-1c7b2a9e4f10",
      "signature": "Lq3kR0vXw2s9bYc..."
    }
  ]
}
```

- **`signatureAlgorithm`** names the algorithm that produced every signature, such as `SHA256withRSA`, `SHA256withRSAandMGF1` for RSA-PSS, or `SHA256withECDSA`.
- **`signerCertificateChain`** holds the certificates of the chain, each DER-encoded and then base64-encoded, the signing certificate first.
- **`signature`** is the signature value, base64-encoded. An ECDSA signature is a DER-encoded sequence of `r` and `s`, as CMS uses it. For a compatible JWS algorithm, use a JWS library or encode each integer as a fixed-width unsigned big-endian value for the curve, concatenate `r || s`, and base64url-encode the result. See [RFC 7518, section 3.4](https://www.rfc-editor.org/rfc/rfc7518#section-3.4).
- **`signingRecordUuid`** identifies the [signing record](../signing-records.md) of the item. It is absent when the profile's record policy records nothing, or when a best-effort record could not be queued. A best-effort record can still be lost after its UUID is returned; see [Persistence mode](../signing-records.md#persistence-mode).

---

## Pin the signing certificate

Many signature formats put the signing certificate, or its hash, into the data they hash, so their digest commits to one certificate. If the profile's certificate changes between reading it and signing, for example after a renewal, the signature no longer matches the certificate the caller embedded.

`certificateFingerprint` prevents that. When it does not name the certificate the platform signs the request with, the request is refused with `422` before anything is signed. A caller that embeds the certificate should always send it. Without it, nothing is checked.

Each Core instance keeps a Signing Profile in its cache for up to five minutes by default. Right after the profile's certificate changes, instances can temporarily use different certificates. If a `422` identifies a certificate fingerprint mismatch, read the current certificate and update the pin. If the certificate or its hash is part of the signed data, rebuild that data and recalculate its digest. Use a bounded retry for this mismatch while the caches converge.

### Read the signing certificate before signing

The ILM Native API has no operation that returns the signing certificate before a signing. Read it through the [Signing Profile](/api/core-signing-profile) and [Certificate](/api/core-certificate) APIs, which need permissions beyond signing:

1. `GET /api/v1/signingProfiles/{signingProfileUuid}` returns the Signing Profile. It needs `detail` on `signingProfiles`. Its `signingScheme.certificate.uuid` identifies the certificate. `signingScheme.certificate.fingerprint` may also be present.
2. `GET /api/v1/certificates/{certificateUuid}` returns the certificate. It needs `detail` on `certificates`. Its `certificateContent` is the DER encoding of the signing certificate, base64-encoded. Compute the SHA-256 of the decoded DER bytes to pin the certificate you use.
3. `GET /api/v1/certificates/{certificateUuid}/chain` returns the issuers. Pass `?withEndCertificate=true` to include the signing certificate first. Call it when your signature format also embeds the issuers. It needs the same permission.

Every signing response also returns the chain. A caller can keep it and read the certificate again only when a pinned request is refused because the certificate changed.

---

## Example: sign a Windows executable with SignTool

Microsoft SignTool can split Authenticode signing in two. It computes the digest and leaves the signature to an external signer, then builds the signature from the signed digest. The example below signs `app.exe` that way with a raw-signing profile whose signature algorithm is `SHA256withRSA`: an RSA key with PKCS#1 v1.5 and SHA-256. SignTool builds the signature structure from the certificate alone and has no option for RSA-PSS, so a profile set to PSS does not fit this flow. This example uses [client certificate authentication](../../certificate-key/installation-guide/deployment/client-certificate-authentication.md) for the API calls. The client certificate authenticates the caller. The Signing Profile supplies the code-signing certificate. Run the example in PowerShell in a clean working directory with an unsigned copy of `app.exe` and a Windows SDK version of SignTool that supports `/fdws`.

```powershell
$ErrorActionPreference = 'Stop'
$core = 'https://platform.example.com/api'
$profileUuid = '<Signing Profile UUID>'
$auth = @{
    Certificate = Get-Item 'Cert:\CurrentUser\My\<client certificate thumbprint>'
    UseBasicParsing = $true
}

# 1. Download the signing certificate and compute the fingerprint from its DER bytes.
$signingProfile = Invoke-RestMethod @auth -Uri "$core/v1/signingProfiles/$profileUuid"
$certificate = $signingProfile.signingScheme.certificate
$detail = Invoke-RestMethod @auth -Uri "$core/v1/certificates/$($certificate.uuid)"
[IO.File]::WriteAllBytes("$PWD\signer.cer", [Convert]::FromBase64String($detail.certificateContent))
$fingerprint = (Get-FileHash signer.cer -Algorithm SHA256).Hash

# 2. Let SignTool compute the digest. It writes app.exe.dig and app.exe.p7u.
signtool sign /dg . /fd SHA256 /f signer.cer app.exe
if ($LASTEXITCODE -ne 0) { throw 'SignTool digest generation failed.' }

# 3. Sign the digest, pinned to the certificate SignTool embedded.
$body = @{
    signatureInputMode     = 'dataDigest'
    digestAlgorithm        = 'SHA-256'
    certificateFingerprint = $fingerprint
    items                  = @(@{ identifier = 'app.exe'; data = (Get-Content app.exe.dig -Raw).Trim() })
} | ConvertTo-Json -Depth 4
$response = Invoke-RestMethod @auth -Method Post -ContentType 'application/json' -Body $body `
    -Uri "$core/v1/signing/signingProfiles/$profileUuid/raw/sign"
Set-Content app.exe.dig.signed $response.results[0].signature -Encoding ascii -NoNewline

# 4. Import the signed digest, timestamp the signature, and verify it.
signtool sign /fdws /di . app.exe
if ($LASTEXITCODE -ne 0) { throw 'SignTool signature import failed.' }
signtool timestamp /tr '<RFC 3161 timestamp URL>' /td SHA256 app.exe
if ($LASTEXITCODE -ne 0) { throw 'SignTool timestamping failed.' }
signtool verify /pa /v /tw app.exe
if ($LASTEXITCODE -ne 0) { throw 'SignTool verification failed.' }
```

- **`/fd`** must name the digest algorithm of the profile's signature algorithm, the same one the request names.
- **`/fdws`** lets `/di` run on SignTool 10.0.20348.0 and later, which refuses `/di` without a digest option and rejects `/fd` with it.
- **The timestamp** can come from any RFC 3161 timestamp authority, including the platform's own [timestamping](../timestamping/overview.md) through a [TSP Profile](../timestamping/tsp-profile.md).

---

## Batches

One request signs several digests under one Signing Profile. Core signs them all in one call to the Cryptography Provider.

**A request succeeds or fails as a whole.** When one digest is refused, the whole request is refused. Core checks every digest before the key signs, so a refused request leaves no signing record and no signature.

Two failures come after the key has signed:

- **A signature that does not verify against its digest** fails the request. It returns no signature and writes no signing record.
- **A signing record that the record policy writes durably and that cannot be written** fails the request after the key signed. The signatures are not returned.

**A retry is a new signing.**

### Limits

**Items per request.** The platform setting **Max Items per Request** caps the digests of one request. An administrator changes it in the [platform settings](/docs/certificate-key/settings/platform#signing-settings). A request over the limit is refused before the key signs.

---

## Errors

| Status | Meaning |
|---|---|
| `400` | The request body cannot be read. |
| `403` | The caller lacks a permission the request needs. |
| `404` | The Signing Profile does not exist. |
| `422` | The request is refused: the profile is disabled, lacks the ILM Native API or is not a raw-signing profile; a field, an identifier, the input mode, the digest algorithm or a digest's length is refused; the pinned certificate is not the profile's; the request carries too many items; or the key's Cryptography Provider cannot sign digests. |
| `500` | The Signing Profile's configuration cannot sign: its certificate is no longer eligible, its key is bound to another workflow or cannot be used; or a signing record its record policy writes durably cannot be written. |
| `502` | The Cryptography Provider failed, or a signature did not verify against its digest. |
| `503` | The Cryptography Provider is unavailable. The response says how many seconds to wait before a retry. |

A `422` response lists its refusals. A refused field names the item by its position in the request, such as `items[2].data`. A `502` that concerns one digest names its identifier.

---

## Related pages

- [Configuration](./configuration.md) — set up the Signing Profile the ILM Native API signs with
- [Signing records](../signing-records.md) — what a signature leaves behind
- [Core API - Signing Profile](/api/core-signing-profile) — OpenAPI specification for managing `Signing Profiles`
