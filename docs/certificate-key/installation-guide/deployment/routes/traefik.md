---
sidebar_position: 5
---

# Traefik IngressRoute

With the `IngressRoute` of Traefik, the edge can route each path itself, without the API gateway. Traefik can also serve the routes as a [Gateway API](gateway-api.md) implementation.

## Create the route

The example uses the host `ilm.example.com`, the TLS Secret `ilm-tls`, the header `ssl-client-cert` and the [Services](index.md#services) of the Helm chart. Replace them with yours, and create the objects in the namespace of the platform. Leave out the routes of the components that are off.

<details>
<summary>Middlewares and IngressRoute for all components</summary>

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
    # The MCP server. Add no middleware here that sets the certificate header.
    - kind: Rule
      match: Host(`ilm.example.com`) && (PathPrefix(`/mcp`) || PathPrefix(`/.well-known/oauth-protected-resource/mcp`) || Path(`/.well-known/oauth-protected-resource`))
      middlewares: [{name: clear-client-certificate}]
      services: [{name: mcp-server-service, port: 8080}]
```

</details>

Traefik sets the [forwarded headers](edge-requirements.md#forwarded-headers) itself. It compares paths as plain text, so `/apix` also reaches Core.

## Client certificates

The example removes the client certificate header on every path, so nobody can sign in with a certificate. To allow it, follow [the Traefik part of Client Certificate Authentication](../client-certificate-authentication.md#traefik), which adds:

- a `TLSOption` that asks for the certificate
- a middleware that sets the header; put it right after `clear-client-certificate`, on the routes to Core only
- the name of the header that Core reads
