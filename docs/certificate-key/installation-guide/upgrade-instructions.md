---
sidebar_position: 9
---

# Upgrade Instructions

How you upgrade the platform depends on how you deployed it. Upgrading should always be performed with caution. The upgrade process is **irreversible**, so it is essential to create backups of the database and of your deployment's configuration before proceeding.

## Upgrading to 2.21.0

### Trusted certificates

Version 2.21.0 brings validation trust and platform trust together in [Trusted Certificates](../settings/trusted-certificates.md), guarded by the `trustedCertificates` permission. Check the following before you upgrade:

- **Existing trust is kept** — every certificate marked as a trusted CA becomes a trusted certificate with the **Validation** purpose, and validation statuses do not change. On the SaaS platform, the certificates the platform already trusts are imported at the first check after the upgrade, with the **Platform** purpose. On a self-hosted deployment, at the first start after the upgrade, the certificates of the deployment's trusted certificate bundle are added to the inventory, without an owner, and listed in the section with the **Platform** purpose.
- **Roles** — a role with access to all resources, or to all actions of `trustedCertificates`, gets the new `update` action on upgrade. A role with the actions of `trustedCertificates` selected one by one does not: add `update` by hand where the role should change purposes, use Re-apply, or set the deprecated `trustedCa` field below. A role with `create` or `delete` on `trustedCertificates` now adds and removes validation trust too. On a self-hosted deployment these actions changed nothing before, so check which roles hold them before you upgrade.
- **Certificate detail** — the switch that marked a certificate as a trusted CA is gone. The detail shows a read-only **Trusted for** row, and trust is changed in the section. Owning or updating a certificate no longer lets a user change its trust: grant the actions of [Who may change trust](../settings/trusted-certificates.md#who-may-change-trust) to the roles that should.
- **Deprecated `trustedCa` field of the certificate update call** — it now needs the `update` action on `trustedCertificates` besides the permission to update the certificate. Setting it to `true` refuses the certificates that Add refuses, for example an expired one. The field is removed in the release after 2.21.0; add trust, update purposes and remove trust through the v2 [Trusted Certificate API](/api/core-trusted-certificate) instead.
- **Helm chart** — the new value `global.provisioning.trustedCertificates.enabled` is `false` by default. Leave it so on a self-hosted deployment, see [The bundle in the platform](create-trusted-certificates.md#the-bundle-in-the-platform).
- **Trusted certificate API** — the new `/v2/trustedCertificates` covers both purposes, see the [Trusted Certificate API](/api/core-trusted-certificate). The old `/v1/trustedCertificates` is deprecated and removed in the release after 2.21.0; move clients to v2.
  - On the SaaS platform, v1 keeps listing, adding and deleting platform trust under the identifiers clients already hold, with these differences: adding refuses what the section refuses (a certificate that is neither a CA nor self-signed, an expired or an archived one) and a file with more than one certificate, adding stores the certificate in the inventory and needs the permission to create certificates, and issuer and subject may be written differently. Deleting through v1 removes platform trust only. Right after the upgrade, v1 answers that the client should try again later, until the platform trust that existed before the upgrade has been imported.
  - On a self-hosted deployment, v1 lists no certificate, and adding is refused with "Platform trust is not managed in this deployment". It never shows the certificates of the deployment's bundle.

## Upgrading to 2.20.0

Whatever your deployment, check the following before you upgrade to 2.20.0:

- **Maintenance window** — at its first start, Core migrates the discovered certificates in its database, which can take minutes on a large installation. Plan a maintenance window, see [Longer Core startup](deployment/deployment-helm/upgrading.md#longer-core-startup).
- **External message broker** — before you upgrade, create the `provider.discovery-work` queue, its binding and Core's permission to read from it, as the notes for [Helm](deployment/deployment-helm/upgrading.md#messaging-queue-for-discovery-work) and the [Kubernetes Operator](deployment/deployment-operator/upgrading.md#worked-example-2190-to-2200) describe.
- **CBOM Repository** — if a CBOM Repository URL is set in [Platform Settings](../settings/platform.md#util-settings), upgrade the CBOM Repository to 1.2.0 or later, before the platform or together with it. On the virtual appliance, set `ilm_cbom_repository_version`, see [Kubernetes upgrades](deployment/deployment-appliance/upgrading.md#kubernetes-upgrades).
- **Proxies** — upgrade every proxy to 1.0.1, which Core 2.20.0 relies on. A `Proxy` resource of the Kubernetes Operator takes its version from the operator, see the [Operator notes](deployment/deployment-operator/upgrading.md#worked-example-2190-to-2200).
- **Pinned images** — an image whose tag or digest you set yourself stays at that version, and so does a connector deployed outside the Helm chart. Move each to its version in [Current Versions](../current-versions.md), including Auth 1.8.0. A Helm values file created with `helm show values` sets the `image.tag` of Core.

## Choose your upgrade path

| Deployment | Upgrade guide |
|---|---|
| Kubernetes Operator | [Upgrading](deployment/deployment-operator/upgrading.md) |
| Helm chart | [Upgrading a Helm deployment](#upgrading-a-helm-deployment) below, and the chart's own [Upgrading](deployment/deployment-helm/upgrading.md) notes |
| Virtual appliance | [Upgrading](deployment/deployment-appliance/upgrading.md) |

## Upgrading a Helm deployment

### Pre-upgrade steps

#### Backup

Before upgrading, follow these steps to back up the database and Helm chart values:
- [Backup the database](backup-recovery.md#backup-the-database)
- [Backup current Helm chart values](backup-recovery.md#backup-current-helm-chart-values)

#### Update Helm chart values

Review the release notes of the new version for any necessary changes to Helm chart values. Create a copy of the current values:

```bash
cp ilm-values-[current version].yaml ilm-values-[new version].yaml
```

Update the new file `ilm-values-[new version].yaml` with the required changes and save the updated file.

### Upgrade the platform

Once backups are secured and the Helm chart values are updated, proceed with the upgrade.

Run the following Helm command to upgrade the platform:

```bash
helm upgrade --namespace ilm \
  -f ilm-values-[new version].yaml ilm \
  oci://hub.omnitrustregistry.com/ilm-helm/ilm \
  --version [new version]
```

Verify that the upgrade completes successfully.

### Post-upgrade steps

1. Monitor the application to ensure it is functioning correctly.
2. If any issues arise, follow the [Backup and Recovery](backup-recovery.md) steps to restore the platform to its previous state.
