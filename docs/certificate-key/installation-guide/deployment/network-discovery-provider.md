---
sidebar_position: 9
---

# Network Discovery Provider Deployment

The Network Discovery Provider finds TLS certificates on IP addresses, ranges and subnets. It serves [Discovery Provider v2](../../connectors/provider-interfaces/discovery-provider-v2.md) in checkpointed delivery only, described in [Delivery modes](../../concept-design/modules/discovery.md#delivery-modes): the platform keeps each discovery's position and sends it with every request, so the provider holds no discovery between requests. A platform that does not offer checkpointed delivery cannot start or resume a v2 discovery with it.

This page describes what to consider when the provider runs on several instances and how to size them. All its settings are listed in the [repository's README](https://github.com/OmniTrustILM/ip-discovery-provider#readme).

## Instances

Any instance serves any request, so the provider runs on as many instances as you need, and a discovery continues when an instance stops, restarts or is replaced. Its v1 interface keeps discoveries in the database and runs on several instances too.

- **Helm.** The provider's chart takes the number of instances from `replicaCount`, or from `global.replicaCount` when it is empty. The charts render no autoscaler: with `autoscaling.enabled`, the chart leaves the replica count to an autoscaler that you provide.
- **Operator.** Set `spec.replicas` on the provider's [Connector](./deployment-operator/custom-resources/connector.md).

### Rolling out a change

Replace all instances together: every old instance stops before a new one starts, so that instances of two versions never serve the same discovery. Discoveries in progress pause for the gap and continue when a new instance answers. The provider's Helm chart does this by default. With the operator, set `spec.strategy` to `RollingUpdate` with `maxSurge: 0` and `maxUnavailable: 100%`, as described in [Rolling out a change](./deployment-operator/custom-resources/connector.md#rolling-out-a-change).

An instance that is stopped finishes the results requests it is serving rather than cutting them: each answers within 18 seconds, and the instance waits up to 25 seconds for them. Keep the termination grace period at 30 seconds or above: `terminationGracePeriodSeconds` in the Helm chart, which defaults to 30, or `spec.lifecycle.terminationGracePeriodSeconds` on the Connector.

## Scanning

Each results request scans one slice of the discovery: for the scan budget, the provider starts probes of the targets, as many at once as the discovery's **Number of parallel executions** allows, and each probe then runs until it finishes or reaches its own deadline. The request answers with the certificates its slice found.

| Setting | Default | Description |
|---------|---------|-------------|
| `DISCOVERY_SLICE_SCAN_BUDGET_MS` | `8000` | How long one results request keeps starting probes, in milliseconds. |
| `DISCOVERY_PROBE_TOTAL_TIMEOUT_MS` | `10000` | How long a single probe may take in total, in milliseconds. |
| `DISCOVERY_SLICE_MAX_CONCURRENT` | `32` | How many results requests one instance scans at once. Beyond it, the instance answers that it is busy, and the platform asks again shortly. |
| `DISCOVERY_SLICE_MAX_PROBES_IN_FLIGHT` | `2000` | How many probes one instance runs at once across all the requests it is serving. A request that finds no probe free starts fewer probes rather than failing, and one that finds none free for its whole scan budget still starts one, so the limit can be exceeded by one probe per request. |
| `DISCOVERY_SLICE_MAX_ABANDONED_PROBES` | `256` | How many probes one instance lets run on past their deadline, such as a host-name lookup that cannot be interrupted, before it answers results requests as busy until they finish. |

The scan budget and the probe total timeout together must not exceed 18 seconds, so that a request always answers within the 20 seconds the platform allows it. The provider does not start with a larger sum.

Set them as environment variables of the provider: through `additionalEnv.variables` in its Helm chart, or `spec.env` on its Connector.

## Memory

A slice holds at most one page of results, the certificates of the targets that finish after the page has filled, up to the discovery's parallel executions, and the outcomes of its targets, about 1 MB. Each instance can hold that for every slice it scans at once, so its slice data is about:

`DISCOVERY_SLICE_MAX_CONCURRENT` × (page size + parallel executions × 12 KB + 1 MB)

With the defaults and the platform's 5 MiB pages, that is about 240 MB when discoveries use 100 parallel executions and about 590 MB at 1000. Size the instance's memory limit and its Java heap for that on top of the provider's own footprint, or lower `DISCOVERY_SLICE_MAX_CONCURRENT`.
