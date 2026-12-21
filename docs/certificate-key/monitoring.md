---
sidebar_position: 9
---

# Monitoring

Check the platform from the network your users connect from. For Kubernetes deployments, also check whether workloads are ready and whether containers are restarting. Check connector reachability separately for workflows that depend on a connector.

## Kubernetes workloads

Set `namespace` to the namespace where the platform runs. Compare ready and desired replicas for each workload. Check the pod list for containers that keep restarting and use events to identify scheduling failures, failed probes or repeated terminations.

```bash
namespace='YOUR_ILM_NAMESPACE'
kubectl -n "$namespace" get deployments,statefulsets,pods
kubectl -n "$namespace" get events --sort-by=.metadata.creationTimestamp
```

A pod can be `Running` while it is still unready. Kubernetes uses readiness probes to determine when a pod can receive Service traffic. A failed startup or liveness probe can cause Kubernetes to restart the affected container. Probe settings vary by workload and release. [Kubernetes probe documentation](https://kubernetes.io/docs/concepts/workloads/pods/probes/)

Confirm Core's readiness probe in the live pod spec. The default with Helm and the Operator is `/api/v1/health/readiness`. Verify dependencies with separate end-to-end checks.

For a pod that remains unready or keeps restarting, set `pod` and `container` to the names reported by Kubernetes, and check its events and logs. Add `--previous` to the logs command to read the most recent terminated instance of that container, if available.

```bash
pod='YOUR_POD_NAME'
container='YOUR_CONTAINER_NAME'
kubectl -n "$namespace" describe pod "$pod"
kubectl -n "$namespace" logs "$pod" --container "$container" --tail=100
```

If you deployed with the Kubernetes Operator, check the `Platform` phase and conditions for a rollout or dependency problem. [Operator troubleshooting](installation-guide/deployment/deployment-operator/troubleshooting.md#observe-the-platform-converge)

For a Helm deployment, use the chart's troubleshooting guide to interpret install or upgrade failures. [Helm troubleshooting](installation-guide/deployment/deployment-helm/troubleshooting.md)

For log collection and export, see [Application Logs](logging/application-logs.md) and [OpenTelemetry support](logging/overview.md#opentelemetry-support).

## Public HTTPS and sign-in

Set `public_url` to the HTTPS page your users open before sign-in. The example uses the default `/administrator/` path when the administrator web interface is deployed. This request verifies the server's TLS certificate and prints the HTTP status without printing the response body.

```bash
public_url='https://YOUR_PLATFORM_HOST/administrator/'
curl --proto '=https' --silent --show-error --max-time 10 --output /dev/null \
  --write-out 'HTTP %{http_code}\n' "$public_url"
```

Expect HTTP 200 for a page served directly. If your deployment redirects this URL, compare the status with the expected redirect and check its destination in the browser. Install the issuing CA in the monitor's trust store if you use a private CA. To verify sign-in, open the same URL in a browser, sign in with the method configured for your deployment, and open a page your account is allowed to view.

## Connector reachability

To check whether the platform can reach a registered connector, call `GET /api/v2/connectors/{uuid}/health` using an authenticated account with Connector detail permission. Read the health status and component results. If the request returns HTTP 401 or 403, check the monitor's credentials and permission first. [Core Connector API](%API_BASE_URL%core-connector#tag/connector-management-v2/GET/v2/connectors/{uuid}/health)

For connector-side troubleshooting, follow the release documentation for your connector. Use the interface references to interpret health reports and configure metrics collection. [Health Interface](connectors/common-interfaces/health-interface.md) · [Metrics Interface](connectors/common-interfaces/metrics-interface.md)
