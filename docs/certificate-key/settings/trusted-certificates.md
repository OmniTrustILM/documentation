---
sidebar_position: 32
---

# Trusted Certificates

Open **Settings > Trusted Certificates** to see which certificates ILM trusts and for what purpose. The list links each certificate to its record in the [inventory](../concept-design/modules/certificate-inventory.md). Managing trust requires the relevant [Trusted Certificates permission](#who-may-change-trust). Set platform trust for a [self-hosted deployment](#platform-trust-on-self-hosted-deployments) in its deployment configuration.

## Purposes

A trusted certificate has one purpose or both:

| Purpose    | What it means                                                                                                                                                                                                                                                                                                                                |
|------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Validation | The certificate is a trust anchor when the platform [validates](../concept-design/core-components/certificate/x509.md#validation) inventory certificates. Validation accepts a CA, root or intermediate, only when the CA itself is trusted for validation: a CA without validation trust is `Invalid`, and so is every certificate whose chain contains one. Adding or removing validation trust queues revalidation for certificates that chain to it. The inventory's **Trusted CA** column and filter show this purpose. |
| Platform   | ILM services and connectors can use this trust for TLS connections. A CA in the platform trust bundle can also be used for [certificate sign-in](../installation-guide/deployment/client-certificate-authentication.md). The TLS terminator must accept the client certificate, and the certificate must be associated with an enabled ILM user. |

Before adding platform trust, check which outgoing TLS connections and certificate sign-in paths will use that CA.

### What can be trusted

The same rules apply to both purposes. A certificate can be trusted when it is:

- an X.509 root CA, intermediate CA, or self-signed end-entity certificate
- unarchived
- at least one hour away from expiry
- not already trusted, when using **Add**

Adding a purpose through **Update** checks the certificate type, archive status, and expiry again. Existing trust remains when a certificate is archived or expires. The [deployment bundle](#platform-trust-on-self-hosted-deployments) can include certificates that do not meet the **Add** rules.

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

Changing trust requires the Trusted Certificates permission even if you own or can update the certificate. If you can open a CA, self-signed certificate, or certificate with a trust entry, its detail shows a read-only **Trusted for** row. With `list` permission, use **Manage** on an existing trust entry. With `list` and `create`, use **Trust…** on an eligible certificate to open [Add](#add-trusted-certificates) with it selected.

## The list

The list shows one row per trusted certificate: its subject DN, linking to the certificate in the inventory, its issuer DN, serial number, purposes, expiry date, the status badges below and, on the SaaS platform, its [platform state](#platform-states). The fingerprint and the other properties of a certificate are on its detail in the inventory.

| Status            | When it is shown                                                                                                                                                                                                                                                                                                           |
|-------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Archived          | The certificate is archived. It stays trusted and can be removed, but no purpose can be added to it until it is unarchived.                                                                                                                                                                                                 |
| Expired           | The expiry date has passed. The certificate stays trusted until it is removed.                                                                                                                                                                                                                                             |
| Expires in N days | The certificate expires within the expiring threshold that validation uses for it: the threshold of its RA profile when the profile has validation settings of its own, otherwise the one in [Certificates Settings](platform.md#certificates-settings), 30 days when none is set. |

The list is paged, filtered and sorted over all trusted certificates, not only the page shown. It can be filtered by subject DN, issuer DN, serial number, fingerprint, purpose, platform state, archived and expiry date, and sorted by subject, issuer, serial number and expiry date, by subject first. Archived certificates stay in the list unless filtered out, since the expiry warning is the only expiry signal an archived trust anchor gets.

Refreshing the list also updates the platform state of the rows that are in the middle of a change.

## Add trusted certificates

**Add trusted certificates** opens a dialog with two tabs:

- **From inventory** uses your certificate inventory access to show unarchived X.509 CA and self-signed certificates with no recorded trust purpose. Search by subject and select one or more certificates, including across pages. ILM checks expiry and the other eligibility rules when you confirm. On SaaS, adding a certificate while its platform removal is pending can restore the existing trust entry.
- **Upload file** accepts one X.509 certificate, for example in PEM or DER format. Use a file containing the certificate alone. You need permission to create certificates even if the file matches an inventory certificate. ILM links an existing certificate by fingerprint. For a new certificate, the normal inventory upload rules apply, including upload triggers and [automatic ownership](platform.md#certificates-settings) if enabled. A certificate refused during the eligibility check is not added to the inventory.

On the SaaS platform, the dialog offers the purposes, with **Validation** ticked by default. Elsewhere it offers none, and every certificate added is trusted for validation.

ILM checks each certificate separately and reports refusals in the dialog. A refused certificate does not prevent other eligible certificates from being added. In SaaS, a platform apply failure can leave the trust entry and inventory certificate in ILM. Check [Platform states](#platform-states) before relying on the change. Trust changes are recorded in the audit log under the `Trusted Certificates` resource.

## Update purposes

**Update purposes** sets the purposes of the selected certificates. When they have different purposes, only the purposes they share are ticked, and the purposes chosen are set on all of them.

- Adding a purpose checks the certificate against [What can be trusted](#what-can-be-trusted), so an archived or expired certificate is refused.
- Removing the validation purpose ends validation trust and queues revalidation for certificates that chain to it.
- Unticking both purposes is refused: use [Remove trust](#remove-trust) instead.

Update is offered where a certificate can have more than one purpose: on the SaaS platform, and on a self-hosted deployment whose deployment configuration has a trusted certificate bundle. Elsewhere every certificate is trusted for validation alone, and Remove trust is the way to change that.

## Remove trust

**Remove trust** removes trust from the selected certificates. The certificates stay in the inventory.

Removing validation trust queues revalidation. A certificate that relied on the removed trust anchor can become `Invalid`. For managed platform trust, check [Platform states](#platform-states) until the removal is applied. A row disappears when it has no trust purpose and the removal has completed.

## Rotate a trusted certificate

1. Add the replacement CA with the required purposes while the old CA is still trusted. For managed SaaS trust, check for **Applied**. For a self-hosted deployment, [roll out the updated bundle](../installation-guide/create-trusted-certificates.md#changing-trusted-certificates) to the affected services, including any separately configured TLS terminator.
2. Verify the affected TLS connections and certificate sign-in with the new CA. Check that the certificates that depend on validation trust build a valid chain. Verify these paths directly if SaaS reports **Unknown**.
3. Once the clients and services that depend on the old CA have switched, remove its trust. For managed SaaS trust, verify the removal completes. For a self-hosted deployment, roll out the bundle without the old CA and verify that the sync removes its platform purpose.

See [Rotate CAs](../installation-guide/deployment/client-certificate-authentication.md#rotate-cas) for certificate sign-in and service restart order.

## Trusted certificates in the inventory

- A trusted certificate cannot be deleted from the inventory until its trust is removed and, on the SaaS platform, its row has left the list. The delete is refused with "Certificate is trusted. Remove trust first." A certificate of the [deployment configuration](#platform-trust-on-self-hosted-deployments) cannot be deleted until it leaves the deployment configuration, and the refusal reads "Certificate is trusted by the platform through the deployment configuration." A bulk delete skips trusted certificates and sends the user a notification for each one it skipped.
- Archiving a trusted certificate keeps its trust, and the certificates it issued keep validating. The section still lists it, marked `Archived`.
- The inventory can be filtered by what a certificate is trusted for, see [Certificate Inventory](../concept-design/modules/certificate-inventory.md#trust).

## Expiry notifications

The `Certificate expiring` [event](../concept-design/core-components/workflow/event.md#supported-events) is raised for a trusted certificate under the same conditions as for any other certificate of the inventory: it is not archived, no replacement certificate has been issued, and its validation status is `Expiring`. A CA reaches that status only while it validates, which needs it and every CA above it to be trusted for validation, see [Purposes](#purposes).

A CA or self-signed certificate trusted only for the platform is `Invalid` in validation, so the event is not raised for it. That includes the CAs of the deployment configuration, which are trusted only for the platform until someone also trusts them for validation. For them, the `Expires in N days` badge in this section is the expiry warning.

Certificates that the platform stored in the inventory on its own, from the SaaS platform's trust list on upgrade or at a later check, or from the deployment configuration, have no owner, group or RA profile. A notification for them reaches nobody through the owner, and only a trigger in the [platform events settings](events.md) applies to them; send it to a user, a group or a role. A certificate that was already in the inventory is linked as it is and keeps its owner, groups and RA profile.

## Platform trust on the SaaS platform

On SaaS, ILM manages platform trust in this section. When SaaS provisioning supports applying changes together, ILM submits the changes in an operation as one batch. If provisioning cannot report state, ILM shows **Unknown**. Verify that the change took effect before relying on it.

### Platform states

| State               | Meaning                                                                                         | What to do                                                                          |
|---------------------|-------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------|
| Pending             | Stored, not yet applied by the platform.                                                        | Wait, and refresh the list. A row that stays `Pending` can be sent again with **Re-apply**. |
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
| "Platform unreachable since *time*."                                | The last check failed. Until the next successful check, the rows show `Unknown`, apart from `Missing on Platform` rows and removals, which keep their state; refreshing the list does not check again. Nothing is sent again on its own: after that check, a change the platform never received shows `Missing on Platform` and one it stored but did not apply shows `Pending`. Send what it missed with **Re-apply** and **Retry** on the rows. |
| "The platform does not report the state of trusted certificates yet." | The platform answers but reports no state, so the rows show `Unknown`.                                                      |

### Last platform deployment

The line under the list names the last platform deployment of trusted certificates, with its state (`In Progress`, `Succeeded` or `Failed`), when it started and, once it has ended, when it finished. When it failed, it is shown above the list instead. The deployment ID is the reference to quote when you contact the platform's support; the platform's own error text is not shown in the section. Re-apply on a failed row starts a new deployment.

## Platform trust on self-hosted deployments

On a self-hosted deployment, platform trust is set in the deployment configuration: the trusted certificate bundle in the Helm values, in the `Platform` resource of the Kubernetes Operator or in the menu of the virtual appliance, see [Create Trusted Certificates](../installation-guide/create-trusted-certificates.md). The certificates of the bundle are rows of this list and certificates of the inventory:

- Their **Platform** purpose carries a lock and the tooltip "From the deployment configuration", and follows the bundle at each start of `Core`, see [The bundle in the platform](../installation-guide/create-trusted-certificates.md#the-bundle-in-the-platform).
- Their platform trust cannot be changed here. **Add** offers validation trust only. In **Update**, the **Platform** checkbox is disabled and shows the value of the selected rows, so only **Validation** can change. **Remove** keeps the rows with the platform purpose and lists them as kept, and it is disabled when every selected row has it.
- Their validation trust is managed here like that of any other certificate, so a CA of the bundle can also be made a trust anchor for validation.

Use [Changing trusted certificates](../installation-guide/create-trusted-certificates.md#changing-trusted-certificates) to update the bundle for your deployment. The SaaS platform states and last platform deployment reference apply to managed SaaS trust.

The list reflects the last successful startup sync. During a rollout, individual instances can still be using an earlier bundle. Another service can be given a bundle of its own, see [Helm](../installation-guide/create-trusted-certificates.md#helm), and the TLS terminator can have client CAs of its own; neither is shown here.

Each `Core` instance trusts the bundle it read at its own start. During a rolling update that removes a CA, the first `Core` instance to restart syncs the list, so the list can show the CA as no longer trusted for the platform while instances that have not restarted yet still trust it. If Core instances start with different bundles, the last successful sync determines what the list shows. Verify rollout and connectivity independently of the list.

Startup sync is enabled by default. If you set `PROVISIONING_TRUSTEDCERTIFICATES_RECONCILEONSTARTUP=false` on Core, it still loads its runtime bundle at startup. The list retains the old platform purposes, which can still block inventory deletion. Re-enable startup sync and verify it completes before deleting certificates that have left the bundle.

A banner above the list shows when the bundle could not be synced:

| Banner                                                           | Meaning                                                                                                                                                                                 |
|------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| "The deployment's trusted certificates are not synced yet."       | `Core` has not completed a sync of the bundle since the upgrade.                                                                                                                       |
| "Syncing the deployment's trusted certificates failed at the last start." | The last start could not sync every certificate of the bundle. The changes that succeeded are kept, `Core`'s log names the cause, and the next start of `Core` tries again. |

## Verify trust after an upgrade

Before upgrading an existing deployment, review the `create` and `delete` grants on `trustedCertificates`. They now also cover validation trust. Roles that grant all resources or all actions on `trustedCertificates` include `update`. Add `update` explicitly to individually configured roles that should change purposes or use **Re-apply** and **Retry**. A role with only `certificates/update` can no longer write `trustedCa: true` or `trustedCa: false`. Both values also require `trustedCertificates/update`. See the [API compatibility rules](#api).

After the upgrade, verify that existing trusted CAs show **Validation**. On a self-hosted deployment, check that the certificates in the [deployment bundle](../installation-guide/create-trusted-certificates.md#the-bundle-in-the-platform) show **Platform** and that startup sync succeeded. ILM adds missing inventory certificates without an owner and retains the associations of inventory certificates it links. Check the list’s [expiry warnings](#expiry-notifications) for CAs trusted only for the platform.

## API

The section uses the trusted certificate API, `/v2/trustedCertificates`, which covers both purposes; see the [Trusted Certificate API](/api/core-trusted-certificate). The previous `/v1/trustedCertificates` and the `trustedCa` field of the certificate update call are deprecated in 2.21.0 and scheduled for removal in the next release. Until then:

- On SaaS, v1 still uses platform certificate identifiers. The list excludes entries missing on the platform and those pending removal. Adds accept one certificate, enforce the [Add rules](#add-trusted-certificates), and require permission to create certificates. Issuer and subject formatting can differ from earlier versions. Deleting removes only platform trust. Until ILM imports existing platform trust after an upgrade, v1 returns `503 Service Unavailable`.
- On a self-hosted deployment, v1 lists no certificate, and adding is refused with "Platform trust is not managed in this deployment".
- Writing `trustedCa` requires `trustedCertificates/update` and `certificates/update`. `true` adds Validation and checks eligibility when that purpose is absent. `false` clears Validation even for an archived certificate. ILM removes the trust entry if no purpose remains and no platform removal is pending. The inventory certificate and any Platform purpose stay.
