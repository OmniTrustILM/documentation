---
sidebar_position: 4
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Operations

Tasks after the authority and RA profile are in place.

## Identify existing certificates

ILM can ask the authority whether a certificate it found came from it, so that
discovered certificates are attached to the authority and renewed through it.
The connector accepts a certificate only after verifying its signature, so a
certificate that merely copies a real issuer's name and serial number is
refused. In order:

1. When the CA's directory advertises renewal information (ARI), the connector
   asks the CA about the certificate. The CA's answer separates look-alike
   issuers, such as a CA's staging and production hierarchies.
2. The certificate's signature must verify against an issuer certificate
   configured in `data_issuerCertificates` or, when ARI confirmed the
   certificate, against the issuer fetched from the certificate's Authority
   Information Access `caIssuers` URL, provided that issuer chains to a trusted
   root.
3. A CA without ARI is identified only through `data_issuerCertificates`.

The AIA check trusts the system root store plus the certificates in
`data_trustedCaCertificates`, which are added as roots for it. A CA whose root
is not publicly trusted, such as Let's Encrypt staging, is therefore not
identified through AIA: the answer is `cannot verify the certificate's
signature: its issuing CA certificate could not be obtained; add it to the
authority`, although ARI confirmed the certificate. Set
`data_issuerCertificates` to the CA's issuing certificate (for Let's Encrypt
staging, the intermediate that signed the certificate; adding its root does no
harm) and the certificate is identified through ARI. Prefer `data_issuerCertificates` over `data_trustedCaCertificates` for
this: the latter also becomes a trusted root for the TLS connection to the
ACME server.

Set `data_issuerCertificates` when the CA publishes no ARI, when its
certificates carry no AIA URL (Pebble, most private CAs), or when the connector
reaches the Internet only through a proxy: the AIA fetch never uses
`HTTPS_PROXY` and never connects to a non-public address. Without it, the
answer is `cannot verify the certificate's signature: its issuing CA
certificate could not be obtained; add it to the authority`, or
`cannot confirm the issuer: this CA has no ARI; add its issuing CA certificate
to the authority`.

A positive answer returns the directory URL, the issuer and how the
certificate was identified in the certificate's metadata. It cannot name the
original order or account, so renewal starts a fresh order. Revocation uses the
authority's account. Per RFC 8555, a CA accepts that when the account issued
the certificate or holds valid authorizations for all its names. Otherwise the
CA refuses, and the connector reports that the certificate was issued by
another account and must be revoked from that account or with the
certificate's own key.

## Account key rotation

To replace the account key without losing the account:

1. Create the new key as a Private Key secret.
2. Edit the authority: set `data_accountKey` to the new key and
   `data_previousAccountKey` to the current key. Save.

The save asks the CA to roll the account over to the new key (RFC 8555
section 7.3.5). The account URL, its validated names and its DNS-PERSIST-01
records stay. Repeating the save changes nothing, and once the account has the
new key, `data_previousAccountKey` can be cleared. If neither key finds an
account, the save fails and asks you to set the key the account is registered
with; it does not create a new account.

The thumbprint changes with the key. Update the HTTP-01 rules, and the
DNS-PERSIST-01 records, which contain a hash over the thumbprint. The save
also updates the authority's `acmeAccountThumbprint` metadata to the new
key; see [Authority metadata](index.md#authority-metadata).

**If the save fails after the CA rolled the key over.** The roll-over happens at
the CA before ILM stores the new key reference. When ILM's own save fails
afterwards, ILM still holds the old key while the CA knows only the new one.
Issuance then fails with `no ACME account for this key; save the authority to
register it`. Repeat the same edit, with the new key as `data_accountKey` and
the old one as `data_previousAccountKey`. The connector finds the account by
the new key and changes nothing at the CA.

**Do not save with the old key alone.** Saving the authority with only the
old key, once the CA has rolled over, looks like a first save: the connector
registers a new account for the old key. The old account, with its
pre-validated names and DNS-PERSIST-01 records, stays at the CA but is no
longer used. Always repeat the edit with the new key and the old one as the
previous key.

## Retiring an account

The connector never deactivates an account, and deleting an authority in ILM
leaves the account at the CA. To retire one, deactivate it at the CA with the
account key (RFC 8555 section 7.3.6), using an ACME client or the CA's own
console. A deactivated account cannot be reactivated; use a new key for a new
account.

## Using the connector behind ILM's ACME server

ILM can run its own ACME server, with this connector as its upstream
authority. A downstream client such as lego, certbot or cert-manager then asks
ILM, which asks the CA through the connector.

Each name is validated twice: ILM's ACME server validates the downstream
client, and the CA validates this connector's account. The upstream solver
must therefore cover every domain the downstream clients request.

- **Prefer DNS-01 or DNS-PERSIST-01 upstream.** DNS-01 on both sides coexists:
  both TXT values sit at the same `_acme-challenge` name and each side removes
  only its own. HTTP-01 on both sides conflicts, because the static rule answers
  every token with the upstream thumbprint, so a downstream client's own HTTP-01
  answer for ILM would be wrong. If HTTP-01 is needed upstream, the downstream
  side must validate by DNS.
- **Issuance is asynchronous.** A downstream order stays `processing` until the
  connector completes it. Raise the client's timeout when upstream DNS-01 can
  take longer than a minute:

  | Client | Setting |
  |---|---|
  | lego | `--cert.timeout 600`. lego reports an invalid order only when this timeout ends. |
  | certbot | `--issuance-timeout 600` |
  | cert-manager | None needed; it has no deadline. |

- **Set the ACME profile's `retryInterval` to 5 seconds.** ILM's default of 30
  seconds slows cert-manager and certbot.
- **Failures reach the client.** When the upstream order fails, the downstream
  client receives an ACME error carrying the connector's reason, taken from a
  status poll. The reason is withheld when it would quote a configured secret.

## Certificate chain and CAs without AIA

The connector returns only the end-entity certificate and does not implement
`/caCertificates`. ILM builds the chain from the CA certificates it holds.
For a CA whose certificates carry no AIA URL, upload the CA certificates
(the issuing CA and the root) to ILM, so that ILM can build the chain. Clients
such as certbot behind ILM's ACME server need that chain. All the presets (Let's Encrypt, ZeroSSL, Google Trust Services
and Buypass) carry AIA.

For identification of such a CA's certificates, also set
`data_issuerCertificates`; see [Identify existing certificates](#identify-existing-certificates).

## Outbound connections

The connector accepts requests on one port (8080 by default) and opens no other
listener. It connects out as follows. HTTPS connections use the standard
`HTTPS_PROXY` and `NO_PROXY` variables. AIA fetches and the plain-HTTP HTTP-01
self-check are always direct.

| Destination | Port | Used for | When |
|---|---|---|---|
| The ACME CA: the directory URL and the URLs its answers name | Port of each URL, normally 443 | Account, orders, challenges, revocation, renewal information | Always |
| Authoritative name servers of the challenge zone | 53 UDP, and TCP for large answers | Checking that a DNS-01 record is visible | DNS-01 without a propagation wait |
| Resolvers from `ACME_DNS_RESOLVERS`, or the system resolver | 53 UDP and TCP | Finding name servers, following CNAMEs, reading DNS-PERSIST-01 records | DNS-01, DNS-PERSIST-01 |
| DNS server of the `rfc2136` writer | 53 TCP (or the port given) | Signed dynamic updates and the connection check | `rfc2136` |
| acme-dns server (`data_acmeDnsUrl`) | Port of the URL, usually 443 | Record updates and health check | `acme-dns` |
| `api.cloudflare.com` | 443 | DNS API | `cloudflare` |
| `route53.amazonaws.com` | 443 | DNS API | `route53` |
| `login.microsoftonline.com` and `management.azure.com` | 443 | Sign-in and DNS API | `azure` |
| `oauth2.googleapis.com` and `dns.googleapis.com` | 443 | Sign-in and DNS API | `gcloud` |
| OTLP collector (`OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` or `OTEL_EXPORTER_OTLP_ENDPOINT`) | Port of the endpoint URL | Trace export | Only when tracing is configured |
| The names' web servers | 80 | Optional self-check of the HTTP-01 rule | `http-01` |
| The `caIssuers` URLs of a certificate | 80 or 443, as in the URL | Fetching an issuing CA certificate | Identify |

The CA validates your names from its own network, so DNS and the web server
must be reachable from there, not from the connector. For DNS in a network the
connector cannot reach, run the connector in that network behind an ILM proxy.
