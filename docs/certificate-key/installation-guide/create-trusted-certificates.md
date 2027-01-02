---
sidebar_position: 3
---

# Create Trusted Certificates

The platform trusts the CA certificates in a PEM bundle that you supply when you deploy it. Include:

- the CAs that issue the client certificates users sign in with; see [Client Certificate Authentication](deployment/client-certificate-authentication.md)
- the CAs that issued the certificates of the infrastructure and integrated technologies the platform connects to over TLS

Publicly trusted CAs need not be included, except for `Auth`: it mounts the whole bundle Secret at `/etc/ssl/certs`, in place of its image's own CA certificates, so it trusts only the CAs in the bundle.

## Helm

Set the bundle in `global.trusted.certificates` to apply it to every chart, for example with `--set-file global.trusted.certificates=trusted-certificates.pem`; see [Deployment using Helm](deployment/deployment-helm/overview.md). To give a service its own set, set `trusted.certificates` of that chart instead. The global bundle takes precedence when both are set. From 2.22.0, while the global bundle is empty, the components without a set of their own use the bundle in `core.trusted.certificates`.

The `ilm` chart requires a bundle with at least one certificate, and from 2.22.0 it has no default. For a demo, set `core.demo.enabled: true`. Where you set no certificate, the chart then uses a test CA and a test administrator. Their private keys are public, so never use the switch in production.

## Kubernetes Operator

Create a Secret holding the bundle, and reference it in the `Platform` resource:

```bash
kubectl create secret generic trusted-ca-bundle -n ilm --from-file=ca.crt=trusted-certificates.pem
```

```yaml
spec:
  common:
    trustedCertificates:
      secretRef: trusted-ca-bundle
```

The bundle is read from the `ca.crt` key; set `caKey` to read another key.

## Changing trusted certificates

- **Helm.** Upgrade the release with the updated bundle. A change to the bundle in the chart triggers a Core rollout.
- **Kubernetes Operator.** Update the Secret referenced by the `Platform` resource. If the Operator adds a generated administrator CA to the bundle, it rolls Core when the composed bundle changes. If Core uses the referenced Secret directly, verify the rollout and restart Core if it did not roll.
- **Virtual appliance.** Set the bundle under [Configure custom trusted certificates](deployment/deployment-appliance/TUI/main-menu.md#configure-custom-trusted-certificates), then use **Install ILM** to apply the updated configuration.

Use complete PEM `CERTIFICATE` blocks. Core skips complete blocks it cannot parse and logs a warning identifying their position. Check the Core log for skipped certificates, even if the trust list reports a successful sync. Verify that every Core replica has restarted with the intended bundle and that the connections that depend on it still work. For certificate sign-in, follow [Rotate CAs](deployment/client-certificate-authentication.md#rotate-cas), including changes to Auth and any separate TLS terminator.

## The bundle in the platform

The certificates of the bundle appear in **Settings > Trusted Certificates** and in the certificate inventory, trusted for the platform. Their platform trust is read-only there; see [Platform trust on self-hosted deployments](../settings/trusted-certificates.md#platform-trust-on-self-hosted-deployments).

- **Platform trust follows the last successful startup sync.** ILM adds missing certificates to the inventory and links any matching inventory records. Removing a certificate from the bundle removes its platform purpose after the sync and keeps its inventory record.
- **Validation trust is managed in Trusted Certificates.** A certificate with both purposes keeps its validation trust when it leaves the bundle.
- **Before deleting a certificate from the inventory**, remove it from the deployment bundle and roll out the change with [Core startup sync enabled](../settings/trusted-certificates.md#platform-trust-on-self-hosted-deployments). Verify that the sync clears its **Platform** purpose. Remove any remaining **Validation** trust in Trusted Certificates, then delete the inventory record.

On self-hosted Helm deployments, keep `global.provisioning.trustedCertificates.enabled` at its default, `false`. The setting selects managed SaaS trust through the provisioning service. If enabled on a self-hosted deployment, Core stops syncing the deployment bundle into Trusted Certificates. Core still loads its runtime bundle when it starts. The proxy provisioning service cannot provide managed platform trust. See [Configurable parameters](deployment/deployment-helm/configurable-parameters.md).
