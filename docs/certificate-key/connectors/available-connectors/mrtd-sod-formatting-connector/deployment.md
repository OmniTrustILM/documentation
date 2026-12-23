---
sidebar_position: 2
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Deployment

The connector is one stateless container. It needs no database, holds no credentials and makes no
outbound calls other than the optional trace export, so several replicas can run side by side.

Image: `hub.omnitrustregistry.com/ilm-private/mrtd-sod-formatting-connector`, listening on port
8080, running as uid 10001.

## With the ILM operator (recommended)

The ILM operator renders the Deployment, Service and ServiceAccount from one `Connector` resource
and registers the connector with ILM Core once it runs.

1. Copy the sample `deploy/operator/mrtd-sod-formatting-connector.connector.yaml` from the
   repository and replace its placeholders: the namespace, the image tag, the pull secret and the
   Core API URL.
2. Use the ILM platform namespace (for example `ilm`). The operator's network policy admits
   traffic to the connector only from the connector's own namespace, so Core cannot reach a
   connector deployed in any other namespace.
3. Apply it and wait for the resource to report `Running`:

   ```bash
   kubectl apply -f mrtd-sod-formatting-connector.connector.yaml
   kubectl -n ilm get connector mrtd-sod-formatting-connector
   ```

4. Core registers the connector in the state waiting for approval. An administrator approves it
   in ILM before a Signing Profile can use it.

The operator does not deregister the connector when the resource is deleted; remove the
registration in ILM by hand. `deploy/operator/README.md` in the repository has
the full procedure, the placeholders and the notes on ports and shutdown.

## With Helm

The chart is published to `oci://hub.omnitrustregistry.com/ilm-helm/mrtd-sod-formatting-connector`.

```bash
helm show values --version <CHART_VERSION> oci://hub.omnitrustregistry.com/ilm-helm/mrtd-sod-formatting-connector > values.yaml
helm install --namespace ilm --version <CHART_VERSION> -f values.yaml ilm-mrtd-sod-formatting-connector oci://hub.omnitrustregistry.com/ilm-helm/mrtd-sod-formatting-connector
helm test --namespace ilm ilm-mrtd-sod-formatting-connector
```

Pass `--version` with the chart version to install. Without it, Helm takes the highest version
that is not a pre-release: before the first release that is `0.0.0`, the latest development
build, and later it skips chart-only releases such as `1.0.0-1`. `--version 0.0.0` selects the
latest development build.

The chart does not register the connector. Add it in ILM as a connector with the URL of its
Service and authentication type none, for the release above
`http://ilm-mrtd-sod-formatting-connector.ilm.svc.cluster.local:8080`; ILM discovers the
`signatureFormatting` v2 interface from `/v2/info`.

`deploy/charts/mrtd-sod-formatting-connector/README.md` in the repository
lists every chart value and covers upgrade and uninstall.

## Sizing

The chart and the sample operator manifest set no requests or limits. Both carry the recommended
values for one replica as a comment: requests `100m` CPU, `128Mi` memory and `128Mi` ephemeral
storage, limits `256Mi` memory and `256Mi` ephemeral storage. Set them to match your cluster's policy. Run one replica at minimum and two for high
availability.

## Endpoints

| Path | Purpose |
|---|---|
| `/v2/info` | Connector identity and interfaces |
| `/v2/health`, `/v2/health/liveness`, `/v2/health/readiness` | Health and probes |
| `/v1/metrics` | Prometheus metrics |
| `/v2/signatureProvider/formatting/...` | The `signatureFormatting` v2 configuration routes |
| `/v2/signatureProvider/contentSigning/...` | The `signatureFormatting` v2 signing routes |

## Configuration reference

The connector reads its configuration from the environment. Empty variables take the default.


| Variable | Default | Chart value | Meaning |
|---|---|---|---|
| `PORT` | `8080` | `service.port` | Port the connector listens on. Keep it equal to the Service port. |
| `LOG_LEVEL` | `INFO` | `config.logLevel` | `DEBUG`, `INFO`, `WARN` or `ERROR`; another value falls back to `INFO`. |
| `OTEL_SERVICE_NAME` | `mrtd-sod-formatting-connector` | `otel.serviceName` | OpenTelemetry service name of the traces. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | `otel.exporterOtlpEndpoint` | OTLP collector base URL; traces are exported when it or `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` is set. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | unset | `additionalEnv` | Full OTLP URL for traces, used as is; overrides `OTEL_EXPORTER_OTLP_ENDPOINT` for traces and enables export on its own. |
| `OTEL_EXPORTER_OTLP_HEADERS` | unset | `additionalEnv` | Headers for every OTLP export, as comma-separated `key=value` pairs, for example the collector's authorization header. Read from a Secret you create, through `valueFrom.secretKeyRef`. |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | unset | `additionalEnv` | Headers for trace exports only, in the same format. Read from a Secret you create, through `valueFrom.secretKeyRef`. |
| `TRACING_SAMPLING_PROBABILITY` | `1.0` | `tracing.samplingProbability` | Trace sampling ratio from 0 to 1; a value that is not a number falls back to `1.0`, a number outside the range is clamped to `0.0` or `1.0`; both are logged. |


The connector writes one structured log record per operation with the family, the operation, the
signature algorithm, the data-group numbers and the outcome. It never logs hashes, certificates,
signature values or formatting contexts.

## Upgrade notes

- Upgrade by changing the image tag of the `Connector` resource, or with `helm upgrade` for the
  chart. The pods are replaced by a rolling update with the Deployment's default strategy and
  the connector keeps no state.
- The formatting context that `computeDtbs` returns carries a format version. The connector
  refuses a context whose version it does not support, so avoid upgrading between the two steps
  of one signing request.
- `helm upgrade` with new values replaces the overrides of the earlier release. Pass your full
  values file again, or add `--reuse-values`.

## What a chart cannot do

The chart does not register the connector with ILM Core; add it in ILM by hand or use the
operator, which registers it for you. Neither removes the registration: it stays in ILM after the
release or the `Connector` resource is deleted, until you remove it there.
