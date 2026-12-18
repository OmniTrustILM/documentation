---
sidebar_position: 9
---

# Azure Service Bus Messaging

Core and the scheduler can exchange their messages through an Azure Service Bus namespace instead of RabbitMQ. They authenticate to the namespace either with a shared access signature (SAS), using the name and key of a shared access policy, or with Microsoft Entra ID. Entra ID replaces the shared access key. [AKS workload identity](https://learn.microsoft.com/azure/aks/workload-identity-overview) and managed identity also avoid storing a client secret.

This page describes how to choose an authentication method, grant the identity access to the topics, and configure Core and the scheduler with the [Helm chart](deployment-helm/overview.md) or the [Kubernetes Operator](deployment-operator/overview.md).

You need:

- an Azure Service Bus namespace in the Standard or Premium tier; the Basic tier has no topics
- in the namespace, the platform topic, `ilm` by default, with the subscriptions that Core and the time-quality monitor read from, created in advance: one for each queue in Core's [messaging configuration](https://github.com/OmniTrustILM/core/blob/main/src/main/resources/application.yml), named after the queue (`BROKER_QUEUE_*`) and filtered on `sys.Label = '<routing key>'` (`BROKER_ROUTINGKEY_*`), because Core sends the routing key as the message label; for example, `core.events` uses `sys.Label = 'event'`
- when the [proxy](deployment-operator/custom-resources/proxy.md) is enabled, the proxy topic, `ilm-proxy` by default, with one subscription created in advance: `core` (`BROKER_PROXY_RESPONSE_QUEUE`), from which Core reads the messages that proxies send on their own, such as health checks and connector registrations, filtered on `sys.Label LIKE 'proxymessage.%' AND sys.Label NOT LIKE 'proxymessage.%.%'`, which leaves out replies to a single Core pod; the provisioning service creates the other subscriptions on this topic, one for each Core pod and one for each proxy
- for Entra ID, permission to assign Azure roles on those topics
- for AKS workload identity, permission to update the cluster and to add a federated identity credential to the identity

Replace each subscription’s match-all `$Default` rule with its SQL filter. If you add the filter as a separate named rule, remove the match-all rule so the subscription receives only its intended messages. See [Azure Service Bus topic filters](https://learn.microsoft.com/azure/service-bus-messaging/topic-filters).

To use another platform topic name, set `BROKER_EXCHANGE` to it on Core, the scheduler and the time-quality monitor sidecar: with the Helm chart in Core's `additionalEnv`, `schedulerService.additionalEnv` and `timeQualityMonitor.additionalEnv`, and with the operator in the `env` of `spec.core`, `spec.scheduler` and `spec.core.timeQualityMonitor`. A custom proxy topic name works only with the Helm chart: set `BROKER_PROXY_EXCHANGE` to it in Core's `additionalEnv`, and `global.provisioning.queue.exchange` to the same name, so that the provisioning service creates each Core pod's subscription on it. The operator always requests those subscriptions on the default proxy topic, so with the operator and the proxy, keep the default name.

## Authentication methods

| Method | Core and the scheduler authenticate with | Variables |
|---|---|---|
| SAS | The name and key of a shared access policy | `BROKER_USERNAME`, `BROKER_PASSWORD` |
| Entra ID, client secret | An Entra application and its client secret | `BROKER_AZURE_TENANT_ID`, `BROKER_AZURE_CLIENT_ID`, `BROKER_AZURE_CLIENT_SECRET` |
| Entra ID, workload identity | The Kubernetes service account of their pod, federated with an Entra application or a user-assigned managed identity | `BROKER_AZURE_CREDENTIAL_TYPE=workload-identity` |
| Entra ID, managed identity | The managed identity of the Azure host they run on | `BROKER_AZURE_CREDENTIAL_TYPE=managed-identity` |

Workload identity and managed identity need Core 2.21.0 or later and a scheduler image that includes [workload and managed identity support](https://github.com/OmniTrustILM/scheduler/pull/145). Scheduler 1.2.0 supports client-secret authentication and predates that change. Check the scheduler image selected by your deployment. On AKS, workload identity avoids storing or rotating a client secret.

On Core and the scheduler, `BROKER_AZURE_CREDENTIAL_TYPE` takes precedence over the client-secret variables. If you leave the credential type unset and supply all three client-secret variables, they select client-secret authentication. Either Entra ID configuration takes precedence over the SAS policy name and key, even when the Helm chart or operator messaging authentication setting is `credentials`. When switching to SAS, clear the Entra credential settings on Core, the scheduler, and the time-quality monitor sidecar. Select `credentials` in the Helm chart or operator messaging authentication settings, then configure the SAS policy name and key.

The time-quality monitor sidecar on Core takes the same authentication method with settings of its own; see [Time-quality monitor sidecar](#time-quality-monitor-sidecar). After rotating a client secret supplied through a Kubernetes Secret environment variable, restart the affected pods to load the new value.

## Credential types

`BROKER_AZURE_CREDENTIAL_TYPE` selects how Core and the scheduler obtain their Entra ID token. Both read the same variables.

- **`client-secret`** uses `BROKER_AZURE_TENANT_ID`, `BROKER_AZURE_CLIENT_ID` and `BROKER_AZURE_CLIENT_SECRET`. Set the value of the client secret, not its ID. Without `BROKER_AZURE_CREDENTIAL_TYPE`, this type is used when all three variables are set, so a configuration from an earlier version keeps working unchanged.
- **`workload-identity`** uses the tenant ID, client ID and federated token file that the AKS workload identity webhook injects into the pod as `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` and `AZURE_FEDERATED_TOKEN_FILE`. `BROKER_AZURE_TENANT_ID` and `BROKER_AZURE_CLIENT_ID` override the injected IDs. See [Set up AKS workload identity](#set-up-aks-workload-identity).
- **`managed-identity`** uses the managed identity that the Azure host picks by default, which is its system-assigned identity or its only user-assigned one, or the user-assigned identity whose client ID `BROKER_AZURE_CLIENT_ID` sets. In a pod that the AKS workload identity webhook injects into, the pod's federated identity is used instead, so select `workload-identity` there.

Core has two token settings. The scheduler uses the same defaults and has no settings for them.

| Variable | Default | Description |
|---|---|---|
| `BROKER_AZURE_TOKEN_REFRESH_INTERVAL` | `300` | A new connection requests a new token when the current one expires within this many seconds, or once it is past half of its lifetime. This is not a periodic refresh. A managed identity can answer with the token it already holds until it renews that token itself. |
| `BROKER_AZURE_TOKEN_GETTING_TIMEOUT` | `30` | Timeout in seconds for each required token acquisition attempt. Core can retry a failed attempt and uses a shorter timeout when refreshing a token early. |

## Grant access to the topics

Assign [Azure roles](https://learn.microsoft.com/azure/service-bus-messaging/service-bus-managed-service-identity) to each identity that a component below authenticates as: the service principal of its Entra application, or its managed identity. Scope each assignment to a topic; an assignment on a topic also covers its subscriptions.

| Component | Topic | Roles |
|---|---|---|
| Core | The platform topic, `BROKER_EXCHANGE` (`ilm` by default) | Azure Service Bus Data Sender, Azure Service Bus Data Receiver |
| Core, when the proxy is enabled | The proxy topic, `BROKER_PROXY_EXCHANGE` (`ilm-proxy` by default) | Azure Service Bus Data Sender, Azure Service Bus Data Receiver |
| Scheduler | The platform topic | Azure Service Bus Data Sender |
| Time-quality monitor sidecar, when it does not authenticate as Core | The platform topic | Azure Service Bus Data Sender, Azure Service Bus Data Receiver |
| Provisioning service, when the proxy is enabled | The proxy topic | Azure Service Bus Data Owner, or a shared access policy with Manage rights |

The scheduler only sends messages. When Core and the scheduler share one identity, that identity needs Core's roles. The proxy takes its Service Bus connection from the config token that the provisioning service issues; see [The config token](deployment-operator/custom-resources/proxy.md#the-config-token). The bundled provisioning service works only with RabbitMQ. To use the proxy with Service Bus, point Core at your provisioning service with Helm `global.provisioning.apiUrl` or set `spec.provisioning.mode: external` with `spec.provisioning.apiURL` and `spec.provisioning.apiKeySecretRef` in the operator. That service creates the subscriptions for each Core pod and each proxy on the proxy topic, which is why it needs the management rights in the table. For Core, the scheduler and the time-quality monitor, avoid assignments on the whole namespace, which reach every entity in it, and the Azure Service Bus Data Owner role, which also grants management rights.

For example, to let an identity send and receive on the platform topic, replace each value in angle brackets before running the commands. Use `ilm` for the default platform topic. When Core also needs access to a proxy topic, repeat the assignments with that topic name.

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

`global.messaging.external.brokerType: servicebus` points Core and the scheduler at the Service Bus namespace that `global.messaging.external.host` names, and `global.messaging.external.authentication` selects `credentials` (SAS, the default) or `entraId`. With `entraId`, the chart requires no messaging username or password and passes none to Core, the scheduler or the time-quality monitor. Set the Entra ID variables on Core's `additionalEnv` and on `schedulerService.additionalEnv`, and those of the time-quality monitor on `timeQualityMonitor.additionalEnv`; see [Time-quality monitor sidecar](#time-quality-monitor-sidecar). `global.additionalEnv` reaches the pods of every component, so keep a client secret out of it. See [Configurable parameters](deployment-helm/configurable-parameters.md) for the chart reference. These values need a Helm chart release later than 2.20.0.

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

`spec.messaging.brokerType: servicebus` in external mode points Core and the scheduler at the Service Bus namespace that `spec.messaging.host` names, with `spec.messaging.port` defaulting to `5671`. When switching an existing deployment from RabbitMQ, set `spec.messaging.port: 5671` explicitly because an existing port value such as `5672` persists. `spec.messaging.authentication` selects `credentials` (SAS, the default) or `entraId`. With `entraId`, `spec.messaging.credentials` is optional and ignored, and the operator passes no broker username or password to Core, the scheduler or the time-quality monitor. Set the Entra ID settings in the `env`, `secretRefs`, `podLabels` and `serviceAccount` fields of `spec.core` and `spec.scheduler`, and those of the time-quality monitor in `spec.core.timeQualityMonitor`; see [Time-quality monitor sidecar](#time-quality-monitor-sidecar). `spec.additionalEnv` reaches every component, so set them on these two instead. See [Platform resource](deployment-operator/custom-resources/platform.md) and [Platform options](deployment-operator/custom-resources/platform-options.md) for the operator reference. These fields need an operator release later than 1.1.0.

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

With a client secret, leave out the service account annotations and pod labels. Set the variables below on `spec.core`, and the same on `spec.scheduler`, with the client secret mapped from a Kubernetes Secret through `secretRefs`:

```yaml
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

- **Workload identity:** `BROKER_AZURE_CREDENTIAL_TYPE` set to `workload-identity`. With Core's pod labeled and its service account annotated for workload identity, the sidecar authenticates as Core's identity and uses Core's roles. Set this type also where Core uses `managed-identity`: the monitor's managed identity credential does not use the federated token that workload identity provides.
- **Client secret:** the three client secret variables, with the client secret taken from a Kubernetes Secret.
- **Managed identity:** `BROKER_AZURE_CREDENTIAL_TYPE` set to `managed-identity`, with `BROKER_AZURE_CLIENT_ID` for a user-assigned identity, in a pod without workload identity.

Set them in `timeQualityMonitor.additionalEnv` with the Helm chart, or in `spec.core.timeQualityMonitor.env`, `secretRefs` and `configMapRefs` with the operator. Under `entraId`, both refuse an enabled sidecar that has none. An identity of its own needs the roles in [Grant access to the topics](#grant-access-to-the-topics). A sidecar that cannot authenticate when it starts keeps Core's pod from becoming ready. The monitor supports Entra ID client-secret authentication from 1.0.2 and workload or managed identity from 1.0.3. Check the selected image. To choose a compatible image tag, set `timeQualityMonitor.image.tag` with Helm or `spec.core.timeQualityMonitor.image.tag` with the operator.

## Connection and token expiry

When the Entra ID token expires, Service Bus closes the connection. Core and the scheduler use failover to reconnect and obtain a token. Token lifetime varies, and the managed identity endpoint can return a cached token until it renews the token. Core 2.21.0 and scheduler builds that include [automatic failover for plain broker URLs](https://github.com/OmniTrustILM/scheduler/pull/143) add these options unless `BROKER_URL` overrides them:

| Option | Value | Effect |
|---|---|---|
| `failover.maxReconnectAttempts` | `20` | Reconnect attempts after a connection is lost |
| `failover.maxReconnectDelay` | `10000` | Longest wait between reconnect attempts, in milliseconds |
| `failover.startupMaxReconnectAttempts` | `1` | Reconnect attempts during initial connection establishment |
| `jms.sendTimeout` | `15000` | Milliseconds a send waits, also for a reconnect |
| `jms.requestTimeout` | `15000` | Milliseconds a request to the broker waits, also for a reconnect |

When connection attempts are slow, recovery and a waiting send take longer than these values. The plain `amqps://<host>:<port>` URL that the Helm chart and the operator set needs no options. Use `amqps://` for Service Bus URLs and keep credentials in their dedicated variables or Secrets, since Core logs its effective `BROKER_URL` at startup. To change one, set your own `BROKER_URL` on Core and the scheduler where you set their Entra ID variables, in `additionalEnv.variables` with the Helm chart or in `env` with the operator, as a plain URL with the option as a query parameter or as a `failover:(amqps://<servicebus-namespace>.servicebus.windows.net:5671)?<options>` URL. A `BROKER_URL` from the chart's `additionalEnv.secrets` or `additionalEnv.configMaps`, or from the operator's `spec.additionalEnv`, does not replace theirs.

If you use Entra client-secret authentication with Core earlier than 2.21.0 or with scheduler 1.2.0, set `BROKER_URL` in the `failover:(...)` form with the options above on the affected components. This enables reconnection after Service Bus closes the connection.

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
