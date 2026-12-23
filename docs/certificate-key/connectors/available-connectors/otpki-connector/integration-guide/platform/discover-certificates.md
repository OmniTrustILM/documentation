---
sidebar_position: 3
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Discover certificates

The OTPKI Connector also implements the [Discovery Provider v2](https://docs.otilm.com/docs/certificate-key/connectors/provider-interfaces/discovery-provider-v2) interface. A discovery through it brings the X.509 certificates and card-verifiable certificates (CVCs) that OTPKI stores into the certificate inventory, including the certificates imported into OTPKI. It needs platform release 2.21.0 or later.

Create a `Discovery` for certificates on the OTPKI Connector, see [Create Discovery](https://docs.otilm.com/docs/certificate-key/quick-start/certificate-discovery/create-discovery) for the general procedure. The connector adds the settings below on the **Connector Attributes** tab. Only **OTPKI authority** is required; the other settings narrow the discovery and can stay empty.

## OTPKI authority

The discovery reaches OTPKI through an existing OTPKI `Authority`, created as described in [Create Authority](create-authority.md). It uses the connection, OAuth client and TLS trust of that `Authority`, so the role described in [Create Role and Permissions](../otpki/create-role.md) already covers it, and a secret rotated on the `Authority` applies from the discovery's next call to OTPKI.

The **OTPKI authority** list offers every `Authority` in the platform. One created on another connector does not carry an OTPKI connection: its certification authorities and certificate profiles cannot be listed, and the discovery is refused when it starts.

A connector upgraded from an earlier release is offered for discovery only once it has been reconnected, see [Upgrading the connector](../../overview.md#upgrading-the-connector). A discovery that was already running when the connector was upgraded from a release without CVC discovery finishes with its original scope, X.509 certificates only.

## Certification authorities, profiles and protocols

**Certificate authorities**, **Certificate profiles** and **Issuing protocols** narrow the discovery to the certificates issued that way. The first two lists are filled from OTPKI once the `Authority` is picked, and offer X.509 and CVC certification authorities, and the certificate profiles whose purpose is end entity.

A certificate must match every list that is filled, and an empty list does not narrow anything. The selections match the issuance details that OTPKI keeps with a certificate. OTPKI records them for the end entity certificates it issues, and keeps them for imported certificates that carry them, so CA certificates and certificates imported without such details are left out of a discovery that uses any selection. A discovery is refused when it starts if a selected certification authority or certificate profile no longer exists in OTPKI.

:::info[OTPKI 2.1.3 or later]
The selections need OTPKI 2.1.3 or later, because earlier releases cannot filter certificates by how they were issued. Against an older OTPKI, a discovery that uses any of them is refused when it starts.
:::

## Issue dates, expired and revoked certificates

**Issued from** and **Issued before** select certificates by the start of their validity: a certificate that becomes valid at the Issued from moment is included, and one that becomes valid at the Issued before moment is not. The validity of a CVC starts on its effective date. Either bound can stay empty. When both are set, Issued from must be earlier than Issued before, or the discovery is refused when it starts.

**Skip expired certificates** leaves out the certificates whose validity ended before the discovery started. A CVC counts as expired from 00:00 UTC on its expiration date, so a discovery that starts on the last valid day of a CVC leaves it out. **Skip revoked certificates** leaves out the certificates revoked in OTPKI. Only revocations made in OTPKI count: an imported certificate that its issuer revoked elsewhere is still discovered.

:::info[Certificates without validity dates]
With **Issued from**, **Issued before** or **Skip expired certificates** set, certificates that OTPKI stores without validity dates are not discovered. OTPKI leaves the dates empty for a certificate that it first stored as part of another certificate's chain, typically an issuer above its own certification authorities, and keeps them empty even after it stores that certificate on its own. A discovery without dates, without **Skip expired certificates** and without selections finds them.
:::

## What a discovery finds

A discovery reads what OTPKI stored when the discovery started. Certificates stored while it runs are left for the next discovery. Certificates that OTPKI does not store, such as [ephemeral certificates](../otpki/configure-profiles.md#ephemeral-certificates-and-end-entities), cannot be discovered, and SSH certificates are not read.

The discovery reports its progress as the number of certificates read, out of those matching the discovery that OTPKI held when it started. It can be stopped and resumed, and it continues after a restart of the connector. Following, stopping, resuming and cancelling a discovery work as for any other discovery, see [Check Discovery Status](https://docs.otilm.com/docs/certificate-key/quick-start/certificate-discovery/check-discovery#stop-resume-or-cancel-a-discovery) and [Discovery status](https://docs.otilm.com/docs/certificate-key/concept-design/modules/discovery#discovery-status).

A discovered certificate that OTPKI issued can be associated with an `RA Profile` of the OTPKI `Authority` whose selections match it, so that it can be renewed where [Existing certificates](../test-integration.md#8-existing-certificates) allows, and revoked unless it is a CVC. CA certificates and imported certificates without issuance details cannot be associated.

[Troubleshooting](../troubleshooting.md#discovery) lists the causes of a discovery that is refused or does not find a certificate.
