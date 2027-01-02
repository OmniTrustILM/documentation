---
sidebar_position: 4
---

# Gateway API

With Gateway API, the edge can route each path itself, without the API gateway. Your `Gateway` ends TLS, and an `HTTPRoute` sends the [public routes](index.md) to the components.

You need:

- a Gateway API implementation that supports `URLRewrite` filters and matches on the method, which are optional features of Gateway API
- a `Gateway` with an HTTPS listener for the host name of the platform, which accepts routes from the namespace of the platform (`allowedRoutes`)

## Let Helm or the Operator create the route

In both cases, your `Gateway` must meet the [edge requirements](edge-requirements.md).

### Helm

:::warning

Your `Gateway` must remove the [client certificate header](edge-requirements.md#client-certificate-header) that a caller sends, on every request. Without the API gateway, the route of the chart removes it only for the MCP server, because on the other paths it would also remove the header that your `Gateway` sets.

:::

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

| Value | Meaning |
|---|---|
| `gatewayApi.parentRefs` | Your `Gateway`. Without `sectionName` the route serves every listener that accepts it, also one for plain HTTP |
| `gatewayApi.hostnames` | Host names of the route, by default the one of the platform |
| `gatewayApi.timeouts.request` | Limit for a whole request, by default the one of your `Gateway`. It also ends the event streams of the MCP server |

The route covers the components that are on. With `global.apiGateway.enabled: true` it sends everything to the API gateway instead, and removes no header.

### Operator

```yaml
spec:
  gateway:
    enabled: false
  edge:
    enabled: true
    type: gatewayAPI
    gatewayAPI:
      parentRef:
        name: ilm-edge
        sectionName: https
```

Without `sectionName` the route serves every listener that accepts it, also one for plain HTTP. Instead of `parentRef`, set `gatewayClassName` to let the Operator create the `Gateway`. That `Gateway` also serves plain HTTP on port 80 unless you set `httpsRedirect: true`. See [Edge and TLS](../deployment-operator/custom-resources/platform.md#edge-and-tls) of the `Platform` resource.

## Create the route yourself

The examples use the host `ilm.example.com`, the TLS Secret `ilm-tls`, the header `ssl-client-cert` and the [Services](index.md#services) of the Helm chart. Replace them with yours, and create the objects in the namespace of the platform.

### Gateway

The class and the port depend on your implementation. Skip this step when you already have a `Gateway`, and use its name, its namespace and the name of its HTTPS listener in `parentRefs` of the route.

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
```

### HTTPRoute

Leave out the rules of the components that are off.

<details>
<summary>HTTPRoute for all components</summary>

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
    # The MCP server
    - matches:
        - path: {type: PathPrefix, value: /mcp}
        - path: {type: PathPrefix, value: /.well-known/oauth-protected-resource/mcp}
        - path: {type: Exact, value: /.well-known/oauth-protected-resource}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
      backendRefs:
        - {name: mcp-server-service, port: 8080}
```

</details>

## Client certificates

The example removes the client certificate header on every path, so nobody can sign in with a certificate. To allow it:

1. Configure your `Gateway` to ask for an optional certificate, to remove the header of the caller and to set its own. Gateway API has no standard way to do this, so this depends on your implementation. For Traefik, see [Traefik with Gateway API](../client-certificate-authentication.md#traefik-with-gateway-api).
2. In your own route, remove the `RequestHeaderModifier` filters from the rules to Core. Keep the one for the MCP server. The route of the Helm chart needs no change.
