---
sidebar_position: 5
---

# From 1.21.0 To 1.22.0

In release version `1.22.0` the following changes were made:

## SignServer new technology stack

SignServer moves to a new technology stack: it is built from Keyfactor's official SignServer binaries and runs on a new version of the WildFly application server.

The new version starts on the existing `1.21.0` database. Back up the database before you upgrade.

Check the following before you upgrade.

### File paths of keystores and other files

Keystores, renewal truststores, signer status reports and legacy PKCS#11 attribute files must be under `/mnt/persistent/` or `/opt/keyfactor/secrets/`. SignServer refuses other paths with `KEYSTOREPATH is not allowed`.

### Client certificate forwarded by a proxy

A proxy that forwards the client certificate in a header must send it on one line. The application server answers `400` to a header value with line breaks, which nginx sends with `proxy_set_header SSL_CLIENT_CERT $ssl_client_cert;`, so every request with a client certificate fails. `$ssl_client_escaped_cert` cannot replace it, because the application server does not decode it. With ingress-nginx, use the following `configuration-snippet`, which sends the certificate with spaces instead of line breaks:

```yaml
nginx.ingress.kubernetes.io/configuration-snippet: |
  set_by_lua_block $ssl_client_cert_line {
    local cert = ngx.var.ssl_client_raw_cert or ""
    cert = cert:gsub("%s+$", "")
    return (cert:gsub("\n", " "))
  }
  proxy_set_header SSL_CLIENT_CERT $ssl_client_cert_line;
```

### REST requests

SignServer can answer `403` to a REST request without the `X-Keyfactor-Requested-With` header. REST clients must send this header with a non-empty value on every request, including JSON signing requests to `POST /signserver/rest/v1/workers/{name}/process`.

### CSC component

Use CSC component `1.8.0` or later. SignServer rejects the signing requests of earlier versions.

### AJP

AJP (`PROXY_AJP_BIND`) still runs without a shared secret, as before, so only the proxy may reach port `8009`. AJP is deprecated; prefer the HTTP proxy listener (`PROXY_HTTP_BIND`).

### Web interface theme

The `czertainly` and `threekey` web themes are removed. `ilm` is the only theme and has a new design with dark mode. An installation that sets `web.theme` to another theme must set it to `ilm`.

### Version shown by SignServer

The SignServer pages and CLI show the SignServer version instead of the ILM Signing version. The ILM Signing version is shown by `/opt/keyfactor/bin/version.sh`.

## Passwordless PostgreSQL authentication with Microsoft Entra ID

SignServer can authenticate to Azure Database for PostgreSQL with a Microsoft Entra ID token of a workload identity instead of a password. Set `APPSERVER_USE_MANAGED_ID=true`, set `DATABASE_USER` to the Entra principal, and add the authentication plugin to the connection URL:

```
DATABASE_JDBC_URL=jdbc:postgresql://<host>:5432/<database>?sslmode=verify-full&sslrootcert=<ca.pem>&authenticationPluginClassName=com.azure.identity.extensions.jdbc.postgresql.AzurePostgresqlAuthenticationPlugin
```

`DATABASE_PASSWORD` is not used in this mode. The driver reads the trusted CA certificates from the file named by `sslrootcert`, not from the Java truststore.

## Bug Fixes and Minor Improvements

The release includes bug fixing and minor improvements:
- The Entrust SAM crypto token reports an empty key alias as a missing key, so a SAM crypto worker activates and shows its status
- Updated vulnerable libraries: Jackson, Guava, the PostgreSQL and Microsoft SQL Server JDBC drivers, Netty in the Azure identity libraries, and cryptacular in the SAML Authorizer, which no longer ships Velocity
