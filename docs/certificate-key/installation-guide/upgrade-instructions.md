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
