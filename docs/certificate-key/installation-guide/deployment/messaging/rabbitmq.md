---
sidebar_position: 2
---

# RabbitMQ

Use RabbitMQ as ILM's AMQP 1.0 broker. Helm can deploy the bundled broker, the Kubernetes Operator can manage a RabbitMQ cluster, or you can connect ILM to a broker you operate.

## Set up the broker and queues

For an external broker, choose an AMQP 1.0 listener and a virtual host. ILM uses `/` by default. Create the following resources in that virtual host:

| Resource | Configuration |
|---|---|
| Platform exchange | Durable `ilm` exchange of type `direct`, with auto-delete disabled. |
| Platform queues | Create the durable queues in the [platform destinations table](overview.md#platform-destinations), with auto-delete disabled. Bind each queue to `ilm` with the exact routing key in the table. Include the three time-quality destinations when you enable time-quality messaging. |
| Proxy exchange and shared queue | When you use the [proxy](overview.md#proxy-messaging), create a durable `ilm-proxy` exchange of type `topic` and a durable `core` queue, with auto-delete disabled on both. The provisioner binds `core` to `ilm-proxy` with `proxymessage.<proxyId>` when each proxy registers. It also creates the separate queues and bindings for each Core instance and proxy. A custom provisioner needs to create equivalent resources. |

Set `x-max-length: 1` and `x-overflow: drop-head` on `time-quality.config` and `time-quality.config-request` so each retains only its latest message. `time-quality.results` keeps its normal queue policy.

For example, on a new external broker, create `ilm` and bind `core.events` to it. These [`rabbitmqadmin` v2](https://www.rabbitmq.com/docs/management-cli) commands use the configured broker connection and assume a quorum queue on a three-node cluster. Repeat the queue declaration and binding with the names and routing keys in the shared table.

```bash
rabbitmqadmin --vhost / exchanges declare --name ilm --type direct --durable true --auto-delete false
rabbitmqadmin --vhost / queues declare --name core.events --type quorum --durable true
rabbitmqadmin --vhost / exchanges bind --source ilm --destination-type queue \
  --destination core.events --routing-key event
```

For time-quality messaging, declare and bind `time-quality.config` with the latest-message arguments:

```bash
rabbitmqadmin --vhost / queues declare --name time-quality.config --type quorum --durable true \
  --arguments '{"x-max-length":1,"x-overflow":"drop-head"}'
rabbitmqadmin --vhost / exchanges bind --source ilm --destination-type queue \
  --destination time-quality.config --routing-key time-quality.config
```

Use the same queue arguments for `time-quality.config-request` and bind it with the routing key in the table.

## Grant broker access

Grant ILM accounts permissions on their virtual host and the resources they use. Use separate credentials where your deployment supports them.

| Component | Access |
|---|---|
| Core | Publish to `ilm` and consume the Core queues. With the proxy enabled, also publish to `ilm-proxy` and consume `core` and Core's per-instance queue. |
| Scheduler | Publish to `ilm`. |
| Time-quality monitor | Publish to `ilm` and consume `time-quality.config`. |
| Provisioning service | With the proxy enabled, create and bind the proxy and per-instance queues, and bind the shared `core` queue to `ilm-proxy`. |

For external broker accounts, see [RabbitMQ access control](https://www.rabbitmq.com/docs/access-control). The bundled Helm broker and the Operator-managed topology configure their own broker permissions.

## Configure the Helm chart

### Bundled RabbitMQ

For a new deployment with the 2.21 chart, the following values enable the bundled broker with three nodes:

```yaml
global:
  messaging:
    external:
      enabled: false

messagingService:
  enabled: true
  replicaCount: 3
  persistence:
    size: 1Gi
```

`messagingService.replicaCount` sizes RabbitMQ independently of the Core replica count. Set `messagingService.persistence.size` for each node's storage needs. Set `messagingService.clustering.domain` if the Kubernetes cluster uses a DNS domain other than `cluster.local`.

### External broker with Helm

Configure the broker host and port, select the virtual host, and reference the Secret that holds the broker credentials. Disable the bundled broker. This example uses plain AMQP on port 5672 on a private broker network.

```yaml
global:
  messaging:
    external:
      enabled: true
      host: rabbitmq.example.com
      amqp:
        port: "5672"
    virtualHost: "/"
    existingSecret: ilm-rabbitmq

messagingService:
  enabled: false
```

Create the Secret in the Helm release namespace. Supply `messaging.username` and `messaging.password` for the scheduler and `messaging.core.username` and `messaging.core.password` for Core. If you enable the time-quality monitor, supply `messaging.time-quality-monitor.username` and `messaging.time-quality-monitor.password`. If you deploy the bundled RabbitMQ provisioner, enable `provisioningRabbitMq.enabled` and include the provisioner and proxy credentials. See [Configurable parameters](../deployment-helm/configurable-parameters.md) for the Secret keys.

## Configure the Kubernetes Operator

### Managed RabbitMQ

Install the RabbitMQ Cluster Operator and Messaging Topology Operator. The ILM Operator then creates the broker resources for the selected platform version and uses the generated broker credentials. The following `Platform` fragment requests three RabbitMQ nodes:

```yaml
spec:
  version: "2.21.0"
  messaging:
    mode: managed
    brokerType: rabbitmq
    managed:
      replicas: 3
      version: "4.3.1"
      storage:
        size: 20Gi
```

For storage options and status checks, see [Managed RabbitMQ](../deployment-operator/custom-resources/platform.md#managed-rabbitmq-rabbitmq-cluster-and-messaging-topology-operators).

### External broker with the Operator

This example uses plain AMQP on port 5672 on a private broker network.

```yaml
spec:
  messaging:
    mode: external
    brokerType: rabbitmq
    host: rabbitmq.example.com
    port: 5672
    virtualHost: "/"
    credentials:
      secretRef: ilm-rabbitmq
```

The Secret must exist in the Platform namespace and contain the broker `username` and `password`. See the [Platform resource](../deployment-operator/custom-resources/platform.md) for credential key overrides. Set the provisioning mode separately when you use the proxy. See [Provisioning the bundled service](../deployment-operator/custom-resources/platform.md#provisioning-the-bundled-service).

## Availability and recovery

The bundled and Operator-managed 2.21 topologies use durable quorum queues and set quorum as the virtual host’s default. The managed broker grows each quorum queue to three members when three broker nodes are available. Spread the broker replicas across Kubernetes nodes or failure domains, and verify three members per queue before relying on it to tolerate the loss of one member. Check membership on a broker node:

```bash
rabbitmqctl list_queues --vhost / name type members
```

For an external HA broker, use a stable cluster endpoint and durable quorum queues with three healthy members. Set quorum as the virtual host’s default when your provisioner relies on it and check the membership of its queues as well. Choose a [delivery limit](https://www.rabbitmq.com/docs/quorum-queues#poison-message-handling) that fits your retry and retention policy. ILM’s 2.21 bundled and managed definitions set `x-delivery-limit: -1` on the 11 platform queues and the shared proxy queue `core`. Runtime queues retain provisioner arguments such as `x-expires` and use the broker’s delivery-limit default or policy. Existing external classic queues continue to work. Follow the [external RabbitMQ migration guide](https://github.com/OmniTrustILM/operator/blob/d9434b2a994a9891a279acd5876434c1c7bdcd82/docs/site/upgrading.md#external-rabbitmq-convert-to-quorum-queues) if you choose to convert them.

When upgrading an existing bundled or managed broker to 2.21, use the matching upgrade procedure before changing queue types. See the [Helm quorum queue upgrade](https://github.com/OmniTrustILM/helm-charts/blob/17d42bf5a93fd8db678faf8ff672a14e5a7801bf/charts/ilm/docs/upgrading.md#bundled-rabbitmq) or the [Operator quorum queue upgrade](https://github.com/OmniTrustILM/operator/blob/d9434b2a994a9891a279acd5876434c1c7bdcd82/docs/site/upgrading.md#worked-example-2200-to-2210-quorum-queues).

Broker quorum and client recovery are separate. Use the broker service or cluster endpoint for ILM connections. After a broker node restarts, check queue membership and confirm that the scheduler publishes and Core consumes messages before restarting another member.

## Troubleshooting

| Symptom | Check |
|---|---|
| ILM cannot connect to the broker | The AMQP listener, endpoint, virtual host, and broker credentials. For the Operator-managed broker, check the Platform's `MessagingReady` condition. |
| Messages are published but Core does not receive them | The platform exchange and the exact queue bindings in the [destinations table](overview.md#platform-destinations). |
| A queue becomes unavailable when a broker node stops | The queue type, member count, and whether a majority of its members are online. |
