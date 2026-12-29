---
sidebar_position: 4
---

# Upgrading

The platform version is selected by **`spec.version`**, and the set of versions a given operator build can reconcile is carried in that build's bill of materials. An upgrade therefore has two layers:

1. **The operator binary.** Newer operator builds ship newer — and additional — platform version bundles. Moving to a platform version the running operator does not carry means upgrading the operator first.
2. **`spec.version`.** Moving it to a version the running operator supports rolls the platform's stateless tier onto that release's images and wiring.

This page covers both: which versions are supported, how one is resolved, the upgrade procedure, worked examples — including the messaging migration the operator runs on your behalf — and the guard that protects a managed database, broker, or Keycloak from a one-way major-version jump.

## Supported versions

This operator build ships the following tested bundles. Each bundle pins, for one platform release, every component's container image, that release's wiring profile (environment-variable names, the connection-string template, the Secret keys the operator reads), its managed-RabbitMQ messaging topology, and the engine versions it was **validated against**:

| Platform version | PostgreSQL | RabbitMQ | Keycloak |
| ---------------- | ---------- | -------- | -------- |
| **2.21.0** (default) | 18 | 4.3.1 | 26.8.4 |
| 2.20.0 | 18 | 4.3.1 | 26.6.3 |
| 2.19.0 | 18 | 4.3.1 | 26.6.3 |
| 2.18.0 | 18 | 4.3.1 | 26.6.3 |
| 2.17.0 | 16 | 4.2.0 | 26.4.0 |

:::note[The engine columns are the validated set, not an automatic default]
They record the PostgreSQL, RabbitMQ, and Keycloak versions each platform release was tested end to end against, and they are the reference the [major-version guard](#managed-infrastructure-major-version-upgrades) reasons over. They are **not** injected when you omit a managed block's `version` — in that case the operator sends no image at all and the upstream operator applies its own default, which is not necessarily the version in this table. Pin `database.managed.version` and `messaging.managed.version` deliberately, as described in [The Platform CR](./custom-resources/platform.md).
:::

`2.21.0` is the operator's **default** — the bundle selected when `spec.version` is empty at creation. It is not necessarily the newest bundle a build carries: the default moves only through a separate, deliberate change, once a release is fully supported.

You select a bundle with `spec.version`:

```yaml
apiVersion: otilm.com/v1alpha1
kind: Platform
metadata: { name: ilm, namespace: ilm }
spec:
  version: "2.21.0"     # a tested bundle; omitting it pins the operator's default at creation
  database:  { mode: managed }
  messaging: { mode: managed }
```

An operator build may also carry a **preview** bundle — a version whose platform artifacts are not published yet. Only one thing about that is visible to you: a preview version resolves **only** when `spec.version` names it explicitly, or through `develop` on a development build of the operator (below). It never appears in the supported-versions list the operator reports, and it is never the default. Everything else about it behaves exactly like a released version — the same resolution rules, the same downgrade refusal, and the same messaging migration if the move renames the managed topology.

A development platform can follow the operator's development line with **`spec.version: develop`**, which resolves to the newest bundle the running operator build carries — usually the next release's preview. Every operator build except a release accepts it, the `main` builds and local builds alike; a released operator reports it as `UnsupportedVersion`. A preview's component images are not published yet, so such a platform also overrides them with development builds, preferably by digest ([component image overrides](#component-image-overrides-still-apply)).

## How a version is resolved

The operator follows a **pin-on-create** policy, so upgrading the *operator* never silently upgrades a *running platform*:

- **`spec.version` set to a supported version** — that bundle is used. Setting it to a newer version is the explicit, and only, way to upgrade the platform.
- **`spec.version` set to `develop`** — the operator resolves it to the newest bundle it carries and records that version on `status.observedVersion`. A newer operator build that carries a newer bundle moves the platform to it as an ordinary upgrade, with the same downgrade refusal and messaging migration as any version move; a messaging migration already under way finishes first. Replacing `develop` with a version number pins the platform again; that version must not be older than `status.observedVersion`.
- **`spec.version` empty, first reconcile** — the operator resolves its **default** bundle, records it on `status.observedVersion`, and thereby **pins** it.
- **`spec.version` empty, thereafter** — the operator keeps using the pinned `status.observedVersion`, not whatever a newer operator build defaults to. A platform created today stays on today's version even after you upgrade the operator binary; it moves only when you set `spec.version` explicitly.
- **`spec.version` older than the running version** — the platform goes **`Degraded`** with reason **`DowngradeForbidden`** and applies nothing. A stateful platform that has already migrated its schema cannot be rolled back safely; set `spec.version` back to the running version or higher.
- **`spec.version` set to an unknown version** — the platform goes **`Degraded`** with reason **`UnsupportedVersion`** and an actionable message listing the versions this operator build supports. This is a deterministic configuration mistake, not a crash: the operator records the condition and stops, without busy-looping, until you edit the spec.

The version the operator actually reconciled against is reported on **`status.observedVersion`** and surfaced in the **`Version`** printer column:

```bash
kubectl get platform -n ilm
# NAME   PHASE     VERSION   READY   AGE
# ilm    Running   2.21.0    True    3m
```

`status.observedVersion` always reflects the *resolved* version — the concrete version string even when `spec.version` is empty. While a [messaging migration](#worked-example-2180-to-2190-the-messaging-migration) holds a platform back, it reports the version the platform is still **running**, not the one it is moving to.

The pin lives in **status, never in spec**. The operator does not write `spec.version` back, so pin-on-create never fights a GitOps actor that owns the manifest.

## The supported-range model

Because the bill of materials is a map keyed by version rather than a single compile-time constant, **one operator build supports a range of platform versions**. That gives you two useful properties:

- **Canary a version.** Run a newer — or older — platform version in one namespace while the rest of your fleet stays put. Each `Platform` is a per-namespace singleton pinned to its own `spec.version`.
- **Take an operator fix without moving the platform.** Upgrading the operator binary to pick up a controller bug fix does not force a platform version change: keep `spec.version` pinned and only the operator changes.

The supported set is deliberately **not** a fixed CRD enum. An enum would have to be regenerated every time a version is added, and would reject a value the running operator actually supports. Instead the value is validated **at runtime** against the bundles the running operator carries, and the unknown-version message enumerates them — so the supported list is always discoverable from a live cluster:

```bash
kubectl describe platform ilm -n ilm
# ...
# Phase:  Degraded
# Conditions:
#   Type      Status  Reason              Message
#   Degraded  True    UnsupportedVersion  platform version "9.9.9" is not supported by this
#                                         operator; supported versions: 2.17.0, 2.18.0, 2.19.0, 2.20.0,
#                                         2.21.0
```

A `Warning` event with reason `UnsupportedVersion` is recorded alongside the condition.

## Component image overrides still apply

`spec.version` selects the *defaults*. You can still override an individual component's image on top of the bundle — `spec.common.image` for a fleet-wide registry and repository, or a per-component `spec.<component>.image` (per field: `registry`, `repository`, `name`, `tag`, `digest`). A `digest` pins the image immutably and wins over `tag`. Overrides layer on top of the selected bundle; they do not change the resolved `status.observedVersion`.

## The basic upgrade

```yaml
spec:
  version: "2.18.0"     # was "2.17.0"
```

1. **Upgrade the operator** if the target platform version is newer than what the running operator carries. An unknown `spec.version` is `Degraded` with a message listing the supported set, so a live cluster will tell you.
2. **Set `spec.version`** to the target release and apply.
3. The operator re-resolves the version bundle and render-applies the new component images, wiring, and — for a managed broker — any topology changes. The stateless components roll like any Deployment update; a configuration change rolls Core through its `checksum/config` pod-template annotation.
4. **Watch it converge.** The phase returns to `Running` and `status.observedVersion` shows the new version.

```bash
kubectl apply -f platform.yaml
kubectl get platform -n ilm -w
# NAME   PHASE         VERSION   READY   AGE
# ilm    Progressing   2.18.0    False   …
# ilm    Running       2.18.0    True    …
```

The stateless tier is genuinely stateless — all platform state lives in PostgreSQL and the broker — so a stateless-only version bump (new application images, the same major infrastructure versions) is an ordinary rolling update.

One class of move is **not** an ordinary rolling update: a version change that renames the managed messaging topology runs a sequenced migration instead, during which the platform's external API and UI are deliberately taken offline. Check the [messaging-migration walkthrough](#worked-example-2180-to-2190-the-messaging-migration) before moving between two versions whose managed virtual host differs — today, from 2.18.0 to 2.19.0 or later.

:::warning[Upgrades are forward-only]
Setting `spec.version` to a version older than the running `status.observedVersion` makes the platform `Degraded` with reason `DowngradeForbidden`, and **applies nothing** — the running version keeps serving. A stateful platform that has migrated its schema cannot be rolled back in place; recovering an older version means restoring from a backup. Verify a restorable backup exists before you move a platform version.
:::

## Azure Service Bus wiring

An operator update leaves a RabbitMQ platform unchanged. For a platform with `messaging.brokerType: servicebus` on version 2.18.0 or later, the operator now sets `BROKER_TYPE` and `BROKER_URL` on Core and the scheduler, which earlier started in RabbitMQ mode unless you set both in their `env`. Values you set in a component's `env`, or through a keyed `secretRefs` or `configMapRefs` entry, keep precedence, so a platform that worked around the gap there renders as before. One set fleet-wide in `spec.additionalEnv`, or through a whole-Secret or whole-ConfigMap source, does not: move it to the components' `env`. You can remove your own values unless your `BROKER_URL` carries options of your own, such as the failover form Entra ID needs before platform 2.21.0. See [Azure Service Bus](./custom-resources/platform.md#azure-service-bus).

`messaging.port` no longer has a CRD default: a new Platform without a port gets `5671` for Service Bus and `5672` for RabbitMQ. A Platform created earlier without a port stores the old default, `5672`, and keeps it through `kubectl apply` and patches. A full replace from a manifest without `messaging.port` (`kubectl replace`, a client `Update`) drops it, and a Service Bus Platform then moves to `5671`, which rolls Core and the scheduler. Set `messaging.port: 5671` in a Service Bus Platform's manifest.

## Upgrading managed Keycloak

The prerequisite installer deploys Keycloak Operator **26.8.4**. When `keycloak.managed.version` is omitted, the upstream operator selects its matching **26.8.4** server image. Upgrading that prerequisite therefore also upgrades Keycloak instances that use its default image. An explicit `keycloak.managed.version` remains unchanged; the historical engine versions in the bundle table above are unchanged too.

Back up the Keycloak database and review the [Keycloak upgrade guide](https://www.keycloak.org/docs/latest/upgrading/index.html) before upgrading a running installation. Keep the Keycloak server and upstream operator versions aligned, following the [upstream operator upgrade procedure](https://www.keycloak.org/operator/installation#_upgrading_an_operator).

From Keycloak 26.8.2, the Admin REST API accepts only access tokens with the `kc-admin-api` client scope. The upgrade adds the scope to every realm and assigns it to Keycloak's own admin clients, which the ILM operator uses. If you call the Admin REST API with a client or service account of your own, assign `kc-admin-api` to that client after the upgrade; otherwise its calls answer 401.

Apply the updated [upstream operator prerequisites](./installation.md#upstream-operator-prerequisites). The installer keeps the operator in `keycloak`, installs all four upstream CRDs and replaces its older custom cluster-wide grants with upstream RBAC. Do not delete the Keycloak CRDs during an upgrade: deleting them also deletes the existing Keycloak custom resources.

Operator versions up to 1.1.0 create the `ilm` client without the `basic` client scope, in the default realm and in a realm you import without an `ilm` client. Its access tokens then carry no `sub` claim, and `Core` rejects Bearer API calls with 401. Browser sign-in still works. An operator update does not repair the client, because the realm import is create-only. Check it once in the Keycloak admin console: in the platform realm (`keycloak.realm`, `ilm` by default), open **Clients → ilm → Client scopes**, make `basic` a **Default** scope if it is not one already, and request a new token.

## Worked example: 2.17.0 to 2.18.0

A single operator build carries **both** bundles, so this move is a `spec.version` change only — no operator upgrade required. Starting from [`config/samples/platform_2170.yaml`](https://github.com/OmniTrustILM/operator/blob/main/config/samples/platform_2170.yaml):

```yaml
spec:
  version: "2.18.0"     # was "2.17.0"
  # optional — adopt the 2.18.0 provisioning service (see "What you must decide" below):
  provisioning:
    mode: deploy
    deploy: { bootstrapSecretRef: ilm-provisioning-bootstrap }
```

```bash
# only if adopting provisioning — create its bootstrap Secret first, by reference, never inlined:
kubectl create secret generic ilm-provisioning-bootstrap -n ilm \
  --from-literal=securityApiKey='<api-key>' \
  --from-literal=tokenSigningKey='<a-32-character-or-longer-signing-key>'

kubectl apply -f platform.yaml
kubectl get platform ilm -n ilm -w   # observedVersion 2.17.0 to 2.18.0, READY True
```

### What the operator does for you

| Change | How it is handled |
|---|---|
| **Broker environment rename** — `RABBITMQ_*` becomes `BROKER_*`, plus a new `BROKER_VIRTUAL_HOST` | The 2.18.0 wiring is applied on re-render; Core's Deployment gets the new environment and rolls. No user action. |
| **Application images** — `core` 2.17.0 to 2.18.0, `scheduler` 1.0.5 to 1.1.0, `frontend-administrator` 2.17.0 to 2.18.0 | Rolled out by the Deployment update. Every other component tag is identical between the two releases. |
| **Managed RabbitMQ topology** — a single user becomes five (`administrator`, `provisioner`, `proxy`, `core`, `monitor`), plus the `czertainly-proxy` exchange and the `time-quality.*` queues and bindings | The Messaging Topology Operator reconciles **additively**: the four new users, the proxy exchange, and the time-quality objects are created; Core keeps using the `core` user. |
| **Database schema** | Core 2.18.0 self-migrates on boot (Flyway). The operator orders the rollout and gates readiness; it never runs SQL itself. |

The virtual host does not change between these two bundles, so this is an ordinary additive apply — no [messaging migration](#worked-example-2180-to-2190-the-messaging-migration) is involved.

### What you must decide

- **Provisioning, new in 2.18.0.** To use the bundled provisioning service, set `spec.provisioning.mode: deploy` and supply its `bootstrapSecretRef`. On 2.17.0 a `provisioning` block is ignored, because the component did not exist; after the upgrade it renders.
- **Managed engine versions do not move with the platform version.** 2.17.0 was validated against PostgreSQL 16, RabbitMQ 4.2.0, and Keycloak 26.4.0; 2.18.0 against 18, 4.3.1, and 26.6.3. If your managed blocks pin `version` explicitly, those pins are unchanged by a platform-version move — advancing them is a separate, deliberate edit, and a **major** advance of a running cluster is [guarded](#managed-infrastructure-major-version-upgrades). Move the platform version first, confirm it is `Running`, then advance an engine.
- **Back up PostgreSQL first.** The Core schema migration is one-way. Verify a restorable backup before applying.

### Implications and limitations

- **The upgrade is one-way; downgrades are refused.** Once `status.observedVersion` is `2.18.0`, setting `spec.version` back to `2.17.0` — or any older version — makes the platform `Degraded` with reason `DowngradeForbidden` and applies nothing; the running 2.18.0 keeps serving. Recover from a backup if you must return to 2.17.0.
- **Brief unavailability during the rollout.** Core and the frontend roll like any Deployment update; with `replicas: 1` there is a short gap. Use the high-availability profile — Core and the gateway at two or more replicas, plus PodDisruptionBudgets — for a zero-downtime rollout.
- **The one-user to five-user topology change is additive, not destructive.** The 2.17.0 `core` user and its queues are preserved; the new `provisioner`, `proxy`, and `monitor` users are created idle and are used only once you enable provisioning.
- **The rebrand is transparent at the operator boundary.** Both releases' images are republished under the same registry and repository, so image names do not change for you. Some application-internal names persist and are cosmetic: log lines are still emitted under the `com.czertainly` package, and a database created by an older release keeps whatever name it was created with — commonly `czertainlydb`, the chart's default before the rebrand. Finding either one after an upgrade is expected, not a misconfiguration or a half-finished migration, and nothing needs renaming.

## Worked example: 2.18.0 to 2.19.0 (the messaging migration)

Unlike the previous move, this one **renames** the managed messaging topology: the virtual host goes from `czertainly` to `/`, and the two exchanges from `czertainly` and `czertainly-proxy` to `ilm` and `ilm-proxy`. A plain apply cannot converge that: the source and target objects are disjoint, and traffic has to move from one to the other without loss. So on a **managed** broker the operator runs its messaging-migration engine automatically the moment `spec.version` crosses this boundary. There is no separate flag to opt in with:

```yaml
spec:
  version: "2.19.0"     # was "2.18.0"
```

```bash
kubectl apply -f platform.yaml
kubectl get platform ilm -n ilm -w
```

:::warning[Plan a maintenance window — external traffic is down for the whole migration]
The fence scales the **API gateway** to zero, and the gateway is the edge's only backend. It is deliberately **not** among the workloads released early in the cutover — it is the last thing to come back, at the final cutover stage — so **the platform's external API and administration UI are unavailable from the moment Fencing starts until the cutover completes**. Size the window accordingly: `spec.messaging.managed.drainTimeout` (default `15m`) bounds Fencing, Draining, and CleaningUp **each separately**, and the cutover's own staged rollout takes however long Core and its dependencies need to roll.

**The status columns will not warn you.** Readiness measures Core and the auth provider only, and the fence touches neither, so `READY` stays `True` and the phase stays `Running` throughout an outage that is entirely real. Watch the `MessagingMigration` condition and `status.upgrade.phase`, not the `READY` column.

Scaling the API gateway back up by hand does not help: the fence re-asserts its zero behind **every** apply, under its own field manager, for as long as the workload is on the fence's list — so the next reconcile undoes it within seconds. The supported ways out are the abort and the forced cutover described below.
:::

`status.observedVersion` stays `2.18.0` throughout Fencing and Draining — the platform keeps rendering and reconciling its source version while the migration waits — and moves to `2.19.0` only once CuttingOver starts.

Beyond the messaging topology, this bundle also moves `core` and `frontend-administrator` to 2.19.0, `auth` from 1.6.3 to 1.7.0, and `scheduler` from 1.1.0 to 1.1.1; adds the time-quality-monitor image to the bundle; and renames the platform log-level variable from `LOGGING_LEVEL_COM_CZERTAINLY` to `LOGGING_LEVEL_COM_OTILM` while adding `MESSAGING_TIME_QUALITY_ENABLED` and `PLATFORM_INSTANCE_ID`. Every other component tag is identical between the two releases, so those are the pods you should expect to roll at the cutover.

:::warning[A 2.17.0 platform cannot jump straight to 2.19.0 or later]
The engine migrates from the 2.18.0 messaging layout onwards. A move whose source is the single-user pre-2.18.0 topology is refused with reason **`SteppingStoneRequired`** and a message naming the remedy: upgrade to 2.18.0 first, let it settle, then move to the target version.
:::

:::note[A 2.18.0 platform can move straight to 2.20.0]
The migration lands on whichever bundle `spec.version` names, so 2.18.0 to 2.20.0 is one migration, not two, and the cutover creates the 2.20.0 topology, `provider.discovery-work` queue included. On an external broker, create the 2.20.0 topology yourself: the renamed exchanges plus the queue and permission in [Worked example: 2.19.0 to 2.20.0](#worked-example-2190-to-2200). Then acknowledge with `migrationAcknowledgedForVersion: "2.20.0"`.
:::

### The four phases

The engine walks the same four phases, in order, for every managed-broker version move that renames the topology. Progress is recorded on **`status.upgrade.phase`**, mirrored on the **`MessagingMigration`** condition — whose reason is the phase name while it is progressing — and announced through **`MessagingMigrationPhase`** events.

1. **Fencing.** The platform's message **producers** are scaled to zero: the API gateway, the scheduler, and the bundled provisioning service when `provisioning.mode: deploy`. Each one's replica count is recorded first, so it can be restored exactly, and a producer that does not exist yet is recorded too — it is fenced the instant it appears. Core deliberately keeps running: it is the **consumer** that drains the queues. The phase advances only once every fenced producer's pods are actually **gone**, read from each workload's observed replica count rather than from the zero the fence wrote.
2. **Draining.** The engine polls the source virtual host until every drainable queue reports empty across **three consecutive polls**, spaced at least fifteen seconds apart. Both message depths count — a message delivered but not acknowledged is still in flight. Latest-only retention queues are exempt, because they are designed never to empty, and the per-proxy queues remote proxies create at enrollment are discovered from the source proxy exchange's bindings and required to be empty too. Any failure to reach the broker resets the count to zero rather than being read as "drained".
3. **CuttingOver.** The move onto the target topology, in four measured stages: declare the target topology and wait for every object to report ready; release the fenced workloads Core's init containers wait on — the **scheduler and the bundled provisioning service, but not the API gateway** — and let them roll out; roll Core onto the target bundle and wait for it to be ready **on that rollout**; and only then, at the fourth stage, reopen the gateway and hand over to the cleanup. The order is not cosmetic — Core's init containers block on services the fence holds at zero, so rolling Core early would deadlock it, and the gateway comes last because it is the door external traffic enters through. A workload is released only once its live pod template is already the target's, so a released producer can never restart on the source topology.
4. **CleaningUp.** The topology the platform moved away from is reclaimed, one class at a time in dependency order — bindings, then queues, then exchanges, then permissions, then the virtual host — and only behind a final barrier: no client connection open on the source virtual host, and a freshly taken snapshot showing nothing outstanding. External traffic is already flowing again by this point, since the gateway reopened at the end of the cutover. The migration then completes with reason `MigrationCompleted`, and `status.upgrade` is cleared.

```bash
kubectl describe platform ilm -n ilm
# Conditions:
#   Type                 Status  Reason     Message
#   MessagingMigration   True    Draining   messaging migration from platform version 2.18.0
#       to 2.19.0 is in phase Draining (2 of 3 consecutive clean drain polls)

kubectl get events -n ilm --field-selector involvedObject.name=ilm | grep MessagingMigration
kubectl get platform ilm -n ilm -w
# observedVersion moves 2.18.0 -> 2.19.0 when CuttingOver starts; the phase returns to Running
# once Core's rollout onto the target wiring completes.
```

:::info[Re-enroll remote proxies after the cutover]
Per-proxy queues are created at enrollment time and belong to the topology a proxy enrolled against — the operator does not recreate them on the target. If remote proxies are still attached to the previous topology when the cleanup runs, it cannot reclaim it, and once the phase has spent its budget — the same `drainTimeout`, measured from the CleaningUp phase's own start — it stops waiting silently and reports **`CleanupBlocked`**. The platform is **fully functional on the new topology throughout that state**, external traffic included; only the reclaim of the old topology is held, and the engine keeps re-checking on its own cadence, so the state clears itself once you act. Re-enroll the remote proxies so they reconnect through the new topology, re-point the time-quality monitor if you run one (it is an external component the operator neither manages nor migrates), or set `spec.messaging.managed.forceCutoverForVersion` to the target version to reclaim the previous topology now and discard whatever it still holds.
:::

### Aborting or forcing it through

- **Reverting `spec.version` aborts the migration — reversibly, but only while it is still Fencing or Draining.** The fence is lifted, the recorded migration is cleared with reason `MigrationAborted`, and the platform keeps running its source version exactly as it was. Once CuttingOver has started the move is forward-only: a revert is refused with reason **`MigrationForwardOnly`**, and the way out is letting it finish.
- **Requesting some third version mid-migration is refused** with reason **`MigrationInProgress`**. Only the two versions the migration is moving between are accepted — the target to let it finish, or the source to abort it while that is still possible.
- **A reversible phase that has not completed within `spec.messaging.managed.drainTimeout`** (default `15m`) blocks the migration rather than waiting forever. The timeout bounds **each** of the migration's three waiting phases separately — Fencing waiting for the producers to wind down, Draining waiting for the source virtual host to empty, and CleaningUp waiting for it to fall idle — and each phase gets the full window, measured from its own start. When a *reversible* phase expires the fence is lifted so the source version keeps serving at full strength, the condition goes `False` with reason **`DrainTimeout`**, and the migration record is deliberately kept so it cannot silently restart and re-fence the same producers on the next reconcile.

  That leaves exactly **two** ways out, and both are yours to choose. Nothing the operator does on its own resumes an expired drain, and an unrelated spec edit only re-enqueues the platform into the same blocked state. Either **abort** — revert `spec.version`, exactly as above, since the phase is still reversible — or **discard the remainder** with the explicit, destructive escape hatch, which re-asserts the fence and cuts over anyway:

  ```yaml
  spec:
    messaging:
      managed:
        forceCutoverForVersion: "2.19.0"   # cut over anyway, discarding whatever has not drained
  ```

  The value must name the target version, and it authorizes **this attempt only**. A `forceCutoverForVersion` the spec already carried when the migration started is recorded as carried over and does nothing until you clear the field and set it again — so a value left behind by an earlier attempt can never silently authorize the most destructive step the engine has.

### Preconditions the engine enforces

The operator refuses to even **start** this migration — with an actionable reason, before anything is fenced — when:

- **`spec.core.timeQualityMonitor` is enabled** (reason `MigrationTimeQualityMonitorEnabled`). The sidecar rides Core's pod, which the fence never stops, so an enabled monitor is an unfenced producer the drain could never account for. Disable it for the migration window; it can be re-enabled once the move completes.
- **A component `workloadType` switch is already under way, or requested in the same edit** (reason `WorkloadKindSwitchPending`). The fence would record a kind the cluster has not settled on. **"Let it finish" is not a working remedy here**, because this refusal short-circuits the very pass that would complete the switch: **revert `spec.version` to the version the platform is running** until the switch settles, then request the target again.
- **`spec.messaging.virtualHost` pins a virtual host the live topology is not on** (reason `MigrationVirtualHostPinned`). A pin introduced in the *same* update as the version move makes the two bundles resolve to the same virtual host, which would hide the rename and strand the topology the platform is really publishing to. The operator confirms against the live topology rather than trusting the spec. Pin a virtual host *before* a version move, never in the same edit as one.
- **The running version is not recorded, but the platform is demonstrably live** (reason `MigrationRunningVersionUnrecorded`), or **the recorded running version is one this operator build does not carry** (reason `MigrationSourceVersionUnknown`). In both cases the engine cannot tell whether the move renames the topology, and it refuses rather than rendering the target on that ignorance.
- **The migration converts queues in place, but the cluster's `Platform` CRD is older than the operator** (reason `MigrationCRDOutdated`). The CRD drops `status.upgrade.queueConversion`, and without it the cutover would finish without converting a queue. Update the CRD to the operator's version; the operator retries every two minutes. A GitOps tool that caches the operator chart by version (such as a re-published development chart) can hold an old CRD back.
- **The source topology predates the layout the engine migrates from** (reason `SteppingStoneRequired`) — the 2.17.0 case above.

Once a migration **is** recorded, changing a migration-relevant spec input mid-flight is refused too, with reason **`MigrationInputsChanged`**: `spec.messaging.mode`, `spec.messaging.brokerType`, `spec.messaging.virtualHost`, `spec.provisioning.mode`, `spec.core.timeQualityMonitor.enabled`, or the messaging credentials wiring. Restore the value the migration started with, or revert `spec.version` while the migration is still reversible. Changing a fenced component's `workloadType` mid-flight is likewise refused, with reason `MigrationWorkloadKindChanged`.

One edit that both reverts `spec.version` **and** changes a component's `workloadType` is handled as a pair rather than refused outright: the **abort always runs** — the fence is lifted and the record discarded — and only the `workloadType` switch is held back for that pass, reported as **`WorkloadKindSwitchAfterAbort`**. A switch issued in the same pass would race the fence restore it has only just triggered, so the next reconcile orchestrates it stop-before-start with no migration recorded. Nothing further is required of you unless you no longer want the switch, in which case revert that component's `workloadType`.

**These refusals put the platform in the `Degraded` phase**, with a `Warning` event carrying the same actionable message. That is deliberate: each one comes from a spec the operator cannot act on, and it is terminal until you edit the spec. It is equally deliberate that `DrainTimeout` and `CleanupBlocked` are **not** `Degraded` — in both of those the platform is running normally, on the source version and on the target version respectively, and only the migration's own progress is held.

### What this engine does not cover

- **An external broker.** The operator does not own it and cannot migrate it, so the same version bump is refused with reason **`ExternalMessagingMigrationRequired`** until you migrate your own broker's topology by hand and attest to it. The refusal names the whole sequence: on your broker, create the target version's exchanges, queues, and bindings; move or drain whatever the current ones still hold; re-enroll remote proxies; then set the acknowledgement, which is scoped to that one target version:

  ```yaml
  spec:
    messaging:
      migrationAcknowledgedForVersion: "2.19.0"
  ```

  For an external broker the trigger is an **exchange rename** — the target bundle no longer serving an exchange the running version publishes to — not a virtual-host change, since an external platform's virtual host is your own spec value under both bundles. A purely additive change needs no acknowledgement.

- **A platform that already pins `spec.messaging.virtualHost` to a virtual host both bundles resolve to.** With no rename there is nothing to migrate, and the version bump applies as an ordinary additive update. The pin must **predate** the move; one introduced in the same update is refused, as described above.

## Worked example: 2.19.0 to 2.20.0

This move keeps the virtual host and the exchanges, so it is an ordinary additive apply, not a [messaging migration](#worked-example-2180-to-2190-the-messaging-migration):

```yaml
spec:
  version: "2.20.0"     # was "2.19.0"
```

```bash
kubectl apply -f platform.yaml
kubectl get platform ilm -n ilm -w   # observedVersion 2.19.0 to 2.20.0, READY True
```

### What the operator does for you

| Change | How it is handled |
|---|---|
| **Application images** — `core` and `frontend-administrator` 2.19.0 to 2.20.0, `scheduler` 1.1.1 to 1.2.0, `auth` 1.7.0 to 1.8.0, `time-quality-monitor` 1.0.0 to 1.0.1 | Rolled out by the Deployment update. Every other component tag is identical between the two releases. |
| **Managed RabbitMQ topology** — the new `provider.discovery-work` queue, its binding from the `ilm` exchange, and the `core` user's read permission on it | The Messaging Topology Operator reconciles **additively**: the queue and binding are created and the permission is widened. Nothing is renamed or removed. |
| **Core's startup budget** — the startup probe's `failureThreshold` goes from 45 to 180, about 30 minutes | A 2.20.0 schema migration rewrites and indexes a large table, which can outlast the old budget on a large installation. A pod killed mid-migration rolls the migration back and starts over. |
| **Database schema** | Core 2.20.0 self-migrates on boot (Flyway). The operator orders the rollout and gates readiness; it never runs SQL itself. |
| **Core's log format** — new `spec.common.logging.format` (`text`, `ecs` or `logstash`) | Rendered as `PLATFORM_LOG_FORMAT` only when set; unset, Core keeps its default text log. |

### What you must decide

- **An external broker needs the new queue first.** Before you move `spec.version`, set up a durable `provider.discovery-work` queue that receives what Core publishes to the `ilm` exchange with the routing key `provider.discovery-work`, and let Core's broker user read from it. The operator does not refuse this move on an external broker, because nothing is renamed, but Core cannot consume discovery work without it. With `brokerType: servicebus`, that is a durable subscription `provider.discovery-work` on the `ilm` topic, filtered on `sys.Label = 'provider.discovery-work'`: Core sends the routing key as the message label. With `brokerType: rabbitmq`, it is a queue on `spec.messaging.virtualHost` bound to the `ilm` exchange, for example on `/` with [rabbitmqadmin v2](https://github.com/rabbitmq/rabbitmqadmin-ng):

  ```bash
  rabbitmqadmin --vhost / queues declare --name provider.discovery-work --type classic --durable true
  rabbitmqadmin --vhost / exchanges bind --source ilm --destination-type queue \
    --destination provider.discovery-work --routing-key provider.discovery-work
  rabbitmqctl set_permissions -p / <core-username> '' '^ilm(-proxy)?$' \
    '^core(\..+|-.+)?$|^provider\.(status-poll|discovery-work)$|^time-quality\.(config-request|results)$'
  ```

  `rabbitmqctl set_permissions` replaces all of the user's permissions on the virtual host. These are the patterns the operator grants Core on a managed broker; adjust them if your exchange names differ.
- **A `Proxy` follows the operator, not `spec.version`.** Its image comes from the operator's default bundle, so the operator build whose default is 2.20.0 rolls every `Proxy` from proxy 1.0.0 to 1.0.1, whatever version its platform runs. To hold one back, pin `spec.image.tag` on that `Proxy` before you upgrade the operator.
- **A larger database may need a larger startup budget.** If the migration can outlast about 30 minutes on your data, set `spec.core.probes.startup` explicitly; the CR's probe wins over the bundle's budget.
- **A version-less `Platform` lands on 2.20.0 when it is created again.** The pin lives in `status`, so a `Platform` without `spec.version` that is deleted and re-applied, or restored without its status, starts on the new default and migrates a retained database to 2.20.0. Set `spec.version` before you upgrade the operator.
- **Back up PostgreSQL first.** The Core schema migration is one-way. Verify a restorable backup before applying.

## Worked example: 2.20.0 to 2.21.0 (quorum queues)

From 2.21.0 every ILM queue is a **quorum queue**, replicated across the broker's nodes, whether the broker runs one node or three. Each of the 12 queues the operator declares carries `x-delivery-limit: -1`, so a message is redelivered for as long as it takes, as classic queues did. The queues created at runtime (remote proxies' and Core's per-pod queues) keep their own arguments and RabbitMQ's default delivery limit of 20. The virtual host's default queue type is quorum. The managed `RabbitmqCluster` also turns on continuous membership reconciliation with a fixed target of three members, so growing the broker from one node to three only changes `replicas`, and caps the quorum write-ahead log at 32 MiB so a small broker volume does not fill with it.

The virtual host, the exchanges and every queue name stay the same. The Messaging Topology Operator cannot change an existing queue's type, so on a **managed** broker the operator converts the queues in place, inside the [messaging-migration engine](#the-four-phases), and keeps remote proxies enrolled:

```yaml
spec:
  version: "2.21.0"     # was "2.20.0"
```

A development platform on `spec.version: develop` whose live queues are still classic converts the same way when it meets an operator build carrying quorum queues, whether or not its version changes.

:::warning[Plan a maintenance window]
As in the [2.18.0 to 2.19.0 migration](#worked-example-2180-to-2190-the-messaging-migration), the API gateway, the scheduler and the bundled provisioning service are fenced, and external traffic is down until the cutover reopens the gateway. After the drain the conversion also stops **Core**, then brings it back at the cutover's Core stage. The broker restarts once when its configuration gains the membership settings.
:::

### What the conversion does

Fencing and Draining run as for any migration. CuttingOver then converts before it declares the target topology, and records its progress in `status.upgrade.queueConversion`:

1. **Stop Core** and wait until its pods are gone.
2. **Capture the runtime bindings.** The provisioning service binds each remote proxy at enrollment: `ilm-proxy` to `core` with `proxymessage.<proxyCode>`, and `ilm-proxy` to the proxy's own queue with `coremessage.<proxyCode>`. These bindings are not in the bundle, so they are recorded (exchange, queue and routing key) before anything is deleted.
3. **Hold.** Each queue to convert gets a temporary classic hold queue (`ilm-operator.hold.<queue>`), bound with the same bindings, so a proxy that publishes while the queue is gone loses nothing.
4. **Delete.** Each classic queue is then unbound, so anything published for it goes to its hold queue only. A queue a connected remote proxy consumes is left to the proxy to drain. The messages of a queue no one consumes, including the latest-only time-quality values, move into its hold queue over AMQP; each one is acknowledged only after the broker confirms its copy. The queue is deleted once it holds no ready and no unacknowledged message. Its Queue object is set to `deletionPolicy: retain` before it is deleted, so its finalizer never touches the broker. This covers the 12 topology queues, every remote proxy's queue and Core's per-pod queues. A queue that is already quorum is never deleted, so an operator restart mid-conversion is safe.
5. **Declare and restore.** The quorum queues, their bindings and the virtual host default are declared. Then the proxies' and Core's per-pod queues are declared quorum with their own arguments, the captured bindings re-created and both verified on the broker. Each hold queue is then unbound, its messages move back to their queue, and it is deleted.

The cutover then continues as usual: the scheduler and provisioning come back, Core rolls, and the gateway reopens last. Moving a message through the hold is at least once: an operator restart in the middle can deliver one message twice. Remote proxies stay enrolled, but each proxy's consumer is cancelled once when its queue is re-declared, and the proxy reconnects to the new queue. A proxy that never settles a delivery keeps its queue, and the conversion, waiting; the wait shows in the condition message.

### What else changes

| Change | How it is handled |
|---|---|
| **Application images** — `core` and `frontend-administrator` 2.20.0 to 2.21.0, `scheduler` 1.2.0 to 1.3.0, `auth-opa-policies` 1.4.1 to 1.4.2, `time-quality-monitor` 1.0.1 to 1.0.3, `kong` 3.9.1 to 3.9.5, `opa` 1.10.0 to 1.23.3, `curl` 8.16.0 to 8.24.0, and the managed Keycloak's `keycloak-theme` 0.1.4 to 0.1.5 | Rolled out by the workload updates; on a managed broker, at the cutover. Every other component tag is identical between the two releases. The bundle adds `mcp-server` 1.0.0, which runs only when `mcp.enabled` turns the [MCP server](./custom-resources/platform.md#mcp-server) on. |
| **Database schema** | Core 2.21.0 self-migrates on boot. Several migrations build indexes that block writes while they run, on `certificate` and other large tables. Core's startup budget stays at about 30 minutes (`failureThreshold` 180), as in 2.20.0. |
| **Core's configuration** | Every variable Core 2.21.0 adds has a default, so the operator renders the same variables as for 2.20.0. |

### What you must decide

- **Disable `spec.core.timeQualityMonitor`** for the move, as for any messaging migration. You can enable it again afterwards.
- **Aborting.** Reverting `spec.version` to 2.20.0 aborts the conversion while it is still Fencing or Draining. A development platform converting at the same version has no earlier version to revert to: its way out of an expired drain is `spec.messaging.managed.forceCutoverForVersion: "2.21.0"`.
- **A conversion step that cannot complete yet waits; it does not degrade.** Examples are a broker that does not answer or a queue still being emptied. The step is retried and its cause appears in the `MessagingMigration` condition message (`converting the queues in place; waiting: …`).
- **Check the result** with `rabbitmqctl list_queues name type members` on a broker pod. Every ILM queue reports `quorum`, with one member per broker node up to three.
- **An external broker is not converted.** 2.21.0 runs on classic queues too, so the move is neither refused nor needs an acknowledgement. Converting them is optional and matters only on a clustered broker: see [External RabbitMQ: convert to quorum queues](#external-rabbitmq-convert-to-quorum-queues).
- **A `Proxy` follows the operator, not `spec.version`.** Its image comes from the operator's default bundle, so the operator build whose default is 2.21.0 rolls every `Proxy` from proxy 1.0.1 to 1.0.2, whatever version its platform runs. To hold one back, pin `spec.image.tag` on that `Proxy` before you upgrade the operator.
- **A larger database may need a larger startup budget.** If the index builds can outlast about 30 minutes on your data, set `spec.core.probes.startup` explicitly; the CR's probe wins over the bundle's budget.
- **A version-less `Platform` lands on 2.21.0 when it is created again.** The pin lives in `status`, so a `Platform` without `spec.version` that is deleted and re-applied, or restored without its status, starts on the new default and migrates a retained database to 2.21.0. Set `spec.version` before you upgrade the operator.
- **Back up PostgreSQL first.** The Core schema migration is one-way. Verify a restorable backup before applying.

## External RabbitMQ: convert to quorum queues

The operator does not change an external broker. To give an external RabbitMQ the same quorum topology as a managed one, convert it by hand in a maintenance window. The steps use [rabbitmqadmin v2](https://github.com/rabbitmq/rabbitmqadmin-ng) and `rabbitmqctl` on the platform's virtual host, shown as `/`. With `brokerType: servicebus` there is nothing to do.

1. **Stop the producers.** Stop the API gateway, the scheduler, the provisioning service and the time-quality monitor; if the monitor runs as Core's sidecar, disable `spec.core.timeQualityMonitor` first. Keep Core and the remote proxies running, so they drain the queues.
2. **Wait until the ILM queues are empty**, with no ready and no unacknowledged messages. The two latest-only queues, `time-quality.config` and `time-quality.config-request`, may keep one message; Core publishes its configuration again when it starts. Then stop Core.
3. **Save the runtime bindings and arguments.** These are the bindings from `ilm-proxy` to `core`, to each remote proxy's queue (named after its proxy code) and to Core's per-pod queues, and those queues' arguments:

   ```bash
   rabbitmqadmin --vhost / bindings list > bindings-before.txt
   rabbitmqadmin --vhost / queues list > queues-before.txt
   ```

4. **Re-declare each ILM queue as quorum.** These are the queues `core`, `core.actions`, `core.audit-logs`, `core.events`, `core.notifications`, `core.scheduler`, `core.validation`, `provider.status-poll`, `provider.discovery-work`, `time-quality.config`, `time-quality.config-request` and `time-quality.results`. Unbind each one, delete it only while it is empty, declare it quorum with no delivery limit, and bind it again with its routing key. For example:

   ```bash
   rabbitmqadmin --vhost / bindings delete --source ilm --destination-type queue \
     --destination core.events --routing-key event
   rabbitmqctl delete_queue --vhost / --if-empty core.events
   rabbitmqadmin --vhost / queues declare --name core.events --type quorum --durable true \
     --arguments '{"x-delivery-limit": -1}'
   rabbitmqadmin --vhost / exchanges bind --source ilm --destination-type queue \
     --destination core.events --routing-key event
   ```

   `time-quality.config` and `time-quality.config-request` also keep `"x-max-length": 1, "x-overflow": "drop-head"`. They may still hold their one retained message, which `--if-empty` refuses: empty them first with `rabbitmqctl purge_queue --vhost / <queue>`. Core publishes its configuration again when it starts.
   The routing keys from `ilm` are `audit-logs`, `notification`, `action`, `scheduler`, `validation` and `event` for the `core.*` queues. Every other queue uses its own name, and `core` has no binding from `ilm`.
5. **Re-declare the remote proxies' and Core's per-pod queues the same way**, with their own saved arguments (for example `x-expires` on a per-pod queue) and nothing else, so the provisioning service's later declarations stay equivalent. These queues keep RabbitMQ's default delivery limit of 20. A remote proxy's queue is deleted only once its proxy has drained it. Core's per-pod queues are the ones bound from `ilm-proxy` with `proxymessage.*.<pod>`. An untyped declaration onto a surviving classic queue fails once the default changes.
6. **Make quorum the virtual host's default queue type:**

   ```bash
   rabbitmqctl update_vhost_metadata / --default-queue-type quorum
   ```

7. **Restore the saved runtime bindings** with `rabbitmqadmin --vhost / exchanges bind`. Compare `rabbitmqadmin --vhost / bindings list` with the saved list.
8. **Start ILM**: the scheduler and the provisioning service first (Core's init containers wait for them), then Core, then the gateway. Check with `rabbitmqctl list_queues name type`.

A remote proxy that publishes while its destination is unbound loses that message. To prevent that, bind a temporary queue with the same bindings before step 4, and move what it collects back afterwards.

## Utils Service is removed in 2.22.0

From platform 2.22.0, the operator no longer deploys Utils Service. The `spec.utils` field stays and has no effect. Moving a platform to 2.22.0 removes the Deployment, the Service and the `/utils` route of Utils Service, also when `spec.utils.enabled` is `true`. See [Utils Service is removed](https://docs.otilm.com/docs/certificate-key/installation-guide/deployment/deployment-helm/upgrading#utils-service-is-removed) in the Helm upgrade notes for what changes, and for the functions that have no successor.

## Managed-infrastructure major-version upgrades

A **major** version bump of an already-running, operator-managed dependency is a different class of operation. It is one-way, data-affecting, and carries upstream prerequisites:

- **PostgreSQL** (CloudNativePG) — a major bump runs a one-way data migration.
- **RabbitMQ** — 3.x to 4.x requires feature flags enabled and all queues migrated to quorum queues *first*.
- **Keycloak** — a major bump runs a realm and database migration.

So the operator does **not** blindly pass a major increase of a *running* managed cluster's version through to the upstream operator. It **guards** the change.

:::warning[Back up before a managed-infrastructure major upgrade]
The operator does not back anything up for you, and a major engine upgrade is not reversible in place. Review the upstream operator's own major-upgrade prerequisites, take a backup, and **verify it restores**, before you set `upgradeAcknowledged`. For a managed PostgreSQL cluster, configure CloudNativePG backups on the cluster itself.
:::

### What the guard does

When you bump a managed block's `version` — `database.managed.version`, `messaging.managed.version`, or `keycloak.managed.version` — across a **major** boundary on a cluster that is **already running**, and you have not acknowledged the upgrade, the operator:

1. **Holds the cluster at its current version.** It re-pins the currently-running engine image onto the rendered upstream resource, so the apply does not bump the engine. The rest of the platform keeps converging on the healthy running version.
2. **Sets an `<Infra>UpgradeBlocked` condition** — one per managed dependency: **`DatabaseUpgradeBlocked`**, **`MessagingUpgradeBlocked`**, or **`KeycloakUpgradeBlocked`** — to `True` with reason **`MajorUpgradeNeedsAck`**.
3. **Records a `Warning` event** with an actionable message naming the version move, the field to set, and the upstream operator whose prerequisites to review.
4. **Requeues**, so the change applies as soon as you acknowledge it.

The condition is **adjunct**, exactly like `DatabaseReady`, `MessagingReady`, and `KeycloakReady`. It never flips the whole platform to `Degraded`; `Available` and the phase are unaffected while the cluster stays on its current version.

```bash
kubectl describe platform ilm -n ilm
# Conditions:
#   Type                     Status  Reason                Message
#   DatabaseUpgradeBlocked   True    MajorUpgradeNeedsAck  major upgrade 16→17 requires
#       spec.database.managed.upgradeAcknowledged=true; review CloudNativePG upgrade
#       prerequisites before acknowledging
```

### What is not guarded

- **First creation.** A brand-new managed cluster has no running version, so the requested version applies freely — there is nothing to migrate.
- **Patch and minor changes.** A same-major change — 16.3 to 16.4, or 4.0 to 4.1 — applies freely, as does a same or lower major.
- **A version the operator never pinned.** The guard reads the running version off the engine image the operator itself last applied to the upstream resource. If the managed block left `version` empty, the operator sent no image, the upstream operator's own default is running, and that version is unknown to the operator — so it is not treated as a detectable major jump.

Only a strictly greater **major** of a *readable* running version is gated. That is the practical reason to pin `database.managed.version` and `messaging.managed.version` from the start: an unpinned engine is one the guard cannot protect.

### Acknowledging the upgrade

1. **Review the upstream operator's major-upgrade prerequisites** for the dependency you are bumping — the CloudNativePG PostgreSQL major-upgrade notes, the RabbitMQ 3.x to 4.x feature-flag and quorum-queue migration, or the Keycloak major-upgrade migration. The `Warning` event names the upstream operator to check.
2. **Take a backup** and verify it restores. The operator does not do this for you.
3. **Set the acknowledgement** on that managed block and re-apply:

   ```yaml
   spec:
     database:
       managed:
         version: "17"               # the new major
         upgradeAcknowledged: true   # opt in to the major upgrade of the RUNNING cluster
   ```

4. The operator passes the new major through to the upstream operator, which performs the upgrade, and clears the `<Infra>UpgradeBlocked` condition.
5. **Reset `upgradeAcknowledged` to `false`** once the upgrade completes, so a *future* accidental major bump is guarded again. The flag is an explicit one-time opt-in, not a permanent setting.

### Per-dependency acknowledgement fields

| Managed dependency | Version field | Acknowledgement field | Condition |
|---|---|---|---|
| PostgreSQL (CloudNativePG) | `spec.database.managed.version` | `spec.database.managed.upgradeAcknowledged` | `DatabaseUpgradeBlocked` |
| RabbitMQ | `spec.messaging.managed.version` | `spec.messaging.managed.upgradeAcknowledged` | `MessagingUpgradeBlocked` |
| Keycloak | `spec.keycloak.managed.version` | `spec.keycloak.managed.upgradeAcknowledged` | `KeycloakUpgradeBlocked` |

## GitOps recommendation

For reproducible deployments, **pin the operator image tag** — do not track a floating `latest` — **and** set `spec.version` explicitly. Both halves of the contract, the operator binary and the platform release it reconciles, are then version-controlled, and an upgrade is an explicit, reviewable change to one of those two values.

Pin the managed engine versions for the same reason: `database.managed.version` and `messaging.managed.version` make the running engine a recorded choice rather than an upstream default, and they are what lets the major-version guard protect you.

Nothing the operator does writes back to `spec`. The pin-on-create policy records the resolved version on `status.observedVersion`, and the in-memory version resolution the reconciler performs is never persisted — so a reconciler pass never produces a diff against the manifest in your repository.

## Deletion and downgrades

- **Platform-version downgrades are refused.** Setting `spec.version` to a version older than the running `status.observedVersion` makes the platform `Degraded` with reason `DowngradeForbidden` and applies nothing. A stateful platform that has migrated its schema cannot be rolled back in place; recover from a backup to return to an older version.
- **Managed-engine major downgrades are not performed by the guard.** It gates only a strictly greater major; a downgrade is its own data operation and is out of scope.
- **Deletion safety is independent of upgrades.** `spec.deletionPolicy`, which defaults to `Retain`, governs what happens to managed infrastructure when the `Platform` is deleted — see [Remove the platform](./custom-resources/platform.md#remove-the-platform). Retained managed clusters keep their data.

## Notes

- **Nothing sensitive reaches an upgrade condition, event, or log.** Every message on this page carries version strings, phase and stage names, workload names, and spec field paths only — never a secret value, a virtual host, a hostname, or any other connection coordinate.
- **Connectors version independently of the platform**, through each connector's own `spec.image`.
- **A messaging migration is a managed-broker mechanism.** On an external broker the operator provisions no topology, so the only thing it can offer is the refusal and the target-scoped acknowledgement described above.

Related pages:

- [The Platform CR](./custom-resources/platform.md) — every `Platform` option, including the managed-block `version` and `upgradeAcknowledged` fields, `drainTimeout`, `forceCutoverForVersion`, and `migrationAcknowledgedForVersion`.
- [Installation](./installation.md) — installing the operator and its upstream prerequisites; a first `Platform` is applied in [Run your first platform](./custom-resources/platform.md#run-your-first-platform).
- [Troubleshooting](./troubleshooting.md) — the full phase and condition reference, and what each reason string means.
- [Migration from Helm](./migration-from-helm.md) — moving a platform already installed with the Helm chart onto the operator, which is a different operation from a version upgrade.
- [Deployment using the Kubernetes Operator](./overview.md) — the operator's other pages, including the `Connector` and `Proxy` custom resources.
