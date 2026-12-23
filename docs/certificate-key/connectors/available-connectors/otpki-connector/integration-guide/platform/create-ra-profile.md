---
sidebar_position: 2
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Create RA profile

An [`RA Profile`](https://docs.otilm.com/docs/certificate-key/concept-design/core-components/ra-profile) selects the type of the certificates and the OTPKI profiles that they are issued from, and decides how the end entity created for each certificate is named.

Create the `RA Profile` and select the `Authority` from the previous step on it, see [Create RA Profile](https://docs.otilm.com/docs/certificate-key/quick-start/certificate-management/create-ra-profile) for the general procedure. Creating the `RA Profile` does not put it into service, it has to be enabled before certificates can be issued through it.

## Select the OTPKI profiles

| Attribute             | Required | Description                                                                     |
|-----------------------|----------|-----------------------------------------------------------------------------------|
| Certificate Type      | Yes      | X.509 or CVC, the type of the certificates that the `RA Profile` issues           |
| End Entity Profile    | Yes      | The OTPKI end entity profile that certificates are enrolled through              |
| Certificate Profile   | Yes      | The OTPKI certificate profile used as the template for the certificates          |
| Certificate Authority | Yes      | The OTPKI certification authority that signs the certificates                    |

Select the certificate type first. The other three lists then offer only entries of that type, and the `RA Profile` issues only that type: a CVC request through an `RA Profile` of type X.509 is refused, and so is the reverse.

The platform does not preselect a certificate type, so the **End Entity Profile** list stays empty until one is chosen. An empty list before the type is selected is expected, not a permissions problem. An `RA Profile` saved without a certificate type, for example by an earlier connector release, issues X.509 certificates, and needs the type chosen the next time it is edited.

Then select the end entity profile. The certificate profile and the certification authority are then offered only with the values that the selected end entity profile allows, as configured in [Configure CA and Profiles](../otpki/configure-profiles.md).

The lists offer only what the connector can issue from:

- OTPKI also operates SSH certification authorities, which the connector does not use.
- The **Certificate Profile** list offers only certificate profiles whose purpose is end entity, because OTPKI would issue a CA certificate from a sub-CA profile.
- The **Certificate Authority** list leaves out certification authorities that cannot sign: expired, revoked, waiting for their certificate response, or external (imported without a signing key). An offline certification authority is offered with "(offline)" after its name. For CVCs, select a document verifier (DV): the list also offers CVCAs, which cannot issue certificates to terminals.

The platform stores the name shown when the selection was made, so an `RA Profile` saved while its certification authority was offline keeps showing "(offline)" until the certification authority is selected again on the `RA Profile`. The selection itself keeps working.

## Configure the login ID

Every certificate issued through the `RA Profile` gets an end entity in OTPKI, identified by its **login ID**. The login ID is derived for each issuance from the settings below.

| Attribute         | Required | Description                                                     |
|-------------------|----------|-------------------------------------------------------------------|
| Login ID strategy | Yes      | How the login ID is derived                                      |
| Username prefix   | No       | Text inserted before the derived value                           |
| Username postfix  | No       | Text inserted after the derived value                            |

The available strategies are:

| Strategy                   | Login ID                                             | Additional input        |
|----------------------------|------------------------------------------------------|-------------------------|
| Login ID from CN           | The `CN` of the certificate request subject          | —                       |
| Login ID from DN attribute | A named attribute of the certificate request subject | Login ID DN attribute   |
| Custom login ID            | A fixed value used for every certificate             | Login ID custom value   |
| Random login ID            | A random 16 character value                          | —                       |

Selecting a strategy reveals the additional input it needs, if any.

For a CVC request, the strategy does not apply: the login ID is the holder reference of the request, between the username prefix and postfix, so each holder reference gets an end entity of its own.

The final login ID is the username prefix, the derived value, and the username postfix joined together, and it must be between 3 and 64 bytes long. A value outside that range is rejected before the request reaches OTPKI. Characters outside the ASCII range count as more than one byte.

Set a prefix or postfix here rather than on the end entity profile in OTPKI, which would add it twice, see [Login ID configuration](../otpki/configure-profiles.md#login-id-configuration).

:::warning[Login IDs are unique in OTPKI]
A login ID identifies one end entity across the whole OTPKI installation, and issuing a certificate creates a new end entity. A login ID that is already taken therefore fails.

Each strategy allows as many certificates as it produces distinct login IDs:

- **Random login ID** produces a new value every time, so it suits any `RA Profile`, including one that issues in volume.
- **Login ID from CN** and **Login ID from DN attribute** allow one certificate per distinct value in the certificate request, so they suit profiles where each subject is certified once.
- **Custom login ID** produces one value in total, so it suits a profile that issues a single certificate, or one that renews the certificate of an end entity it registered earlier.
:::

:::info[Certificate requests in CRMF format]
The subject cannot be read from a certificate request in CRMF format, so an `RA Profile` used for CRMF enrollment must use **Custom login ID** or **Random login ID**. The strategies that derive the login ID from the subject reject a CRMF request.
:::

The login ID and the end entity are recorded on the certificate when it is issued, and are reused when the certificate is later renewed or revoked through the platform.

## Certificate operations

The `RA Profile` needs no further configuration for issuing, renewing, revoking, or registering certificates. Those operations take the certificate request, the revocation reason, or the subject from the request itself, together with the settings above.

Revocation and registration are for X.509 certificates only. The connector refuses to revoke a CVC, because the format has no revocation, and refuses to register through an `RA Profile` of type CVC, because registration creates an X.509 end entity. Issue a CVC directly instead of registering it first.
