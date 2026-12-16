---
sidebar_position: 2
---

# Configuration

Raw signing is configured through a [`Signing Profile`](/docs/signing/signing-profile) whose **Signing Workflow Type** is **Raw Signing**. This page describes what that workflow requires of the key and the certificate, the checks the platform runs when the profile is saved and at each signing, and how the profile is opened to the [ILM Native API](./native-signing-api.md).

A raw-signing profile has no workflow properties tab. It names no formatting connector, family, level or timestamp source, because the caller builds the signature format itself. Its only workflow settings, **Require Non-Repudiation** and **Required Extended Key Usages**, are on the **Signing Scheme** tab.

---

## Onboarding a raw-signing profile

1. Put an RSA or ECDSA key on a v2 token whose connector declares data digest signing, and give it a certificate that carries the extended key usage your signature format needs, such as code signing. See [Signing scheme and certificate](#signing-scheme-and-certificate).
2. Create a Signing Profile with the **Raw Signing** workflow and the **Managed · Static Key** scheme. Select the certificate, set its [Signing Operation Attributes](#signature-and-digest-algorithm), **Require Non-Repudiation** and **Required Extended Key Usages** where your format needs them, and the [record policy](#signing-records).
3. Enable the profile and activate the ILM Native API on it. See [Enabling the profile and the ILM Native API](#enabling-the-profile-and-the-ilm-native-api).
4. Grant the integrator the permissions it needs. See [Key permissions](#key-permissions).
5. The integrator signs through the [ILM Native API](./native-signing-api.md).

---

## Signing scheme and certificate

Raw signing uses the **Managed · Static Key** scheme: the platform signs every digest with the key of the profile's certificate. A profile with the **Managed · One-Time Key** scheme is refused when it is saved.

The certificate's key must be able to sign a digest computed outside the key:

- **Its algorithm is RSA or ECDSA.** Keys of other algorithms, such as ML-DSA, SLH-DSA or Ed25519, are refused.
- **It is on a v2 token whose connector declares the [data digest signing capability](/docs/certificate-key/connectors/provider-interfaces/cryptography-provider-v2#capabilities).** A key on a v1 token cannot sign for raw signing, even after its connector moves to v2, because a token keeps its contract for its whole life. See [Relationship to Cryptography Provider v1](/docs/certificate-key/connectors/provider-interfaces/cryptography-provider-v2#relationship-to-cryptography-provider-v1).

The certificate list on the profile offers only the certificates whose key meets both conditions.

The certificate must also be eligible for signing:

- Its subject is an end entity.
- It carries a key-usage extension that includes `digitalSignature` or `nonRepudiation`.
- Its extended key usage, when present, names a purpose besides `id-kp-timeStamping`.
- It is issued and currently valid.
- Its issuer chain is complete in the inventory.
- Its key is active and can sign.

Two optional settings narrow the eligible certificates further. Both are off by default, and the certificate list offers only the certificates that meet them.

| Field | Description |
|---|---|
| **Require Non-Repudiation** | The certificate's key usage must include `nonRepudiation` itself, rather than either of the two bits. |
| **Required Extended Key Usages** | Extended key usage OIDs the certificate must all carry, such as `1.3.6.1.5.5.7.3.3`, the code-signing purpose. Set it to the purpose your signatures must carry, because eligibility alone accepts an extended key usage that names an unrelated purpose, such as TLS server authentication. |

---

## Signature and digest algorithm

The certificate's key and the [Signing Operation Attributes](../signing-profile.md#signing-operation-attributes) set the signature algorithm. The digest algorithm a caller hashes with is the one the signature algorithm uses: SHA-256, SHA-384 or SHA-512. The profile has no separate digest setting. Each request names its digest algorithm as a cross-check, and a request naming another one is refused. Every response names the signature algorithm, so a caller can record it in its signature format.

---

## A key serves raw signing only

A raw-signing profile signs any digest a caller supplies. If its key also served a timestamping or content-signing profile, a caller could submit the digest of a timestamp token or of a signed document that profile never produced, and the signature would verify as if it had. So a key that signs raw digests serves no other workflow:

- Saving a raw-signing profile is refused when its certificate's key signs, or has signed, for a content-signing or timestamping profile.
- Saving a content-signing or timestamping profile is refused when its certificate's key signs, or has signed, for a raw-signing profile.

The rule follows the key, through any certificate that carries it. Every retained version of a profile counts, so a key stays bound while any profile that used it exists. A profile cannot switch between raw signing and another workflow on the same key. Content signing and timestamping may share a key with each other.

The platform checks the rule when a profile is saved, when the ILM Native API is activated on a raw-signing profile, and at every raw signing.

:::warning[Never reuse the key of a deleted Signing Profile for another workflow]
Deleting a Signing Profile deletes all its versions, and the key's binding goes with them. The platform then accepts the key for a profile of another workflow. Do not do it. Relying parties still trust that key's earlier timestamp tokens or signed documents. Once the key signs raw digests, a caller can make a timestamp token or a signed document the deleted profile never issued, and it verifies against the same certificate. Use a new key for the new workflow.
:::

---

## Key permissions

Signing through a raw-signing profile needs the permission to sign with its key. That permission is not limited to the Signing Profile: its holder can sign any data with the key through the [Cryptographic Operations API](/api/core-cryptographic-operations), outside any Signing Profile: no signing record is written, and it does not matter whether the profile is enabled or has the ILM Native API activated.

Grant a raw-signing integrator `sign` on `keys` for the keys of the raw-signing profiles it uses, and for no other key. A role that grants `sign` on every key also lets its holder sign with the keys of timestamping and content-signing profiles. [ILM Native API](./native-signing-api.md#before-you-start) lists every permission a request needs.

---

## Checks when the profile is saved and at each signing

When the profile is saved, the platform checks the scheme, the certificate's eligibility, the key's algorithm and Cryptography Provider, and the key's binding, and shows each refusal.

At each signing, the platform runs these checks again. A profile whose certificate expires, or whose key is later disabled, refuses every request until an operator enables the key again or selects a renewed certificate on the profile. A new certificate changes the fingerprint callers pin; see [Pin the signing certificate](./native-signing-api.md#pin-the-signing-certificate).

---

## Enabling the profile and the ILM Native API

A new Signing Profile starts disabled, with no protocol activated, whatever its workflow. Before the [ILM Native API](./native-signing-api.md) signs with a raw-signing profile, an operator:

1. Enables the profile. This needs `enable` on `signingProfiles`.
2. Activates the ILM Native API on it as a protocol. This needs `update` on `signingProfiles`. Activation is refused while the key is bound to another workflow.

Moving the profile to the Timestamping workflow deactivates the ILM Native API. Moving it between raw signing and content signing keeps the protocol activated.

---

## Items per request

The platform setting **Max Items per Request** caps the digests of one request, as it caps the documents of a content-signing request. An administrator sets it on the **Signing** tab of the [platform settings](/docs/certificate-key/settings/platform#signing-settings).

---

## Signing records

A raw-signing profile records its signatures under its [record policy](../signing-records.md#recording-policy-settings), one signing record for each digest:

| Toggle | What a raw-signing record stores |
|---|---|
| Request Metadata | The Signing Profile's name and version, the signature algorithm and the digest algorithm |
| Signature | The signature value |
| Data to Be Signed (DTBS) | The digest the caller sent |
| Signed Document | Not available. Raw signing produces no document |

Each record names the requester and the ILM Native API as its protocol. The platform writes the records after every signature of the request has verified, and before it returns them.

---

## Related pages

- [ILM Native API](./native-signing-api.md) — sign digests with the profile
- [Signing Profile](../signing-profile.md) — the configuration every workflow shares
- [Core API - Signing Profile](/api/core-signing-profile) — OpenAPI specification for managing `Signing Profiles`
