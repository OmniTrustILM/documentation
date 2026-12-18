---
sidebar_position: 1
sidebar_label: Overview
slug: /certificate-key/installation-guide/deployment/messaging
---

# Messaging

ILM uses **AMQP 1.0** for messaging between Core, the scheduler, and optional components such as the time-quality monitor and the proxy. The broker routes each message to the destination for that work. RabbitMQ and Azure Service Bus use different broker resources for the same ILM destinations.

| Broker | Choose it when |
|---|---|
| [RabbitMQ](rabbitmq.md) | You want a broker that Helm can deploy or the Kubernetes Operator can manage, or you already run an external RabbitMQ broker. |
| [Azure Service Bus](azure-service-bus.md) | You want an external Azure-managed broker with Microsoft Entra ID or shared access signature (SAS) authentication. Use a Standard or Premium namespace. |

## Platform destinations

The default platform exchange in RabbitMQ or topic in Azure Service Bus is `ilm`. If you supply your own broker, create these destinations and route messages to them using the exact routing keys below. Follow the broker-specific guide for RabbitMQ queue bindings or Azure Service Bus subscription filters.

| Consumer | RabbitMQ queue or Azure Service Bus subscription | Routing key |
|---|---|---|
| Core | `core.actions` | `action` |
| Core | `core.audit-logs` | `audit-logs` |
| Core | `core.events` | `event` |
| Core | `core.notifications` | `notification` |
| Core | `core.scheduler` | `scheduler` |
| Core | `core.validation` | `validation` |
| Core | `provider.status-poll` | `provider.status-poll` |
| Core | `provider.discovery-work` | `provider.discovery-work` |
| Time-quality monitor | `time-quality.config` | `time-quality.config` |
| Core (time-quality messaging) | `time-quality.config-request` | `time-quality.config-request` |
| Core (time-quality messaging) | `time-quality.results` | `time-quality.results` |

Create the time-quality destinations when you enable time-quality messaging. For a custom platform exchange or topic name, configure the same name on Core, the scheduler, and the time-quality monitor if you use it.

## Proxy messaging

When you enable the [proxy](../deployment-operator/custom-resources/proxy.md), use a separate RabbitMQ exchange or Azure Service Bus topic for proxy traffic. The default name is `ilm-proxy`. Set up the shared `core` destination for messages initiated by proxies, such as health checks and registrations. The provisioning service creates the remaining resources for each Core instance and each proxy. RabbitMQ can use the bundled provisioner. Azure Service Bus needs an external provisioner that supports Service Bus. The broker-specific guides cover the shared `core` destination and provisioning permissions.
