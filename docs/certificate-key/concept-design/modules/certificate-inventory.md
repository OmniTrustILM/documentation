---
sidebar_position: 3
---

# Certificate Inventory

`Certificate Inventory` consists of all available `Certificates` that can be managed by the platform.
It provides the functionality further described below.

## Inventory operations

The platform offers the following list of operations from the Certificate Inventory:

| Operation               | Description                                         |
|-------------------------|-----------------------------------------------------|
| Issue new `Certificate` | Issue new `Certificate` from selected `RA Profile`. |
| Import `Certificate`    | Import certificates and their keys from a file.     |
| Download `Certificate` | Download a certificate in a format its type supports. An eligible X.509 certificate can be downloaded with its key as PKCS#12. |
| Delete `Certificate`    | Removes the `Certificate` from inventory, unless it is trusted; see [Trust](#trust). |

See [Import Certificates and Keys](../../quick-start/certificate-management/import-certificates-and-keys.mdx) and [Download Certificate](../../quick-start/certificate-management/download-certificate.mdx).

## Certificate details

See [`Certificate`](../core-components/certificate/certificate.md) for more information.

## Trust

Two filters select certificates by what they are trusted for:

- **Trusted CA** selects the certificates trusted for validation, the trust anchors of [certificate validation](../core-components/certificate/x509.md#validation).
- **Trusted for** filters by the purposes recorded in ILM. Select certificates with any or none of the chosen purposes, or use **Not empty** for certificates with at least one purpose and **Empty** for certificates with none. When platform trust is being removed, the platform purpose is already cleared in ILM, even if a service still trusts the certificate. Check the [platform state](../../settings/trusted-certificates.md#platform-states) before relying on a SaaS change. Certificate [rules](../core-components/workflow/rule.md) can use this filter too.

The detail of a certificate shows the purposes in a read-only **Trusted for** row. Trust is changed in [Trusted Certificates](../../settings/trusted-certificates.md), which also describes why a trusted certificate cannot be deleted from the inventory.

## Columns and views

The columns, sorting and saved views of the list are described in [Columns and Views](../architecture/columns-and-views.md).
