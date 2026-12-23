---
sidebar_position: 1
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# DLM Connector

|  |  |
|---|---|
| Version | `1.1.1` |
| Lifecycle | Preview |
| Support | Official |
| Platform version | `^2.20.0` |
| Image | `hub.omnitrustregistry.com/ilm-private/dlm-connector:1.1.1` |
| Helm chart | `oci://hub.omnitrustregistry.com/ilm-helm/dlm-connector`, version `1.1.1` |
| Availability | [Available on request](../../../current-versions.md#private-repository) |


The DLM Connector lets ILM obtain certificates from a DLM appliance (the INTEGRITY Security Services /
OmniTrust certificate lifecycle appliance). It implements the Authority Provider v3 interface:
ILM sends a certificate signing request, the connector drives DLM's CSR workflow, and the issued
certificate comes back to ILM.

## What it connects to

A DLM appliance, reached over HTTPS with a long-lived bearer JWT. Each ILM Authority names the
appliance's base URL and the ILM Secret that holds the JWT, and each RA Profile names the Group ID,
Keyspace, Issuance Profile and, optionally, ACL to use. The connector stores none of this: every
request carries its own DLM connection and selection, so no database or persistent storage is
involved and several replicas can run side by side.

## Supported functions

| Item | Value |
|---|---|
| Interfaces | `authority` v3 with the `stateless` feature, `attributes` v2, `info`, `health`, `metrics` |
| Issue | Imports the CSR, submits it for approval, approves the work item, downloads the certificate and, when the RA Profile selects one, adds the certificate to the ACL |
| Renew | Re-issuance: the same pipeline against the renewal request's own CSR |
| Identify | Identifies a presented certificate against DLM |
| RA Profile selects | Keyspace, Issuance Profile and ACL are listed from DLM as you configure the RA Profile |
| Authority connection check | Proves that the appliance answers over HTTPS at the base URL |

## Requirements

- ILM platform 2.20.0 or later.
- A DLM appliance reachable over HTTPS from the connector, and a long-lived JWT with the DLM
  permissions for every Group ID, Keyspace, Issuance Profile and ACL the connector will be used with.
- An ILM Secret of type `jwtToken` that holds the JWT.
- If the appliance uses a private or self-signed certificate, its CA as a PEM bundle, supplied through
  `TRUSTED_CERTIFICATES` (see [Deployment](deployment.md)).

## Limitations

- Revoke, CRL retrieval, CA certificate retrieval and registration are not supported; the connector
  answers them with `OPERATION_NOT_SUPPORTED`. DLM's CA certificates must be uploaded to the ILM
  certificate inventory by an administrator.
- Status and cancel calls are not tracked (`OPERATION_NOT_TRACKED`): every DLM operation the
  connector performs is synchronous.
- DLM has no idempotency keys, so a failure after DLM may have received an import, submit or approve
  request is reported as a non-retryable "outcome unknown" error instead of being retried.
- ACL updates replace DLM's whole certificate list and cannot be made fully atomic; a concurrent edit
  the connector never observed can be lost in rare cases.
- The Authority connection check does not validate the JWT or any DLM permission.
- The HTTP write timeout is fixed at 120 seconds.

The [integration guide](integration-guide.md) describes each of these in detail.

## Further reading

- [Deployment](deployment.md)
- [Integration guide](integration-guide.md)
