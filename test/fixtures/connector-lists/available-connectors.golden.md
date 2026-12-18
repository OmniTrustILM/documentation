---
sidebar_position: 30
---

# Available Connectors

Text above the tables.

| Connector Name              | Function Groups                                 | Kinds                                         |
|-----------------------------|-------------------------------------------------|-----------------------------------------------|
| Example Handmade Connector  | <span class="badge">Authority Provider</span>   | <span class="badge">HANDMADE</span>           |
|                             | <span class="badge">Discovery Provider</span>   | <span class="badge">HANDMADE</span>           |
| Example Other Connector     | <span class="badge">Entity Provider</span>      | <span class="badge">OTHER</span>              |

{/* ilm:connectors */}

## Connectors in the catalog

:::note

Connectors are being added to the catalog step by step. A connector that is not in this table yet is still available and supported as before; see the other tables on this page.

:::

Each of the following connectors is listed in a connector catalog and has its own documentation:

| Connector | Provides | Lifecycle | Support | Access |
|---|---|---|---|---|
| [Example Authority Connector](./example-authority-connector/overview.md) | Authority Provider v3<br/>quantumOracle v1 | Active | Official | Public |
| [Example Discovery Connector](./example-discovery-connector/overview.md) | Discovery Provider (`EXAMPLE_NETWORK`) | Active | Official | Public |
| [Example Dual Connector](./example-dual-connector/overview.md) | Authority Provider (`EXAMPLE_CA`)<br/>Authority Provider v3<br/>Discovery Provider v2 | Preview | Official | Public |
| [Example External Connector](./example-external-connector/overview.md) | Authority Provider (`EXAMPLE_HOST_CA`) | Active | Official | Public |
| [Example Legacy Connector](./example-legacy-connector/overview.md) | Entity Provider v1 | Deprecated | Official | Public |
| [Example Private Connector](./example-private-connector/overview/index.md) | Secret Provider v1 | Active | Official | [On request](../../current-versions.md#private-repository) |
| [Example Retired Connector](./example-retired-connector/overview.md) | Notification Provider v1 | Retired | Official | Public |

{/* /ilm:connectors */}

## Newer connectors

| Connector Name                                      | Interface             |
|-----------------------------------------------------|-----------------------|
| [Example Handmade Connector](../guides/handmade.md) | Discovery Provider v2 |

Text below the tables, with Example Authority Connector.
