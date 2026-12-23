---
sidebar_position: 2
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Deployment

The connector is one stateless container. It needs no database and keeps no state, so several replicas
can run side by side.

Image: `hub.omnitrustregistry.com/ilm-private/acme-connector`, listening on port 8080, running as
uid 10001 on a read-only root filesystem.

## With the ILM operator

The ILM operator renders the Deployment, Service and ServiceAccount from one `Connector` resource and
registers the connector with ILM Core once it runs.

1. Copy the sample `deploy/operator/acme-connector.connector.yaml` from the repository
   and replace its placeholders: the namespace, the image tag, the pull secret and the Core API URL.
2. Apply it and wait for the resource to report `Running`:

   ```bash
   kubectl apply -f acme-connector.connector.yaml
   kubectl -n <NAMESPACE> get connector acme-connector
   ```

3. Core registers the connector. Create the authority and its RA profiles as the
   [integration guide](integration-guide/index.md) describes.

The operator does not deregister the connector when the resource is deleted; remove the registration in
ILM by hand. `deploy/operator/README.md` in the repository has the full procedure,
the placeholders and the notes on ports and shutdown.

## With Helm

The chart is published to `oci://hub.omnitrustregistry.com/ilm-helm/acme-connector`.

```bash
helm show values --version <CHART_VERSION> oci://hub.omnitrustregistry.com/ilm-helm/acme-connector > values.yaml
helm install --namespace ilm --version <CHART_VERSION> -f values.yaml \
  --set image.tag=<IMAGE_TAG> --set 'image.pullSecrets={<PULL_SECRET_NAME>}' \
  acme-connector oci://hub.omnitrustregistry.com/ilm-helm/acme-connector
helm test --namespace ilm acme-connector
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

The chart stores `trusted.certificates` in a Secret named `<release>-trusted-certificates` when the release name contains `acme-connector`
(`<release>-acme-connector-trusted-certificates` otherwise); for the release above that is
`acme-connector-trusted-certificates`.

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
for example with `kubectl -n ilm rollout restart deployment/acme-connector`.

The chart does not register the connector. Add it in ILM as a connector with the URL of its Service and
authentication type none, for the release above
`http://acme-connector.ilm.svc.cluster.local:8080`; ILM discovers the `authority` v3 interface from
`/v2/info`.

`deploy/charts/acme-connector/README.md` in the repository lists the chart
values and covers upgrade and uninstall.

## Configuration

The connector reads its configuration from the environment. Empty variables take the default.


| Variable | Default | Chart value | Meaning |
|---|---|---|---|
| `PORT` | `8080` | `service.port` | Port the connector listens on. Keep it equal to the Service port. |
| `LOG_LEVEL` | `INFO` | `config.logLevel` | `DEBUG`, `INFO`, `WARN` or `ERROR`; another value falls back to `INFO`. |
| `ACME_OPERATION_TIMEOUT` | `25s` | `config.operationTimeout` | How long one certificate operation may run before the connector answers that it is still in progress. A duration with a unit, shorter than `35s`; another value stops the connector at startup. |
| `ACME_DNS_RESOLVERS` | unset | `config.dnsResolvers` | Comma-separated `host:port` resolvers for DNS-01 and DNS-PERSIST-01 lookups; unset uses the system resolver. An unusable list stops the connector at startup. |
| `TRUSTED_CERTIFICATES` | unset | `trusted.certificates` | PEM bundle of extra CA certificates trusted for outbound TLS. The chart stores it in a Secret; the operator manifest reads it from a Secret through `secretRefs`. A malformed bundle stops the connector at startup. |
| `OTEL_SERVICE_NAME` | `acme-connector` | `otel.serviceName` | OpenTelemetry service name of the traces. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | `otel.exporterOtlpEndpoint` | OTLP collector base URL; traces are exported when it or `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` is set. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | unset | `additionalEnv` | Full OTLP URL for traces, used as is; overrides `OTEL_EXPORTER_OTLP_ENDPOINT` for traces and enables export on its own. |
| `OTEL_EXPORTER_OTLP_HEADERS` | unset | `additionalEnv` | Headers for every OTLP export, as comma-separated `key=value` pairs, for example the collector's authorization header. Read from a Secret you create, through `valueFrom.secretKeyRef`. |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | unset | `additionalEnv` | Headers for trace exports only, in the same format. Read from a Secret you create, through `valueFrom.secretKeyRef`. |
| `TRACING_SAMPLING_PROBABILITY` | `1.0` | `tracing.samplingProbability` | Trace sampling ratio from 0 to 1; a value that is not a number falls back to `1.0`, a number outside the range is clamped to `0.0` or `1.0`; both are logged. |


Outbound HTTP uses the standard `HTTP_PROXY`, `HTTPS_PROXY` and `NO_PROXY` variables, set through the
chart's `httpProxy`, `httpsProxy` and `noProxy` values or the operator manifest's `env`.

## Upgrade notes

- Keep `terminationGracePeriodSeconds` at least `ACME_OPERATION_TIMEOUT` plus 35 seconds.
  The connector finishes the requests it is serving for up to the timeout plus 30 seconds, then flushes
  traces for up to 5. Raise it together with `ACME_OPERATION_TIMEOUT`.
- `helm upgrade` with new values replaces the overrides of the earlier release. Pass your full
  `values.yaml` and any `--set` options again, or add `--reuse-values`.
- The pods are replaced by a rolling update with the Deployment's default strategy; no migration
  step is needed.

## What a chart cannot do

- It cannot register the connector with ILM Core; use the operator manifest for automatic registration,
  or add the connector in ILM by hand.
- It cannot hold the ACME account key or DNS provider credentials. They are supplied per authority
  and RA profile through ILM attributes.
- It cannot raise the CA-side or ILM Core-side timeouts; `ACME_OPERATION_TIMEOUT` must stay below
  ILM Core's `CONNECTOR_API_CLIENT_RESPONSE_TIMEOUT`.

## Endpoints

| Path | Purpose |
|---|---|
| `/v2/info` | Connector identity and interfaces |
| `/v2/health`, `/v2/health/liveness`, `/v2/health/readiness` | Health and probes |
| `/v1/metrics` | Prometheus metrics |
| `/v3/authorityProvider/...` | The `authority` v3 routes |
