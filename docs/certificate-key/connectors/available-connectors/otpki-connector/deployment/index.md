---
sidebar_position: 2
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Deployment

The connector is one stateless container. It needs no database and stores no credentials, so
several replicas can run side by side.

Image: `hub.omnitrustregistry.com/ilm-private/otpki-connector`, for `amd64` and `arm64`, listening
on port 8080, running as uid 10001 on a read-only root filesystem. Liveness is served at
`/v2/health/liveness`, readiness at `/v2/health/readiness` and Prometheus metrics at
`/v1/metrics`.

## Deployment methods

- [With the ILM operator](operator.md) (recommended): the operator deploys the connector from one
  `Connector` resource and registers it with the platform.
- [With Helm](helm.md): the chart deploys the connector, which is then registered in the platform
  by hand.

Both read the same environment variables, listed in the
[Configuration reference](configuration.md). Before upgrading, read the
[Upgrade notes](upgrade.md).

## Sizing


These figures are estimates, not measurements.

| Resource | Value |
|---|---|
| Minimum replicas | `1` |
| Replicas for high availability | `2` |
| Ephemeral storage | `64Mi` |
| Scales with | Concurrent requests and the size of one discovery page; the per-authority client cache holds at most 64 authorities. |
| Notes | Estimated, not measured\: the Helm chart's recommended requests. The connector writes nothing to disk; /tmp is a memory-backed scratch volume for the read-only root filesystem. |

| Container | Requests | Limits |
|---|---|---|
| `connector` | `cpu: 100m`, `memory: 400M` | – |


The Helm chart and the operator sample manifest leave resource requests and limits unset
(`resources: {}`), so the pods run without them until you set them. Set the requests from the
figures above: in the chart under `image.resources`, and in the `Connector` resource under
`spec.resources`.

## Login password key

The connector sets a password on every end entity it creates in OTPKI, derived from the end
entity's login ID with the HMAC key in `OTPKI_LOGIN_PASSWORD_KEY`. Without the key, the password is
the login ID itself, which is not secret. OTPKI checks the password on every later enrollment
against the one stored when the end entity was created.

:::warning[Set the key before the first end entity, and never change or remove it]
Set `OTPKI_LOGIN_PASSWORD_KEY` before the first certificate is issued or registered through the
connector. Setting, changing or removing it afterwards makes renewal, and the issuance of a
registered certificate, fail for every end entity created under the previous setting. The key
cannot be rotated.

Keep the key in a Kubernetes Secret that outlives the connector: uninstalling and reinstalling the
connector, or moving it to another namespace, must keep the same value. Back it up with the
platform's other secrets.
:::

Generate a key once and store it in a Secret with the key `login_password_key`. Name the Secret
`otpki-connector-secret` for the operator, which is the name the sample manifest expects. For Helm,
use another name, for example `otpki-connector-login-password-key`: the chart reserves
`otpki-connector-secret` for a Secret it creates itself.

```bash
key="$(openssl rand -base64 32)" && [ -n "$key" ] && \
  kubectl -n <NAMESPACE> create secret generic <SECRET_NAME> \
    --from-literal=login_password_key="$key"
unset key
```

The key is used byte for byte, so a value read from a file keeps a trailing newline as part of the
key.
[Password configuration](../integration-guide/otpki/configure-profiles.md#password-configuration)
describes what the end entity profile in OTPKI must allow.
