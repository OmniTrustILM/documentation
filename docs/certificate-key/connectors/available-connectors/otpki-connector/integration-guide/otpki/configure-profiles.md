---
sidebar_position: 3
sidebar_label: "Configure CA and profiles"
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Configure CA and profiles

The connector issues certificates through an OTPKI **end entity profile**, which binds a **certificate profile** to a **certification authority**. All three must exist, and the end entity profile must accept what the connector supplies for each end entity it creates.

## Certification authority

Create or import the certification authority that signs the certificates. It must be an X.509 or CVC certification authority that holds its signing key in OTPKI; the connector does not issue from SSH certification authorities. See [Certificate Authorities](https://docs.otpki.com/docs/operations/issuance-and-revocation/certificate-authorities/).

An issuance on a certification authority that is not active waits or fails, see [Inactive certification authority](#inactive-certification-authority).

## Certificate profile

Create the certificate profile that describes the certificates to be issued, such as their validity, key usages, and extensions. Set its purpose to end entity: the `RA Profile` offers no other certificate profile. See [Certificate Profiles](https://docs.otpki.com/docs/operations/issuance-and-revocation/certificate-profiles/).

The key types and sizes that the certificate profile allows must include those of the certificate requests submitted through the platform. OTPKI refuses a request with any other key, and reports it with a generic message that the certificate authority data is invalid.

If the certificate profile restricts the certification authorities it may be used with, include the certification authority above in that list. OTPKI applies the restrictions of the certificate profile and of the end entity profile together, and an `RA Profile` in the platform is built only from the lists of the end entity profile. A combination that the certificate profile does not allow can therefore be selected in the platform and fails at issuance.

If the certificates carry subject alternative names or other extensions taken from the certificate request, allow the certificate profile to override extensions from the request. The platform submits the certificate request as it is, so anything the certificate profile does not take from the request is left out of the issued certificate.

## Ephemeral certificates and end entities

OTPKI can be told to keep less of what it issues. Each of these settings limits what the platform can do with a certificate later:

- **Ephemeral certificates.** A certification authority or a certificate profile with ephemeral certificates enabled issues certificates that OTPKI does not store. The platform can issue them, but it cannot revoke or identify them later, and a discovery does not find them.
- **Ephemeral end entities.** A certification authority with ephemeral end entities keeps no end entity. The platform can issue certificates through it, but a renewal is refused with a message to issue a new certificate instead, and a registration is refused, because it would leave nothing to issue against. An approval cannot complete on such a certification authority either: OTPKI cannot record the approved request for an end entity it does not keep, so the request fails after it is approved. An issuance on such a certification authority is refused while it is not active, instead of waiting.

Use these settings only for certificates that are replaced by new ones rather than renewed, and that never need to be revoked through the platform.

## End entity profile

Create the end entity profile and configure the following sections so that the connector can enroll through it. See [End Entity Profiles](https://docs.otpki.com/docs/operations/enrollment/end-entity-profiles/).

### Certificate profile and CA settings

Add the certificate profile and the certification authority above to the available lists, and select a default for each. OTPKI requires both defaults to save the profile.

The `RA Profile` in the platform offers only the certificate profiles and certification authorities that the selected end entity profile allows.

### Login ID configuration

The connector derives a login ID for every end entity it creates and supplies it to OTPKI. Configure the profile accordingly:

- The login ID must **not** be auto-generated. OTPKI silently replaces a supplied login ID with a random value when auto-generation is enabled, so the end entity is not named the way the `RA Profile` defines, and the login ID recorded with the certificate in the platform does not identify it in OTPKI.
- If the profile validates the login ID with a regular expression, the values that the `RA Profile` derives, including its username prefix and postfix, must match it.
- Do not set a login ID prefix or suffix on the profile. OTPKI 2.x applies the end entity profile twice to an end entity that the connector creates, so a prefix or suffix set here is added twice, and the regular expression is checked against the value that already carries it. Set the **Username prefix** and **Username postfix** of the `RA Profile` instead, see [Configure the login ID](../platform/create-ra-profile.md#configure-the-login-id).

### Subject configuration

The connector builds the end entity from the subject of the certificate request, and supplies no subject alternative names with it. A subject alternative name attribute that the profile marks as required, and for which it defines no default value, therefore rejects every issuance.

Leave such attributes optional, or give them a default value, and take the subject alternative names of the issued certificate from the certificate request through the certificate profile instead.

### Request limits

An end entity may enroll as many times as its profile allows, once by default. Renewing a certificate through the platform enrolls again against the same end entity, and works at that default: once the allowance is used, the connector resets the end entity's status to **New**, which reapplies it. When that reset needs approval, the renewal is refused, see [Approvals](#approvals).

### Password configuration

The connector sets a password on every end entity it creates:

- The password must **not** be auto-generated. OTPKI would replace the supplied password, and the value the connector derives would then no longer match the end entity, so operations that authenticate with it fail.
- If the profile enforces a minimum password strength, the password the connector supplies must satisfy it.

The value is derived from the end entity's login ID, so the connector never stores it and can recompute it for any later operation. When the `OTPKI_LOGIN_PASSWORD_KEY` environment variable is set on the connector, the password is derived from the login ID with that key. When it is unset, the password is the login ID itself.

The key is set when the connector is deployed, from a Kubernetes `Secret` with the key `login_password_key`, see [Login password key](../../deployment/index.md#login-password-key).

:::warning[The key cannot be rotated]
OTPKI checks the password on every enrollment against the one stored when the end entity was created. Setting, changing, or removing `OTPKI_LOGIN_PASSWORD_KEY` therefore makes renewal, and the issuance of a registered certificate, fail for every end entity created under the previous setting.

Set the key before the first certificate is issued or registered, keep it with the connector's other secrets, and always set it in production: without it, the password is the login ID, which is not secret.
:::

#### Password expiration

A password expiration on the end entity profile retires an end entity that does not enroll within that time, counted from its creation or from its last enrollment, and OTPKI clears its password. The next enrollment against it, whether it issues a registered certificate or renews one, is refused with a message that names the end entity.

The retired end entity keeps its login ID, and a new registration usually derives the same one, so delete the end entity in OTPKI before the certificate is registered or issued again. A renewal cannot recover it: issue a new certificate instead.

Where certificates are renewed less often than the password expiration allows, raise it, or set it to 0.

## Approvals

In OTPKI 2.x, the end entity profile carries no approval profile. Whether a request waits for an approver is decided by the certificate profile's approval profile for adding or editing end entities, with that of the certification authority as the fallback. The `RA Profile` lists offer certificate profiles and certification authorities with an approval profile like any other. For more information, refer to [Approval Profiles](https://docs.otpki.com/docs/operations/administration/approval-workflows/approval-profiles/).

When an approval applies, OTPKI holds each new certificate and each registration as a work item for an approver. The platform keeps the certificate in `Pending Issue`, or the registration in `Pending Registration`, see [Asynchronous operations](https://docs.otilm.com/docs/certificate-key/concept-design/core-components/certificate#asynchronous-operations), and follows it until OTPKI decides: an approved certificate is issued and an approved registration is completed without anything further to do in the platform, and a rejected request fails with OTPKI's reason. This approval happens in OTPKI, not through the platform's own approvals.

:::info[Reconnect after an upgrade]
After upgrading the connector, reconnect it in the platform, or pending requests are not followed, see [Upgrading the connector](../../overview.md#upgrading-the-connector).
:::

The rest of the flow follows from what OTPKI allows:

- **Failed requests.** A request that fails after it was approved also fails in the platform with OTPKI's reason. When OTPKI could not apply the approval, reject its work item rather than retrying it there: a retried approval creates an end entity that no certificate in the platform follows, and that end entity holds its login ID. When the approval created the end entity and the issuance then failed, for example on a key that the certificate profile does not allow, delete that end entity before the certificate is requested again.
- **No cancel.** OTPKI has no cancel operation, so the platform refuses to cancel a pending issuance, and it offers no cancel for a pending registration. Decide either one in OTPKI instead.
- **Renewal.** A renewal enrolls against an existing end entity and is never held for approval, but the reset that lets a spent end entity renew can be, see [Request limits](#request-limits). OTPKI holds that reset as a work item that leads to no certificate, so the connector refuses the renewal with a message that says what to do in OTPKI: approve the work item, then renew again. While the reset waits, the end entity has no request allowance, and each retry of the renewal files another work item.
- **CVC renewal with a new holder reference.** A CVC renewal whose request carries a holder reference other than the end entity's, for example with the next sequence number for a new key, first updates the end entity's holder reference. When an approval applies, OTPKI holds that update as a work item and applies nothing, so the connector refuses the renewal before enrolling, even if the end entity still has its request allowance. Approve the holder reference update in OTPKI, then renew again. Each retry while the update waits files another work item.
- **Revocation.** A revocation approval profile in OTPKI applies to revoking certification authorities and end entities, not to the certificate revocations the platform requests, so those are never held.
- **Ephemeral end entities.** An approval cannot complete on a certification authority with ephemeral end entities, see [Ephemeral certificates and end entities](#ephemeral-certificates-and-end-entities).

## Inactive certification authority

OTPKI defers an issuance or renewal on a certification authority that is not active. The platform accepts it as pending, the same way as a request held for approval, and how it ends depends on why the certification authority is inactive:

- On an offline or expired certification authority, the request keeps waiting, and completes once the certification authority is active again.
- On a revoked certification authority, or one that holds no signing key in OTPKI, the request fails, because it can never be issued.

The platform cannot cancel a waiting request. When the certification authority will not be active again, or the request failed, issue a new certificate through an `RA Profile` with another certification authority: a renewal, and the issuance of a registered certificate, keep the certification authority that OTPKI holds for the end entity. OTPKI created the end entity of a new issuance before deferring it, and that end entity keeps its login ID, so delete it in OTPKI first unless the new `RA Profile` derives another login ID.

The `RA Profile` does not offer a certification authority that cannot sign, and marks an offline one, see [Create RA Profile](../platform/create-ra-profile.md#select-the-otpki-profiles). A request can still end up waiting on a certification authority that went offline or expired after the `RA Profile` was saved.
