---
sidebar_position: 3
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Configuration reference

The connector reads its configuration from the environment. Empty variables take the default.


| Variable | Default | Chart value | Meaning |
|---|---|---|---|
| `PORT` | `8080` | `service.port` | Port the connector listens on. Keep it equal to the Service port. |
| `LOG_LEVEL` | `INFO` | `logging.level` | `DEBUG`, `INFO`, `WARN` or `ERROR`; another value falls back to `INFO`. |
| `TRUSTED_CERTIFICATES` | unset | `trusted.certificates` | Additional CA certificates, PEM-encoded and concatenated, trusted for outbound TLS besides the system roots; needed behind a TLS-intercepting proxy. Read from a Secret, key `ca.crt`. Certificates of OTPKI or an identity provider issued by a private CA belong in the **TLS trust** attribute of the `Authority` instead. |
| `OTPKI_LOGIN_PASSWORD_KEY` | unset | `existingSecret` or `otpki.loginPasswordKey` | HMAC key from which the passwords of the end entities are derived; without it the password is the login ID. Read from a Secret, key `login_password_key`. Set it before the first end entity and never change or remove it, see [Login password key](index.md#login-password-key). |
| `OTEL_SERVICE_NAME` | `otpki-connector` | `otel.serviceName` | OpenTelemetry service name of logs and traces. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | `otel.exporterOtlpEndpoint` | OTLP/HTTP collector base URL. Traces are exported only when it is set; `/v1/traces` is appended to a URL without a path. |
| `OTEL_EXPORTER_OTLP_HEADERS` | unset | `additionalEnv.secrets` | Headers for every OTLP export, as comma-separated `key=value` pairs, for example the collector's authorization header. Read from a Secret you create. |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | unset | `additionalEnv.secrets` | Headers for trace exports only, in the same format. Read from a Secret you create. |
| `TRACING_SAMPLING_PROBABILITY` | `1.0` | `tracing.samplingProbability` | Trace sampling ratio from 0 to 1; a value that is not a number falls back to `1.0`, a number outside the range is clamped to `0.0` or `1.0`. |
| `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY` | unset | `httpProxy`, `httpsProxy`, `noProxy` | Outbound proxy for the calls to OTPKI and to the token endpoint, honored by the Go HTTP transport. |


### Trusted certificates

With Helm, set `trusted.certificates` and the chart stores it in the Secret
`trusted-certificates-otpki-connector`, key `ca.crt`. With the operator, create a Secret with the
key `ca.crt` and map it to `TRUSTED_CERTIFICATES` through `spec.secretRefs`.

An environment variable is read when the pod starts. After you change a Secret, restart the pods,
for example with `kubectl -n ilm rollout restart deployment/otpki-connector-deployment` for the
Helm release in [Deploy with Helm](helm.md).

### OTLP headers

With Helm, create a Secret whose key is the variable name and list the Secret in
`additionalEnv.secrets`; the chart imports all its keys as variables:

```bash
kubectl -n ilm create secret generic otpki-connector-otlp \
  --from-literal=OTEL_EXPORTER_OTLP_HEADERS='authorization=Bearer <TOKEN>'
helm upgrade --namespace ilm --version <CHART_VERSION> --reuse-values \
  --set 'additionalEnv.secrets={otpki-connector-otlp}' \
  otpki-connector oci://hub.omnitrustregistry.com/ilm-helm/otpki-connector
```
