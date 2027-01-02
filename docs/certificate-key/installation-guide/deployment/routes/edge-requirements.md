---
sidebar_position: 2
---

# Edge Requirements

What the edge in front of the platform must do, apart from sending each request to the right place. The [Public Routes](index.md) are the same for every edge, and so are these requirements.

## Checklist

| The edge must | With the API gateway | Without it |
|---|---|---|
| [Pass the host and set the forwarded headers](#forwarded-headers) | Yes | Yes |
| [Remove the client certificate header that a caller sends](#client-certificate-header) | Yes | Yes |
| [Keep that header away from the MCP server](#client-certificate-header) | The API gateway does it | Yes |
| [Set the limits](#limits-and-timeouts) | Yes | Yes |
| [Turn off buffering for EST and MCP](#buffering) | Yes | Yes |
| Allow only `GET` and `POST` on `/.well-known/est` | The API gateway does it | Yes |
| [Send CORS headers](#cors), only when the Administrator Interface has another origin | The edge or the API gateway | Yes |

Also protect the connection from the edge to the platform, and do not let clients from outside reach the API gateway or Core past the edge.

## Headers

### Forwarded headers

Core and Keycloak build redirect addresses from these headers. Replace the values that a caller sends.

| Header | Value |
|---|---|
| `Host` | The original one, unchanged |
| `X-Forwarded-Proto` | The public scheme, `https` |
| `X-Forwarded-Host` | The public host name |
| `X-Forwarded-Port` | The public port |

The API gateway accepts these headers only from addresses that it trusts. From any other address it replaces them with its own, and sign-in then redirects to port 8000. See [With the API Gateway](api-gateway.md#trust-the-edge).

### Client certificate header

Core takes the identity of the caller from a header that carries the client certificate, by default `ssl-client-cert`.

:::warning

Remove this header, and any other header that your edge uses for a client certificate, from every request that arrives, also when you use no client certificates. Otherwise a caller can sign in with the certificate of somebody else.

:::

When your users or EST clients have client certificates, the edge must also:

1. Ask for a client certificate in the TLS handshake, but accept a connection without one, because users without a certificate share the host.
2. Check the certificate against your client CAs, and refuse an invalid one.
3. Set the header from the TLS handshake, after it has removed the one of the caller, under the one name that Core reads.
4. Send the header to Core, and never to the MCP server.

[Client Certificate Authentication](../client-certificate-authentication.md#3-configure-the-tls-terminator) has the configuration for common edges.

## Limits and timeouts

| Limit | Set it to | Why |
|---|---|---|
| Size of the request headers | At least the size of your largest client certificate | Core accepts 64 KB of headers. The API gateway refuses a header of more than about 8 KB |
| Size of the request body | A limit of your choice | The routes set none. The API gateway keeps large bodies in its ephemeral volume, and a body that does not fit fails |
| Time without data | At least 60 seconds | A shorter time cuts off long answers. The API gateway allows 60 seconds |

## Buffering

Do not buffer the requests and responses of EST (`/.well-known/est`) and the responses of the MCP server, because they stream. The API gateway does not buffer them either. Traefik buffers nothing unless you add its `buffering` middleware; with NGINX, set `proxy_buffering off`, and for EST also `proxy_request_buffering off`. Gateway API has no setting for it.

## CORS

You need CORS only when the Administrator Interface is served from another origin than the API. Then allow that origin by name, with credentials, on `/api`. Also set the [address after sign-out](#settings-of-the-platform). The Keycloak that the Helm chart or the Operator installs imports its realm only once, so on a running installation also add the address to the post-logout redirect URIs of its client `ilm`.

The API gateway can send the headers instead of the edge. It then sends them on all routes. With Helm it allows every origin until you name one.

## Settings of the platform

These settings must agree with your edge:

| What | Helm | Operator |
|---|---|---|
| Public host name | `global.hostName` | `spec.edge.host`, or `spec.common.hostName` when it is not set |
| Name of the client certificate header | `global.auth.header.certificate` | `spec.core.clientCertHeader` |
| Addresses of the edge that the API gateway trusts | `apiGateway.trustedIps` | `spec.gateway.trustedIps` |
| CORS at the API gateway | `apiGateway.cors.enabled`, `apiGateway.cors.origins` | `spec.gateway.cors.enabled`, `spec.gateway.cors.origins` |
| Sign-out address of the Administrator Interface | `feAdministrator.url.logout`, by default `/logout` | `spec.feAdministrator.url.logout`, by default `/api/logout` |
| Address after sign-out, for an Administrator Interface at another address | `global.feAdministrator.postLogoutUrl` | `spec.feAdministrator.postLogoutUrl` |
| Who may connect to the pods | `mcpServer.networkPolicy`, off by default | `spec.networkPolicy.ingressNamespace`, the namespace of the edge |

### Network policy of the MCP server with Helm

`mcpServer.networkPolicy.enabled` accepts connections only from the pods of the API gateway. Without the API gateway, let the pods of your edge in instead, here those of Traefik:

```yaml
mcpServer:
  networkPolicy:
    enabled: true
    ingress:
      - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: traefik}}
        podSelector: {matchLabels: {app.kubernetes.io/name: traefik}}
```

## Messaging migration without the API gateway

A migration of the [messaging](../messaging/overview.md), such as the [drain procedure](../deployment-helm/upgrading.md#drain-procedure) of the Helm chart, waits until the queues are empty. Requests from outside add messages, so they must stop. With the API gateway, scaling it to zero stops them; the Operator does this itself when it migrates its managed broker. Without the API gateway, neither the Helm chart nor the Operator can stop them. Stop the routes at your edge:

1. Disable the routes to Core and to the MCP server, which calls Core. The other routes can stay.
2. Check that `https://<host>/api` no longer reaches Core.
3. Migrate.
4. Enable the routes again.
