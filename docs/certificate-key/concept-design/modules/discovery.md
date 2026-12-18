---
sidebar_position: 5
---

# Discovery

One of the most important tasks in managing the PKI infrastructure is to know where certificates and keys are deployed and what their state is. `Discovery` finds them in various sources and brings them into the inventory.

`Discovery` works with the help of a `Connector` that implements the `Discovery Provider`. The `Core` implements the logic of the discovery and of processing its results; the `Connector` implements the search in a specific technology.

:::info
The `Connector` implementing the `Discovery Provider` has its own `Attributes` for the inputs related to the discovery process.
:::

## Discovery Provider v1 and v2

The platform runs discoveries against two generations of the `Discovery Provider`:

| | [v1](../../connectors/provider-interfaces/discovery-provider.md) | [v2](../../connectors/provider-interfaces/discovery-provider-v2.md) |
|---|---|---|
| Connector | Legacy connector with the `Discovery Provider` function group | Connector exposing the `discovery` interface at version `v2` |
| Configured by | `Kind` and its `Attributes` | The resources to discover, run `Attributes` and `Attributes` per resource |
| Discovers | Certificates | Certificates and keys, one or more per run |
| Results | Collected once the connector has finished | Collected while the discovery is in progress |
| Progress | — | Reported by the connector while the discovery is in progress |
| Stop, resume, cancel | — | Supported; stop and resume only where the connector supports them |

A discovery is bound to one generation when it is created and keeps it for its whole life. Discoveries of both generations are listed and opened the same way, and each one shows which interface it ran through.

A discovery runs through v2 when its `Connector` exposes a `discovery` interface, and through v1 otherwise. A `Connector` exposing more than one `discovery` interface needs the discovery to say which one it uses. The same connector service can serve both generations; it is then registered twice, once for each.

## Delivery modes

The delivery mode determines what happens if a v2 discovery pauses or its connector restarts. The connector chooses one of the modes offered by the platform when the discovery starts and each time it resumes. The discovery details in the API report which mode the run uses.

| | Checkpointed | Buffered |
|---|---|---|
| How the connector collects results | The platform saves the discovery’s position and sends it with each request. The connector works through one part at a time. | The connector scans between requests and stores results until the platform collects them. |
| Connector instances | Any compatible instance can continue from the saved position. | If the connector stores results only in memory, use one instance. |

- **Connector restarts.** A checkpointed discovery can continue when a compatible connector instance is available. If no instance can serve it, the platform retries until the limit in [Time limits](#time-limits). A buffered discovery fails if the connector loses the results it was holding in memory.
- **Stopping.** Once the platform records a checkpointed discovery as `Stopped`, it discards results that arrive for that attempt. On resume, work continues from the last position the platform saved.
- **Scanning slots.** By default, each Core instance allows up to eight checkpointed requests that scan at the same time. Other checkpointed discoveries stay `In Progress` while they wait for a slot. The platform retries if the connector is busy.

### Settings

Set these Core environment variables in the [Helm chart](../../installation-guide/deployment/deployment-helm/configurable-parameters.md) under `additionalEnv.variables` or in the [Platform resource](../../installation-guide/deployment/deployment-operator/custom-resources/platform.md) under `spec.core.env`.

| Setting | Default | Description |
|---------|---------|-------------|
| `DISCOVERY_DELIVERY_MODES` | `checkpointed,buffered` | The delivery modes the platform offers, in preference order. The connector chooses the mode. If you omit `checkpointed`, connectors that require it refuse new starts and resumes. An ongoing checkpointed run keeps its mode while it keeps running. Resuming a stopped run uses a new offer. |
| `DISCOVERY_SLICE_MAX_CONCURRENT_PER_NODE` | `8` | Maximum concurrent checkpointed scan requests per Core instance. Core refuses to start if the value is zero, negative, or at least the upper bound of `messaging.concurrency.provider-discovery-work`. The default listener range is `1-12`, so the largest scan limit is 11. |
| `DISCOVERY_SLICE_MAX_BUSY_WAIT` | `PT30M` | How long a checkpointed discovery can receive consecutive busy responses before further busy responses use its retry budget. Use a duration such as `PT30M` or `30m`. |
| `DISCOVERY_DRAIN_MAX_ITEMS`, `DISCOVERY_DRAIN_MAX_BYTES` | `500`, `5242880` | Limits the items and bytes the platform requests per results page. Core requires at least 100 items and 1 MiB when it offers checkpointed delivery. Keep both limits at or above these minimums while checkpointed runs are still active, even if you stop offering the mode. |

Before starting Core with an external broker, create the [required Core destinations](../../installation-guide/deployment/messaging/overview.md#required-core-destinations), including `provider.discovery-work`. For the connector contract, see [Delivery modes in Discovery Provider v2](../../connectors/provider-interfaces/discovery-provider-v2.md#delivery-modes).

## Discovery process

The following steps explain the process of `Discovery`:

1. `Client` selects the `Connector` that will perform the discovery
2. For a v2 `Connector`, `Client` selects the resources to discover, certificates, keys or both. For a v1 `Connector`, `Client` selects the `Kind`
3. `Client` gets the list of `Attributes` for the selection and provides their values
4. `Client` optionally chooses a [discovery window](#discovery-window), assigns triggers, and creates the `Discovery`, either to run now or as a scheduled job

For a v1 discovery, `Core` forwards the `Attributes` to the `Connector`, checks the `Connector` for the status of the discovery, and collects all certificates when it has finished.

For a v2 discovery, `Core` starts the discovery at the `Connector`, follows its progress, and collects what it finds while it runs.

Afterwards, the discovery is switched to the `Processing` state, in which `Core` imports what was found:

- **Certificates.** A newly discovered certificate is added to the certificate inventory, unless an ignore trigger matches it. A certificate already in the inventory gets the discovery's metadata.
- **Keys.** A key is added to the key inventory, or found there when it is already known. See [Discovered keys](#discovered-keys).

Where the `Connector` found each certificate and key, such as a host and port, is kept on it as metadata, with the discovery as its source. A v2 discovery keeps one item for each reference the `Connector` gives it, so when the `Connector` reports the same certificate or key from several places under one reference, only the first place is kept.

### Triggers

For **Certificate discovered**, the platform [evaluates ignore triggers before action triggers](../core-components/workflow/trigger.md#evaluation-order). Within each stage, triggers assigned to the discovery run before platform-level triggers. The platform evaluates only certificates that were new when the discovery found them. It never evaluates keys against triggers.

Triggers are evaluated **once per unique certificate**, not once per place it was found. A certificate found on 10 hosts is evaluated once. See the [trigger example](../core-components/workflow/trigger.md#examples) for how to check the results for ignored and imported certificates.

- When an ignore trigger matches, this discovery skips the import for that certificate.
- For any other matched trigger, its actions are performed on the certificate.

### Discovered keys

A v2 discovery that targets keys adds the keys it finds to the key inventory. Which keys are added, and what can be done with them, is described in [Discovered keys](key-inventory.md#discovered-keys).

A key that is found but not added, such as a private key, is still listed in the discovery's results with the reason, and the discovery ends `Warning`.

Keys are added as the user who started the discovery, who needs the `create` permission on `keys`. Without it, no key is added, and the discovery ends `Warning` once its retries run out; its messages name the missing permission as the likely cause.

## Discovery window

Use a discovery window to read recent changes from a large source between full scans. Choose it in [Create Discovery](../../quick-start/certificate-discovery/create-discovery.mdx#choose-a-discovery-window).

| Window | Scope | Available for |
|--------|-------|---------------|
| **Full** | Scan everything in scope. This is the default. | One-off and scheduled discoveries |
| **Lookback** | Scan for items created or changed within a fixed period before each run, such as the previous 7 days. | One-off and scheduled discoveries |
| **Since the last successful run** | Scan for items created or changed since the latest successful execution of the same job started. | Scheduled discoveries only |

**Discovery Window** appears only when the selected Discovery Provider v2 interface advertises `discoveryIncremental`. Support depends on the connector and its version. A job created without a window runs full. A connector without incremental support can still perform full discoveries.

### How the platform finds the start point

- **Lookback** counts back from the time the discovery is about to start, including when a scheduled execution runs late. Use [a longer period than the interval between runs](../architecture/scheduler.md#incremental-and-full-discovery-jobs) so the windows overlap.
- **Since the last successful run** uses the start of the most recent successful execution in that job's history. A failed or cancelled execution does not advance the start point. If the job has no successful execution in its history, it runs full. This includes the first execution and runs after the relevant history has been cleared.
- A discovery that ends **Warning** still counts as a successful execution. Check its messages and results for anything it missed. If you need to recover those items, run a full discovery after addressing the warning.

**Discovered since** in the discovery details shows the start point ILM calculated. Full runs have no start point. A stopped discovery keeps its start point when it resumes.

### What an incremental discovery does not detect

The connector's documentation explains which changes it can detect and whether it looks further back to account for clock differences or delayed records. An incremental run can miss items older than the window, including items a previous run could not import. It can also miss changes the source does not timestamp, such as a certificate being moved. ILM's [certificate status checks](../architecture/scheduler.md#supported-task-types) update the status of certificates already in the inventory.

[Schedule a periodic full discovery](../architecture/scheduler.md#incremental-and-full-discovery-jobs) to find items an incremental run missed. Discovery adds items and updates discovery metadata. Removing an item from the source does not remove it from the ILM inventory.

### When a connector no longer supports incremental discovery

When ILM refreshes the connector and its interface no longer advertises incremental discovery, an existing incremental job fails on its next execution. Check the [execution history](../architecture/scheduler.md#task-execution-history) for a message mentioning `discoveryIncremental`. The execution can fail before it creates a discovery. If support is withdrawn between creation and start, the discovery itself ends **Failed**.

Restore a connector version that supports incremental discovery and refresh its registration, or replace the job with a **Full** discovery job.

## Operations

The `Discovery` allows you to perform the following operations:

| Operation | Description |
|-----------|-------------|
| Create | Create a new discovery with a `Connector` that implements the `Discovery Provider`. A configuration a v2 `Connector` refuses is refused when the discovery is created through the API, with the `Connector`'s answer. |
| Schedule | Create a scheduled job that creates and runs the discovery on a cron expression, see [Scheduler](../architecture/scheduler.md#discovery-jobs). |
| List | List the discoveries started through the platform. |
| Details | The status of the discovery, its progress, its results and its messages. |
| Stop | Stop a v2 discovery that is in progress, keeping everything already found, so it can be resumed later. Available only when the `Connector` can stop the discovery. |
| Resume | Resume a stopped v2 discovery where it stopped. |
| Cancel | Cancel a v2 discovery that is in progress or stopped. Whatever it has found is never imported into the inventory, and no triggers run on it. It cannot be undone. |
| Delete | Remove the discovery and its results. Certificates and keys it imported stay in the inventory. |

Stop, resume and cancel need the `stop`, `resume` and `cancel` permissions on `discoveries`. Whether an operation is available depends on the status of the discovery:

| Operation | In Progress | Stopped | Processing | Completed, Warning, Failed, Cancelled |
|-----------|-------------|---------|------------|---------------------------------------|
| Stop      | Yes, when the `Connector` can stop it | — | — | — |
| Resume    | — | Yes | — | — |
| Cancel    | Yes | Yes | — | — |
| Delete    | v1 only | — | v1 only | Yes |

A v2 discovery that has not ended cannot be deleted: cancel it first, or, once it is processing and can no longer be cancelled, wait for it to end. Its `Connector` cannot be deleted either until the discovery has ended, unless the `Connector` is deleted by force, which cancels the discovery. A v1 discovery can be deleted at any time, and the platform also asks its `Connector` to remove it. Stop, resume and cancel are not available for v1 discoveries.

## Discovery status

| Status      | Description |
|-------------|-------------|
| In Progress | The `Connector` is discovering. For a v2 discovery, the platform collects what it finds while it does |
| Stopped     | The v2 discovery was stopped. It can be resumed or cancelled |
| Processing  | The `Connector` has finished, and the platform is importing what it found |
| Completed   | The discovery has finished, and everything it found was processed without a problem |
| Warning     | The discovery has finished with an import failure or another unresolved problem. See its messages and results for details. A v1 discovery also shows this status while it runs past its [time limit](#time-limits) |
| Failed      | The discovery could not be finished: the `Connector` failed or no longer knows the discovery, or the platform could not drive it |
| Cancelled   | The discovery was cancelled by a user, because it stayed stopped too long, because its `Connector` was force-deleted while the discovery was running, or because the `Connector` cancelled it on its own |

A discovery that fails or is cancelled before it reaches `Processing` imports nothing it found. One that ends during processing keeps what it had already imported, and the triggers that had already run on it are not undone.

```plantuml
@startuml
hide empty description

state "In Progress" as InProgress
state "Stopped" as Stopped
state "Processing" as Processing
state "Completed" as Completed
state "Warning" as Warning
state "Failed" as Failed
state "Cancelled" as Cancelled

[*] --> InProgress
InProgress --> Stopped : Stop
Stopped --> InProgress : Resume
InProgress --> Processing : Everything collected
Processing --> Completed
Processing --> Warning
InProgress --> Failed
Stopped --> Failed
Processing --> Failed : Work lost
Processing --> Cancelled : Connector\nforce-deleted
InProgress --> Cancelled : Cancel
Stopped --> Cancelled : Cancel or\nstop expired
@enduml
```

### How a discovery ends

A v2 discovery ends as `Warning` if any import errors or unresolved warnings remain when processing finishes. Otherwise, it ends as `Completed`. A certificate skipped by an ignore trigger does not count as an import failure. See the discovery's [messages](#messages) for details.

- **Failed targets.** When the `Connector` could not read part of what it was asked to examine, such as a host name that does not resolve, the discovery ends `Warning`. Targets that simply held nothing to discover are a normal outcome and do not.
- **Recovered problems.** A problem the discovery recovered from, such as an import that failed once and then succeeded, is recorded only for information and does not change the outcome.
- **Import that does not finish.** When importing keeps failing until its retries run out, the processing stops, and the discovery ends `Warning` with the number of items that could not be imported.

A v1 discovery finishes as `Warning` when processing leaves a gap, for example certificates that could not be imported into the inventory, and its message states each gap with a count.

### Time limits

A v1 discovery that is still in progress after `DISCOVERY_PROVIDER_MAX_WAIT_TIME_SECONDS` (6 hours by default) shows `Warning` while the platform keeps polling it; if the `Connector` then finishes, the discovery goes on as usual. At twice that time, 12 hours by default, the discovery ends `Failed`.

A v2 discovery has no time limit while its `Connector` keeps answering. These conditions end it instead:

- **Connector not answering.** The discovery ends `Failed` when the retry budget runs out. By default, an active run can make up to 170 consecutive unanswered results attempts. The retry delays alone span about 83 minutes, with request and scheduling time adding to that. A permanent connector error can end the run sooner.
- **Work lost.** A v2 discovery the platform can no longer drive ends `Failed`, and the platform asks the `Connector` to cancel it.
- **Stop expired.** A v2 discovery that stays stopped for longer than `DISCOVERY_RUN_STOPPED_MAX_DURATION` (7 days by default) is cancelled, and the platform asks the `Connector` to cancel it too.

Every ending of a v2 discovery, including `Failed` and `Cancelled`, fires the **Discovery finished** event and notifies the user who started the discovery.

### Messages

A v2 discovery records the problems it ran into as messages. A problem that happens again is counted on its existing message rather than repeated. Messages are advisory: an `info` message records something the discovery recovered from, while a `warning` makes a discovery that is processed to the end finish `Warning`. The last message records how the discovery ended.

A v1 discovery reports in its status message instead. It records a message only when the `Connector`'s metadata about the discovery could not be stored, and that message does not change how the discovery ends.

## Results

The results of a discovery list everything it found, certificates and keys, with where each was found, what it became in the inventory, and why it was not imported when it was not. See [Get Discovery Results](../../quick-start/certificate-discovery/get-discovery-results.md) for how to read them.
