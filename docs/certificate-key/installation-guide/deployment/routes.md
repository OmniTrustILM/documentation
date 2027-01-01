---
sidebar_position: 7.5
---

# Public Routes

This page lists every public path of the platform in version 2.22.0, the component behind it, and what the edge in front of the platform must do. The edge is whatever ends TLS for the platform's host: an ingress controller, a Gateway API implementation, a reverse proxy or a load balancer. The routes and the requirements are the same for every deployment; only the names of the Services and settings differ between the [Helm chart](deployment-helm/overview.md) and the [Kubernetes Operator](deployment-operator/overview.md).

By default the platform's API gateway, Kong, does the routing, and the edge sends everything to it. When you turn the API gateway off, your edge does it, and this page is the contract. The Helm chart and the Operator can create the routes for a Gateway API implementation, see [Gateway API without the API gateway](#gateway-api-without-the-api-gateway). An Ingress resource has no standard way to rewrite paths, so the Ingress that they create needs the API gateway.

## Route table

A path matches itself and everything below it: `/api` matches `/api` and `/api/v1`, but not `/apix`. "Exactly" means the path alone. When two paths match, the longer one wins. Where the path at the backend differs, replace the matched part and keep the rest and the query: `/login/x?y=1` reaches `Core` as `/api/login/x?y=1`.

- **Mandatory**: every deployment needs the route.
- **Optional**: the platform works without it; the last column says who uses it.
- **Conditional**: the route is needed while the named component is on. Leave it out when the component is off.

| Public path | Backend | Path at the backend | Needed | Why, and what the edge does |
|---|---|---|---|---|
| `/api` | Core | unchanged | Mandatory | The API of the platform, sign-in and sign-out, and the protocols ACME, CMP, SCEP and TSP. Forward the client certificate header here. |
| `/login` | Core | `/api/login` | Optional | An older sign-in address. The Administrator Interface does not call it. Keep it for older clients and bookmarks. |
| `/logout` | Core | `/api/logout` | Optional | An older sign-out address. The Administrator Interface signs out at `/api/logout`, unless its [sign-out address](#services-and-settings) names this one. |
| `/.well-known/est` | Core | `/api/v1/protocols/.well-known/est` | Optional | EST clients, which expect this path (RFC 7030). Allow `GET` and `POST` only, turn off buffering of requests and responses, and forward the client certificate header. |
| `/.well-known/oauth-protected-resource/api` | Core | `/api/.well-known/oauth-protected-resource/api` | Optional | OAuth clients that call the API and look up its identity provider (RFC 9728). |
| `/administrator` | Administrator Interface | `/` | Conditional: the Administrator Interface | The web interface of the platform. |
| `/kc` | Keycloak | unchanged | Conditional: the bundled or managed Keycloak | Browsers sign in here, and the Keycloak admin console is here. |
| `/mq/` | RabbitMQ | unchanged | Conditional: published RabbitMQ management | The management interface of RabbitMQ and its API. RabbitMQ serves them under `/mq` itself, so do not remove the prefix. |
| exactly `/mq` | RabbitMQ | `/` | Conditional: published RabbitMQ management | RabbitMQ answers `/` with a redirect to `/mq/`. An edge can also send this redirect itself. |
| `/mcp` | MCP server | unchanged | Conditional: the MCP server | The MCP endpoint, see [MCP](#mcp). |
| `/.well-known/oauth-protected-resource/mcp` | MCP server | unchanged | Conditional: the MCP server | MCP clients look up the identity provider here, see [MCP](#mcp). |
| exactly `/.well-known/oauth-protected-resource` | MCP server | unchanged | Conditional: the MCP server | The same, for clients that ask at the root, see [MCP](#mcp). |

Every other path, `/` included, has no backend: answer `404`.

## Services and settings

The Services, and the setting that turns each component on:

| Component | Port | Service with Helm | Service with the Operator | Setting with Helm | Setting with the Operator |
|---|---|---|---|---|---|
| API gateway | `8000` | `api-gateway-service` | `api-gateway` | `global.apiGateway.enabled` | `spec.gateway.enabled` |
| Core | `8080` | `core-service` | `core` | always on | always on |
| Administrator Interface | `8080` | `fe-administrator-service` | `fe-administrator` | `global.feAdministrator.enabled` | `spec.feAdministrator.enabled` |
| Keycloak | `8080` | `keycloak-internal-service` | `<platform>-keycloak-service` | `global.keycloak.enabled` | `spec.keycloak.mode: managed` |
| RabbitMQ management | `15672` | `messaging-service` | `<platform>-messaging` | `global.messaging.remoteAccess` | `spec.messaging.management.expose`, for the managed broker only |
| MCP server | `8080` | `mcp-server-service` | `mcp-server` | `global.mcp.enabled` | `spec.mcp.enabled` |

`<platform>` is the name of the `Platform` resource. The Helm names and ports are those of the default values.

The settings that must agree with the edge:

| What | Helm | Operator |
|---|---|---|
| Public host name | `global.hostName` | `spec.common.hostName` |
| Name of the client certificate header, `ssl-client-cert` by default | `global.auth.header.certificate` | `spec.core.clientCertHeader` |
| Addresses of the edge that the API gateway trusts | `apiGateway.trustedIps` | `spec.gateway.trustedIps` |
| CORS at the API gateway | `apiGateway.cors.enabled`, `apiGateway.cors.origins` | `spec.gateway.cors.enabled`, `spec.gateway.cors.origins` |
| Sign-out address of the Administrator Interface | `feAdministrator.url.logout` | `spec.feAdministrator.url.logout` |
| Who may connect to the platform's pods | `mcpServer.networkPolicy`, off by default, see [MCP](#mcp) | `spec.networkPolicy.ingressNamespace`, the namespace of the edge |

## What the edge must do on every route

The last column says what is left to the edge while the API gateway is on.

| # | Requirement | Why | With the API gateway |
|---|---|---|---|
| 1 | Route the paths of the table and rewrite those that differ at the backend. | The backends listen on other paths. | The API gateway does it |
| 2 | Pass the original `Host`. Set `X-Forwarded-Proto`, `X-Forwarded-Host` and `X-Forwarded-Port` to the public values, and replace what the client sent. | `Core` and Keycloak build redirect addresses from them. | The edge, and the API gateway must trust the addresses of the edge; otherwise it replaces the values with its own and sign-in redirects to port 8000 |
| 3 | Remove every client certificate header that the caller sent, on every request. Set the header only from the TLS handshake, under the one name that `Core` reads. | The header is the identity of the caller. | The edge |
| 4 | Never send the client certificate header to the MCP server. | It works with tokens. | The API gateway does it |
| 5 | Ask for a client certificate, accept a connection without one, and refuse an invalid one. | Users with a certificate, OIDC users and EST clients share the host. Not needed when nobody uses client certificates. | The edge |
| 6 | Allow a request header as large as your largest client certificate. | `Core` accepts 64 KB of headers. | The edge; the API gateway refuses a header of more than about 8 KB |
| 7 | Set a limit for the size of a request body on purpose. | The routes set none. | The edge; the API gateway keeps large bodies in its ephemeral volume, and a body that does not fit fails |
| 8 | Do not buffer EST requests and responses, nor MCP responses. | They stream. | Both; the API gateway does not buffer them |
| 9 | Allow at least 60 seconds without data. | A shorter limit cuts off answers that arrive today. | Both; the API gateway allows 60 seconds |
| 10 | On `/.well-known/est`, allow `GET` and `POST` only. | EST uses no other method. | The API gateway does it |
| 11 | Send CORS headers only when the Administrator Interface is served from another origin. Then allow that origin by name, with credentials, on `/api`. With Helm, also set `global.feAdministrator.postLogoutUrl` to the address after sign-out. | Browsers refuse the calls of the interface otherwise. | The edge, or the API gateway with CORS on and that origin named. It then sends the headers on all routes, and with Helm it allows every origin until you name one |

[Client Certificate Authentication](client-certificate-authentication.md#3-configure-the-tls-terminator) describes requirements 3 and 5 for the common TLS terminators, and [EST Deployment and Security](../../protocols/est/deployment-security.md) what EST needs in addition. Protect the connection from the edge to the platform, and restrict direct access to the API gateway and `Core`.

Two things that Kong does are not part of the contract. It compares prefixes as plain text, so `/apix` also reaches `Core`, and it answers for every host name. It also adds the headers `X-Forwarded-Path` and `X-Forwarded-Prefix`.

## Examples

The examples use the host `ilm.example.com`, the TLS Secret `ilm-tls`, the header `ssl-client-cert` and the [Service names](#services-and-settings) of the Helm chart. Replace them with your own; with the Operator, use its Service names. Create the objects in the namespace of the platform. Leave out the rules of the components that are off, and add the [MCP](#mcp) rule to the examples without the API gateway when the MCP server is on.

They accept no client certificates, so they remove the header from every request. **When the edge passes on client certificates, it must first remove the caller's header and then set it from the TLS handshake, before the routes to `Core`. A filter of the route that removes the header would also remove the one the edge has set.** The note after each example says what to change.

The limits (requirements 6, 7 and 9) are settings of the edge and not part of the examples.

### API gateway behind an edge

Everything goes to the API gateway, and it routes. Tell it which addresses to trust. Use the smallest range that holds the edge, because the API gateway believes the forwarded headers of every caller in it. With Helm:

```yaml
apiGateway:
  trustedIps: "192.0.2.10/32"
```

With the Operator:

```yaml
spec:
  gateway:
    trustedIps: ["192.0.2.10/32"]
```

The route, here with Gateway API:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: ilm
spec:
  parentRefs:
    - name: ilm-edge
      sectionName: https
  hostnames:
    - ilm.example.com
  rules:
    - matches:
        - path: {type: PathPrefix, value: /}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
      backendRefs:
        - {name: api-gateway-service, port: 8000}
```

The `Gateway` is the one of the next example. To pass on client certificates, configure them at the listener and remove the filter.

### Gateway API without the API gateway

With Helm, the chart can create this `HTTPRoute` for the components that are on.

**Your `Gateway` must then remove the client certificate header that a caller sends, on every request, also when you use no client certificates (requirement 3).** Otherwise a caller can sign in with the certificate of somebody else. Without the API gateway, the route of the chart removes the header only on the paths of the MCP server, while the example below removes it on every path.

The values of the chart:

```yaml
global:
  apiGateway:
    enabled: false
gatewayApi:
  enabled: true
  parentRefs:
    - name: ilm-edge
      sectionName: https
```

The `Gateway` stays yours. Like this example, the route needs an implementation that supports `URLRewrite` filters and matches on the method, which are optional features of the Gateway API. `gatewayApi.hostnames` replaces the host name of the platform, and `gatewayApi.timeouts.request` sets a limit for a whole request. With the API gateway on, the route of the chart sends everything to it, as in [the previous example](#api-gateway-behind-an-edge), but removes no header. With the Operator, use `spec.edge.gatewayAPI`.

To write the route yourself, use this example. The class and the port of the `Gateway` depend on the implementation. A cluster often has a shared `Gateway` already; then create only the `HTTPRoute`, with the name and namespace of that `Gateway` in `parentRefs` and the name of its HTTPS listener in `sectionName`. The listener must accept routes from the namespace of the platform (`allowedRoutes`). Without `sectionName` the route can also attach to a listener for plain HTTP.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: ilm-edge
spec:
  gatewayClassName: traefik
  listeners:
    - name: https
      protocol: HTTPS
      port: 8443
      hostname: ilm.example.com
      tls:
        certificateRefs:
          - name: ilm-tls
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: ilm
spec:
  parentRefs:
    - name: ilm-edge
      sectionName: https
  hostnames:
    - ilm.example.com
  rules:
    - matches:
        - path: {type: PathPrefix, value: /api}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
      backendRefs:
        - {name: core-service, port: 8080}
    - matches:
        - path: {type: PathPrefix, value: /login}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
        - type: URLRewrite
          urlRewrite: {path: {type: ReplacePrefixMatch, replacePrefixMatch: /api/login}}
      backendRefs:
        - {name: core-service, port: 8080}
    - matches:
        - path: {type: PathPrefix, value: /logout}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
        - type: URLRewrite
          urlRewrite: {path: {type: ReplacePrefixMatch, replacePrefixMatch: /api/logout}}
      backendRefs:
        - {name: core-service, port: 8080}
    # One rule for each method: a rule that replaces a prefix can have only one match.
    - matches:
        - path: {type: PathPrefix, value: /.well-known/est}
          method: GET
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
        - type: URLRewrite
          urlRewrite: {path: {type: ReplacePrefixMatch, replacePrefixMatch: /api/v1/protocols/.well-known/est}}
      backendRefs:
        - {name: core-service, port: 8080}
    - matches:
        - path: {type: PathPrefix, value: /.well-known/est}
          method: POST
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
        - type: URLRewrite
          urlRewrite: {path: {type: ReplacePrefixMatch, replacePrefixMatch: /api/v1/protocols/.well-known/est}}
      backendRefs:
        - {name: core-service, port: 8080}
    - matches:
        - path: {type: PathPrefix, value: /.well-known/oauth-protected-resource/api}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
        - type: URLRewrite
          urlRewrite: {path: {type: ReplacePrefixMatch, replacePrefixMatch: /api/.well-known/oauth-protected-resource/api}}
      backendRefs:
        - {name: core-service, port: 8080}
    # The UI
    - matches:
        - path: {type: PathPrefix, value: /administrator}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
        - type: URLRewrite
          urlRewrite: {path: {type: ReplacePrefixMatch, replacePrefixMatch: /}}
      backendRefs:
        - {name: fe-administrator-service, port: 8080}
    # The bundled Keycloak
    - matches:
        - path: {type: PathPrefix, value: /kc}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
      backendRefs:
        - {name: keycloak-internal-service, port: 8080}
    # RabbitMQ management
    - matches:
        - path: {type: Exact, value: /mq}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
        - type: URLRewrite
          urlRewrite: {path: {type: ReplaceFullPath, replaceFullPath: /}}
      backendRefs:
        - {name: messaging-service, port: 15672}
    - matches:
        - path: {type: PathPrefix, value: /mq/}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
      backendRefs:
        - {name: messaging-service, port: 15672}
```

Gateway API has no standard way to ask for an optional client certificate and pass it on in a header. It needs settings of your implementation, which must also remove the caller's header (requirement 3). When it does both, remove the `RequestHeaderModifier` filters from the rules to `Core`; the route of the chart has none there. Never remove the one of the MCP rule. For Traefik, see [Traefik with Gateway API](client-certificate-authentication.md#traefik-with-gateway-api).

### Traefik `IngressRoute` without the API gateway

```yaml
apiVersion: traefik.io/v1alpha1
kind: Middleware
metadata: {name: clear-client-certificate}
spec:
  headers:
    customRequestHeaders:
      ssl-client-cert: ""
      X-Forwarded-Tls-Client-Cert: ""
---
apiVersion: traefik.io/v1alpha1
kind: Middleware
metadata: {name: add-api}
spec: {addPrefix: {prefix: /api}}
---
apiVersion: traefik.io/v1alpha1
kind: Middleware
metadata: {name: rewrite-est}
spec: {replacePathRegex: {regex: "^/\\.well-known/est(.*)", replacement: "/api/v1/protocols/.well-known/est$1"}}
---
apiVersion: traefik.io/v1alpha1
kind: Middleware
metadata: {name: strip-administrator}
spec: {stripPrefix: {prefixes: [/administrator]}}
---
apiVersion: traefik.io/v1alpha1
kind: Middleware
metadata: {name: root}
spec: {replacePath: {path: /}}
---
apiVersion: traefik.io/v1alpha1
kind: IngressRoute
metadata: {name: ilm}
spec:
  entryPoints: [websecure]
  tls: {secretName: ilm-tls}
  routes:
    - kind: Rule
      match: Host(`ilm.example.com`) && PathPrefix(`/api`)
      middlewares: [{name: clear-client-certificate}]
      services: [{name: core-service, port: 8080}]
    - kind: Rule
      match: Host(`ilm.example.com`) && (PathPrefix(`/login`) || PathPrefix(`/logout`) || PathPrefix(`/.well-known/oauth-protected-resource/api`))
      middlewares: [{name: clear-client-certificate}, {name: add-api}]
      services: [{name: core-service, port: 8080}]
    - kind: Rule
      match: Host(`ilm.example.com`) && PathPrefix(`/.well-known/est`) && (Method(`GET`) || Method(`POST`))
      middlewares: [{name: clear-client-certificate}, {name: rewrite-est}]
      services: [{name: core-service, port: 8080}]
    # The UI
    - kind: Rule
      match: Host(`ilm.example.com`) && PathPrefix(`/administrator`)
      middlewares: [{name: clear-client-certificate}, {name: strip-administrator}]
      services: [{name: fe-administrator-service, port: 8080}]
    # The bundled Keycloak
    - kind: Rule
      match: Host(`ilm.example.com`) && PathPrefix(`/kc`)
      middlewares: [{name: clear-client-certificate}]
      services: [{name: keycloak-internal-service, port: 8080}]
    # RabbitMQ management
    - kind: Rule
      match: Host(`ilm.example.com`) && Path(`/mq`)
      middlewares: [{name: clear-client-certificate}, {name: root}]
      services: [{name: messaging-service, port: 15672}]
    - kind: Rule
      match: Host(`ilm.example.com`) && PathPrefix(`/mq/`)
      middlewares: [{name: clear-client-certificate}]
      services: [{name: messaging-service, port: 15672}]
```

Traefik also compares prefixes as plain text. It buffers nothing unless you add its `buffering` middleware, and sets the `X-Forwarded-*` headers of requirement 2 itself.

To pass on client certificates, follow [the Traefik part of Client Certificate Authentication](client-certificate-authentication.md#traefik): it adds a `TLSOption`, a middleware that sets the header, which goes right after `clear-client-certificate` on every route to `Core`, and the name of the header in `Core`.

## MCP

The MCP server has three paths of its own. All of them keep the path and the `Host`, because it checks tokens against its public address.

- `/mcp` is the endpoint. Its responses can be event streams, so the edge must not buffer them. Gateway API has no setting for it, and Traefik does not buffer; with NGINX, set `proxy_buffering off`.
- `/.well-known/oauth-protected-resource/mcp` and exactly `/.well-known/oauth-protected-resource` describe the identity provider to MCP clients. `/.well-known/oauth-protected-resource/api` belongs to `Core`.
- The client certificate header is removed on all three, under the name that your edge sets.

The rule for the `HTTPRoute`:

```yaml
    - matches:
        - path: {type: PathPrefix, value: /mcp}
        - path: {type: PathPrefix, value: /.well-known/oauth-protected-resource/mcp}
        - path: {type: Exact, value: /.well-known/oauth-protected-resource}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
      backendRefs:
        - {name: mcp-server-service, port: 8080}
```

The route for the `IngressRoute`. Add no middleware that sets the certificate header here:

```yaml
    - kind: Rule
      match: Host(`ilm.example.com`) && (PathPrefix(`/mcp`) || PathPrefix(`/.well-known/oauth-protected-resource/mcp`) || Path(`/.well-known/oauth-protected-resource`))
      middlewares: [{name: clear-client-certificate}]
      services: [{name: mcp-server-service, port: 8080}]
```

The network policy of the MCP server in the Helm chart, `mcpServer.networkPolicy.enabled`, accepts connections from the API gateway's pods only. Without the API gateway, let the pods of your edge in instead:

```yaml
mcpServer:
  networkPolicy:
    enabled: true
    ingress:
      - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: traefik}}
        podSelector: {matchLabels: {app.kubernetes.io/name: traefik}}
```

## During a messaging migration

A migration of the [messaging](messaging/overview.md), such as the [drain procedure](deployment-helm/upgrading.md#drain-procedure) of the Helm chart, waits until the queues are empty, so nothing may add messages in the meantime. With the API gateway, scaling it to zero stops the traffic from outside; the Operator does this itself when it migrates its managed broker. Without the API gateway, neither the Helm chart nor the Operator can stop that traffic: stop the routes at your edge.

1. Before the migration, remove or disable the routes to `Core` and the MCP server. The MCP server calls `Core` inside the cluster, so its routes count too. The routes to the Administrator Interface, Keycloak and RabbitMQ management can stay.
2. Check that `https://<host>/api` no longer reaches `Core`.
3. Migrate. While requests keep coming in, the queues may never drain.
4. Put the routes back.
