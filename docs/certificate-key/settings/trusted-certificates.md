---
sidebar_position: 32
---

# Trusted Certificates

`Trusted Certificates` lists every certificate the platform trusts, and what it trusts each one for. Every trusted certificate is a certificate of the [inventory](../concept-design/modules/certificate-inventory.md), so its expiry, validation, history and audit records are kept there like those of any other certificate. Trust is changed here or through the trusted certificate API, by users holding the `trustedCertificates` permission. On self-hosted deployments, platform trust is set in the deployment configuration instead, see [Platform trust on self-hosted deployments](#platform-trust-on-self-hosted-deployments).

## Purposes

A trusted certificate has one purpose or both:

| Purpose    | What it means                                                                                                                                                                                                                                                                                                                                |
|------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Validation | The certificate is a trust anchor when the platform [validates](../concept-design/core-components/certificate.md#validation) inventory certificates. Validation accepts a CA, root or intermediate, only when the CA itself is trusted for validation: a CA without validation trust is `Invalid`, and so is every certificate whose chain contains one. Adding or removing validation trust revalidates the certificates that chain to the certificate at once. The inventory's **Trusted CA** column and filter show this purpose. |
| Platform   | `Core`, `Auth` and the connectors trust the certificate when they connect to other systems over TLS. `Auth` and the ingress also check client certificates against platform trust, so certificates issued by a CA trusted for the platform are accepted for [certificate sign-in](../installation-guide/deployment/client-certificate-authentication.md). Sign-in still needs a user associated with the client certificate. |

In this section, trust for outgoing connections and trust for certificate sign-in cannot be set apart: a CA trusted for the platform is trusted for both.

### What can be trusted

The same rules apply to both purposes. A certificate can be trusted when it is:

- an X.509 CA certificate or a self-signed certificate
- not archived
- not expired, and valid for at least one more hour
- not trusted yet

These rules apply when trust is added, and all but the last when an update adds a purpose. Trust that already exists is never removed by them: a certificate that expires stays trusted until someone removes it, and the list warns about it. On self-hosted deployments, the certificates of the deployment configuration are trusted for the platform whatever they are, see [Platform trust on self-hosted deployments](#platform-trust-on-self-hosted-deployments).

## Who may change trust

Trust is guarded by the `Trusted Certificates` resource (`trustedCertificates`) in [Roles and Permissions](../concept-design/architecture/access-control/roles-permissions.md). The resource has no object-level permissions, so a role's grants on the resource decide for every trusted certificate.

| Action   | Allows                                                                                                         |
|----------|----------------------------------------------------------------------------------------------------------------|
| `list`   | Opening the section and listing and filtering it; the section's entry in the Settings menu needs this action, not the permission to Settings |
| `detail` | Reading one trusted certificate through the API                                                              |
| `create` | [Add](#add-trusted-certificates)                                                                              |
| `update` | [Update](#update-purposes) the purposes, and Re-apply and Retry of [platform states](#platform-states)        |
| `delete` | [Remove](#remove-trust)                                                                                       |

Adding a certificate from a file also needs the `create` action on certificates, since the file is added to the inventory like any upload.

Owning, uploading or updating a certificate does not let a user change its trust. The certificate detail shows a read-only **Trusted for** row to everyone who can open the certificate: the purposes and, on the SaaS platform, the platform state. A user who may list trusted certificates also gets a **Manage** link to the section, and a user who may also add them gets a **Trust…** link on a CA or self-signed certificate that is not trusted and not archived, which opens [Add](#add-trusted-certificates) with the certificate selected.

## The list

The list shows one row per trusted certificate: its subject DN, linking to the certificate in the inventory, its issuer DN, serial number, purposes, expiry date, the status badges below and, on the SaaS platform, its [platform state](#platform-states). The fingerprint and the other properties of a certificate are on its detail in the inventory.

| Status            | When it is shown                                                                                                                                                                                                                                                                                                           |
|-------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Archived          | The certificate is archived. It stays trusted and can be removed, but no purpose can be added to it until it is unarchived.                                                                                                                                                                                                 |
| Expired           | The expiry date has passed. The certificate stays trusted until it is removed.                                                                                                                                                                                                                                             |
| Expires in N days | The certificate expires within the expiring threshold that validation uses for it: the threshold of its RA profile when the profile has validation settings of its own, otherwise the one in [Certificates Settings](platform.md#certificates-settings), 30 days when none is set. |

The list is paged, filtered and sorted over all trusted certificates, not only the page shown. It can be filtered by subject DN, issuer DN, serial number, fingerprint, purpose, platform state, archived and expiry date, and sorted by subject, issuer, serial number and expiry date, by subject first. Archived certificates stay in the list unless filtered out, since the expiry warning is the only expiry signal an archived trust anchor gets.

Refreshing the list also updates the platform state of the rows that are in the middle of a change.

{/* Screenshot placeholder: the Trusted Certificates list on a self-hosted deployment, with a certificate of the deployment configuration (locked Platform chip) and a certificate trusted for validation. */}

## Add trusted certificates

**Add trusted certificates** opens a dialog with two tabs:

- **From inventory** lists the X.509 CA and self-signed certificates of the inventory that are not archived and not trusted yet, and that the user may see. Search by subject, tick one or more certificates, also across pages and searches, and add them all at once.
- **Upload file** adds one certificate from a file. The tab is shown only to users who may also create certificates. A certificate that is already in the inventory is trusted under the same rules as one picked from the inventory, so an archived one is refused. Any other is first uploaded to the inventory like any upload, so upload triggers run and, when the **Automatic Ownership** switch of [Certificates Settings](platform.md#certificates-settings) is on, the user becomes its owner. A file that cannot be trusted is refused before anything is stored, so it leaves nothing in the inventory.

On the SaaS platform, the dialog offers the purposes, with **Validation** ticked by default. Elsewhere it offers none, and every certificate added is trusted for validation.

Each certificate is checked and added on its own. A certificate that cannot be trusted is listed in the dialog with the reason, and the others are added. Every change of trust is recorded in the audit log, under the `Trusted Certificates` resource.

{/* Screenshot placeholder: the Add dialog, From inventory tab, with two certificates ticked and the purposes shown. */}

## Update purposes

**Update purposes** sets the purposes of the selected certificates. When they have different purposes, only the purposes they share are ticked, and the purposes chosen are set on all of them.

- Adding a purpose checks the certificate against [What can be trusted](#what-can-be-trusted), so an archived or expired certificate is refused.
- Removing the validation purpose ends validation trust at once and revalidates the certificates that chain to the certificate.
- Unticking both purposes is refused: use [Remove trust](#remove-trust) instead.

Update is offered where a certificate can have more than one purpose: on the SaaS platform, and on a self-hosted deployment whose deployment configuration has a trusted certificate bundle. Elsewhere every certificate is trusted for validation alone, and Remove trust is the way to change that.

## Remove trust

**Remove trust** removes trust from the selected certificates. The certificates stay in the inventory.

Validation trust ends at once, and the certificates that chain to a removed certificate are revalidated, so certificates that relied on it as their trust anchor become `Invalid`. On the SaaS platform, platform trust ends when the platform has applied the change; until then the row shows `Removing`, and it leaves the list once the platform no longer trusts the certificate.

## Rotate a trusted certificate

Trust is never moved from one certificate to another. To rotate a trusted CA, add the new certificate with the same purposes, keep both trusted while certificates of both are in use, and remove the old one once nothing chains to it anymore or it has expired. Adding a certificate never changes the trust of any other, so there is no moment in which neither is trusted. The `Expires in N days` badge is the reminder to start. On a self-hosted deployment, platform trust is rotated in the deployment configuration instead, see [Rotate CAs](../installation-guide/deployment/client-certificate-authentication.md#rotate-cas).

## Trusted certificates in the inventory

- A trusted certificate cannot be deleted from the inventory until its trust is removed and, on the SaaS platform, its row has left the list. The delete is refused with "Certificate is trusted. Remove trust first." A certificate of the [deployment configuration](#platform-trust-on-self-hosted-deployments) cannot be deleted until it leaves the deployment configuration, and the refusal reads "Certificate is trusted by the platform through the deployment configuration." A bulk delete skips trusted certificates and sends the user a notification for each one it skipped.
- Archiving a trusted certificate keeps its trust, and the certificates it issued keep validating. The section still lists it, marked `Archived`.
- The inventory can be filtered by what a certificate is trusted for, see [Certificate Inventory](../concept-design/modules/certificate-inventory.md#trust).

## Expiry notifications

The `Certificate expiring` [event](../concept-design/core-components/workflow/event.md#supported-events) is raised for a trusted certificate under the same conditions as for any other certificate of the inventory: it is not archived, it has no valid replacement, and its validation status is `Expiring`. A CA reaches that status only while it validates, which needs it and every CA above it to be trusted for validation, see [Purposes](#purposes).

A CA or self-signed certificate trusted only for the platform is `Invalid` in validation, so the event is not raised for it. That includes the CAs of the deployment configuration, which are trusted only for the platform until someone also trusts them for validation. For them, the `Expires in N days` badge in this section is the expiry warning.

Certificates that the platform stored in the inventory on its own, from the SaaS platform's trust list on upgrade or at a later check, or from the deployment configuration, have no owner, group or RA profile. A notification for them reaches nobody through the owner, and only a trigger in the [platform events settings](events.md) applies to them; send it to a user, a group or a role. A certificate that was already in the inventory is linked as it is and keeps its owner, groups and RA profile.

## Platform trust on the SaaS platform

On the SaaS platform, platform trust is managed in this section. Each Add, Update, Remove or Re-apply that changes platform trust ends in one platform deployment, however many certificates it changes, and the list shows when the change is in effect.

### Platform states

| State               | Meaning                                                                                         | What to do                                                                          |
|---------------------|-------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------|
| Pending             | Stored, not yet applied by the platform.                                                        | Wait, and refresh the list.                                                         |
| Applying            | A platform deployment carrying the certificate is running.                                      | Wait, and refresh the list.                                                         |
| Applied             | The platform trusts the certificate.                                                            | Nothing.                                                                            |
| Failed              | The last platform deployment carrying the certificate failed, or the platform refused the certificate. | **Re-apply** starts a new deployment. If it fails again, contact support with the ID of the [last platform deployment](#last-platform-deployment). |
| Removing            | Removal requested; the platform deployment that drops the certificate has not finished.          | Wait. Once the platform no longer trusts the certificate, the row leaves the list, or keeps only the **Validation** purpose when it has it. |
| Removal Failed      | The platform deployment that should have dropped the certificate failed. The platform may still trust it. | **Retry** applies the removal again.                                        |
| Missing on Platform | Trusted in this section, but the platform no longer trusts the certificate, for example because it was removed on the platform's side. The certificate keeps its purposes. | **Re-apply** sends it to the platform again, or **Remove** the trust. |
| Unknown             | The platform has not been reachable since the change, or does not report the state.            | Wait. The banner above the list says which.                                         |

Re-apply and Retry need the `update` action. A state the platform reports never removes a purpose: a certificate removed on the platform's side stays trusted here and shows `Missing on Platform` until someone acts. A certificate the platform trusts but this section does not is imported at the next check: it is added with the **Platform** purpose, or gains that purpose when it is trusted here for validation only.

The platform's state is compared with the section when `Core` starts, every hour and before every Re-apply. The line under the list says when the state was last checked. A banner above the list shows when the comparison itself has a problem:

| Banner                                                              | Meaning                                                                                                                       |
|---------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------|
| "Platform trust not loaded yet."                                    | After the upgrade, the certificates the platform already trusted appear after the first successful check. Validation trust works as usual. |
| "Platform unreachable since *time*."                                | The last check failed. A change the platform did not receive shows `Failed` or `Removal Failed`; **Re-apply** or **Retry** sends it once the platform answers. |
| "The platform does not report the state of trusted certificates yet." | The platform answers but reports no state, so the rows show `Unknown`.                                                      |

### Last platform deployment

The line under the list names the last platform deployment of trusted certificates, with its state (`In Progress`, `Succeeded` or `Failed`), when it started and, once it has ended, when it finished. When it failed, it is shown above the list instead. The deployment ID is the reference to quote when you contact the platform's support; the platform's own error text is not shown in the section. Re-apply on a failed row starts a new deployment.

## Platform trust on self-hosted deployments

On a self-hosted deployment, platform trust is set in the deployment configuration: the trusted certificate bundle in the Helm values, in the `Platform` resource of the Kubernetes Operator or in the menu of the virtual appliance, see [Create Trusted Certificates](../installation-guide/create-trusted-certificates.md). The certificates of the bundle are rows of this list and certificates of the inventory:

- Their **Platform** purpose carries a lock and the tooltip "From the deployment configuration", and follows the bundle at each start of `Core`, see [The bundle in the platform](../installation-guide/create-trusted-certificates.md#the-bundle-in-the-platform).
- Their platform trust cannot be changed here. **Add** offers validation trust only. In **Update**, the **Platform** checkbox is disabled and shows the value of the selected rows, so only **Validation** can change. **Remove** keeps the rows with the platform purpose and lists them as kept, and it is disabled when every selected row has it.
- Their validation trust is managed here like that of any other certificate, so a CA of the bundle can also be made a trust anchor for validation.

The line under the list repeats where platform trust is changed: "Platform trust comes from the deployment configuration and cannot be changed here. Change it in your Helm values or the Platform resource; it applies at the next start." There is no platform state and no platform deployment on a self-hosted deployment.

The list shows the bundle `Core` read at its last start. Another service can be given a bundle of its own, see [Helm](../installation-guide/create-trusted-certificates.md#helm), and the TLS terminator can have client CAs of its own; neither is shown here.

Each `Core` instance trusts the bundle it read at its own start. During a rolling update that removes a CA, the first `Core` instance to restart syncs the list, so the list can show the CA as no longer trusted for the platform while instances that have not restarted yet still trust it. When several `Core` instances start with different bundles, the last one to start decides what the list shows.

The sync runs only while the `Core` property `provisioning.trusted-certificates.reconcile-on-startup` is on, which is the default. To turn it off, set the environment variable `PROVISIONING_TRUSTEDCERTIFICATES_RECONCILEONSTARTUP` of `Core` to `false`, see [Configuration and Settings](overview.md). With it off, a changed bundle still changes `Core`'s own trust at the next start, but the list keeps the previous set until `Core` starts with the property on.

A banner above the list shows when the bundle could not be synced:

| Banner                                                           | Meaning                                                                                                                                                                                 |
|------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| "The deployment's trusted certificates are not synced yet."       | `Core` has not completed a sync of the bundle since the upgrade.                                                                                                                       |
| "Syncing the deployment's trusted certificates failed at the last start." | The last start could not sync every certificate of the bundle. The changes that succeeded are kept, `Core`'s log names the cause, and the next start of `Core` tries again. |

## API

The section uses the trusted certificate API, `/v2/trustedCertificates`, which covers both purposes; see the [Trusted Certificate API](/api/core-trusted-certificate). The previous `/v1/trustedCertificates` and the `trustedCa` field of the certificate update call are deprecated, and are removed in the release after 2.21.0. Until then:

- On the SaaS platform, v1 lists, adds and deletes platform trust under the identifiers clients already hold. Adding refuses what [Add](#add-trusted-certificates) refuses and a file with more than one certificate, stores the certificate in the inventory, and needs the permission to create certificates. Deleting removes platform trust only. Issuer and subject may be written differently than before. Right after the upgrade, v1 asks the client to try again later, until the platform's trust has been imported.
- On a self-hosted deployment, v1 lists no certificate, and adding is refused with "Platform trust is not managed in this deployment".
- Setting `trustedCa` needs the `update` action on `trustedCertificates` besides the permission to update the certificate, and setting it to `true` refuses what Add refuses.
