---
sidebar_position: 9
---

# Upgrade Instructions

Before you upgrade to 2.22.0, read [Upgrading to 2.22.0](#upgrading-to-2220): `Core` has to stop before the new version starts.

Choose the guide for your deployment. It covers the upgrade procedure and the checks for the versions you are moving through.

| Deployment | Upgrade guide |
|---|---|
| Kubernetes Operator | [Upgrading with the Kubernetes Operator](deployment/deployment-operator/upgrading.md) |
| Helm chart | [Helm upgrade notes](deployment/deployment-helm/upgrading.md) and [upgrade command](deployment/deployment-helm/overview.md#upgrade) |
| Virtual appliance | [Upgrading the virtual appliance](deployment/deployment-appliance/upgrading.md) |

Before upgrading, create restorable [backups](backup-recovery.md) of your database and deployment configuration, including your trusted certificate bundle. Check the [component versions](../current-versions.md) for the target release. Review any image tags or digests you pinned and any connectors or services you deploy separately.

After upgrading, verify the expected version and check the health of the services and integrations you use. If you need to recover from an upgrade, follow [Backup and Recovery](backup-recovery.md) to restore your saved data and configuration.

## Upgrading to 2.22.0

Release 2.22.0 replaces the content signing workflow with [document, code and custom signing](/docs/signing/concepts#workflows).

**Stop every `Core` instance before you start the new version.** The upgrade renames the workflow type of stored Signing Profiles, and an earlier `Core` cannot read the new names.

The upgrade gives each stored version of a content-signing profile a new workflow type:

- **Versions of the PAdES, XAdES, CAdES and JAdES families** become document signing.
- **All other versions**, including those without a family, become custom signing.

A profile has the workflow type of its latest version. It keeps its settings, versions, activated protocols and signing records.

**Update API clients that use `content_signing`.** The API replaces that value with `document_signing`, `code_signing` and `custom_signing` in Signing Profiles, signing records and signing statistics. The other workflow types and the requests that sign documents stay the same.

**Update the MCP server together with the platform.** MCP server 1.0.0 cannot read Signing Profiles and signing records that carry the new workflow types.
