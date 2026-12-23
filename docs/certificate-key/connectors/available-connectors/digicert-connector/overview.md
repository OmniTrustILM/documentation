---
sidebar_position: 1
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# DigiCert CertCentral Connector

|  |  |
|---|---|
| Version | `1.0.0` |
| Lifecycle | Preview |
| Support | Official |
| Platform version | `^2.21.0` |
| Image | `hub.omnitrustregistry.com/ilm-private/digicert-connector:1.0.0` |
| Helm chart | `oci://hub.omnitrustregistry.com/ilm-helm/digicert-connector`, version `1.0.0` |
| Availability | [Available on request](../../../current-versions.md#private-repository) |


The DigiCert CertCentral Connector lets ILM order, renew and revoke certificates through a DigiCert
CertCentral account, and discover the certificates that account holds. It is an Authority Provider
v3 and a Discovery Provider v2 in one container.

## What it connects to

DigiCert CertCentral, through its REST API. The connector reaches CertCentral with the API key of an
ILM authority, over HTTPS. By default it accepts only the CertCentral origin
`https://www.digicert.com` as an authority's base URL; further origins are allowed with
`DIGICERT_ALLOWED_ORIGINS`. Behind a TLS-intercepting proxy, the proxy's CA certificate is added with
`TRUSTED_CERTIFICATES`.

The connector keeps no state and no credentials of its own. The CertCentral API key is stored in ILM
as a Secret and supplied with each request.

## Supported functions

| Item | Value |
|---|---|
| Interfaces | `authority` v3 (feature `certificateStatusPolling`), `discovery` v2 (features `stateless`, `discoveryStopResume`, `discoveryIncremental`) |
| Certificate operations | Issue, renew, revoke, identify, cancel a pending request, check the status of a pending request |
| Authority and RA profile | An authority holds the API key, base URL and an optional container; an RA profile picks the product, the organization, the maximum validity and whether approval is skipped |
| Discovery | The current certificate of each order and, optionally, the certificates of its reissues and duplicates, with filters and a time window |

## Requirements

- ILM platform 2.21.0 or later. Discovery results are delivered in checkpoints, which an older
  platform does not support.
- A DigiCert CertCentral account and an API key. The key inherits the permissions of the
  CertCentral user who created it; use a user that holds only the roles needed to order and manage
  certificates.
- An account balance: every order is paid from it.
- Outbound HTTPS from the connector to CertCentral.

## Limitations

- No CRL retrieval and no CA-certificate (chain) retrieval; the connector answers "not implemented".
  Certificate registration is not implemented either.
- Four revocation reasons are refused: `cACompromise`, `certificateHold`, `privilegeWithdrawn` and
  `aACompromise`.
- Orders are always paid from the account balance. An account without balance billing cannot order
  through this connector.
- An EV order needs an organization that CertCentral has already validated for EV.
- Certificate validity is capped at 199 days for every product.
- Domain validation uses CertCentral's default method, email; the connector does not choose DNS or
  HTTP validation.

The [integration guide](integration-guide.md) describes each of these in context.

## Further reading

- [Deployment](deployment.md)
- [Integration guide](integration-guide.md)
