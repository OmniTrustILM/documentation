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
| Download `Certificate`  | Download `Certificate`, or PKCS#12 with its key.    |
| Delete `Certificate`    | Removes the `Certificate` from inventory, unless it is trusted; see [Trust](#trust). |

See [Import Certificates and Keys](../../quick-start/certificate-management/import-certificates-and-keys.mdx) and [Download Certificate](../../quick-start/certificate-management/download-certificate.mdx).

## Certificate details

See [`Certificate`](../core-components/certificate.md) for more information.

## Trust

Two filters select certificates by what they are trusted for:

- **Trusted CA** selects the certificates trusted for validation, the trust anchors of [certificate validation](../core-components/certificate.md#validation).
- **Trusted for** selects by purpose, validation or platform: the certificates trusted for any of the selected purposes, for none of them, for any purpose, or for none. A certificate whose platform trust is being removed counts as not trusted for the platform. The filter also works in the conditions of [rules](../core-components/workflow/rule.md) on certificates.

The detail of a certificate shows the purposes in a read-only **Trusted for** row. Trust is changed in [Trusted Certificates](../../settings/trusted-certificates.md), which also describes why a trusted certificate cannot be deleted from the inventory.

## Columns and views

The columns, sorting and saved views of the list are described in [Columns and Views](../architecture/columns-and-views.md).
