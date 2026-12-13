---
sidebar_position: 3
---

# Info Interface

## Overview

Each `Connector` has to implement the `Info` interface. This interface provides information about the list of supported functions and endpoints of the `Connector`.
The data is validated by the `Core` to check if the `Connector` is compliant with the definition of interfaces based on its function group.

## Connector NG

### How it works

In Connector NG, the `Info` interface is available at `GET /v2/info`. It provides structured information about the connector's identity, version, and the complete list of implemented interfaces — each with its own version and optional feature flags.

The `Core` uses this information during connect and reconnect operations to determine how to communicate with the connector and which provider interfaces are available.

### Endpoint

`GET /v2/info`

#### Response codes

| Response code | Description          |
|---------------|----------------------|
| 200           | See response         |
| 404           | Not found            |
| 500           | Internal Server Error |

### Response structure

The connector's `/v2/info` endpoint returns an `InfoResponse` with two top-level properties: `connector` and `interfaces`.

```json
{
  "connector": {
    "id": "ilm.example.connector",
    "name": "Example Connector",
    "version": "3.4.1",
    "description": "An example connector for demonstration purposes.",
    "metadata": {
      "author": "Example Author",
      "license": "Apache-2.0"
    }
  },
  "interfaces": [
    { "code": "info", "version": "v2", "features": [] },
    { "code": "health", "version": "v2", "features": [] },
    { "code": "metrics", "version": "v1", "features": ["openMetrics"] },
    { "code": "authority", "version": "v2", "features": [] }
  ]
}
```

#### `connector` object

| Field         | Type   | Required | Description                                                                        |
|---------------|--------|----------|------------------------------------------------------------------------------------|
| `id`          | string | yes      | Stable, unique identifier defined by the connector (e.g., `ilm.ejbca.ng`)  |
| `name`        | string | yes      | Human-readable name of the connector                                               |
| `version`     | string | yes      | Connector release version (e.g., `3.4.1`)                                         |
| `description` | string | no       | Human-readable description of the connector                                        |
| `metadata`    | object | no       | Free-form key-value pairs with additional information (author, license, etc.)      |

#### `interfaces` array

Each entry describes one implemented interface. The structure is `ConnectorInterfaceInfo`:

| Field      | Type            | Required | Description                                                                          |
|------------|-----------------|----------|--------------------------------------------------------------------------------------|
| `code`     | string          | yes      | Interface identifier — see [Interface codes](#interface-codes) below                 |
| `version`  | string          | yes      | Version of the interface implemented by this connector (e.g., `"v2"`)               |
| `features` | array of string | no       | Optional feature flags — see [Feature flags](#feature-flags) below                  |

The `version` is the letter `v` followed by the version number, such as `"v2"` or `"v3"`. `Core` compares it as an exact string against the versions it implements for the interface: a bare number such as `"2"` is accepted at registration, but `Core` refuses the interface as unsupported when it uses it.

### Interface codes

The `code` field must be one of the following values defined by the `ConnectorInterface` enum:

| Code                  | Label                | Description                                              |
|-----------------------|----------------------|----------------------------------------------------------|
| `info`                | Info                 | Connector identity and interface listing                 |
| `health`              | Health               | Health status with Kubernetes liveness/readiness probes  |
| `metrics`             | Metrics              | Prometheus/OpenMetrics metrics endpoint                  |
| `attributes`          | Attributes           | Attribute definitions and callbacks                      |
| `authority`           | Authority            | Certification authority operations                       |
| `discovery`           | Discovery            | Discovery of certificates and keys                       |
| `entity`              | Entity               | End-entity and location management                       |
| `compliance`          | Compliance           | Compliance rules                                         |
| `cryptography`        | Cryptography         | Cryptographic key management and operations              |
| `notification`        | Notification         | Notification delivery                                    |
| `secret`              | Secret               | Secret/credential management                             |
| `signatureFormatting` | Signature Formatting | Formatting of signatures for timestamping or content signing |

### Feature flags

Feature flags are optional capability indicators that signal connector behavior beyond what the API reference defines. The `features` field contains values from the `FeatureFlag` enum:

| Code               | Applicable interfaces | Description                                                                  |
|--------------------|-----------------------|------------------------------------------------------------------------------|
| `stateless`        | any                   | The connector does not require a persistence layer (e.g., no database)       |
| `openMetrics`      | `metrics`             | Metrics are exposed in OpenMetrics format (in addition to Prometheus text)   |
| `asynchronous`     | `cryptography`        | Accepts asynchronous execution, with status and cancel endpoints             |
| `keyImport`        | `cryptography`        | Imports protected key material into a token                                  |
| `keyExport`        | `cryptography`        | Exports keys created or imported as exportable, as protected key material    |
| `dataDigestSigning` | `cryptography`       | Signs items that are already digests, sent with the `dataDigest` signature input mode |
| `secretVersioning` | `secret`              | Supports versioning of secrets, keeping a history of previous values         |
| `secretRotation`   | `secret`              | Supports triggering rotation of secrets                                      |
| `discoveryStopResume` | `discovery`        | Supports stopping a running discovery with a resumable checkpoint and resuming it later — see [Discovery Provider v2](../provider-interfaces/discovery-provider-v2.md#stop-resume-and-cancel) |
| `timestamping`     | `signatureFormatting` | Serves the timestamping workflow, which issues RFC 3161 timestamp tokens — see [Signature Formatting Provider](../provider-interfaces/signature-formatting-provider.md) |
| `contentSigning`   | `signatureFormatting` | Serves the content-signing workflow in the families the connector declares — see [Signature Formatting Provider](../provider-interfaces/signature-formatting-provider.md#content-signing-v2) |

A flag is either informational or enforced. `Core` handles an informational flag's behavior whether or not the connector lists it; `stateless` and `openMetrics` are informational. An enforced flag is opt-in: `Core` invokes the capability only when the connector lists the flag on that interface. The other flags in this table are enforced.

### Processes

#### Connect and reconnect (NG)

The `Core` uses the `/v2/connectors/connect` and `/v2/connectors/{uuid}/reconnect` endpoints to register or refresh a Connector NG. These v2 endpoints work for both legacy and NG connectors.

```plantuml
    @startuml
    autonumber
    skinparam topurl /api/
        alt requests
            Client->>Core [[core-connector#tag/connector-management-v2/POST/v2/connectors/connect]]: Connect to Connector (v2)
            Client->>Core [[core-connector#tag/connector-management-v2/POST/v2/connectors/{uuid}/reconnect]]: Reconnect to Connector (v2)
        end
        Core->>Connector: GET /v2/info
        Note over Core,Connector: Retrieve connector identity and interfaces
        Connector-->>Core: InfoResponse (connector, interfaces)
        Core-->>Client: ConnectInfo (version: v2, connector, interfaces)
    @enduml
```

**For legacy connectors (`version: "v1"`):**
The response contains `functionGroups` and `kinds` instead of `connector` and `interfaces`.

### Specification and example

You can find specification and information about the Connector NG `Info` interface on the following locations:
- [Core Connector API v2](/api/core-connector#tag/connector-management-v2) — `getInfoV2`, `connectV2`, `reconnectV2`
- [Secret Provider API](/api/connector-secret-provider) — connector-side `GET /v2/info` schema

---

## Legacy Connectors

### How it works

The `Info` interface is used during the `Connector` registration and reconnecting to update the information if necessary.

### Processes

#### Client operations

The `Client` with proper permissions can manage the `Connectors` and invoke API that works with the `Info` interface of the `Connector`.
The following diagrams represents the requests and communication flow.

```plantuml
    @startuml
    autonumber
    skinparam topurl /api/
        alt requests
            Client->>Core [[core-connector#tag/connector-management/PUT/v1/connectors/connect]]: Connect to a Connector
            Note over Client,Core: Connect to the Connector on specified URL and authentication method
            Client->>Core [[core-connector#tag/connector-management/GET/v1/connectors/{uuid}]]: Get details of a Connector
            Client->>Core [[core-connector#tag/connector-management/PUT/v1/connectors/{uuid}]]: Edit a Connector
            Note over Client,Core: Update Connector
            Client->>Core [[core-connector#tag/connector-management/PUT/v1/connectors/{uuid}/reconnect]]: Reconnect to a Connector
        end
        Core->>Connector: List supported functions of the connector
        Note over Core,Connector: Get information about the Connector
        Connector-->>Core: Function Groups, Kinds, and EndPoints
        Core-->>Client: Function Groups, Kinds, and EndPoints
    @enduml
```

#### Connector self-registration

The `Connector` is allowed to self-register in the platform. In this case the information about the `Connector` is stored and waiting for approval by the user or administrator.
The registration of the `Connector` may be executed by any external entity.

```plantuml
    @startuml
    autonumber
    skinparam topurl /api/
        Connector->>Core [[core-connector#tag/connector-registration/POST/v1/connector/register]]: Register a Connector
        Core->>Connector: List supported functions of the connector
        Note over Core,Connector: Get information about the Connector
        Connector-->>Core: List of supported Function Groups, Kinds, and EndPoints
        Core-->>Connector: Registered UUID of the Connector
    @enduml
```

### Specification and example

You can find specification and information about the legacy `Info` interface on the following locations:
- [Core Connector API](/api/core-connector)
- Connector API specifications, see for example [Authority Provider](/api/connector-authority-provider-v2)
