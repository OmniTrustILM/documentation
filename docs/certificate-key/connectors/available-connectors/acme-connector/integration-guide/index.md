---
sidebar_position: 3
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Integration guide

How to connect an ACME certificate authority to OmniTrust ILM with the
`acme-connector`. The connector is an ACME client: it registers an ACME
account, orders certificates for ILM, proves control of the names with a
challenge, and revokes. It stores nothing; the account key, the DNS
credentials and the order state live in ILM Secrets, ILM attributes and
certificate metadata.

Deployment is covered by the Helm chart (`deploy/charts/acme-connector/README.md` in the
repository) and the operator manifest (`deploy/operator/README.md`). This guide starts once the
connector runs and is registered in ILM.

## Pages

- [HTTP-01](http-01.md)
- [DNS-PERSIST-01](dns-persist-01.md)
- [DNS-01](dns-01.md), with the supported DNS providers
- [Operations](operations.md): existing certificates, account key rotation and retirement, use behind ILM's ACME server, the certificate chain and outbound connections
- [Troubleshooting](troubleshooting.md)

## How issuance works

ILM sends the connector a CSR. The connector places an order at the CA and,
for every name the CA has not validated yet, answers one challenge. It waits
at most `ACME_OPERATION_TIMEOUT` (25 seconds by default) for the CA. An order
that is not finished by then is reported as in progress, and ILM polls the
connector until the order is valid, invalid or expired. The connector returns
only the end-entity certificate.

For each name the connector picks the first usable method:

| Order | Method | Used when |
|---|---|---|
| 1 | Pre-validated | The CA already holds a valid authorization for the name. |
| 2 | `dns-persist-01` | The challenge type is enabled, the CA offers it and a matching record exists. |
| 3 | `dns-01` | The challenge type is enabled and the CA offers it. |
| 4 | `http-01` | The challenge type is enabled, the CA offers it and the name is not a wildcard. |

When nothing is usable, the order fails at once with a reason such as
`www.example.com: CA offers http-01, tls-alpn-01; the authority allows dns-01`.
The reason names the RA profile too when it narrows the authority's types.
When the RA profile allows none of the authority's types, the request is
refused before any order is created at the CA.

## Create the authority

Add an authority in ILM, select the ACME connector, and fill in the form.
Saving the authority is the connection check: it registers the ACME account
(or finds it) and validates the DNS writer settings. Nothing is registered
before the save, and certificate issuance fails until it has happened.

The form shows the attributes in five sections:

| Section | Attribute | Meaning |
|---|---|---|
| ACME server | `data_directoryUrl` | ACME directory of the CA. Pick a preset or enter any other URL. |
| Account | `data_accountKey` | Secret of type Private Key. The identity of the ACME account. |
| Account | `data_contactEmail` | Contact address the CA may use. Optional. |
| Account | `data_termsOfServiceAgreed` | Must be set; the connector refuses to register without it. |
| Account | `data_eabKeyId`, `data_eabHmacKey` | External account binding, when the CA requires it. |
| Challenges | `data_challengeTypes` | The challenge types this authority may answer. |
| DNS-01 | `data_dnsWriterType` and the writer fields | How DNS-01 records are published. Shown when dns-01 is selected. |
| DNS-01 | `data_challengeZone`, `data_propagationWait` | DNS-01 delegation and timing. |
| Advanced | `data_trustedCaCertificates` | PEM CA certificates to trust for the ACME server's TLS. Only for a private ACME server; see below. |
| Advanced | `data_issuerCertificates` | PEM certificates of the CA's issuing CAs. See [Identify existing certificates](operations.md#identify-existing-certificates) and [Certificate chain and CAs without AIA](operations.md#certificate-chain-and-cas-without-aia). |
| Advanced | `data_previousAccountKey` | Only while rolling the account key over. |

The info boxes in the form show what the CA offers (`info_server`), the account
state (`info_account`) and, under the challenge types, what to set up for each
selected type (`info_http01`, `info_dnsPersist`, `info_dns01`,
`info_cname`), with the exact values to configure outside
ILM. They only read; they never create the account.

### Authority metadata

Each successful save also returns two values that ILM stores as the
authority's metadata. They appear in the Metadata section of the authority's
detail page and in the MCP server's `get_authority`, without opening the edit
form:

| Metadata | Value |
|---|---|
| `acmeAccountUrl` | URL of the ACME account at the CA. |
| `acmeAccountThumbprint` | RFC 7638 thumbprint of the account key, the `<thumbprint>` of the HTTP-01 rules. |

The values are as of the last save. They are not refreshed on their own. The
account info box (`info_account`) in the edit form looks the account up again
when the form opens, but it may answer from the connector's cache and only says
whether the key has an account, not the account's status at the CA; check the
CA for changes made outside ILM. Rotating the account key
updates the thumbprint on the save that rolls it over; the account URL stays the
same. A new key without the previous one registers a new account, so both
change. Replacing the key secret's content
without saving the authority does not update them. The metadata never contains
the account key or the external account binding values.

### Directory presets

| Preset | Directory URL |
|---|---|
| Let's Encrypt, production (default) | `https://acme-v02.api.letsencrypt.org/directory` |
| Let's Encrypt, staging | `https://acme-staging-v02.api.letsencrypt.org/directory` |
| ZeroSSL | `https://acme.zerossl.com/v2/DV90` |
| Google Trust Services | `https://dv.acme-v02.api.pki.goog/directory` |
| Buypass | `https://api.buypass.com/acme/directory` |

Use Let's Encrypt staging for a first trial: it has generous rate limits and
issues untrusted certificates. Because its root is not publicly trusted, set
`data_issuerCertificates` to the staging intermediate and root for the
authority to identify existing certificates; see
[Identify existing certificates](operations.md#identify-existing-certificates). Any other
ACME directory can be typed in. A private CA whose ACME server certificate is not publicly trusted needs its CA
certificate in `data_trustedCaCertificates`. The form's own lookups (server
info, account, DNS-PERSIST-01) use the connector's `TRUSTED_CERTIFICATES`
setting, so a private CA must be trusted there too for those boxes to fill in.

### Account key

The account key is an ILM Secret of type Private Key: EC P-256, EC P-384 or
RSA 2048 bits or more, as an unencrypted PEM (PKCS#8, SEC 1 or PKCS#1). The
picker lists only Private Key secrets, and "+ Create new" can generate one in
the browser.

- The user who opens the authority form needs the `GET_SECRET_CONTENT`
  permission on the secret, because the form's lookups read the key.
- A newly created secret must be enabled, and approved when an approval
  profile applies, before the authority can use it.
- One key is one ACME account. Two authorities that use the same key and
  directory share the account.
- The key's thumbprint appears in the account info box. Rotating the key
  changes the thumbprint; see [Account key rotation](operations.md#account-key-rotation).

### Contact and terms of service

`data_contactEmail` is optional. When it differs from the account's contact at
the CA, saving the authority updates the account. The terms of service link of
the selected CA is shown in the server info box; tick
`data_termsOfServiceAgreed` to accept them.

### External account binding

Some CAs, ZeroSSL and Google Trust Services among them, bind ACME accounts to
an account in their own console. The server info box says whether the selected
directory requires it. Create the credentials at the CA and enter the key ID in
`data_eabKeyId` and the HMAC key in `data_eabHmacKey`, a Secret of type Secret
Key (standard base64) or Generic (base64 or base64url).

The binding is used only when the account is registered. Once the account
exists, the values are ignored, which suits CAs that issue single-use binding
keys. Without them, a CA that requires binding refuses the save with
`this CA requires external account binding: set EAB key ID and HMAC key`.

## Create an RA profile

An RA profile narrows the authority for one use. Its form has the sections
Certificate (`data_acmeProfile`), Challenges (`data_allowedChallengeTypes` and
`info_instructions`) and DNS-01 (the override).

| Attribute | Meaning |
|---|---|
| `data_acmeProfile` | Certificate profile to request, when the CA offers profiles. The list is read from the CA. |
| `data_allowedChallengeTypes` | Challenge types this profile may use, out of those enabled on the authority. Empty means all of them. A profile can only narrow the authority, never add a type. |
| `data_raDnsWriterType` and the `data_ra...` writer fields | DNS-01 override; see [RA profile DNS override](dns-01.md#ra-profile-dns-override). |
| `info_instructions` | Account URL, key thumbprint, HTTP-01 rule, DNS-PERSIST-01 record and CNAME hint for this profile. |

The connector enforces the intersection of both lists on every call.

## Challenge types

`data_challengeTypes` offers `dns-01`, `http-01` and `dns-persist-01`. Enable
only the types your domains can answer, since the connector uses whatever is
enabled and offered.

With none enabled, only names for which the CA already holds a valid
authorization can be issued (pre-validated names). A name without one fails
immediately with the reason above.

Choose by what you can control:

| Type | You must control | Wildcards |
|---|---|---|
| [`http-01`](http-01.md) | A web server answering port 80 for every name. | No |
| [`dns-01`](dns-01.md) | The DNS zone, directly, through a writer, or by CNAME. | Yes |
| [`dns-persist-01`](dns-persist-01.md) | A one-time TXT record per domain. | Yes |
