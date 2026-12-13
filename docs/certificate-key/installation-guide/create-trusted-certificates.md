---
sidebar_position: 3
---

# Create Trusted Certificates

The platform trusts the CA certificates in a PEM bundle that you supply when you deploy it. Include:

- the CAs that issue the client certificates users sign in with; see [Client Certificate Authentication](deployment/client-certificate-authentication.md)
- the CAs that issued the certificates of the infrastructure and integrated technologies the platform connects to over TLS

Publicly trusted CAs need not be included, except for `Auth`: it mounts the whole bundle Secret at `/etc/ssl/certs`, in place of its image's own CA certificates, so it trusts only the CAs in the bundle.

## Helm

Set the bundle in `global.trusted.certificates` to apply it to every chart, for example with `--set-file global.trusted.certificates=trusted-certificates.pem`; see [Deployment using Helm](deployment/deployment-helm/overview.md). To give a service its own set, set `trusted.certificates` of that chart instead. The global bundle takes precedence when both are set.

The `ilm` chart requires a bundle with at least one certificate. Its default `trusted.certificates` holds only a dummy root CA meant for testing.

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

Change the bundle through the same setting, by running `helm upgrade` with the new bundle or by updating the referenced Secret, and check the connections that depend on it. `Core` reads the bundle when it starts: `helm upgrade` restarts it when the bundle changes, but after updating the Secret referenced in the `Platform` resource, restart `Core` yourself. To change client CAs, follow [Rotate CAs](deployment/client-certificate-authentication.md#rotate-cas).

`Core` skips a bundle entry it cannot read, with a warning in its log that gives the entry's position in the bundle, and does not trust it. After changing the bundle, check `Core`'s log for skipped entries.

## The bundle in the platform

The certificates of the bundle appear in **Settings > Trusted Certificates** and in the certificate inventory, trusted for the platform. Their platform trust is read-only there; see [Platform trust on self-hosted deployments](../settings/trusted-certificates.md#platform-trust-on-self-hosted-deployments).

- **They follow the bundle at each start of `Core`.** A certificate added to the bundle is added to the inventory, when it is not there yet, and gains platform trust. A certificate removed from the bundle loses platform trust and stays in the inventory. The bundle is changed only in the deployment configuration: the Helm values, the `Platform` resource or, on the virtual appliance, [Configure custom trusted certificates](deployment/deployment-appliance/TUI/main-menu.md#configure-custom-trusted-certificates). A change applies at the next start of `Core`.
- **Their validation trust is managed in the platform**, in the Trusted Certificates section, like that of any other certificate.
- **They cannot be removed from trust or deleted from the inventory** while they are in the bundle. Remove a certificate from the bundle first; after the next start of `Core`, its trust can be removed and the certificate deleted.

Leave `global.provisioning.trustedCertificates.enabled` of the Helm chart at its default, `false`, on a self-hosted deployment; see [Configurable parameters](deployment/deployment-helm/configurable-parameters.md). It makes `Core` manage platform trust through the provisioning service, as on the SaaS platform. The provisioning service a self-hosted deployment can run for proxies does not manage trusted certificates, so with the value on, `Core` stops syncing the bundle and the Trusted Certificates section reports the platform as unreachable.
