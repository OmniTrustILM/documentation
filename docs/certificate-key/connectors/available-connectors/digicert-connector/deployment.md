---
sidebar_position: 2
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Deployment

The connector is one stateless container. It needs no database and stores no credentials, so several
replicas can run side by side.

Image: `hub.omnitrustregistry.com/ilm-private/digicert-connector`, listening on port 8080, running as
uid 10001 on a read-only root filesystem.

## With the ILM operator (recommended)

The ILM operator renders the Deployment, Service and ServiceAccount from one `Connector` resource
and registers the connector with ILM Core once it runs.

1. Copy the sample `deploy/operator/digicert-connector.connector.yaml` from the repository
   and replace its placeholders: the namespace, the image tag, the pull secret and the Core API
   URL.
2. Apply it and wait for the resource to report `Running`:

   ```bash
   kubectl apply -f digicert-connector.connector.yaml
   kubectl -n <NAMESPACE> get connector digicert-connector
   ```

3. Core registers the connector in the state waiting for approval. An administrator approves it in
   ILM before an authority can use it.

The operator does not deregister the connector when the resource is deleted; remove the
registration in ILM by hand. `deploy/operator/README.md` in the repository has the
full procedure, the placeholders and the notes on ports and shutdown.

## With Helm

The chart is published to `oci://hub.omnitrustregistry.com/ilm-helm/digicert-connector`.

```bash
helm show values --version <CHART_VERSION> oci://hub.omnitrustregistry.com/ilm-helm/digicert-connector > values.yaml
helm install --namespace ilm --version <CHART_VERSION> -f values.yaml \
  --set image.tag=<IMAGE_TAG> --set 'image.pullSecrets={<PULL_SECRET_NAME>}' \
  digicert-connector oci://hub.omnitrustregistry.com/ilm-helm/digicert-connector
helm test --namespace ilm digicert-connector
```

Pass `--version` with the chart version to install. Without it, Helm takes the highest version
that is not a pre-release: before the first release that is `0.0.0`, the latest development
build, and later it skips chart-only releases such as `1.0.0-1`. `--version 0.0.0` selects the
latest development build.

The image is pulled from a private registry. Without `image.tag` the chart deploys its `appVersion`,
`1.0.0`, which is published with the first release; until then set `image.tag` to a published
image tag. Set `image.pullSecrets`
to the name of a `docker-registry` Secret that exists in the namespace and can pull from
`hub.omnitrustregistry.com`.

The chart does not register the connector. Add it in ILM as a connector with the URL of its Service
and authentication type none, for the release above
`http://digicert-connector.ilm.svc.cluster.local:8080`; ILM discovers the `authority` v3 and
`discovery` v2 interfaces from `/v2/info`.

`deploy/charts/digicert-connector/README.md` in the repository
lists every chart value and covers upgrade and uninstall.

## Configuration reference

The connector reads its configuration from the environment. Empty variables take the default.


| Variable | Default | Chart value | Meaning |
|---|---|---|---|
| `PORT` | `8080` | `service.port` | Port the connector listens on. Keep it equal to the Service port. |
| `LOG_LEVEL` | `INFO` | `config.logLevel` | `DEBUG`, `INFO`, `WARN` or `ERROR`; another value falls back to `INFO`. |
| `DIGICERT_ALLOWED_ORIGINS` | unset | `config.digicertAllowedOrigins` | Comma-separated CertCentral origins an authority may use as its base URL, in addition to `https://www.digicert.com`. |
| `DIGICERT_OPERATION_TIMEOUT` | `30s` | `config.digicertOperationTimeout` | How long one operation waits for CertCentral, as a duration with a unit. Keep it below the Core connector response timeout, 35s by default. |
| `DIGICERT_LOG_BODIES` | `false` | `config.digicertLogBodies` | Debugging only. With `LOG_LEVEL` `DEBUG`, logs each CertCentral request and response body. Customer domain names and organization contact details are not redacted. |
| `TRUSTED_CERTIFICATES` | unset | `trusted.certificates` | Additional CA certificates, PEM-encoded and concatenated, trusted for outbound TLS to CertCentral; needed only behind a TLS-intercepting proxy. Read from a Secret, key `ca.crt`. |
| `OTEL_SERVICE_NAME` | `digicert-connector` | `otel.serviceName` | OpenTelemetry service name of logs and traces. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | `otel.exporterOtlpEndpoint` | OTLP collector base URL; traces are exported when it or `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` is set. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | unset | `additionalEnv` | Full OTLP URL for traces, used as is; overrides `OTEL_EXPORTER_OTLP_ENDPOINT` for traces and enables export on its own. |
| `OTEL_EXPORTER_OTLP_HEADERS` | unset | `additionalEnv` | Headers for every OTLP export, as comma-separated `key=value` pairs, for example the collector's authorization header. Read from a Secret you create, through `valueFrom.secretKeyRef`. |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | unset | `additionalEnv` | Headers for trace exports only, in the same format. Read from a Secret you create, through `valueFrom.secretKeyRef`. |
| `TRACING_SAMPLING_PROBABILITY` | `1.0` | `tracing.samplingProbability` | Trace sampling ratio from 0 to 1; a value that is not a number falls back to `1.0`, a number outside the range is clamped to `0.0` or `1.0`; both are logged. |


`HTTP_PROXY`, `HTTPS_PROXY` and `NO_PROXY` are honored by the Go HTTP transport. The chart sets them
from `httpProxy`, `httpsProxy` and `noProxy`; the operator manifest has them as commented examples.
CertCentral is a public service, so they matter only behind an enterprise proxy.

### Trusted certificates

`TRUSTED_CERTIFICATES` is never written into the operator manifest. With Helm, set
`trusted.certificates` and the chart stores it in the Secret `<release>-trusted-certificates`, key
`ca.crt`; for the release `digicert-connector` above that is
`digicert-connector-trusted-certificates`. With the operator, create a Secret with the key `ca.crt`
and reference it from the manifest's `secretRefs`, which projects it into `TRUSTED_CERTIFICATES`.
`deploy/operator/README.md` in the repository shows the commands.

To keep the bundle out of the Helm values, which Helm stores in the release history, create the
Secret yourself, with the key `ca.crt`, and read it through `additionalEnv`. Leave
`trusted.certificates` empty, so the variable is set once:

```yaml
additionalEnv:
  - name: TRUSTED_CERTIFICATES
    valueFrom:
      secretKeyRef:
        name: <TRUSTED_CERTIFICATES_SECRET_NAME>
        key: ca.crt
```

An environment variable is read when the pod starts. After you change the Secret, restart the pods,
for example with `kubectl -n ilm rollout restart deployment/digicert-connector`.

## Upgrade notes

The connector keeps no state, so an upgrade needs no migration; the pods are replaced by a rolling
update with the Deployment's default strategy. When a pod stops,
it finishes the requests it is serving for up to `DIGICERT_OPERATION_TIMEOUT` plus 30 seconds, then
flushes traces for up to 5; the chart and the operator manifest allow 70 seconds. Raise that period
when you raise the timeout.

## What a chart cannot do

- It does not register the connector in ILM; register it by hand, or use the operator.
- It does not create the CertCentral API key. The key is stored in ILM as a Secret and chosen
  when an authority is created.
- It does not decide who may use the connector in ILM; that is set in ILM.
