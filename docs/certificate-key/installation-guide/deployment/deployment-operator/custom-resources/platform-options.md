---
sidebar_position: 2
---

# Platform options

This page is the complete field reference for the `otilm.com/v1alpha1` `Platform`: every `spec` field, its default, and what it is for. The guide to what those fields *do* — the scenarios, the trade-offs, and the worked examples — is [The Platform CR](./platform.md), and the annotated, every-field YAML is [`platform-cr-reference.yaml`](https://github.com/OmniTrustILM/operator/blob/main/docs/design/examples/platform-cr-reference.yaml).

## Top level (`spec.*`)

The fields on `spec` itself; [How configuration is organized](./platform.md#how-configuration-is-organized) explains the four kinds of configuration they fall into. Most defaults below are **apiserver** defaults, applied on write, so `kubectl get platform -o yaml` shows them back. A few carry no CRD default at all and are filled by the operator at render time — `networkPolicy.ingressNamespace`, `core.clientCertHeader`, `messaging.port`, `messaging.authentication` and every `image.pullPolicy` are the ones to know, since none of them appears in the stored object until you set it. The exception is a Platform created while `messaging.port` still had a CRD default: it stores `5672` (see [Upgrading](../upgrading.md#azure-service-bus-wiring)).

| Field | Default | Purpose |
|---|---|---|
| `version` | the operator's default bundle | The platform version bundle, or `develop` to follow the newest bundle on a development build of the operator ([Upgrading](../upgrading.md#how-a-version-is-resolved)). |
| `common` | — | Fleet-wide configuration (see below). |
| `database` | *required* | The database connection — `external` or `managed`, plus `pgBouncer` and `socketTimeoutSeconds` (the chart's `global.database.socketTimeoutSeconds`; see [Database socket timeout](./platform.md#database-socket-timeout)). |
| `messaging` | *required* | The AMQP broker — `external` or `managed`, plus `brokerType` (`rabbitmq`, the default, or `servicebus`), `authentication` (`credentials` or `entraId` for Service Bus; see [Azure Service Bus](./platform.md#azure-service-bus)), `port` (`5671` for `servicebus`, else `5672`), `management.expose`, `timeQuality.enabled` (default `false`), and `migrationAcknowledgedForVersion` for an external-broker migration. |
| `keycloak` | external, meaning none provisioned | The OIDC provider — `external` or `managed`; `realm` defaults to `ilm`. |
| `highAvailability` | off | Stateless-tier HA defaults. |
| `additionalEnv` | — | Fleet-wide non-sensitive env, merged before each component's own. |
| `networkPolicy` | enabled | Default-deny isolation (opt-out), plus `ingressNamespace` (default `ingress-nginx`). |
| `core` | — | Core overrides, plus `clientCertHeader` (operator-filled `ssl-client-cert`), `timeQualityMonitor` (the sidecar's `credentials`, `env`, `secretRefs` and `configMapRefs`; see [The time-quality monitor sidecar](./platform.md#the-time-quality-monitor-sidecar)), and `instanceId` — which admission accepts only on a single-replica Core: not alongside `autoscaling`, and under `highAvailability.enabled` only with an explicit `core.replicas: 1`, because one id shared by several replicas would emit identical certificate serial numbers. |
| `provisioning` | `external` | Remote-proxy provisioning wiring; `deploy` renders the bundled service. |
| `auth` | — | Auth overrides, plus `create.createUnknownUsers`/`createUnknownRoles` (both `false`; `registerAdmin.password` turns `createUnknownUsers` on) and `syncPolicy` (`create-only`). |
| `scheduler` / `authOpaPolicies` / `feAdministrator` / `utils` / `gateway` | — | Component overrides. `utils.enabled` is opt-in and applies to platform versions up to 2.21.0; `gateway` adds `cors`, `logging.request`, and `trustedIps`; `feAdministrator` adds `url`. |
| `mcp` | off | The optional MCP server, for platform versions whose bundle carries its image (2.21.0 and later), plus the shared component overrides. `enabled` (default `false`) turns it on, and `access` sets the tools it offers: `read-only` (default), `read-write`, or `full`. `identity.mode` selects the provider MCP signs its users in through: `managed` (default) is the platform's own Keycloak, and `external` is a provider you run, which takes `issuer`, `jwkSetUri`, `tokenUri`, `clientId`, `clientSecretRef`, `exchangeMode`, and the optional `clientSecretKey`, `exchangeScope`, `requiredScope`, `authorizationScopes`, and `apiAudience`. With the managed identity, `cimd.enabled` (default `true`) lets clients sign in with a client ID metadata document, and `delegation.group` limits whom MCP may act for to the members of one Keycloak group instead of every user; an external identity ignores the first and rejects the second. See [MCP server](./platform.md#mcp-server) for what admission requires. |
| `edge` | none | The external HTTPS edge — Ingress or Gateway API, plus TLS. |
| `registerAdmin` | off | First-administrator bootstrap, by certificate and/or password. Both methods are walked through in [Read back the generated credentials](./platform.md#read-back-the-generated-credentials). |
| `deletionPolicy` | `Retain` | Managed-infrastructure deletion behavior; `Delete` reclaims it. |

The gateway's three knobs are worth spelling out, since they are easy to miss: `gateway.cors.enabled` turns on the Kong CORS plugin, whose allowed origin defaults to the platform's own `https://<host>` (falling back to `*` only when no host is known) and whose exposed headers default to `X-Auth-Token`; `gateway.logging.request` turns on request logging to stdout; and `gateway.trustedIps` sets the client IP ranges Kong honors `X-Forwarded-*` headers from, which is required behind an edge for OAuth redirects to be built correctly.

## `spec.common.*`

Fleet-wide configuration, applied to every component except `proxy` and `trustedCertificates`, which only the components named in their rows read. [Cross-component configuration](./platform.md#cross-component-configuration-speccommon) explains the placement rule and the precedence between `common` and a component's own block.

| Field | Purpose |
|---|---|
| `image` | The shared image — registry, repository, name, tag, digest, pullPolicy (default `IfNotPresent`), pullSecrets, command, args — for all components. |
| `hostName` | The canonical public FQDN: the edge host, Keycloak's `KC_HOSTNAME`, the OIDC URIs, and the CORS origin. |
| `proxy` | The outbound HTTP(S) proxy of Core and the MCP server: `enabled` sets Core's `PROXY_ENABLED`, and `http`, `https`, and `noProxy` are injected into both as `HTTP_PROXY`, `HTTPS_PROXY`, and `NO_PROXY` only when non-empty. Both read `NO_PROXY` as Java's `http.nonProxyHosts`: write `*.svc`, because `.svc` matches nothing, and list the in-cluster hosts Core calls by a bare name, such as `auth` and `scheduler`. While a proxy URL is set, the operator adds the hosts of MCP's own plain-http URLs to MCP's `NO_PROXY`. |
| `logging.level` | The platform log level (default `INFO`). |
| `logging.format` | Core's console log format: `text`, or one JSON object per line with `ecs` or `logstash`. Unset leaves Core's default (`text`). Renders on 2.20.0 and later only. |
| `trustedCertificates` | The CA bundle of Core and the MCP server (`TRUSTED_CERTIFICATES`) and of auth (a volume at `/etc/ssl/certs`), by `secretRef` plus an optional `caKey`. |
| `initContainers` / `sidecars` / `volumes` / `volumeMounts` / `additionalPorts` | Fleet-wide pod-template passthrough, SCC-hardened. |
| `additionalEnvFrom` | Whole-Secret and whole-ConfigMap `envFrom` — names only, never values. |
| `nodeSelector` / `affinity` / `tolerations` | Fleet-wide scheduling for all stateless components. A component's own merges (`nodeSelector`), appends (`tolerations`), or replaces (`affinity`, which also beats the HA default). Managed infrastructure is scheduled through each block's `overrides`. |
| `podAnnotations` / `podLabels` | Fleet-wide pod annotations and labels — mesh injection, cost or team labels. A component's own win on key collision; operator-managed keys always win. |

## Per-component overrides (`spec.<component>.*`)

The override surface every component shares. [Per-component overrides](./platform.md#per-component-overrides) explains how an override layers onto the operator's defaults.

Shared by every component.

| Field | Purpose |
|---|---|
| `image` | Per-field image override, falling back to `common.image` and then the bundle. An unset `pullPolicy` follows `common.image.pullPolicy`; a platform first reconciled by an earlier operator release still stores one per component until you [remove it](../installation.md#upgrading-the-operator). |
| `replicas` | A fixed replica count, ignored when `autoscaling` is set. |
| `workloadType` | `Deployment` (default) or `StatefulSet`. |
| `podDisruptionBudget` | `enabled` plus `minAvailable` or `maxUnavailable` (mutually exclusive; `minAvailable` wins). |
| `autoscaling` | An HPA — `minReplicas`, `maxReplicas`, and a CPU or memory target. |
| `resources` | Container requests and limits. |
| `env` | Non-sensitive inline env, appended last-wins. |
| `secretRefs` / `configMapRefs` | Mount or inject Secrets and ConfigMaps, as env or volume, with key mapping. |
| `volumes` | Extra volumes mounted into the main container, each an emptyDir or an existing PersistentVolumeClaim. |
| `probes` | Liveness, readiness, and startup overrides. |
| `securityContext` | `runAsNonRoot` and `readOnlyRootFilesystem`, both defaulting to true, plus an optional pod-level `fsGroup` with no default; always SCC-hardened on a fill-don't-replace basis. |
| `podAnnotations` / `podLabels` | Pod-template metadata. |
| `nodeSelector` / `affinity` / `tolerations` | Scheduling. |
| `initContainers` / `sidecars` | Appended, SCC-hardened. |
| `serviceAccount` | Override the ServiceAccount name and annotations — for example an IRSA or workload-identity binding. |
| `service` | The Service `port` (default 8080) and `type` (default `ClusterIP`). |
| `metrics` | `enabled`, `path` (default `/v1/metrics`), and an optional Prometheus `serviceMonitor`, gated on the Prometheus operator CRD. |

## Managed-infrastructure blocks

The typed surface of each `managed` dependency. [Infrastructure: external or managed](./platform.md#infrastructure-external-or-managed) explains what the operator creates for each of them and what it reads back.

| Field | Purpose |
|---|---|
| `database.managed` | `instances`, `version`, `upgradeAcknowledged`, `storage`, `resources`, `overrides`, and `backup` (`schedule` and `retention` — the field is shipped for forward compatibility; the object-store wiring is not implemented yet, so configure backups on the CloudNativePG cluster itself for now). |
| `database.pgBouncer` | `managed` (the pooler switch), `instances`, `parameters`, `affinity`, `strategy` — see [Spread the pooler across nodes](./platform.md#spread-the-pooler-across-nodes). |
| `messaging.managed` | `replicas`, `version`, `upgradeAcknowledged`, `storage`, `resources`, `overrides`, plus the migration controls `drainTimeout` (default `15m`) and `forceCutoverForVersion` — see [Upgrading](../upgrading.md). |
| `keycloak.managed` | `instances`, `version`, `upgradeAcknowledged`, `logLevel`, `themeImage` (the login theme image, per field like a component's `image`), `realmImport`, `overrides`. |

Anything an `overrides` patch may not touch is listed with its managed dependency in [The Platform CR](./platform.md#infrastructure-external-or-managed). For the fields not covered here, the annotated [`platform-cr-reference.yaml`](https://github.com/OmniTrustILM/operator/blob/main/docs/design/examples/platform-cr-reference.yaml) carries every one with a comment.
