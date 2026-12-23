---
sidebar_position: 1
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# HTTP-01

The CA fetches `http://<name>/.well-known/acme-challenge/<token>` on port 80
and expects `<token>.<thumbprint>`, where the thumbprint belongs to the account
key. The connector does not serve this itself. Configure the web server of
every name to answer any token with that body. The thumbprint is the same for
all names of an account, so the rule is static: read it from the authority's
HTTP-01 info box (or the RA profile's setup box) and put it in the rule.

In the rules below, `<thumbprint>` stands for that value. The rules were
tested against the web server versions named.

nginx 1.27 (inside `server { listen 80; … }`):

```
location ~ "^/\.well-known/acme-challenge/([-_A-Za-z0-9]+)$" { default_type text/plain; return 200 "$1.<thumbprint>"; }
```

Apache 2.4 (needs `mod_rewrite`; the `Header` line needs `mod_headers` and is optional, without it the type is `text/html`):

```
<LocationMatch "^/\.well-known/acme-challenge/(?<token>[-_A-Za-z0-9]+)$">
  ErrorDocument 200 "%{env:MATCH_TOKEN}.<thumbprint>"
  Header always set Content-Type text/plain
  RewriteEngine On
  RewriteRule ^ - [R=200]
</LocationMatch>
```

HAProxy 3.0:

```
http-request return status 200 content-type text/plain lf-string "%[path,field(-1,/)].<thumbprint>" if { path_reg ^/\.well-known/acme-challenge/[-_A-Za-z0-9]+$ }
```

Notes:

- Wildcard names cannot use HTTP-01.
- Before it asks the CA to validate, the connector fetches the URL itself. A
  wrong body or status fails the order before the CA is asked, so a mistake is
  caught before it counts against the CA's failed-validation limits. A host the
  connector cannot reach, or one that redirects, is not an error: the CA may
  reach it by another path.
- Rotating the account key changes the thumbprint, so the rules must be
  updated at the same time.
- Every name answered by a rule gets the same thumbprint. A server that also
  runs another ACME client for the same names needs that client's challenge to
  be answered some other way; see
  [Using the connector behind ILM's ACME server](operations.md#using-the-connector-behind-ilms-acme-server).
