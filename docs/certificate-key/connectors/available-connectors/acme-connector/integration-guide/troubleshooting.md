---
sidebar_position: 5
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Troubleshooting

A synchronous failure is an error on the ILM operation. A failure during an
order appears as a failed status with a reason. Reasons state the name, the
step, the CA's own detail and what to do.

| Reason | Meaning and action |
|---|---|
| `no ACME account for this key; save the authority to register it` | The key has no account at the CA. Save the authority. After a key rotation see [Account key rotation](operations.md#account-key-rotation). |
| `no ACME account for the account key or the previous account key; set data_previousAccountKey to the key the account is registered with` | Neither key has an account. Set the previous key to the one that does. |
| `this CA requires external account binding: set EAB key ID and HMAC key` | Enter the CA's binding credentials. |
| `<name>: CA offers …; the authority allows …` (or `the authority and RA profile allow …`) | No challenge type is both offered by the CA and enabled. Enable a type the CA offers on the authority, or change the RA profile's selection. |
| `no challenge type is allowed by both the authority (…) and the RA profile (…)` | The RA profile selects only types the authority does not allow. No order was created. Enable one of them on the authority, or change the RA profile. |
| `HTTP-01 self-check for <name>: got HTTP <code> without the expected key authorization` | The web server does not answer with the expected body. Check the rule and the thumbprint. |
| `create: _validation-persist.<domain> TXT "<record>"` | The standing record is missing, expired, or lacks `policy=wildcard`. Create the record shown. |
| `<name>: <type> failed: <CA detail>` | The CA's validation failed. The CA's detail says what it saw; check the record or rule from outside your network. |
| `DNS update of <name> on <server> refused: <rcode>` | The `rfc2136` server refused the update. Check the TSIG key, algorithm and update policy. |
| `cannot query every authoritative server for <name>; set a propagation wait on the authority` | The connector cannot reach the zone's name servers on port 53. Open the path, or set `data_propagationWait`. |
| `DNS-01 is no longer configured for this order` | The writer was removed while orders were running. Restore it and issue again. |
| `acme-dns update of <name> on <host> refused: HTTP <code>` | The acme-dns credentials or subdomain are wrong. |
| `check of the <provider> writer failed: refused: HTTP <code>` | The cloud credential lacks a permission listed in the writer's section. |
| `DNS writer <writer> requires a secret of type <type>, not <type>` | Pick a secret of the type in [DNS writer secrets](dns-01.md#dns-writer-secrets). |
| `RA profile: DNS writer <writer> requires …` | An RA profile override is incomplete; it is checked at issue time. |
| `CA rate limit: <detail>; retry after <time>` | The CA throttles the account or domain. Wait for the time given. Use the staging directory for tests. |
| `order expired at <time> before validation completed` | The CA's order deadline passed, often because an `external` record was never published. Issue again. |
| `the authority's ACME account changed since the order was placed; issue the certificate again` | The account key was replaced while the order ran. |
| `the CA refused the revocation: this certificate was issued by another ACME account, …` | See [Identify existing certificates](operations.md#identify-existing-certificates). |

`/crl`, `/caCertificates` and certificate registration answer
`501 OPERATION_NOT_SUPPORTED`. They are not part of this connector.

Set `LOG_LEVEL=DEBUG` for per-request logs. The connector logs the
operation, the directory host, account and order URLs, names, challenge type,
writer type and timings. It never logs attribute values, keys, DNS
credentials or request bodies.
