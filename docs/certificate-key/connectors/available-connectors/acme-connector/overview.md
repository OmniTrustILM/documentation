---
sidebar_position: 1
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# ACME Connector

|  |  |
|---|---|
| Version | `1.0.0` |
| Lifecycle | Preview |
| Support | Official |
| Platform version | `^2.21.0` |
| Image | `hub.omnitrustregistry.com/ilm-private/acme-connector:1.0.0` |
| Helm chart | `oci://hub.omnitrustregistry.com/ilm-helm/acme-connector`, version `1.0.0` |
| Availability | [Available on request](../../../current-versions.md#private-repository) |


The ACME Connector lets ILM obtain certificates from a certificate authority that speaks the ACME
protocol, such as Let's Encrypt, ZeroSSL, Google Trust Services, Buypass or a private ACME CA. It is an
Authority Provider v3 connector that acts as an ACME client: ILM sends it a CSR, the connector orders
the certificate, proves control of the names with a challenge and returns the issued certificate.

## What it connects to

- The ACME CA, through its directory URL.
- Optionally, the systems that publish DNS-01 challenge records: an RFC 2136 name server, acme-dns,
  Cloudflare, Amazon Route 53, Azure DNS or Google Cloud DNS.
- Optionally, an OTLP collector for traces.

The connector stores nothing. The ACME account key, the DNS credentials and the order state live in ILM
Secrets, ILM attributes and certificate metadata.

## Supported functions

| Item | Value |
|---|---|
| Interface | `authority` v3 with the features `stateless`, `certificateStatusPolling` and `certificateRenewalInfo` |
| Certificate operations | Issue, renew, revoke, identify existing certificates |
| Challenge types | Pre-validated authorizations, `http-01`, `dns-persist-01`, `dns-01` |
| Account handling | Account registration on the authority connection check, key rotation, external account binding |
| Renewal information | The CA's ACME renewal information is served to ILM |

An order that the CA has not finished within `ACME_OPERATION_TIMEOUT` (25 seconds by default) is
reported as in progress, and ILM polls the connector until the order is valid, invalid or expired.

## Requirements

- ILM platform 2.21.0 or later.
- An ACME CA that the connector can reach, and ILM Secrets for the ACME account key and any DNS
  provider credentials.
- For `http-01`, a web server that answers the CA's validation request; for `dns-01` and
  `dns-persist-01`, DNS that the CA can query.

## Limitations

- The connector returns only the end-entity certificate. ILM builds the chain from the CA certificates
  it holds, so for a CA whose certificates carry no AIA URL, upload the CA certificates to ILM.
- `/crl`, `/caCertificates` and certificate registration answer `501 OPERATION_NOT_SUPPORTED`.
- The connector refuses to start with a `TRUSTED_CERTIFICATES` bundle, an `ACME_OPERATION_TIMEOUT` or an
  `ACME_DNS_RESOLVERS` list it cannot use.
- AIA fetches and the plain-HTTP `http-01` self-check do not use the outbound proxy.

## Further reading

- [Deployment](deployment.md)
- [Integration guide](integration-guide/index.md)
