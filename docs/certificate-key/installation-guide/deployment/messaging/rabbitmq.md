---
sidebar_position: 2
---

# RabbitMQ

Use RabbitMQ as ILM's AMQP 1.0 broker. Choose a deployment that manages RabbitMQ for you or configure ILM to use a broker you operate.

## Bundled or managed RabbitMQ

| Deployment | How to configure it |
|---|---|
| Helm | Keep `messagingService.enabled: true` and `global.messaging.external.enabled: false` to use the chart's bundled RabbitMQ and topology. See [Configurable parameters](../deployment-helm/configurable-parameters.md). |
| Kubernetes Operator | Set `spec.messaging.mode: managed` and `spec.messaging.brokerType: rabbitmq`. Install the RabbitMQ Cluster Operator and Messaging Topology Operator. The ILM Operator creates the broker resources for the selected platform version and uses the generated broker credentials. See [Managed RabbitMQ](../deployment-operator/custom-resources/platform.md#managed-rabbitmq-rabbitmq-cluster-and-messaging-topology-operators). |

Before upgrading an existing deployment, check the broker requirements in [Helm upgrading](../deployment-helm/upgrading.md#messaging-queue-for-discovery-work) or [Operator upgrading](../deployment-operator/upgrading.md).

## External RabbitMQ

1. Choose an AMQP 1.0 listener and a virtual host on your broker. The default virtual host is `/`. Configure ILM with the same virtual host you use to create the exchanges and queues.
2. Create the durable `ilm` exchange with type `direct`. Create the durable queues in the [platform destinations table](overview.md#platform-destinations), and bind each to `ilm` with the exact routing key in the table. Include the time-quality queues when you enable that integration.
3. If you use the [proxy](overview.md#proxy-messaging), create the durable `ilm-proxy` exchange with type `topic` and the durable shared proxy queue `core`. When a proxy registers, the bundled provisioning service binds `core` to `ilm-proxy` with `proxymessage.<proxyId>`. If you run a custom provisioner, create the same binding for each proxy. The provisioning service also manages the separate queues and routing for each Core instance and proxy.
4. Provide separate credentials where possible. Give the Core, scheduler, and monitor accounts access to the exchanges and queues they use. The scheduler publishes to the platform exchange. If you use the proxy, give the provisioning account permission to create and bind the proxy's queues in that virtual host. See [RabbitMQ access control](https://www.rabbitmq.com/docs/access-control).

If you use external quorum queues, check the [delivery limit](https://www.rabbitmq.com/docs/quorum-queues#poison-message-handling) against your retry and retention policy. The 2.21 managed topology sets `x-delivery-limit: -1` on its quorum queues.

| Deployment | Where to configure the connection |
|---|---|
| Helm | Set `global.messaging.external.enabled: true`, `global.messaging.external.host`, and `global.messaging.external.amqp.port`. Set `global.messaging.virtualHost` if you use a virtual host other than the default. Configure broker credentials in the `global.messaging` settings and disable the bundled broker with `messagingService.enabled: false`. If you deploy the bundled RabbitMQ provisioning service, use `provisioningRabbitMq.enabled` and configure its broker credentials. See [Configurable parameters](../deployment-helm/configurable-parameters.md). |
| Kubernetes Operator | Set `spec.messaging.mode: external` and `spec.messaging.brokerType: rabbitmq`. Supply `host`, `port`, `virtualHost` if needed, and `credentials.secretRef` under `spec.messaging`. See the [Platform resource](../deployment-operator/custom-resources/platform.md). Set the provisioning mode separately when you use the proxy. See [Provisioning the bundled service](../deployment-operator/custom-resources/platform.md#provisioning-the-bundled-service). |
