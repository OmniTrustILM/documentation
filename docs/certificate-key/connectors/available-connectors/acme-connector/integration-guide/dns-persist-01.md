---
sidebar_position: 2
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# DNS-PERSIST-01

`dns-persist-01` replaces the per-order TXT record with a standing one that
names the CA and the ACME account. After the record exists, every order of that
account for the domain validates without further DNS changes.

This method is based on an IETF draft (`draft-ietf-acme-dns-persist`) that
CAs have only started to implement. The connector follows draft-03; it offers
the type only when the CA's directory announces an account hash prefix and
issuer domain names.

Create, for every domain:

```
_validation-persist.<domain> TXT "<issuer>; accounturi=<prefix>sha-256/<hash>"
```

The authority's DNS-PERSIST-01 info box shows the complete value for your
account, one line per issuer the CA names, once the account is registered.
Save the authority first; before that the box asks you to.

- For a wildcard name (`*.example.com`, record at `example.com`) and for a
  record that covers subdomains of the domain it sits at, append
  `; policy=wildcard` to the value. A record without it is not accepted for
  those names, and the failure says the parameter is missing.
- `; persistUntil=<unix time>` limits how long the record is valid. The
  connector ignores records that have expired.
- The record is bound to the account URL and key thumbprint. A new account or
  a new key needs new records.

The connector looks for the record, on the name and its ancestors, before it
asks the CA to validate. When it finds none, it falls back to the next enabled
type or fails with the exact record to create:
`create: _validation-persist.<domain> TXT "<record>"`.
