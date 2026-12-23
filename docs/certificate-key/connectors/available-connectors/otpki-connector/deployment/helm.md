---
sidebar_position: 2
sidebar_label: "Helm"
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Deploy with Helm

The chart is published to `oci://hub.omnitrustregistry.com/ilm-helm/otpki-connector`.

```bash
helm show values --version <CHART_VERSION> oci://hub.omnitrustregistry.com/ilm-helm/otpki-connector > values.yaml
helm install --namespace ilm --version <CHART_VERSION> -f values.yaml \
  --set existingSecret=otpki-connector-login-password-key \
  --set image.tag=<IMAGE_TAG> --set 'image.pullSecrets={<PULL_SECRET_NAME>}' \
  otpki-connector oci://hub.omnitrustregistry.com/ilm-helm/otpki-connector
helm test --namespace ilm otpki-connector
```

Pass `--version` with the chart version to install. Without it, Helm takes the highest version that
is not a pre-release, which can be a chart of connector 1.1.x, for OTPKI 1.0.x. Development builds
of the chart are published as `0.0.0` and with a `-develop` version, and are installed only when
named with `--version`.

The image is pulled from a private registry. Set `image.pullSecrets` to the name of a
`docker-registry` Secret that exists in the namespace and can pull from
`hub.omnitrustregistry.com`. Without `image.tag` the chart deploys its `appVersion`; a
development build of the chart needs `image.tag` set to a published development image, such as
`develop-latest`.

The login password key is read from the Secret named in `existingSecret`, key
`login_password_key`. The chart can also create that Secret, `otpki-connector-secret`, from
`otpki.loginPasswordKey`, but then the key is stored in the Helm values, which Helm keeps in the
release history, and the Secret is deleted with the release. Prefer `existingSecret` with a Secret
you create yourself. Do not name `otpki-connector-secret` in `existingSecret`; the chart refuses it.

The chart does not register the connector. Add it in the platform as a v2 connector with the URL of
its Service and authentication type none, `http://otpki-connector-service.ilm.svc.cluster.local:8080`
for the release above; the platform discovers the `authority` v3 and `discovery` v2 interfaces
from `/v2/info`. The chart's resource names are fixed, so install one release per namespace.

The platform's own Helm chart can deploy the connector as well: `otpkiConnector.enabled: true`
deploys and registers it, and the values of this chart are set under `otpkiConnector`, for example
`otpkiConnector.existingSecret`.

The chart checks liveness for the whole life of the pod by default. A NetworkPolicy, a
PodDisruptionBudget and pod placement are opt-in, through the values `networkPolicy`,
`podDisruptionBudget`, `nodeSelector`, `tolerations` and `affinity`; `helm show values` describes
each.

## What a chart cannot do

- It does not register the connector in the platform; register it by hand, or use the operator.
- It does not create the OAuth client in the identity provider or the role in OTPKI; see the
  [integration guide](../integration-guide/index.md).
- It does not keep the login password key when the key comes from `otpki.loginPasswordKey` and the
  release is uninstalled; use `existingSecret`.
- It does not restart the pods when a referenced Secret changes; restart them by hand.
- It does not set a termination grace period above the connector's shutdown time, see
  [Upgrade notes](upgrade.md).
