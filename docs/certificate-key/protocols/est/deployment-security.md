---
sidebar_position: 4
---

# Deployment and Security

EST clients reach the platform at `https://<host>/.well-known/est`, through the TLS terminator and the API gateway in front of `Core`. Configure the edge to protect client credentials and server-generated keys before publishing the endpoint.

## API gateway route

The Helm chart and Operator versions that support EST render this Kong route:

| Property           | Value                                                    |
|--------------------|----------------------------------------------------------|
| Route path         | `/.well-known/est`                                       |
| Upstream           | `Core`, path `/api/v1/protocols/.well-known/est`         |
| Methods            | `GET`, `POST`                                            |
| `strip_path`       | `true`                                                   |
| `preserve_host`    | `true`                                                   |
| Buffering          | `request_buffering: false`, `response_buffering: false` |

A custom Kong configuration replaces the whole generated configuration, so it must add an equivalent route. Without the API gateway, the edge needs this route itself; [Public Routes](../../installation-guide/deployment/routes/index.md) has examples.

`Core` builds the EST URLs that the administrator interface and the API show from the scheme and host of the request that reads them. Behind an edge such as an ingress controller or load balancer, set `apiGateway.trustedIps` with Helm, or `spec.gateway.trustedIps` with the Operator, to the address range of the edge, so that Kong honors its `X-Forwarded-*` headers and the URLs carry the platform's public address.

## TLS and client certificates

EST relies on TLS to protect the exchange. Serve the platform host with TLS 1.2 or later, to protect HTTP Basic credentials and server-generated private keys in transit.

The Vendor Certificate and RA Certificate policies, and `/simplereenroll` under every policy, read the client certificate from the header that the TLS terminator sets, the same header as for [client certificate authentication](../../installation-guide/deployment/client-certificate-authentication.md): `ssl-client-cert` by default. In Helm, `global.auth.header.certificate` takes precedence over `auth.header.certificate`. In the Operator, configure `spec.core.clientCertHeader`. For EST, `Core` checks the certificate itself and the client is not signed in as a platform user: at enrollment against the trusted CA certificates of the EST Profile, as described in [EST Profile](est-profile.md#vendor-certificate-vendormtls), and at reenrollment against the inventory, as described in [Reenrollment](est-profile.md#reenrollment).

The TLS terminator must:

- request a client certificate without requiring one, so that clients authenticating with HTTP Basic credentials can still connect;
- when it verifies client certificates itself, accept the CAs that EST Profiles trust and the CAs that issue certificates through the RA Profiles with EST activated, in addition to those of platform users. A client reenrolls with the certificate the platform issued, which can chain to a different CA than its enrollment certificate;
- remove any certificate header that the caller sent, on every request, and set the header only from the TLS handshake. A header that a caller can set lets the caller present any certificate.

Restrict direct access to the API gateway and Core to trusted components. Protect traffic between the TLS terminator and the platform, and use encrypted transport across untrusted networks. Turn off request and response body buffering and caching on the EST path at every proxy that supports those controls. Preserve `Cache-Control: no-store` on key generation responses.

A dedicated EST hostname is optional. If you use one, forward the same well-known path and configure the public hostname and scheme consistently so clients receive usable URLs. See [edge configuration examples](../../installation-guide/deployment/client-certificate-authentication.md#3-configure-the-tls-terminator) for optional client certificates and trusted header forwarding.

## Platform configuration

- **Trusted authority root.** When certificate validation is enabled, the platform validates the certificates it issues. Configure [Validation trust](../../settings/trusted-certificates.md#purposes) for the issuing CA chain. An issued certificate marked `Invalid` because its chain is untrusted cannot be reenrolled over EST.
- **Least-privilege `est` user.** `Core` runs EST requests as the system user `est`, whose system role reads EST Profiles, RA Profiles and authorities, and creates, issues, renews and rekeys certificates. It cannot revoke certificates, as EST has no revocation operation. For [key recovery](est-profile.md#key-recovery), the role also creates, reads, exports and deletes keys, and reads token profiles and tokens. Do not extend the role: the client authentication of each EST Profile decides who may enroll.

## Logging and audit

Core excludes EST credentials, certification requests and private keys from audit records. Request attribute policy errors can name the RA Profile and rejected values. Share only the status, operation and relevant redacted error when troubleshooting.

Each `/simpleenroll`, `/simplereenroll` and `/serverkeygen` that is answered with a certificate or `202` is recorded in the audit log with the label, the authentication policy, the client identity and the outcome. A refused `/serverkeygen` is recorded with these details too once the client is authenticated; a refused `/simpleenroll` or `/simplereenroll` is recorded without them. The client identity is what the client was recognized by: `registration:<UUID>` for Certificate Registration, `secret:<UUID>` for RA Basic Credential, and `certificate:<SHA-256 thumbprint>` for the certificate-based policies. A `/simplereenroll` record names the certificate the client presented and the certificate it renewed or rekeyed, and a `/serverkeygen` record names where the key was generated.

Keep gateway request logging disabled in production unless you need it and have verified the redaction rules at every hop. Ensure that edge, gateway and custom logs omit credentials, client-certificate headers and request and response bodies. This also applies to TLS terminators and proxies outside the platform deployment.

## Server-generated keys

With [server-side key generation](est-profile.md#server-side-key-generation), the platform holds the client's private key while it answers the request, and the key travels to the client protected only by TLS. Allow it only for clients that cannot generate keys themselves, and prefer client-side key generation everywhere else.

With [key recovery](est-profile.md#key-recovery), the platform escrows every generated key on the key recovery token profile. Anyone who may export keys from that token, or download certificates as PKCS#12 with their keys, can recover them. Grant the `exportKey` permission on keys only to the users who must recover keys, and use a token profile reserved for EST key recovery.
