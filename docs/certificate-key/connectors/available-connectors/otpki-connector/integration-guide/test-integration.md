---
sidebar_position: 3
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Test integration

Run the following checks in order. Each one exercises a different part of the integration, so the first one that fails narrows down where the problem is. [Troubleshooting](troubleshooting.md) lists the causes of the most common failures.

## 1. Connection to OTPKI

Save the `Authority`, or run its connection check.

A successful result confirms that the connector reaches OTPKI, that the identity provider issued a token, that OTPKI accepted it, and that the role of the connector can read the certification authorities.

The check also refuses an OTPKI 1.0.x server, with a message that the server does not offer the OTPKI 2.0 API this connector release needs and that names connector 1.1.x, see [Compatibility](../overview.md#compatibility).

## 2. Attributes of the `RA Profile`

Open the form of the `RA Profile` and select the **Certificate Type** first.

The **End Entity Profile** list is populated from OTPKI once a certificate type is selected, and stays empty until then, which is not a sign of missing permissions. The **Certificate Profile** and **Certificate Authority** lists are populated when an end entity profile is selected. Populated lists confirm the read permissions on all three resources, and that the end entity profile has a certificate profile and a certification authority bound to it.

## 3. Certificate issuance

Issue a certificate from a certificate request through the `RA Profile`, see [Issue Certificate](https://docs.otilm.com/docs/certificate-key/quick-start/certificate-management/issue-certificate).

A successful issuance exercises the whole path: deriving the login ID, submitting the enrollment, in which OTPKI creates the end entity, and returning the certificate. The end entity appears in the OTPKI end entity list under the login ID that the `RA Profile` derived.

## 4. Certificate renewal

Renew the issued certificate with a new certificate request, see [Renew Certificate](https://docs.otilm.com/docs/certificate-key/quick-start/certificate-management/renew-certificate).

The renewal enrolls again against the end entity created during issuance. A certificate request is always required, renewal with the existing key is not supported.

A renewal straight after issuance is the normal case to test: the first issuance uses the end entity's request allowance, and the connector resets the end entity's status to **New** to renew it.

## 5. Certificate revocation

This step applies to X.509 certificates only. A CVC has no revocation, so the connector refuses to revoke one; skip this step on an `RA Profile` of type CVC.

Revoke the certificate with a revocation reason, see [Revoke Certificate](https://docs.otilm.com/docs/certificate-key/quick-start/certificate-management/revoke-certificate).

## 6. CA certificates

Download the certificate chain of the certification authority selected on the `RA Profile`.

The chain comes from OTPKI for that certification authority, and confirms that the platform can build and validate chains for the certificates it manages.

## 7. Pre-registration

This step applies to X.509 certificates only. Registration creates an X.509 end entity, so the connector refuses it on an `RA Profile` of type CVC, or on a CVC certification authority; skip this step for CVCs.

Register a certificate for a subject that has no certificate request yet.

Registration creates a placeholder in the platform and the matching end entity in OTPKI, without issuing anything. The placeholder reaches the `Registered` state, and is completed later through the normal issuance path against that same end entity. See [Registration lifecycle](https://docs.otilm.com/docs/certificate-key/concept-design/core-components/certificate#registration-lifecycle).

## 8. Existing certificates

Associate a certificate that the same OTPKI installation issued outside of the platform with the `RA Profile`.

The platform identifies it in OTPKI by its serial number, or a CVC by its holder reference, and records the identifier of the issued certificate on it, which lets the certificate be revoked through the platform afterwards, except a CVC, which has no revocation. When OTPKI links the certificate to an end entity, the platform also records that end entity and its login ID, which renewal enrolls against. If the end entity cannot be read, the association fails with that error. A CA certificate, an ephemeral certificate, or a certificate imported into OTPKI without issuance details cannot be associated, because OTPKI holds no issued certificate to match it to.

The association is refused when the certificate's certification authority, certificate profile or end entity profile differs from the `RA Profile`'s, and the message names the selection that differs. When OTPKI links an end entity, its current certification authority and certificate profile must match as well, because a renewal issues from them. The same check applies when a certificate is switched to another `RA Profile`.

:::info[Renewing an associated certificate]
An associated certificate can be renewed through the platform only if OTPKI accepts the password that the connector derives, which it does for an end entity that the connector created under the same `OTPKI_LOGIN_PASSWORD_KEY`, see [Password configuration](otpki/configure-profiles.md#password-configuration). OTPKI refuses it for an end entity whose password was set otherwise. A certificate that OTPKI holds without an end entity, such as an imported one, has nothing to renew against. Renew such a certificate where it was issued, or issue a new one through the `RA Profile`.
:::
