---
sidebar_position: 30
description: Browse available connectors and their supported capabilities.
---

# Available Connectors

`Connectors` can be developed by anyone. There may be number of `Connectors` driven by the community and also `Connectors` developed for some specific purpose and use case.

Discover more information on [ILM GitHub](https://github.com/OmniTrustILM/ilm) pages.

The following `Connectors` are officially available:

| Connector Name                 | Function Groups                                  | Kinds                                                                                                      |
|--------------------------------|--------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| Cryptosense Discovery Provider | <span class="badge">Discovery Provider</span>    | <span class="badge">Cryptosense</span>                                                                     |
| CT Logs Discovery Provider     | <span class="badge">Discovery Provider</span>    | <span class="badge">CTLogs-SSLMate</span>                                                                  |
| EJBCA Legacy Connector         | <span class="badge">Authority Provider</span>    | <span class="badge">LegacyEjbca</span>                                                                     |
| EJBCA NG Connector             | <span class="badge">Authority Provider</span>    | <span class="badge">EJBCA</span>                                                                           |
|                                | <span class="badge">Discovery Provider</span>    | <span class="badge">EJBCA</span> <span class="badge">EJBCA_SCHEDULE</span>                                 |
| Email Notification Provider    | <span class="badge">Notification Provider</span> | <span class="badge">EMAIL</span>                                                                           |
| External Authority Provider    | <span class="badge">Authority Provider</span>    | <span class="badge">External</span>                                                                        |
| Webhook Notification Provider  | <span class="badge">Notification Provider</span> | <span class="badge">WEBHOOK</span>                                                                         |
| HashiCorp Vault Connector      | <span class="badge">Authority Provider</span>    | <span class="badge">HVault</span>                                                                          |
|                                | <span class="badge">Discovery Provider</span>    | <span class="badge">HVault</span>                                                                          |
|                                | <span class="badge">Secret Provider</span>       |                                                                                                            |
| Keystore Entity Provider       | <span class="badge">Entity Provider</span>       | <span class="badge">Keystore</span>                                                                        |
| PyADCS Connector               | <span class="badge">Authority Provider</span>    | <span class="badge">PyADCS-WinRM</span>                                                                    |
|                                | <span class="badge">Discovery Provider</span>    | <span class="badge">PyADCS-WinRM</span>                                                                    |
| Software Cryptography Provider | <span class="badge">Cryptography Provider</span> | <span class="badge">SOFT</span>                                                                            |
| X.509 Compliance Provider      | <span class="badge">Compliance Provider</span>   | <span class="badge">x509</span>                                                                            |

{/* ilm:connectors */}

## Connectors in the catalog

:::note

Connectors are being added to the catalog step by step. A connector that is not in this table yet is still available and supported as before; see the other tables on this page.

:::

Each of the following connectors is listed in a connector catalog and has its own documentation:

| Connector | Provides | Lifecycle | Support | Access |
|---|---|---|---|---|
| [ACME Connector](./acme-connector/overview.md) | Authority Provider v3 | Preview | Official | [On request](../../current-versions.md#private-repository) |
| [Common Credential Provider](./common-credential-provider/overview.md) | Credential Provider (`ApiKey`, `Basic`, `SoftKeyStore`)<br/>Secret Provider v1 | Active | Official | Public |
| [DigiCert CertCentral Connector](./digicert-connector/overview.md) | Authority Provider v3<br/>Discovery Provider v2 | Preview | Official | [On request](../../current-versions.md#private-repository) |
| [DLM Connector](./dlm-connector/overview.md) | Authority Provider v3 | Preview | Official | [On request](../../current-versions.md#private-repository) |
| [EJBCA Connector](./ejbca-ng-connector/overview.md) | Authority Provider v3<br/>Discovery Provider v2 | Preview | Official | Public |
| [MRTD SOD Formatting Connector](./mrtd-sod-formatting-connector/overview.md) | Signature Formatting Provider v2 | Preview | Official | [On request](../../current-versions.md#private-repository) |
| [Network Discovery Provider](./network-discovery-provider/overview.md) | Discovery Provider (`IP-Hostname`)<br/>Discovery Provider v2 | Active | Official | Public |
| [OTPKI Connector](./otpki-connector/overview.md) | Authority Provider v3<br/>Discovery Provider v2 | Active | Official | [On request](../../current-versions.md#private-repository) |

{/* /ilm:connectors */}

## Connector NG

[Connector NG](../common-interfaces/overview.md#connector-ng) connectors describe their capabilities through versioned interfaces rather than Function Groups and Kinds. The following Connector NG connectors are officially available:

| Connector Name                                                                                 | Interface                                                                               |
|------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|
| [MS ADCS NG Connector](../../integration-guides/ms-adcs-ng-connector/overview.md)                 | [Authority Provider v3](../provider-interfaces/authority-provider-v3.md)                 |
| [PKCS#11 Cryptography Provider](../../integration-guides/pkcs11-cryptography-provider/integration-guide.md) | [Cryptography Provider v2](../provider-interfaces/cryptography-provider-v2.md)           |
| Software Cryptography Provider                                                                 | [Cryptography Provider v2](../provider-interfaces/cryptography-provider-v2.md)           |
| [Timestamp Formatting Connector](../../../signing/timestamping/timestamp-formatting-connector.md) | [Signature Formatting Provider](../provider-interfaces/signature-formatting-provider.md) |
| [PAdES Formatting Connector](../../../signing/document-signing/pades-formatting-connector/overview.md) | [Signature Formatting Provider v2](../provider-interfaces/signature-formatting-provider.md#document-code-and-custom-signing-v2) |
