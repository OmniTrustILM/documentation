---
sidebar_position: 2
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: "https://github.com/OmniTrustILM/ip-discovery-provider/blob/HEAD/docs/site/deployment.md"
---

# Deployment

The connector is one container backed by a PostgreSQL database. Discovery v2 keeps no state in the
connector, so several replicas can share one database and serve the same discoveries.

Image: `hub.omnitrustregistry.com/ilm/ip-discovery-provider`, public, listening on port 8080,
running as uid 10001 on a read-only root filesystem with a small in-memory `/tmp`. The image keeps
its historical name; the connector is `network-discovery-provider`.

Before either path below, prepare:

- a PostgreSQL database and a user that may create a schema in it;
- outbound TCP from the connector's namespace to the hosts and ports you intend to scan.

## With the ILM operator (recommended)

The ILM operator renders the Deployment, Service and ServiceAccount from one `Connector` resource
and registers the connector with Core once it runs.

1. Create the Secret `network-discovery-provider-secret` with the database credentials under the
   keys `username` and `password`, in the target namespace:

   ```bash
   kubectl -n <NAMESPACE> create secret generic network-discovery-provider-secret \
     --from-literal=username=<DB_USERNAME> --from-literal=password=<DB_PASSWORD>
   ```

2. Copy the sample `deploy/operator/network-discovery-provider.connector.yaml` from the repository
   and replace its placeholders: the namespace, the image tag, the JDBC URL and the Core API URL.
3. Apply it and wait for the resource to report `Running`:

   ```bash
   kubectl apply -f network-discovery-provider.connector.yaml
   kubectl -n <NAMESPACE> get connector network-discovery-provider
   ```

4. Core registers the connector in the state waiting for approval. An administrator approves it in
   the platform before a discovery can use it. If a v1 registration already holds the name
   `Network-Discovery-Provider`, set another name in `spec.registration.name`; Core refuses a
   second connector with the same name.

The operator registers the v2 generation only. The deprecated v1 Discovery Provider is registered by
hand if something still needs it; see
[Integration guide](integration-guide.md#registering-the-connector).

The operator renders a NetworkPolicy for the connector. It restricts inbound traffic only: it admits
traffic to the Service port from every pod in the connector's namespace and from the operator's
pods, which check the connector's health, and drops all other inbound traffic. Outbound traffic to
the scanned targets is not restricted. The connector's API is unauthenticated, so only Core
should reach it:

- Run the connector in Core's namespace, or, if Core runs in another namespace, add a NetworkPolicy
  of your own that admits Core's pods to port 8080. NetworkPolicies add up, so the generated one
  stays in place.
- To replace the generated policy with a narrower one, set `spec.networkPolicy.enabled: false` in
  the `Connector` and apply your own, admitting Core and the operator's pods.
- Do not add a policy that restricts egress unless it admits every target you intend to scan, and
  the database.

The operator does not deregister the connector when the resource is deleted; remove the
registrations in the platform by hand. `deploy/operator/README.md` in the repository has the full procedure
and the placeholders.

## With Helm

The chart is published to `oci://hub.omnitrustregistry.com/ilm-helm/network-discovery-provider`.

```bash
kubectl -n ilm create secret generic ndp-database \
  --from-literal=username=<DB_USERNAME> --from-literal=password=<DB_PASSWORD>

helm show values --version <CHART_VERSION> oci://hub.omnitrustregistry.com/ilm-helm/network-discovery-provider > values.yaml
helm install --namespace ilm --version <CHART_VERSION> -f values.yaml \
  --set database.host=<DB_HOST> --set database.name=<DB_NAME> \
  --set global.database.pgBouncer.enabled=false \
  --set existingSecret=ndp-database \
  <RELEASE> oci://hub.omnitrustregistry.com/ilm-helm/network-discovery-provider
helm test --namespace ilm <RELEASE>
```

`<RELEASE>` is the Helm release name of your choice, for example `ilm-network-discovery-provider`.

Pass `--version` with the chart version to install. Without it, Helm takes the highest version
that is not a pre-release.
`--version 0.0.0` selects the latest development build.

A development chart (`0.0.0` or `-develop`) defaults to the image of a release that may not exist
yet. Add `--set image.tag=develop-latest --set image.pullPolicy=Always` to run the latest
development image with it.

Database settings:

- The chart builds `JDBC_URL` from `database.host`, `database.port` and `database.name`
  (or the same keys under `global.database`). With `global.database.pgBouncer.enabled`, the
  default, it connects through PgBouncer at `pg-bouncer-service:5432` instead, as in the ILM
  platform chart; turn it off to connect to the database directly.
- `existingSecret` names a Secret with the keys `username` and `password`. Left empty, the chart
  creates `network-discovery-provider-secret` from `database.username` and `database.password`,
  which Helm then stores in its release history; prefer `existingSecret`.
- The connector reads the credentials when it starts. After changing them in the Secret, restart it
  with `kubectl -n ilm rollout restart deployment network-discovery-provider-deployment`.

The chart does not register the connector. Add it in the platform as a v2 connector with the URL of its
Service, `http://network-discovery-provider-service.ilm.svc.cluster.local:8080`, and
authentication type none; see [Integration guide](integration-guide.md#registering-the-connector).

The chart creates no NetworkPolicy, so every pod in the cluster can reach the unauthenticated
connector API. Add a NetworkPolicy that admits only Core's pods to port 8080 of the pods
labeled `app.kubernetes.io/name: network-discovery-provider`, and leave egress open to the
targets you scan.

`deploy/charts/network-discovery-provider/README.md` in the repository lists every chart value and
covers upgrade and uninstall.

The environment variables, the scanner tuning, the health probes, the proxy and the Java runtime are
described in [Configuration](configuration.md).

## Upgrade notes

- The connector migrates its schema with Flyway on start, before it serves requests. The history
  table is `network_schema_history` in the connector's schema. The migration that 1.8.0 adds only
  creates an index, so an upgrade from 1.7.x needs no manual step. Migrations run out of order (`out-of-order`), so a migration added
  in a maintenance release still applies after a later one.
- Replicas that start together take turns: Flyway holds a database lock while it migrates.
- Back up the database before an upgrade; a migration cannot be undone by downgrading the image.
- A pod of a release before 1.8.0 holds each Discovery v2 run in its memory and refuses the
  checkpoints a newer pod hands out, so the two must not serve side by side. The operator manifest
  uses `Recreate`, which removes the old pods before new ones start. The chart tells every old pod
  to stop before a new one starts (`maxSurge: 0`, `maxUnavailable: 100%`); the two overlap only
  while the old pods shut down, out of the Service. Checkpointed runs pause during the gap and
  continue: Core retries their calls until a new pod answers.
- A Discovery v2 run that a 1.7.x pod holds in memory, and a v1 discovery running on an old pod,
  end with that pod. Let running discoveries finish before upgrading from 1.7.x.
- If your `values.yaml` pins `image.tag` or `image.digest`, remove it, or move it to the version
  the chart ships. A provider image before 1.8.0 keeps each Discovery v2 run in the memory of one
  pod, so with several replicas a call that reaches another pod fails its run. Upgrade with your
  saved `values.yaml` (`-f`), not `--reuse-values`, which carries the previous chart's image tag
  forward.
- From chart 1.8.0 `global.replicaCount` is empty by default, so `replicaCount` takes effect. A
  `values.yaml` saved from an earlier chart sets `global.replicaCount: 1`, which still overrides
  `replicaCount`; clear it there if the local value should win.
- From chart 1.8.0 the probes use `/v2/health/*`, which images before 1.7.0 do not serve; see
  [Health probes](configuration.md#health-probes).

## What a chart cannot do

- It does not register the connector in the platform; register it by hand, or use the operator.
- It does not create the database or the database user.
- It does not turn its proxy values into a proxy for the scans; see [Proxy](configuration.md#proxy).
