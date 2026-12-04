---
sidebar_position: 9
---

# Azure Service Bus Messaging

Core and the scheduler can exchange their messages through an Azure Service Bus namespace instead of RabbitMQ. They authenticate to the namespace either with a shared access signature (SAS), using the name and key of a shared access policy, or with Microsoft Entra ID. With Entra ID they need no shared key, and with AKS workload identity or a managed identity they need no secret at all.

This page describes how to choose an authentication method, grant the identity access to the topics, and configure Core and the scheduler with the [Helm chart](deployment-helm/overview.md) or the [Kubernetes Operator](deployment-operator/overview.md).

You need:

- an Azure Service Bus namespace with the platform topic, and the proxy topic when the [proxy](deployment-operator/custom-resources/proxy.md) is enabled
- for Entra ID, permission to assign Azure roles on those topics
- for AKS workload identity, permission to update the cluster and to add a federated identity credential to the identity

## Authentication methods

| Method | Core and the scheduler authenticate with | Variables |
|---|---|---|
| SAS | The name and key of a shared access policy | `BROKER_USERNAME`, `BROKER_PASSWORD` |
| Entra ID, client secret | An Entra application and its client secret | `BROKER_AZURE_TENANT_ID`, `BROKER_AZURE_CLIENT_ID`, `BROKER_AZURE_CLIENT_SECRET` |
| Entra ID, workload identity | The Kubernetes service account of their pod, federated with an Entra application or a user-assigned managed identity | `BROKER_AZURE_CREDENTIAL_TYPE=workload-identity` |
| Entra ID, managed identity | The managed identity of the Azure host they run on | `BROKER_AZURE_CREDENTIAL_TYPE=managed-identity` |

Workload identity and managed identity need platform 2.21.0 or later. On AKS, prefer workload identity: there is no secret to store or rotate.

Entra ID is used as soon as `BROKER_AZURE_CREDENTIAL_TYPE` is set, or when all three client secret variables are set. A SAS name and key that are also configured are then ignored.

## Credential types

`BROKER_AZURE_CREDENTIAL_TYPE` selects how Core and the scheduler obtain their Entra ID token. Both read the same variables.

- **`client-secret`** uses `BROKER_AZURE_TENANT_ID`, `BROKER_AZURE_CLIENT_ID` and `BROKER_AZURE_CLIENT_SECRET`. Set the value of the client secret, not its ID. Without `BROKER_AZURE_CREDENTIAL_TYPE`, this type is used when all three variables are set, so a configuration from an earlier version keeps working unchanged.
- **`workload-identity`** uses the tenant ID, client ID and federated token file that the AKS workload identity webhook injects into the pod as `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` and `AZURE_FEDERATED_TOKEN_FILE`. `BROKER_AZURE_TENANT_ID` and `BROKER_AZURE_CLIENT_ID` override the injected IDs. See [Set up AKS workload identity](#set-up-aks-workload-identity).
- **`managed-identity`** uses the managed identity that the Azure host picks by default, which is its system-assigned identity or its only user-assigned one, or the user-assigned identity whose client ID `BROKER_AZURE_CLIENT_ID` sets. In a pod that the AKS workload identity webhook injects into, the pod's federated identity is used instead, so select `workload-identity` there.

Core has two token settings. The scheduler uses the same defaults and has no settings for them.

| Variable | Default | Description |
|---|---|---|
| `BROKER_AZURE_TOKEN_REFRESH_INTERVAL` | `300` | A new connection requests a new token when the current one expires within this many seconds, or once it is past half of its lifetime. This is not a periodic refresh. A managed identity can answer with the token it already holds until it renews that token itself. |
| `BROKER_AZURE_TOKEN_GETTING_TIMEOUT` | `30` | Seconds Core waits for Entra ID to issue a token. |

## Grant access to the topics

Assign Azure roles to the identity that Core and the scheduler authenticate as: the service principal of the Entra application, or the managed identity. Scope each assignment to a topic; an assignment on a topic also covers its subscriptions.

| Component | Topic | Roles |
|---|---|---|
| Core | The platform topic, `BROKER_EXCHANGE` (`ilm` by default) | Azure Service Bus Data Sender, Azure Service Bus Data Receiver |
| Core, when the proxy is enabled | The proxy topic, `BROKER_PROXY_EXCHANGE` (`ilm-proxy` by default) | Azure Service Bus Data Sender, Azure Service Bus Data Receiver |
| Scheduler | The platform topic | Azure Service Bus Data Sender |

The scheduler only sends messages. When Core and the scheduler share one identity, that identity needs Core's roles. The proxy connects to Service Bus with its own configuration, which this page does not cover. Avoid assignments on the whole namespace and the Azure Service Bus Data Owner role: they reach every entity in the namespace.

For example, to let an identity send and receive on the platform topic:

```bash
TOPIC_ID=$(az servicebus topic show --resource-group <resource-group> \
  --namespace-name <servicebus-namespace> --name ilm --query id --output tsv)

for ROLE in "Azure Service Bus Data Sender" "Azure Service Bus Data Receiver"; do
  az role assignment create --role "$ROLE" --scope "$TOPIC_ID" \
    --assignee-object-id <principal-object-id> --assignee-principal-type ServicePrincipal
done
```

`<principal-object-id>` is the object ID of the Entra application's service principal, or the principal ID of the managed identity (`az identity show --query principalId`). A new role assignment can take several minutes to apply.

## Set up AKS workload identity

With workload identity, the AKS workload identity webhook gives each pod that opts in a short-lived Kubernetes service account token, which Entra ID exchanges for a token of the identity that trusts that service account.

1. Enable the OIDC issuer and workload identity on the cluster, and read the issuer URL:

   ```bash
   az aks update --resource-group <resource-group> --name <cluster> \
     --enable-oidc-issuer --enable-workload-identity
   az aks show --resource-group <resource-group> --name <cluster> \
     --query oidcIssuerProfile.issuerUrl --output tsv
   ```

2. Create a user-assigned managed identity, or register an Entra application, and note its client ID. Grant it the roles in [Grant access to the topics](#grant-access-to-the-topics).

3. Add a federated identity credential for each service account that Core and the scheduler run as, with the cluster's issuer URL, the subject `system:serviceaccount:<kubernetes-namespace>:<service-account>` and the audience `api://AzureADTokenExchange`. For a user-assigned managed identity:

   ```bash
   az identity federated-credential create --name ilm-core \
     --identity-name <identity> --resource-group <resource-group> \
     --issuer <issuer-url> \
     --subject system:serviceaccount:<kubernetes-namespace>:<service-account> \
     --audiences api://AzureADTokenExchange
   ```

   Repeat it, with another `--name`, for the scheduler's service account. For an Entra application, add the federated credentials to the application instead, with `az ad app federated-credential create`. The service accounts are:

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

`global.messaging.external.brokerType: servicebus` points Core and the scheduler at the Service Bus namespace that `global.messaging.external.host` names, and `global.messaging.external.authentication` selects `credentials` (SAS, the default) or `entraId`. With `entraId`, the chart requires no messaging username or password and passes none to Core or the scheduler. Set the Entra ID variables on Core's `additionalEnv` and on `schedulerService.additionalEnv`. `global.additionalEnv` reaches the pods of every component, so keep a client secret out of it. [Configurable Parameters](deployment-helm/configurable-parameters.md) describes the values in its Azure Service Bus section, including SAS.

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

`spec.messaging.brokerType: servicebus` in external mode points Core and the scheduler at the Service Bus namespace that `spec.messaging.host` names, with `messaging.port` defaulting to `5671`. `spec.messaging.authentication` selects `credentials` (SAS, the default) or `entraId`. With `entraId`, `messaging.credentials` is optional and ignored, and the operator passes no broker username or password. Set the Entra ID settings in the `env`, `secretRefs`, `podLabels` and `serviceAccount` fields of `spec.core` and `spec.scheduler`. `spec.additionalEnv` reaches every component, so set them on these two instead. The [Platform resource](deployment-operator/custom-resources/platform.md) guide describes the messaging fields in its Azure Service Bus section, and [Platform options](deployment-operator/custom-resources/platform-options.md) lists the component fields.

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
    host: <servicebus-namespace>.servicebus.windows.net   # port defaults to 5671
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

## Connection and token expiry

Service Bus closes a connection when the Entra ID token it was opened with expires, about every hour. Core and the scheduler connect through failover, so they reconnect with a new token. Unless `BROKER_URL` sets them, they add these connection options:

| Option | Value | Effect |
|---|---|---|
| `failover.maxReconnectAttempts` | `20` | Reconnect attempts after a connection is lost |
| `failover.maxReconnectDelay` | `10000` | Longest wait between reconnect attempts, in milliseconds |
| `failover.startupMaxReconnectAttempts` | `1` | Attempts for a connection that has never connected |
| `jms.sendTimeout` | `15000` | Milliseconds a send waits, also for a reconnect |
| `jms.requestTimeout` | `15000` | Milliseconds a request to the broker waits, also for a reconnect |

When connection attempts are slow, recovery and a waiting send take longer than these values. The Helm chart and the operator set `BROKER_URL` to `amqps://<host>:<port>`, which is enough. To change an option, set your own `BROKER_URL` on Core and the scheduler, either a plain URL with the option as a query parameter or a `failover:(amqps://<servicebus-namespace>.servicebus.windows.net:5671)?<options>` URL; an option you set is kept.

Before platform 2.21.0, Core and the scheduler do not reconnect on their own. With Entra ID on an earlier version, set `BROKER_URL` in the `failover:(...)` form, with the options above, on both.

## Start-up checks

Core and the scheduler do not start when the Service Bus configuration is incomplete:

- `BROKER_URL` is not set
- neither a SAS name and key nor Entra ID is configured
- the selected credential type misses an input: `client-secret` without all three of its variables, or `workload-identity` without a tenant ID, a client ID, or a federated token file that they can read

The log names the missing input. These checks cover the configuration only: an identity that Entra ID refuses, or one that lacks a role on a topic, shows up later as failed connections, sends or receives.

## Troubleshooting

| Symptom | Check |
|---|---|
| The start fails because `workload-identity` requires `AZURE_FEDERATED_TOKEN_FILE`, or cannot read the token file | That the pod carries the label `azure.workload.identity/use: "true"`, that workload identity is enabled on the cluster, and that the pod was created after both. |
| The start fails because `workload-identity` requires a client ID | The `azure.workload.identity/client-id` annotation on the service account the pod runs as, or `BROKER_AZURE_CLIENT_ID`. |
| Entra ID refuses the token request because no federated identity record matches | The issuer URL, subject and audience of the federated identity credential: the subject must name the Kubernetes namespace and the service account that the pod runs as. |
| Service Bus answers that a `Send` or `Listen` claim is required | The role assignments of the identity, on the topic named in the message; a new assignment can take several minutes to apply. |
| `managed-identity` uses an unexpected identity in an AKS pod | Whether the workload identity webhook injects into the pod; select `workload-identity` there. |
| Connections fail about every hour on a platform version before 2.21.0 | Set `BROKER_URL` in the `failover:(...)` form, see [Connection and token expiry](#connection-and-token-expiry). |
