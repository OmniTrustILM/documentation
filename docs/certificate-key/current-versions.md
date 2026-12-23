---
sidebar_position: 30
---

# Current Versions

The ILM platform consists of several services. This allows you to enable the functionality and integrate with the technology you need.

:::info
If you do not need to discover certificates, you should not deploy `Discovery Provider` connectors. The same applies for other connectors that are available. You will use only the connectors that integrates with your technology.
:::

The following is a list of current versions of the platform and connectors. Messaging, PgBouncer and Keycloak Internal are the images that the Helm chart runs; the PostgreSQL, RabbitMQ and Keycloak versions that the Kubernetes Operator was validated with are listed in [Supported versions](installation-guide/deployment/deployment-operator/upgrading.md#supported-versions).

## Core

| Service               | Version         | Docker Image                                                 |
|-----------------------|-----------------|--------------------------------------------------------------|
| Core                  | `2.21.0`        | `hub.omnitrustregistry.com/ilm/core`                         |
| Auth                  | `1.8.0`         | `hub.omnitrustregistry.com/ilm/auth`                         |
| Auth OPA policies     | `1.4.2`         | `hub.omnitrustregistry.com/ilm/auth-opa-policies`            |
| Scheduler             | `1.3.0`         | `hub.omnitrustregistry.com/ilm/scheduler`                    |
| API Gateway           | `3.9.5`         | `hub.omnitrustregistry.com/ilm/kong`                         |
| Messaging             | `4.4.2`         | `hub.omnitrustregistry.com/ilm/rabbitmq`                     |
| OPA                   | `1.23.3-static` | `hub.omnitrustregistry.com/ilm/opa`                          |
| PgBouncer             | `v1.26.2-p0`    | `hub.omnitrustregistry.com/ilm/pgbouncer`                    |
| Provisioning RabbitMQ | `1.0.0`         | `hub.omnitrustregistry.com/ilm/provisioning-rabbitmq`        |
| Time Quality Monitor  | `1.0.3`         | `hub.omnitrustregistry.com/ilm-private/time-quality-monitor` |
| Proxy                 | `1.0.2`         | `hub.omnitrustregistry.com/ilm-private/proxy`                |
| MCP Server            | `1.0.0`         | `hub.omnitrustregistry.com/ilm/mcp-server`                   |

## Front Ends

:::info
The Operator Web was merged with the Administrator Web in the version `2.2.0`.
:::

| Front End     | Version  | Docker Image                                            |
|---------------|----------|---------------------------------------------------------|
| Administrator | `2.21.0` | `hub.omnitrustregistry.com/ilm/frontend-administrator`  |

## Tooling

| Tool                | Version              | Docker Image / Distribution              | Reference                                                                  |
|---------------------|----------------------|------------------------------------------|----------------------------------------------------------------------------|
| Kubernetes Operator | `%OPERATOR_VERSION` | `hub.omnitrustregistry.com/ilm/operator` | [Upgrading](installation-guide/deployment/deployment-operator/upgrading.md) |
| ilmctl              | `%CLI_VERSION`      | Binary and krew plugin                   | [CLI](cli/index.md)                                  |
| CBOM Lens           | `1.2.0`             | Binary                                   | [Repository](https://github.com/OmniTrustILM/cbom-lens)                     |

:::info[Which platform versions an operator build supports]
The operator's version is independent of the platform release it deploys. The supported
platform range for this operator build is on the
[Upgrading](installation-guide/deployment/deployment-operator/upgrading.md) page — there is
no second matrix.
:::

## Connectors

:::info[Connectors with two versions]
- **EJBCA NG Connector:** The platform's Helm chart deploys `1.13.1`. Version `2.0.0` is a rewrite with its own Helm chart that needs platform 2.21.0 or a later 2.x release. It does not upgrade a 1.x connector in place: run it next to 1.x while you move your authorities, RA profiles and discoveries. See its [upgrade notes](https://github.com/OmniTrustILM/ejbca-ng-connector/blob/main/docs/site/deployment.md#upgrade-notes).
- **OTPKI Connector:** Version `2.0.0` works only with OTPKI 2.x. With OTPKI 1.0.x, use `1.1.0`.
:::

| Connector                      | Version                       | Docker Image                                                           |
|--------------------------------|-------------------------------|------------------------------------------------------------------------|
| [Common Credential Provider](connectors/available-connectors/common-credential-provider/overview.md) | `1.5.0`                       | `hub.omnitrustregistry.com/ilm/common-credential-provider`             |
| [EJBCA Connector](connectors/available-connectors/ejbca-ng-connector/overview.md) | `2.0.0`                       | `hub.omnitrustregistry.com/ilm/ejbca-ng-connector`                     |
| [Network Discovery Provider](connectors/available-connectors/network-discovery-provider/overview.md) | `1.8.0`                       | `hub.omnitrustregistry.com/ilm/ip-discovery-provider`                  |
| Cryptosense Discovery Provider | `1.4.1`                       | `hub.omnitrustregistry.com/ilm-private/cryptosense-discovery-provider` |
| PyADCS Connector               | `1.2.1`                       | `hub.omnitrustregistry.com/ilm/pyadcs-connector`                       |
| HashiCorp Vault Connector      | `1.2.1`                       | `hub.omnitrustregistry.com/ilm/hashicorp-vault-connector`              |
| EJBCA Legacy Connector         | `1.5.0`                       | `hub.omnitrustregistry.com/ilm-private/ejbca-legacy-ca-connector`      |
| External Authority Provider    | `1.0.0`                       | `hub.omnitrustregistry.com/ilm-private/external-authority-provider`    |
| Keystore Entity Provider       | `1.4.2`                       | `hub.omnitrustregistry.com/ilm/keystore-entity-provider`               |
| X.509 Compliance Provider      | `1.3.1`                       | `hub.omnitrustregistry.com/ilm/x509-compliance-provider`               |
| Software Cryptography Provider | `1.5.0`                       | `hub.omnitrustregistry.com/ilm/software-cryptography-provider`         |
| Email Notification Provider    | `1.3.0`                       | `hub.omnitrustregistry.com/ilm/email-notification-provider`            |
| CT Logs Discovery Provider     | `1.0.3`                       | `hub.omnitrustregistry.com/ilm/ct-logs-discovery-provider`             |
| Webhook Notification Provider  | `1.1.0`                       | `hub.omnitrustregistry.com/ilm/webhook-notification-provider`          |
| [OTPKI Connector](connectors/available-connectors/otpki-connector/overview.md) | `2.0.0`                       | `hub.omnitrustregistry.com/ilm-private/otpki-connector`                |
| MS ADCS NG Connector           | `1.0.0`                       | `hub.omnitrustregistry.com/ilm-private/ms-adcs-ng-connector`           |
| [ACME Connector](connectors/available-connectors/acme-connector/overview.md) | `1.0.0`                       | `hub.omnitrustregistry.com/ilm-private/acme-connector`                 |
| [DigiCert CertCentral Connector](connectors/available-connectors/digicert-connector/overview.md) | `1.0.0`                       | `hub.omnitrustregistry.com/ilm-private/digicert-connector`             |
| Timestamp Formatting Connector | `1.2.0`                       | `hub.omnitrustregistry.com/ilm-private/timestamp-formatting-connector` |
| PAdES Formatting Connector     | `1.0.0`                       | `hub.omnitrustregistry.com/ilm-private/pades-formatting-connector`     |
| [MRTD SOD Formatting Connector](connectors/available-connectors/mrtd-sod-formatting-connector/overview.md) | `1.0.0`                       | `hub.omnitrustregistry.com/ilm-private/mrtd-sod-formatting-connector`  |
| PKCS#11 Cryptography Provider  | `1.1.0`                       | `hub.omnitrustregistry.com/ilm-private/pkcs11-cryptography-provider`   |
| PKCS#11 Sidecar Base           | `1.1.0-rocky`, `1.1.0-alpine` | `hub.omnitrustregistry.com/ilm-private/pkcs11-sidecar-base`            |
| PKCS#11 SoftHSM Sidecar        | `1.1.0`                       | `hub.omnitrustregistry.com/ilm-private/pkcs11-sidecar-softhsm`         |
| PKCS#11 YubiHSM Sidecar        | `1.1.0`                       | `hub.omnitrustregistry.com/ilm-private/pkcs11-sidecar-yubihsm`         |
| [DLM Connector](connectors/available-connectors/dlm-connector/overview.md) | `1.1.1`                       | `hub.omnitrustregistry.com/ilm-private/dlm-connector`                  |

## Other

| Service           | Version    | Docker Image                                       |
|-------------------|------------|----------------------------------------------------|
| Keycloak Internal | `26.8.4-0` | `hub.omnitrustregistry.com/ilm/keycloak-optimized` |
| Keycloak Theme    | `0.1.5`    | `hub.omnitrustregistry.com/ilm/keycloak-theme`     |
| Utils Service     | `1.0.2`    | `hub.omnitrustregistry.com/ilm/utils-service`      |
| CBOM Repository   | `1.3.0`    | `hub.omnitrustregistry.com/ilm/cbom-repository`    |
| Curl              | `8.24.0`   | `hub.omnitrustregistry.com/ilm/curl`               |
| Kubectl           | `1.38.0-1` | `hub.omnitrustregistry.com/ilm/kubectl`            |

## Private repository

Images under `ilm-private`, such as the non-public connectors, are hosted in a private project of `hub.omnitrustregistry.com`, which serves as a repository of container images and Helm charts.
Access to them is provided based on request.
