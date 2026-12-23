---
sidebar_position: 9
---

# Upgrade Instructions

Choose the guide for your deployment. It covers the upgrade procedure and the checks for the versions you are moving through.

| Deployment | Upgrade guide |
|---|---|
| Kubernetes Operator | [Upgrading with the Kubernetes Operator](deployment/deployment-operator/upgrading.md) |
| Helm chart | [Helm upgrade notes](deployment/deployment-helm/upgrading.md) and [upgrade command](deployment/deployment-helm/overview.md#upgrade) |
| Virtual appliance | [Upgrading the virtual appliance](deployment/deployment-appliance/upgrading.md) |

Before upgrading, create restorable [backups](backup-recovery.md) of your database and deployment configuration, including your trusted certificate bundle. Check the [component versions](../current-versions.md) for the target release. Review any image tags or digests you pinned and any connectors or services you deploy separately.

After upgrading, verify the expected version and check the health of the services and integrations you use. If you need to recover from an upgrade, follow [Backup and Recovery](backup-recovery.md) to restore your saved data and configuration.

## Upgrading to 2.21.0

These changes apply to every deployment, in addition to the steps in the guide for yours.

Before the upgrade:

- **Maintenance window** — Core builds database indexes at its first start, which blocks writes to `certificate` and other large tables. The migrations cannot be undone.
- **Trusted certificates** — review the roles that manage trust, because the permissions changed. See [Verify trust after an upgrade](../settings/trusted-certificates.md#verify-trust-after-an-upgrade).
- **CMP clients** — Core refuses every CMP request without protection. A request protected by a signature must be signed with a valid certificate from the inventory that belongs to the same `RA Profile`. A vendor certificate from another PKI, for example in a 3GPP initial request, no longer authenticates a request.
- **SCEP clients** — the request envelope must be encrypted with AES-CBC or DES-EDE3-CBC. Single DES is refused.
- **CBOM Repository** — the chart 1.3.0 no longer bundles MinIO. If you use the bundled MinIO, [migrate its data](https://github.com/OmniTrustILM/cbom-repository/blob/main/docs/site/migrate-bundled-minio.md) to external S3 storage first.
- **Content-Security-Policy** — if your proxy adds this header to the Administrator, allow `worker-src 'self'`, which the PDF preview needs.
- **Large connector responses** — a connector response can have up to 16 MB. Version 2.20 accepted up to 20 MB by mistake. If a connector needs more, set `CONNECTOR_API_CLIENT_MAX_IN_MEMORY_SIZE` on Core.
- **CBOM Lens** — version 1.2.0 serves only [Discovery Provider v2](../connectors/provider-interfaces/discovery-provider-v2.md). Let running discoveries finish or cancel them before you upgrade it. Then register 1.2.0 as a new connector and point your discoveries and schedules at it. See its [integration guide](https://github.com/OmniTrustILM/cbom-lens/blob/main/docs/site/integration-ilm.md).

After the upgrade:

- **Revocation checks** — a certificate now has the validation status `failed` when a CRL or OCSP check fails and no other check gives a conclusive answer. Check that Core reaches the CRL and OCSP addresses of your certificates. See [Validation](../concept-design/core-components/certificate/x509.md#validation).
