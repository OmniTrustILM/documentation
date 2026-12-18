---
sidebar_position: 3
sidebar_label: Azure Service Bus
slug: /certificate-key/installation-guide/deployment/azure-service-bus
---

# Azure Service Bus

Core and the scheduler can exchange their messages through an Azure Service Bus namespace instead of RabbitMQ. They authenticate to the namespace either with a shared access signature (SAS), using the name and key of a shared access policy, or with Microsoft Entra ID. Entra ID replaces the shared access key. [AKS workload identity](https://learn.microsoft.com/azure/aks/workload-identity-overview) and managed identity also avoid storing a client secret.

This page describes how to choose an authentication method, grant the identity access to the topics, and configure Core and the scheduler with the [Helm chart](../deployment-helm/overview.md) or the [Kubernetes Operator](../deployment-operator/overview.md).

## Set up the namespace and topics

1. Create a Standard or Premium namespace. ILM connects to `amqps://<namespace>.servicebus.windows.net:5671` using TLS.
2. Create the platform topic `ilm` and the durable subscriptions in the [platform destinations table](overview.md#platform-destinations). Include the time-quality subscriptions when you enable that integration. Disable message sessions and keep the fixed subscriptions in place when idle. See [Azure Service Bus message sessions](https://learn.microsoft.com/azure/service-bus-messaging/message-sessions).
3. Add a SQL filter rule on `sys.Label` to each subscription and delete its match-all `$Default` rule. Each subscription then receives only the messages intended for it. See [Azure Service Bus topic filters](https://learn.microsoft.com/azure/service-bus-messaging/topic-filters).

For example, in the Azure portal, open the namespace and go to **Entities → Topics**. Create or select `ilm`, add a subscription named `core.events`, then open the subscription’s **Filters** and set this SQL filter:

```sql
sys.Label = 'event'
```

After saving the SQL rule, delete the match-all `$Default` rule from `core.events`.

See [Create topics and subscriptions in the Azure portal](https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-tutorial-topics-subscriptions-portal#create-a-topic-by-using-the-azure-portal) and [Azure Service Bus filter examples](https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-filter-examples).

If you use the [proxy](overview.md#proxy-messaging), create the proxy topic and the shared `core` subscription. Use this SQL filter to match messages initiated by proxies and exclude replies directed to individual Core instances:

```sql
sys.Label LIKE 'proxymessage.%' AND sys.Label NOT LIKE 'proxymessage.%.%'
```

Use the default proxy topic for Operator deployments. In a Helm deployment, you can choose a different name. Set `BROKER_PROXY_EXCHANGE` in Core's `additionalEnv` and set `global.provisioning.queue.exchange` to the same name. To choose a different platform topic, set `BROKER_EXCHANGE` on Core, the scheduler, and the time-quality monitor. Use the components' `additionalEnv` fields in Helm or their `env` fields in the Operator.

## Authentication methods

Use a shared access policy for SAS or a Microsoft Entra identity. For SAS, set `BROKER_USERNAME` to the shared access policy name and `BROKER_PASSWORD` to its key. For Entra ID, choose a [credential type](#credential-types) and grant the identity access to its topics.

Core and the scheduler select Entra ID whenever `BROKER_AZURE_CREDENTIAL_TYPE` is set or all three client-secret variables are present, even when Helm or the Operator is configured for `credentials`. To switch to SAS, clear the Entra settings on Core and the scheduler, and clear the sidecar’s separate Entra configuration if you use it. Select `credentials` in Helm or the Operator and supply the policy name and key.

### Credential types

Set `BROKER_AZURE_CREDENTIAL_TYPE` to one of the values below to select a credential explicitly.

- **Client secret (`client-secret`)**. Set `BROKER_AZURE_TENANT_ID`, `BROKER_AZURE_CLIENT_ID`, and `BROKER_AZURE_CLIENT_SECRET`. Use the secret value from Entra. Core and the scheduler select this type automatically when you provide all three values and leave the credential type unset. After you rotate a client secret supplied through a Kubernetes Secret environment variable, restart the affected pods.
- **Workload identity (`workload-identity`)**. On AKS, the workload identity webhook supplies the tenant ID, client ID, and federated token file. Follow [Set up AKS workload identity](#set-up-aks-workload-identity). On Core and the scheduler, `BROKER_AZURE_TENANT_ID` and `BROKER_AZURE_CLIENT_ID` can override the injected IDs.
- **Managed identity (`managed-identity`)**. Use the Azure host's managed identity. Set `BROKER_AZURE_CLIENT_ID` to select a user-assigned managed identity. On an AKS pod configured for workload identity, select `workload-identity` to use the pod's federated identity.

Workload identity and managed identity require Core 2.21.0 or later and a scheduler image with [support for those credential types](https://github.com/OmniTrustILM/scheduler/pull/145). Scheduler 1.2.0 supports client-secret authentication. Configure the [time-quality monitor sidecar](#time-quality-monitor-sidecar) separately if you use it.

## Grant access to the topics

Assign [Azure roles](https://learn.microsoft.com/azure/service-bus-messaging/service-bus-managed-service-identity) to each identity that a component below authenticates as: the service principal of its Entra application, or its managed identity. Scope each assignment to a topic; an assignment on a topic also covers its subscriptions.

| Component | Topic | Roles |
|---|---|---|
| Core | The platform topic, `BROKER_EXCHANGE` (`ilm` by default) | Azure Service Bus Data Sender, Azure Service Bus Data Receiver |
| Core, when the proxy is enabled | The proxy topic, `BROKER_PROXY_EXCHANGE` (`ilm-proxy` by default) | Azure Service Bus Data Sender, Azure Service Bus Data Receiver |
| Scheduler | The platform topic | Azure Service Bus Data Sender |
| Time-quality monitor sidecar, when it does not authenticate as Core | The platform topic | Azure Service Bus Data Sender, Azure Service Bus Data Receiver |
| Provisioning service, when the proxy is enabled | The proxy topic | Azure Service Bus Data Owner, or a shared access policy with Manage rights |

The scheduler only sends messages. When Core and the scheduler share one identity, that identity needs Core's roles. The proxy takes its Service Bus connection from the config token that the provisioning service issues; see [The config token](../deployment-operator/custom-resources/proxy.md#the-config-token). The bundled provisioning service works only with RabbitMQ. To use the proxy with Service Bus, point Core at your provisioning service with Helm `global.provisioning.apiUrl` or set `spec.provisioning.mode: external` with `spec.provisioning.apiURL` and `spec.provisioning.apiKeySecretRef` in the operator. That service creates the subscriptions for each Core pod and each proxy on the proxy topic, which is why it needs the management rights in the table. For Core, the scheduler and the time-quality monitor, avoid assignments on the whole namespace, which reach every entity in it, and the Azure Service Bus Data Owner role, which also grants management rights.

For example, to let Core’s identity send and receive on the platform topic, replace each value in angle brackets before running the commands. Use `ilm` for the default platform topic. When Core also needs access to a proxy topic, repeat the assignments with that topic name.

```bash
(
  set -e
  TOPIC_ID=$(az servicebus topic show --resource-group '<resource-group>' \
    --namespace-name '<servicebus-namespace>' --name '<topic-name>' --query id --output tsv)
  if [ -z "$TOPIC_ID" ]; then
    printf '%s\n' 'The Service Bus topic ID is empty.' >&2
    exit 1
  fi

  for ROLE in "Azure Service Bus Data Sender" "Azure Service Bus Data Receiver"; do
    az role assignment create --role "$ROLE" --scope "$TOPIC_ID" \
      --assignee-object-id '<principal-object-id>' --assignee-principal-type ServicePrincipal
  done
)
```

`<principal-object-id>` is the object ID of the Entra application's service principal, or the principal ID of the managed identity (`az identity show --query principalId`). For an Entra application, make sure it has a service principal in your tenant before assigning roles. A new role assignment can take several minutes to apply.

## Set up AKS workload identity

With workload identity, the AKS workload identity webhook gives each pod that opts in a short-lived Kubernetes service account token, which Entra ID exchanges for a token of the identity that trusts that service account.

Replace each value in angle brackets before running the Azure CLI commands.

1. Enable the OIDC issuer and workload identity on the cluster, and read the issuer URL:

   ```bash
   az aks update --resource-group '<resource-group>' --name '<cluster>' \
     --enable-oidc-issuer --enable-workload-identity
   az aks show --resource-group '<resource-group>' --name '<cluster>' \
     --query oidcIssuerProfile.issuerUrl --output tsv
   ```

2. Create a user-assigned managed identity, or register an Entra application, and note its client ID. Grant it the roles in [Grant access to the topics](#grant-access-to-the-topics).

3. Add a federated identity credential for each service account that Core and the scheduler run as, with the cluster's issuer URL, the subject `system:serviceaccount:<kubernetes-namespace>:<service-account>` and the audience `api://AzureADTokenExchange`. For a user-assigned managed identity:

   ```bash
   az identity federated-credential create --name ilm-core \
     --identity-name '<identity>' --resource-group '<resource-group>' \
     --issuer '<issuer-url>' \
     --subject 'system:serviceaccount:<kubernetes-namespace>:<service-account>' \
     --audiences api://AzureADTokenExchange
   ```

   Repeat it, with another `--name`, for the scheduler's service account. For an Entra application, add the federated credentials to the application instead, with [`az ad app federated-credential create`](https://learn.microsoft.com/cli/azure/ad/app/federated-credential), which takes the application's ID and the same issuer, subject and audience in its `--parameters` document. The service accounts are:

   | Deployment | Core | Scheduler |
   |---|---|---|
   | Helm chart | `serviceAccount.name`, `ilm-sa` by default | `schedulerService.serviceAccount.name`, `scheduler-service-sa` by default |
   | Kubernetes Operator | `spec.core.serviceAccount.name`, `core` by default | `spec.scheduler.serviceAccount.name`, `scheduler` by default |

4. Configure Core and the scheduler, as shown below for the [Helm chart](#configure-the-helm-chart) and the [Kubernetes Operator](#configure-the-kubernetes-operator):

   - annotate their service accounts with `azure.workload.identity/client-id: <client-id>`
   - label their pods with `azure.workload.identity/use: "true"`, so that the webhook injects into them
   - set `BROKER_AZURE_CREDENTIAL_TYPE` to `workload-identity`

The webhook injects the variables and the token file when a pod is created. After you change the client ID annotation on a service account, restart the pods that use it.

## Configure the Helm chart

`global.messaging.external.brokerType: servicebus` points Core and the scheduler at the Service Bus namespace that `global.messaging.external.host` names, and `global.messaging.external.authentication` selects `credentials` (SAS, the default) or `entraId`. With `entraId`, the chart requires no messaging username or password and passes none to Core, the scheduler or the time-quality monitor. Set the Entra ID variables on Core's `additionalEnv` and on `schedulerService.additionalEnv`, and those of the time-quality monitor on `timeQualityMonitor.additionalEnv`; see [Time-quality monitor sidecar](#time-quality-monitor-sidecar). `global.additionalEnv` reaches the pods of every component, so keep a client secret out of it. See [Configurable parameters](../deployment-helm/configurable-parameters.md) for the chart reference. These values need a Helm chart release later than 2.20.0.

With workload identity:

```yaml
global:
  messaging:
    external:
      enabled: true
      brokerType: servicebus
      authentication: entraId
      host: <servicebus-namespace>.servicebus.windows.net
      amqp:
        port: "5671"

messagingService:
  enabled: false        # no bundled RabbitMQ

serviceAccount:
  annotations:
    azure.workload.identity/client-id: <client-id>
podLabels:
  azure.workload.identity/use: "true"
additionalEnv:
  variables:
    - name: BROKER_AZURE_CREDENTIAL_TYPE
      value: workload-identity

schedulerService:
  serviceAccount:
    annotations:
      azure.workload.identity/client-id: <client-id>
  podLabels:
    azure.workload.identity/use: "true"
  additionalEnv:
    variables:
      - name: BROKER_AZURE_CREDENTIAL_TYPE
        value: workload-identity
```

With a client secret, leave out the service account annotations and pod labels. Set the variables below on Core, and the same under `schedulerService.additionalEnv`, with the client secret taken from a Kubernetes Secret:

```yaml
additionalEnv:
  variables:
    - name: BROKER_AZURE_TENANT_ID
      value: <tenant-id>
    - name: BROKER_AZURE_CLIENT_ID
      value: <client-id>
    - name: BROKER_AZURE_CLIENT_SECRET
      valueFrom:
        secretKeyRef:
          name: ilm-servicebus-entra
          key: clientSecret
```

The bundled provisioning service, `provisioningRabbitMq.enabled`, works only with RabbitMQ.

## Configure the Kubernetes Operator

`spec.messaging.brokerType: servicebus` in external mode points Core and the scheduler at the Service Bus namespace that `spec.messaging.host` names, with `spec.messaging.port` defaulting to `5671`. When switching an existing deployment from RabbitMQ, set `spec.messaging.port: 5671` explicitly because an existing port value such as `5672` persists. `spec.messaging.authentication` selects `credentials` (SAS, the default) or `entraId`. With `entraId`, `spec.messaging.credentials` is optional and ignored, and the operator passes no broker username or password to Core, the scheduler or the time-quality monitor. Set the Entra ID settings in the `env`, `secretRefs`, `podLabels` and `serviceAccount` fields of `spec.core` and `spec.scheduler`, and those of the time-quality monitor in `spec.core.timeQualityMonitor`; see [Time-quality monitor sidecar](#time-quality-monitor-sidecar). `spec.additionalEnv` reaches every component, so set them on these two instead. See [Platform resource](../deployment-operator/custom-resources/platform.md) and [Platform options](../deployment-operator/custom-resources/platform-options.md) for the operator reference. These fields need an operator release later than 1.1.0.

With workload identity:

```yaml
apiVersion: otilm.com/v1alpha1
kind: Platform
metadata:
  name: ilm
  namespace: ilm
spec:
  # database and the rest of the specification as usual
  messaging:
    mode: external
    brokerType: servicebus
    authentication: entraId
    host: <servicebus-namespace>.servicebus.windows.net
    port: 5671
  core:
    serviceAccount:
      annotations:
        azure.workload.identity/client-id: <client-id>
    podLabels:
      azure.workload.identity/use: "true"
    env:
      - { name: BROKER_AZURE_CREDENTIAL_TYPE, value: workload-identity }
  scheduler:
    serviceAccount:
      annotations:
        azure.workload.identity/client-id: <client-id>
    podLabels:
      azure.workload.identity/use: "true"
    env:
      - { name: BROKER_AZURE_CREDENTIAL_TYPE, value: workload-identity }
```

For client-secret authentication, omit the workload identity pod labels and service account annotations. Supply the tenant and client IDs and read the secret from a Kubernetes Secret through `secretRefs`. Duplicate the `core` block within `spec` and name the copy `scheduler` so both workloads get the variables and the Secret reference.

```yaml
spec:
  core:
    env:
      - { name: BROKER_AZURE_TENANT_ID, value: <tenant-id> }
      - { name: BROKER_AZURE_CLIENT_ID, value: <client-id> }
    secretRefs:
      - name: ilm-servicebus-entra
        type: env
        keys:
          - secretKey: clientSecret
            envVar: BROKER_AZURE_CLIENT_SECRET
```

The operator's sample [`platform_servicebus_entra_id.yaml`](https://github.com/OmniTrustILM/operator/blob/main/config/samples/platform_servicebus_entra_id.yaml) shows the complete client secret shape.

## Time-quality monitor sidecar

The time-quality monitor sidecar in Core's pod also connects to the namespace. To deploy it with Helm, enable `global.messaging.timeQuality.enabled` and `timeQualityMonitor.enabled`. With the operator, enable `spec.messaging.timeQuality.enabled` and `spec.core.timeQualityMonitor.enabled`. With SAS, it uses a shared access policy of its own. With `entraId`, it uses Entra ID and reads the same `BROKER_AZURE_*` variables as Core, but neither Core's environment settings nor those for every component reach it, so give it its own:

- **Workload identity:** Set `BROKER_AZURE_CREDENTIAL_TYPE` to `workload-identity` when Core’s pod is configured for workload identity. Core and the sidecar share the same federated identity and topic roles when both select this type.
- **Client secret:** the three client secret variables, with the client secret taken from a Kubernetes Secret.
- **Managed identity:** `BROKER_AZURE_CREDENTIAL_TYPE` set to `managed-identity`, with `BROKER_AZURE_CLIENT_ID` for a user-assigned identity, in a pod without workload identity.

Set them in `timeQualityMonitor.additionalEnv` with the Helm chart, or in `spec.core.timeQualityMonitor.env`, `secretRefs` and `configMapRefs` with the operator. Under `entraId`, both refuse an enabled sidecar that has none. An identity of its own needs the roles in [Grant access to the topics](#grant-access-to-the-topics). A sidecar that cannot authenticate when it starts keeps Core's pod from becoming ready. The monitor supports Entra ID client-secret authentication from 1.0.2 and workload or managed identity from 1.0.3. Check the selected image. To choose a compatible image tag, set `timeQualityMonitor.image.tag` with Helm or `spec.core.timeQualityMonitor.image.tag` with the operator.

## Availability and recovery

Azure enables zone redundancy when you create a Service Bus namespace in a supported region. Choose a supported region when your deployment needs zone resilience. Configure ILM to reconnect to the namespace endpoint as described in [Connection and token expiry](#connection-and-token-expiry). If you require recovery across regions, plan and test the Service Bus recovery options separately. See [Azure Service Bus reliability](https://learn.microsoft.com/azure/reliability/reliability-service-bus).

After an outage, check that the scheduler publishes again and Core drains the relevant subscriptions. Monitor the subscriptions’ [dead-letter queues](https://learn.microsoft.com/azure/service-bus-messaging/service-bus-dead-letter-queues) for messages that need operator attention.

## Connection and token expiry

Service Bus closes the connection when the Entra ID token expires. Core and the scheduler reconnect through failover and obtain a token. Core 2.21.0 and scheduler builds with [automatic failover support](https://github.com/OmniTrustILM/scheduler/pull/143) handle this with the plain `amqps://` URL supplied by the Helm chart or Operator.

For Entra client-secret authentication with Core earlier than 2.21.0 or scheduler 1.2.0, use an explicit failover URL:

```text
failover:(amqps://<servicebus-namespace>.servicebus.windows.net:5671)?failover.maxReconnectAttempts=20&failover.maxReconnectDelay=10000&failover.startupMaxReconnectAttempts=1&jms.sendTimeout=15000&jms.requestTimeout=15000
```

Set `BROKER_URL` on Core or the scheduler in that component’s Helm `additionalEnv.variables` list or Operator `env`. The time-quality monitor uses the plain AMQPS endpoint and reconnects separately. `jms.sendTimeout` and `jms.requestTimeout` bound individual sends and other synchronous broker requests respectively. Outage recovery follows its own reconnect attempts. Keep credentials in their dedicated fields or Secrets because Core logs its effective broker URL at startup.

## Startup checks

Core and the scheduler do not start when the Service Bus configuration is incomplete:

- `BROKER_URL` is not set
- neither a SAS name and key nor Entra ID is configured
- the selected credential type misses an input: `client-secret` without all three of its variables, or `workload-identity` without a tenant ID, a client ID, or a federated token file that they can read

The log names the missing input. These checks cover the configuration only: an identity that Entra ID refuses, or one that lacks a role on a topic, shows up later as failed connections, sends or receives.

## Troubleshooting

| Symptom | Check |
|---|---|
| Startup fails because `workload-identity` requires `AZURE_TENANT_ID` or `AZURE_FEDERATED_TOKEN_FILE`, or cannot read the token file | That the pod carries the label `azure.workload.identity/use: "true"`, that workload identity is enabled on the cluster, and that the pod was created after both. |
| Startup fails because `workload-identity` requires a client ID | The `azure.workload.identity/client-id` annotation on the service account the pod runs as, or `BROKER_AZURE_CLIENT_ID`. |
| Entra ID refuses the token request because no federated identity record matches | The issuer URL, subject and audience of the federated identity credential: the subject must name the Kubernetes namespace and the service account that the pod runs as. |
| Service Bus answers that a `Send` or `Listen` claim is required | The role assignments of the identity, on the topic named in the message; a new assignment can take several minutes to apply. |
| `managed-identity` uses an unexpected identity in an AKS pod | Whether the workload identity webhook injects into the pod; select `workload-identity` there. |
| Core's pod does not become ready with the time-quality monitor enabled | The sidecar's own Entra ID settings and roles, see [Time-quality monitor sidecar](#time-quality-monitor-sidecar), and that the image supports the selected credential type: monitor 1.0.2 or later for client secret, or 1.0.3 or later for workload or managed identity. |
| Connections fail at token expiry with Core older than 2.21.0 or scheduler 1.2.0 | Set `BROKER_URL` in the `failover:(...)` form, see [Connection and token expiry](#connection-and-token-expiry). |
