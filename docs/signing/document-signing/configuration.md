---
sidebar_position: 2
---

# Configuration

Document, code and custom signing are configured through a [`Signing Profile`](/docs/signing/signing-profile) in the same way. Select the **Signing Workflow Type** your signature family belongs to, such as **Document Signing** for PAdES. This page describes the settings these workflows add, the checks the platform runs when the profile is saved, and how the profile is opened to the [ILM Native API](./native-signing-api.md).

---

## Signing scheme and certificate

All three workflows use the **Managed · Static Key** scheme: the platform signs every document with the key of the profile's certificate.

The certificate must be eligible for these workflows:

- Its subject is an end entity.
- It carries a key-usage extension that includes `digitalSignature` or `nonRepudiation`.
- Its extended key usage, when present, names a purpose besides `id-kp-timeStamping`.
- It is issued and currently valid.
- Its issuer chain is complete in the inventory.
- Its key is active and can sign.

The platform checks eligibility when the profile is saved and again at each signing.

The certificate's key must not sign, or have signed, for a raw-signing profile. See [A key serves raw signing only](../raw-signing/configuration.md#a-key-serves-raw-signing-only).

Two optional settings narrow the eligible certificates further. Both are off by default, and the certificate list on the profile offers only the certificates that meet them.

| Field | Description |
|---|---|
| **Require Non-Repudiation** | The certificate's key usage must include `nonRepudiation` itself, rather than either of the two bits. Use it for a profile whose signatures express the signer's commitment. |
| **Required Extended Key Usages** | Extended key usage OIDs the certificate must all carry, such as `1.3.6.1.5.5.7.3.36`, the document-signing purpose of RFC 9336. Set it to the purpose your signatures must carry, because eligibility alone accepts an extended key usage that names an unrelated purpose, such as TLS server authentication. |

---

## Workflow properties

| Field | Required | Description |
|---|---|---|
| **Signature Formatting Connector** | Yes | A connector that serves the workflow type, such as the [PAdES Formatting Connector](./pades-formatting-connector/overview.md) for document signing. |
| **Signature Family** | Yes | A signature family the connector declares for the workflow type, such as PAdES. The family must accept the signature algorithm of the certificate's key. When the connector declares one family, the platform selects it and hides the field. |
| **Signature Level** | Yes | A level the connector declares for the family, such as PAdES-B-B (`SIGNED`) or PAdES-B-T (`TIMESTAMPED`). Every signature the profile produces reaches this level. When the family declares one level, the platform selects it and hides the field. |
| **Timestamp Source** | Required at `TIMESTAMPED` | A Timestamping Signing Profile that issues the signature's timestamp. See [Timestamp source](#timestamp-source). |
| **Connector attributes** | Depends on the connector | The values of the connector's attributes, which shape the signature. See [Connector attributes](#connector-attributes). |
| **Allowed Signing Request Attributes** | No | The permission groups and single attributes a signing request may set. Empty by default, which allows a request to set none. See [Signing request attributes](./signing-request-attributes.md). |

### Connector attributes

The formatting connector declares two kinds of attributes:

- A **signing profile attribute** is set only on the profile.
- A **signing request attribute** is set on the profile too, and a request the profile allows may override it. Its profile value is the value a request inherits.

Every attribute the connector marks as required needs a value on the profile. An attribute left unset takes the connector's own default. The connector's own documentation lists its attributes.

---

## Checks when the profile is saved

When the profile is saved, the platform checks the certificate, the connector, the family and level, the timestamp source and the attribute values, and shows each refusal.

The connector then checks the profile itself. The platform sends it the profile's values and allowed names, shows each error it reports, and stores the [document transfer modes](./overview.md#document-transfer-modes) it allows with the profile version.

---

## Timestamp source

A `TIMESTAMPED` profile names a Signing Profile of the Timestamping workflow as its timestamp source. The source must be enabled, use the Managed · Static Key scheme and have a default TSA policy OID, and it must issue timestamps the family can embed. A profile cannot name itself.

Prefer a source dedicated to these profiles over one that is often reconfigured. While profiles name a source, it is held in place:

- **Disabling** the source is refused while the latest version of any profile names the source, whether that profile is enabled or not. Editing that profile releases the hold: name another source, or set the profile's level to `SIGNED` and drop the source.
- **Deleting** the source is refused while any retained version of a profile names the source. An earlier version cannot be edited, so only deleting its profile releases the hold, and deleting the profile first requires deleting its [signing records](../signing-records.md).
- **Updating** the source is refused when the profiles naming the source could no longer use it or embed its timestamps.

---

## The ILM Native API

The [ILM Native API](./native-signing-api.md) signs with a document-signing profile only once an operator activates it on the profile as a protocol. Activating the protocol needs the permission to update the profile.

Moving the profile to a workflow that does not offer the ILM Native API deactivates the protocol. Moving it back leaves the protocol deactivated until an operator activates it again.

---

## Signing records

A document-signing profile records its signatures under its [record policy](../signing-records.md#recording-policy-settings), and every captured-content toggle applies. A record of a `TIMESTAMPED` signature also holds the serial numbers of its timestamp tokens, which identify the timestamp source's own records.

---

## Related pages

- [Signing request attributes](./signing-request-attributes.md) — what a request may set, and how it merges with the profile
- [Signing Profile](../signing-profile.md) — the configuration every workflow shares
- [Core API - Signing Profile](/api/core-signing-profile) — OpenAPI specification for managing `Signing Profiles`
