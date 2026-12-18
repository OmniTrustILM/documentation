---
sidebar_position: 9
---

# Upgrade Instructions

How you upgrade the platform depends on how you deployed it. Upgrading should always be performed with caution. The upgrade process is **irreversible**, so it is essential to create backups of the database and of your deployment's configuration before proceeding.

## Upgrading to 2.21.0

### Certificate renewal

Version 2.21.0 adds [renewal windows](../concept-design/core-components/renewal-window.md), ACME [renewal information](../protocols/acme/acme-profile.md#renewal-information) and [automatic renewal](../concept-design/core-components/workflow/execution.md#renew-certificate). Check the following before you upgrade:

- **Opt-in renewal features** — policy windows, refresh from the certificate authority, automatic renewal and ACME renewal information start disabled. An administrator can [request early renewal](../concept-design/core-components/ra-profile.md#early-renewal) to set a window even with those features disabled. Without a window the **Certificate renewal due** event cannot fire. The ACME directory advertises renewal information and orders process `replaces` only when renewal information is enabled. `Expiring`, the expiring threshold and the **Certificate expiring** event are unchanged.
- **ACME connector** — the version of the ACME connector that reports renewal information from the CA requires Core 2.21.0 or later. Upgrade Core first, or together with the connector. The connector no longer writes the `acmeAriWindow` metadata of issued certificates; values stored earlier remain as history.
- **Updates through the API** — an `ACME Profile` update that leaves out `renewalInfoEnabled` or `renewalInfoRetryAfter` keeps their current values, see [ACME Profile](../protocols/acme/acme-profile.md). The `renewalInfo` section of the platform settings and the renewal settings of an `RA Profile` are replaced as a whole: a script that updates them without sending every value returns the missing ones to their defaults.
- **Application properties** — the refresh of renewal information has its own [application properties](../concept-design/core-components/renewal-window.md#application-properties), `provider.renewal-info.*`. The refresh runs within Core and uses the defaults unless you configure it.

### Trusted certificates

Existing trusted CAs keep their validation trust. In [Settings > Trusted Certificates](../settings/trusted-certificates.md), administrators can manage validation trust and see platform trust. SaaS administrators can also manage platform trust there.

Before you upgrade:

- **Roles.** Review `create` and `delete` grants on `trustedCertificates`. They now also cover validation trust. Roles that grant all resources or all actions for `trustedCertificates` include `update`. Add `update` explicitly to individually configured roles that should change purposes or use **Re-apply** and **Retry**. The certificate detail now shows trust as read-only. See [Who may change trust](../settings/trusted-certificates.md#who-may-change-trust).
- **API clients.** Move integrations to `/v2/trustedCertificates`. The v1 endpoint and the `trustedCa` certificate-update field are deprecated in 2.21.0 and scheduled for removal in the next release. A role with only `certificates/update` can no longer write `trustedCa: true` or `trustedCa: false`. Both values also require `trustedCertificates/update`. Review the [compatibility changes](../settings/trusted-certificates.md#api) for clients that still use v1.
- **Self-hosted Helm deployments.** Keep `global.provisioning.trustedCertificates.enabled` at its default, `false`, to sync platform trust from your deployment bundle. See [The bundle in the platform](create-trusted-certificates.md#the-bundle-in-the-platform).

After you upgrade:

- **Trusted Certificates.** Check that previously trusted CAs show **Validation**. On a self-hosted deployment, also check that the certificates in your deployment bundle show **Platform**. The first successful sync adds missing certificates to the inventory without an owner and links certificates that already exist, keeping their associations. Check the banner for sync issues. Use the list’s expiry warning for platform-only CAs. See [The bundle in the platform](create-trusted-certificates.md#the-bundle-in-the-platform) and [Expiry notifications](../settings/trusted-certificates.md#expiry-notifications).

## Upgrading to 2.20.0

Whatever your deployment, check the following before you upgrade to 2.20.0:

- **Maintenance window** — at its first start, Core migrates the discovered certificates in its database, which can take minutes on a large installation. Plan a maintenance window, see [Longer Core startup](deployment/deployment-helm/upgrading.md#longer-core-startup).
- **External message broker** — before you upgrade, create the `provider.discovery-work` queue, its binding and Core's permission to read from it, as the notes for [Helm](deployment/deployment-helm/upgrading.md#messaging-queue-for-discovery-work) and the [Kubernetes Operator](deployment/deployment-operator/upgrading.md#worked-example-2190-to-2200) describe.
- **CBOM Repository** — if a CBOM Repository URL is set in [Platform Settings](../settings/platform.md#util-settings), upgrade the CBOM Repository to 1.2.0 or later, before the platform or together with it. On the virtual appliance, set `ilm_cbom_repository_version`, see [Kubernetes upgrades](deployment/deployment-appliance/upgrading.md#kubernetes-upgrades).
- **Proxies** — upgrade every proxy to 1.0.1, which Core 2.20.0 relies on. A `Proxy` resource of the Kubernetes Operator takes its version from the operator, see the [Operator notes](deployment/deployment-operator/upgrading.md#worked-example-2190-to-2200).
- **Pinned images** — an image whose tag or digest you set yourself stays at that version, and so does a connector deployed outside the Helm chart. Move each to its version in [Current Versions](../current-versions.md), including Auth 1.8.0. A Helm values file created with `helm show values` sets the `image.tag` of Core.

After the upgrade, check the following:

- **External CSR validation** — 2.20.0 validates a CSR that a client supplies itself against the request attributes of its `RA Profile`; only the legacy client issue operation passes it on unchecked. **Lenient**, the default, issues the certificate and reports what does not comply as warnings. **Strict** rejects the request instead, and not only for an unexpected SAN type: a subject component, Key Usage or Extended Key Usage request, or extension outside the request attributes is rejected too, and so is a CSR that lacks a value the request attributes require, such as the Common Name of the built-in set. Adding the missing SAN types is therefore often not enough. A profile is Strict only when Strict was saved for it or as the platform default, and its own setting overrides the platform default, so check both the [platform default](../settings/request-attributes.md#external-csr-validation-default) and the **Validation** tab of each `RA Profile`. Where clients are rejected, choose **Lenient**, which restores the behavior of earlier versions, and see [Before you choose Strict](../concept-design/core-components/ra-profile.md#before-you-choose-strict) before you switch back.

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
