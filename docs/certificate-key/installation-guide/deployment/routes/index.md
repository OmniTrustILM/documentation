---
sidebar_position: 1
sidebar_label: Overview
---

# Public Routes

These are the paths that the platform serves on its public host name, and the component behind each of them. Use this section when you put the platform behind an ingress controller, a gateway, a reverse proxy or a load balancer. It calls this part the **edge**: whatever ends TLS for the host name of the platform.

## Choose your setup

By default the API gateway of the platform, Kong, does the routing, and the edge sends everything to it. You can also turn the API gateway off and let the edge route each path itself.

| Your setup | What you configure | Guide |
|---|---|---|
| Any edge, with the API gateway (default) | One route, `/`, to the API gateway | [With the API Gateway](api-gateway.md) |
| Gateway API, without the API gateway | An `HTTPRoute`, which the Helm chart or the Operator can create | [Gateway API](gateway-api.md) |
| Traefik, without the API gateway | An `IngressRoute` | [Traefik IngressRoute](traefik.md) |
| Another edge, without the API gateway | The routes below | [Edge Requirements](edge-requirements.md) |

An Ingress resource has no standard way to rewrite paths, so the Ingress that the Helm chart or the Operator creates needs the API gateway.

In every setup, the edge must also set some headers and limits. Read [Edge Requirements](edge-requirements.md) before you expose the platform.

## Routes

With the API gateway you do not create these routes yourself. Without it, create those of Core and of each component that you use.

- A path covers itself and everything below it: `/api` covers `/api` and `/api/v1`, but not `/apix`. **Exactly** means the path alone.
- When two paths match, the longer one wins.
- **Path at the backend** replaces the matched part. The rest and the query stay: `/login/x?y=1` reaches Core as `/api/login/x?y=1`.
- Every other path, `/` included, has no backend. Answer `404`.

### Core

`/api` is mandatory. Each other route is needed only when something in the last column applies to you.

| Public path | Path at the backend | Used by |
|---|---|---|
| `/api` | unchanged | The Administrator Interface, API clients, sign-in and sign-out, and the protocols ACME, CMP, SCEP and TSP |
| `/.well-known/est` | `/api/v1/protocols/.well-known/est` | EST clients (RFC 7030) |
| `/.well-known/oauth-protected-resource/api` | `/api/.well-known/oauth-protected-resource/api` | OAuth clients of the API that look up its identity provider (RFC 9728) |
| `/login` | `/api/login` | Older clients and bookmarks. The Administrator Interface does not use it |
| `/logout` | `/api/logout` | The Administrator Interface when its [sign-out address](edge-requirements.md#settings-of-the-platform) is `/logout`, which is the default with Helm, and older clients |

- **Client certificates:** Core reads the [client certificate header](edge-requirements.md#client-certificate-header) on `/api` and `/.well-known/est`.
- **EST:** allow only `GET` and `POST`, and do not buffer requests and responses. See also [EST Deployment and Security](../../../protocols/est/deployment-security.md).

### Administrator Interface

| Public path | Path at the backend | Used by |
|---|---|---|
| `/administrator` | `/` | Browsers |

### Keycloak

Only with the Keycloak that the Helm chart or the Operator installs.

| Public path | Path at the backend | Used by |
|---|---|---|
| `/kc` | unchanged | Browsers at sign-in, and the Keycloak admin console |

### MCP server

| Public path | Path at the backend | Used by |
|---|---|---|
| `/mcp` | unchanged | MCP clients |
| `/.well-known/oauth-protected-resource/mcp` | unchanged | MCP clients that look up the identity provider |
| exactly `/.well-known/oauth-protected-resource` | unchanged | The same, for clients that ask at the root |

- **Client certificates:** never send the client certificate header to the MCP server. It works with tokens.
- **Host:** keep the original `Host`. The MCP server checks tokens against its public address.
- **Buffering:** do not buffer responses, because they can be event streams.

### RabbitMQ management

Only when you publish the management interface of RabbitMQ.

| Public path | Path at the backend | Used by |
|---|---|---|
| `/mq/` | unchanged | Browsers and clients of the management API |
| exactly `/mq` | `/` | Browsers. RabbitMQ answers with a redirect to `/mq/`; the edge can also send it itself |

## Services

The component behind each route, and the setting that turns it on. The Helm names and ports are the default ones, and `<platform>` is the name of the `Platform` resource.

### Helm

| Component | Service | Port | Setting |
|---|---|---|---|
| API gateway | `api-gateway-service` | `8000` | `global.apiGateway.enabled` |
| Core | `core-service` | `8080` | always on |
| Administrator Interface | `fe-administrator-service` | `8080` | `global.feAdministrator.enabled` |
| Keycloak | `keycloak-internal-service` | `8080` | `global.keycloak.enabled` |
| MCP server | `mcp-server-service` | `8080` | `global.mcp.enabled` |
| RabbitMQ management | `messaging-service` | `15672` | `global.messaging.remoteAccess`, for the bundled RabbitMQ only (`messagingService.enabled`) |

### Operator

| Component | Service | Port | Setting |
|---|---|---|---|
| API gateway | `api-gateway` | `8000` | `spec.gateway.enabled` |
| Core | `core` | `8080` | always on |
| Administrator Interface | `fe-administrator` | `8080` | `spec.feAdministrator.enabled` |
| Keycloak | `<platform>-keycloak-service` | `8080` | `spec.keycloak.mode: managed` |
| MCP server | `mcp-server` | `8080` | `spec.mcp.enabled` |
| RabbitMQ management | `<platform>-messaging` | `15672` | `spec.messaging.management.expose`, for the managed broker only |
