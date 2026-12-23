---
sidebar_position: 1
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# OTPKI Connector

|  |  |
|---|---|
| Version | `2.0.0` |
| Lifecycle | Active |
| Support | Official |
| Platform version | `^2.21.0` |
| Image | `hub.omnitrustregistry.com/ilm-private/otpki-connector:2.0.0` |
| Helm chart | `oci://hub.omnitrustregistry.com/ilm-helm/otpki-connector`, version `2.0.0` |
| Availability | [Available on request](../../../current-versions.md#private-repository) |


The OTPKI Connector lets the platform issue, renew, revoke, register and identify certificates in
[OTPKI](https://docs.otpki.com/) (OmniTrust PKI), and discover the certificates that OTPKI stores
into the inventory. It handles X.509 certificates and card-verifiable certificates (CVCs). It is an
[Authority Provider v3](https://docs.otilm.com/docs/certificate-key/connectors/provider-interfaces/authority-provider-v3)
and a
[Discovery Provider v2](https://docs.otilm.com/docs/certificate-key/connectors/provider-interfaces/discovery-provider-v2)
in one container, licensed under the Apache License 2.0.

## What it connects to

An OTPKI 2.x installation, through its API, and the OIDC identity provider that OTPKI is registered
with. The connector keeps no state and no credentials of its own. The OAuth client credentials are
stored in the platform as a `Secret` and supplied with each request, together with the address of
OTPKI and the identity provider.

For each operation:

1. The platform sends the operation to the connector with the attributes of the `Authority` and
   the `RA Profile`.
2. The connector obtains an access token from the identity provider through the OAuth 2.0
   **client credentials** grant.
3. The connector calls OTPKI with the token. OTPKI introspects the token at the identity provider
   and resolves its claims to an OTPKI user, whose roles decide what the connector may do.
4. The connector returns the result to the platform.

Behind a TLS-intercepting proxy, the proxy's CA certificate is added with `TRUSTED_CERTIFICATES`.
OTPKI or an identity provider served by a private certification authority is trusted through the
**TLS trust** attribute of the `Authority` instead.

## Supported functions

| Operation | Description |
|---|---|
| Issue | Enrolls a new end entity, which OTPKI creates in the same step, and returns the issued certificate. An issuance stays pending while OTPKI holds it for approval or defers it on an inactive certification authority |
| Renew | Enrolls a new certificate request for an end entity that already exists in OTPKI. A renewal that OTPKI defers on an inactive certification authority stays pending |
| Revoke | Revokes an issued X.509 certificate with the selected revocation reason. A CVC has no revocation, so revoking one is refused |
| Register | Pre-registers an identity in OTPKI before a certificate request exists. A registration that OTPKI holds for approval stays pending until OTPKI decides. A CVC cannot be registered |
| Identify | Matches an existing certificate against OTPKI by its serial number, or a CVC by its holder reference, and records the end entity that a renewal enrolls against, see [Existing certificates](integration-guide/test-integration.md#8-existing-certificates) |
| CA certificates | Downloads the certificate chain of the selected certification authority |
| Discover | Discovers the X.509 certificates and CVCs that OTPKI stores, including imported ones, see [Discover certificates](integration-guide/platform/discover-certificates.md) |

The `RA Profile` attribute **Certificate Type** decides whether an `RA Profile` issues X.509
certificates or CVCs.

The connector advertises the `authority` v3 interface with the features `stateless`,
`certificateRegistration` and `certificateStatusPolling`, and the `discovery` v2 interface with
the feature `discoveryStopResume`.

## Compatibility

Each connector release line works with one OTPKI release line:

| OTPKI release | Connector release |
|---|---|
| 2.x | 2.x |
| 1.0.x | 1.1.x |

These pages describe connector 2.x with OTPKI 2.x. OTPKI 2.x is a fresh installation: OTPKI does
not migrate the data of an OTPKI 1.0.x installation, so certificates issued through a 1.0.x
installation cannot be revoked or renewed through a 2.x one. A connector 2.x pointed at an OTPKI
1.0.x refuses in the connection check, see [Test integration](integration-guide/test-integration.md#1-connection-to-otpki).

The discovery options **Certificate authorities**, **Certificate profiles** and **Issuing
protocols** need OTPKI 2.1.3 or later.

## Requirements

- Platform 2.21.0 or later.
- ILM operator 1.1.0 or later, when the connector is deployed with the operator.
- OTPKI 2.x, installed, running and reachable from the connector. Installing and operating OTPKI is
  described in the [OTPKI documentation](https://docs.otpki.com/).
- An OIDC identity provider registered in OTPKI that can issue client credentials tokens, see
  [Identity Providers](https://docs.otpki.com/docs/operations/administration/identity/identity-providers/).
- Outbound HTTPS from the connector to OTPKI and to the token endpoint of the identity provider.
- A [`Vault Profile`](https://docs.otilm.com/docs/certificate-key/concept-design/core-components/vault-profile)
  in the platform to store the OAuth client credentials.
- On a new deployment, `OTPKI_LOGIN_PASSWORD_KEY` set before the first certificate is issued or
  registered, see [Deployment](deployment/index.md#login-password-key).

## Limitations

- A CVC cannot be revoked or registered.
- Renewal always needs a new certificate request; renewal with the existing key is not supported.
- OTPKI has no cancel operation, so a pending issuance or registration cannot be cancelled from the
  platform; it is decided in OTPKI.
- The connector does not use OTPKI's SSH certification authorities.
- The connector can return the current CRL of a certification authority, but the platform does not
  fetch CRLs through it; it downloads them from the CRL distribution point in each certificate.
- Certificates that OTPKI does not store, such as ephemeral certificates, cannot be revoked,
  identified or discovered.

The [integration guide](integration-guide/index.md) describes each of these in context.

## Upgrading the connector

After upgrading the connector, reconnect the `Connector` in the platform, from its details or
through
[Reconnect to Connector](https://docs.otilm.com/api/core-connector#tag/connector-management-v2/POST/v2/connectors/{uuid}/reconnect),
before requesting certificates through it. The platform learns what a connector supports only when
it registers or reconnects it, so until then it does not offer the connector for discovery, and a
request that OTPKI holds for approval or defers is accepted but never followed: it stays pending
for good. Reconnecting later does not start following a request that was accepted before.

A platform upgrade through the platform's Helm chart deploys the connector release that ships with
the platform and does not reconnect it, so reconnect the `Connector` after such an upgrade as well.

An earlier connector release cannot continue a discovery that a later one has continued. During a
rolling upgrade with several replicas, or after a rollback, such a discovery fails when an earlier
instance answers its next call. Start it again.

Moving from connector 1.1.x to 2.x also means moving to OTPKI 2.x, see
[Compatibility](#compatibility). Connector 2.x does not work with an OTPKI 1.0.x installation, so
its certificates need a connector 1.1.x for as long as they are managed through the platform.
Because OTPKI 2.x starts without end entities, set `OTPKI_LOGIN_PASSWORD_KEY` on connector 2.x as
on a new deployment, see [Password configuration](integration-guide/otpki/configure-profiles.md#password-configuration).

## Further reading

- [Deployment](deployment/index.md)
- [Integration guide](integration-guide/index.md)
