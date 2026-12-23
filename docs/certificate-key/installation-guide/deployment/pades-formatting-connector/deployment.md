---
sidebar_position: 1
---

# Deploy the PAdES Formatting Connector

The connector is one stateless container. It needs no database and holds no credentials, so several replicas can run side by side.

## Image and entitlement

The image is `hub.omnitrustregistry.com/ilm-private/pades-formatting-connector`, in the registry's private project. Each AdES family ships as an image of its own, and an entitlement to PAdES grants access to this image only. The container listens on port `8080` and runs as uid `10001`.

## Install with Helm

The chart is `oci://hub.omnitrustregistry.com/ilm-helm/pades-formatting-connector`. The image registry is private, so set `image.pullSecrets`. The chart deploys its own `appVersion` unless `image.tag` names another version. The chart's README lists every parameter. Its network policy admits the Service port only from pods in the release namespace, so add a peer to `networkPolicy.ingressFrom` when the platform runs in another namespace. After the install, register the connector at the address the install notes print, then approve it.

## Register the connector

Add a connector in the platform with the URL of the connector's Service, such as `http://ilm-pades-formatting-connector.ilm.svc:8080`, and authentication type none. The platform reads `/v2/info`, finds the `signatureFormatting` v2 interface and stores the declared `pades` family.

## Configuration reference

The connector reads its configuration from the environment.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | Port the connector listens on |
| `JAVA_OPTS` | empty | Additional JVM flags |
| `LOG_LEVEL` | `INFO` | Level of the connector's own loggers: `TRACE`, `DEBUG`, `INFO`, `WARN`, `ERROR` or `OFF`. |
| `INCLUDE_ERROR` | `always` | Spring Boot's `server.error.include-message`: `always`, `on_param` or `never` |

## Endpoints

| Path | Purpose |
|---|---|
| `/v2/info` | Connector identity and interfaces |
| `/v2/health`, `/v2/health/liveness`, `/v2/health/readiness` | Health and probes |
| `/v1/metrics` | Prometheus metrics |
| `/v2/signatureProvider/formatting/...` | The `signatureFormatting` v2 configuration routes |
| `/v2/signatureProvider/contentSigning/...` | The `signatureFormatting` v2 signing routes |

## One image version across a pool

A visible signature is drawn twice: once when the data to be signed is computed, and again when the signature value is embedded. The second drawing must produce exactly the bytes that were signed, and a different image version or font set between the two calls can change them. The connector then refuses the request with `CONTEXT_MISMATCH`, and no signed document is returned.

Run one image version on every replica the platform reaches. A rolling upgrade can send the two calls of a request in flight to different versions. A request refused this way can be signed again.
