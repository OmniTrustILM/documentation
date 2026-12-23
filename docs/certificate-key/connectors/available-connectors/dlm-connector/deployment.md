---
sidebar_position: 2
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Deployment

The connector is one stateless container. It needs no database and keeps no state of its own, so several
replicas can run side by side. The DLM credential is not part of the deployment: it is a JWT stored in
an ILM Secret and sent with every request.

Image: `hub.omnitrustregistry.com/ilm-private/dlm-connector`, listening on port 8080, running as uid
10001 on a read-only root filesystem.

## With the ILM operator

The ILM operator renders the Deployment and Service from one `Connector` resource and registers the
connector with ILM Core once it runs.

1. Copy the sample `deploy/operator/dlm-connector.connector.yaml` from the repository
   and replace its placeholders: the namespace, the image tag, the pull secret and the Core API URL.
2. Apply it and wait for the resource to report `Running`:

   ```bash
   kubectl apply -f dlm-connector.connector.yaml
   kubectl -n <NAMESPACE> get connector dlm-connector
   ```

The operator does not deregister the connector when the resource is deleted; remove the registration in
ILM by hand. `deploy/operator/README.md` in the repository has the full procedure.

## With Helm

The chart is published to `oci://hub.omnitrustregistry.com/ilm-helm/dlm-connector`; its source is
`deploy/charts/dlm-connector` in the repository.

```bash
helm show values --version <CHART_VERSION> oci://hub.omnitrustregistry.com/ilm-helm/dlm-connector > values.yaml
helm install --namespace ilm --version <CHART_VERSION> -f values.yaml \
  --set image.tag=<IMAGE_TAG> --set 'image.pullSecrets={<PULL_SECRET_NAME>}' \
  dlm-connector oci://hub.omnitrustregistry.com/ilm-helm/dlm-connector
helm test --namespace ilm dlm-connector
```

Pass `--version` with the chart version to install. Without it, Helm takes the highest version
that is not a pre-release: before the first release that is `0.0.0`, the latest development
build, and later it skips chart-only releases such as `1.0.0-1`. `--version 0.0.0` selects the
latest development build.

The image is pulled from a private registry. Without `image.tag` the chart deploys its `appVersion`,
the released image `1.1.1`; set `image.tag` to deploy another published tag. Set `image.pullSecrets`
to the name of a `docker-registry` Secret that exists in the namespace and can pull from
`hub.omnitrustregistry.com`.

The chart does not register the connector. Add it in ILM as a connector with the URL of its Service and
authentication type none, for the release above `http://dlm-connector.ilm.svc.cluster.local:8080`;
ILM discovers the `authority` v3 interface from `/v2/info`.

`deploy/charts/dlm-connector/README.md` in the repository lists every chart value and covers upgrade
and uninstall. The chart cannot create the Authority or the RA Profile, store
the JWT or upload DLM's CA certificates to ILM; those are done in ILM, as the
[integration guide](integration-guide.md) describes.

## Trusting the DLM appliance certificate

If the appliance uses a private or self-signed certificate, the connector must trust it or every DLM
call fails with `SERVICE_UNAVAILABLE`. Pass the CA as a PEM bundle in `TRUSTED_CERTIFICATES`. With the
operator, put the bundle in a Secret and reference it through `secretRefs`, as the operator README
shows.

With the chart, `trusted.certificates` passes the bundle through Helm values, and Helm keeps the
values of each release in its release history. To keep the bundle out of the values, create the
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
for example with `kubectl -n ilm rollout restart deployment/dlm-connector`.

## Endpoints

| Path | Purpose |
|---|---|
| `/v2/info` | Connector identity and interfaces |
| `/v2/health`, `/v2/health/liveness`, `/v2/health/readiness` | Health and probes |
| `/v1/metrics` | Prometheus metrics |
| `/v2/attributes/...` | Attribute schemas and the dynamic-select callback |
| `/v3/authorityProvider/...` | The `authority` v3 routes |

## Configuration reference

The connector reads its configuration from the environment. Empty variables take the default.


| Variable | Default | Chart value | Meaning |
|---|---|---|---|
| `PORT` | `8080` | `service.port` | Port the connector listens on. Keep it equal to the Service port. |
| `LOG_LEVEL` | `INFO` | `config.logLevel` | `DEBUG`, `INFO`, `WARN` or `ERROR`; another value falls back to `INFO`. |
| `TRUSTED_CERTIFICATES` | unset | `trusted.certificates` | PEM bundle added to the system trust pool for outbound TLS to the DLM appliance. Read from a Secret. |
| `OTEL_SERVICE_NAME` | `dlm-connector` | `otel.serviceName` | OpenTelemetry service name of the traces. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | `otel.exporterOtlpEndpoint` | OTLP collector URL; unset exports no traces. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | unset | `additionalEnv` | Full OTLP URL for traces, used as is; overrides `OTEL_EXPORTER_OTLP_ENDPOINT` for traces. Export stays off unless `OTEL_EXPORTER_OTLP_ENDPOINT` is also set. |
| `OTEL_EXPORTER_OTLP_HEADERS` | unset | `additionalEnv` | Headers for every OTLP export, as comma-separated `key=value` pairs, for example the collector's authorization header. Read from a Secret you create, through `valueFrom.secretKeyRef`. |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | unset | `additionalEnv` | Headers for trace exports only, in the same format. Read from a Secret you create, through `valueFrom.secretKeyRef`. |
| `TRACING_SAMPLING_PROBABILITY` | `1.0` | `tracing.samplingProbability` | Trace sampling ratio from 0 to 1; a value that is not a number falls back to `1.0`, a number outside the range is clamped to `0.0` or `1.0`; both are logged. |


The Go HTTP transport also honors `HTTP_PROXY`, `HTTPS_PROXY` and `NO_PROXY` for outbound calls. The chart sets them from `httpProxy`, `httpsProxy` and `noProxy`; in the operator manifest add them to `env`.

At `LOG_LEVEL=DEBUG` the connector logs structured startup and per-request records with correlation
ids and DLM call traces. Secrets are redacted and the `TRUSTED_CERTIFICATES` bundle is never logged.

## Upgrade notes

The environment variable names are a fixed contract: they are never renamed or removed. The connector
keeps no state, so an upgrade needs no migration; the pods are replaced by a rolling update with the
Deployment's default strategy. The pod gets 40 seconds to stop: in-flight
requests are given up to 30 seconds to finish, then traces are flushed for up to 5. A request still
running after that is cut off, and an issuance can take longer, so the descriptor marks upgrades as guided: roll out when no issuance is in progress.
