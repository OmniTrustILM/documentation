---
sidebar_position: 1
---

# Overview

This document outlines the steps necessary to integrate the platform with OTPKI, so that certificates can be issued, renewed, revoked, and registered in OTPKI through the platform, and the certificates that OTPKI stores can be discovered into the inventory.

[OTPKI](https://docs.otpki.com/) (OmniTrust PKI) is a cloud-native PKI service for operating certification authorities and managing the certificate lifecycle through an API-first interface.

## OTPKI Connector

The **OTPKI Connector** is the [`Connector`](../../concept-design/architecture/connector.md) that the platform uses to talk to OTPKI. It implements the [Authority Provider v3](../../connectors/provider-interfaces/authority-provider-v3.md) and [Discovery Provider v2](../../connectors/provider-interfaces/discovery-provider-v2.md) interfaces and supports the following operations:

| Operation                | Description                                                                             |
|--------------------------|-----------------------------------------------------------------------------------------|
| Issue                    | Enrolls a new end entity, which OTPKI creates in the same step, and returns the issued certificate. An issuance stays pending while OTPKI holds it for approval or defers it on an inactive certification authority |
| Renew                    | Enrolls a new certificate request for an end entity that already exists in OTPKI. A renewal that OTPKI defers on an inactive certification authority stays pending |
| Revoke                   | Revokes an issued certificate with the selected revocation reason. A CVC has no revocation, so revoking one is refused |
| Register                 | Pre-registers an identity in OTPKI before a certificate request exists. A registration that OTPKI holds for approval stays pending until OTPKI decides. A CVC cannot be registered, so registration through an `RA Profile` of type CVC is refused |
| Identify                 | Matches an existing certificate against OTPKI by its serial number, or a CVC by its holder reference, and records the end entity that a renewal enrolls against, see [Existing certificates](./test-integration.md#8-existing-certificates) |
| CA certificates          | Downloads the certificate chain of the selected certification authority                  |
| Discover                 | Discovers the X.509 certificates and CVCs that OTPKI stores, including imported ones, see [Discover Certificates](./discover-certificates.md) |

The connector can also return the current CRL of a certification authority, but the platform does not fetch CRLs through it; it downloads them from the CRL distribution point in each certificate.

The connector authenticates to OTPKI with an OAuth 2.0 access token obtained through the **client credentials** grant. OTPKI validates that token against the identity provider that issued it, and resolves it to an OTPKI user whose roles determine what the connector is allowed to do.

```plantuml
    @startuml
    skinparam sequence {
        ArrowColor #1573B5
        ActorBorderColor #1573B5

        ParticipantBorderColor #1573B5
        ParticipantBackgroundColor #E1F5E0

        NoteBackgroundColor #F7F7F7
    }
    autonumber
    participant "Core" as Core
    participant "OTPKI Connector" as Connector
    participant "Identity Provider" as IdP
    participant "OTPKI" as OTPKI

    Core -> Connector: Certificate operation with the\nAuthority and RA Profile attributes
    Connector -> IdP: Request access token\n(client credentials)
    IdP --> Connector: Access token
    Connector -> OTPKI: Certificate operation with the access token
    OTPKI -> IdP: Introspect the access token
    IdP --> OTPKI: Token claims
    Note over IdP, OTPKI: The claims resolve to an OTPKI user,\nits roles, and its permissions
    OTPKI --> Connector: Result
    Connector --> Core: Result
    @enduml
```

## Compatibility

Each connector release line works with one OTPKI release line:

| OTPKI release | Connector release |
|---------------|-------------------|
| 2.x           | 2.x               |
| 1.0.x         | 1.1.x             |

This guide describes connector 2.x with OTPKI 2.x. OTPKI 2.x is a fresh installation: OTPKI does not migrate the data of an OTPKI 1.0.x installation, so certificates issued through a 1.0.x installation cannot be revoked or renewed through a 2.x one. A connector 2.x pointed at an OTPKI 1.0.x refuses in the connection check, see [Test Integration](./test-integration.md#1-connection-to-otpki).

## Prerequisites

Before you start, make sure that:

- OTPKI is installed, running, and reachable from the OTPKI Connector. Installing and operating OTPKI is out of scope of this document, refer to the [OTPKI documentation](https://docs.otpki.com/).
- The deployed OTPKI is a 2.x release, see [Compatibility](#compatibility).
- An OIDC identity provider is registered in OTPKI and can issue client credentials tokens. See [Identity Providers](https://docs.otpki.com/docs/operations/administration/identity/identity-providers/).
- The platform is release 2.19.0 or later. The connector fills the `RA Profile` form through Attributes v2 callbacks, which earlier releases do not provide. Discovering certificates needs release 2.21.0 or later.
- The OTPKI Connector is deployed and registered in the platform as a v2 connector. The Helm chart of the platform deploys and registers it with `otpkiConnector.enabled: true`; with the Kubernetes Operator, a [`Connector` resource](../../installation-guide/deployment/deployment-operator/custom-resources/connector.md) with `spec.registration` does. Both registrations wait for approval in the platform. A connector deployed otherwise is registered as [Register Connector](../../quick-start/certificate-discovery/register-connector.mdx) shows.
- On a new deployment, the connector has `OTPKI_LOGIN_PASSWORD_KEY` set before the first certificate is issued or registered. An existing deployment keeps its current setting, unless it moves to OTPKI 2.x, see [Upgrading the connector](#upgrading-the-connector): setting, changing or removing the key makes renewal fail for every end entity created under the previous setting. See [Password configuration](./configure-profiles.md#password-configuration).
- A [`Vault Profile`](../../concept-design/core-components/vault-profile.md) is available in the platform to store the OAuth client credentials.

## Integration

### Configuration in OTPKI

The following steps are required in OTPKI before the integration can be configured in the platform:

| #     | Reference                                                | Short description                                                             |
|-------|----------------------------------------------------------|---------------------------------------------------------------------------------|
| **1** | [Create Role and Permissions](./create-role.md)          | Create the role for the connector and grant it the permissions it needs        |
| **2** | [Create OAuth Client](./create-oauth-client.md)          | Create the OAuth client the connector authenticates with                       |
| **3** | [Configure CA and Profiles](./configure-profiles.md)     | Prepare the certification authority and the profiles used for issuance         |

### Configuration in the platform

The following steps are required in the platform to connect the prepared OTPKI:

| #     | Reference                                          | Short description                                                     |
|-------|----------------------------------------------------|-------------------------------------------------------------------------|
| **4** | [Create Authority](./create-authority.md)          | Store the OAuth client credentials and connect OTPKI as an `Authority` |
| **5** | [Create RA Profile](./create-ra-profile.md)        | Select the OTPKI profiles and configure how end entities are named     |

When both sides are configured, [Test Integration](./test-integration.md) confirms that the certificate lifecycle works end to end. [Troubleshooting](./troubleshooting.md) lists the problems most commonly seen during the setup.

To bring the certificates that OTPKI already stores into the inventory, create a discovery through the `Authority` from step 4, see [Discover Certificates](./discover-certificates.md).

## Upgrading the connector

After upgrading the connector, reconnect the `Connector` in the platform, from its details or through [Reconnect to Connector](/api/core-connector#tag/connector-management-v2/POST/v2/connectors/{uuid}/reconnect), before requesting certificates through it. The platform learns what a connector supports only when it registers or reconnects it, so until then it does not offer the connector for discovery, and a request that OTPKI holds for approval or defers is accepted but never followed. A held registration or issuance stays pending for good, except that platform releases before 2.21.0 fail a held issuance after their pending-issue timeout, 30 minutes by default. Reconnecting later does not start following a request that was accepted before.

A platform upgrade through the Helm chart deploys the connector release that ships with the platform and does not reconnect it, so reconnect the `Connector` after such an upgrade as well.

An earlier connector release cannot continue a discovery that a later one has continued. During a rolling upgrade with several replicas, or after a rollback, such a discovery fails when an earlier instance answers its next call. Start it again.

Moving from connector 1.1.x to 2.x also means moving to OTPKI 2.x, see [Compatibility](#compatibility). Connector 2.x does not work with an OTPKI 1.0.x installation, so its certificates need a connector 1.1.x for as long as they are managed through the platform. Because OTPKI 2.x starts without end entities, set `OTPKI_LOGIN_PASSWORD_KEY` on connector 2.x as on a new deployment, see [Password configuration](./configure-profiles.md#password-configuration).
