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

A v2 discovery collects what its `Connector` finds in one of two delivery modes. The `Connector` chooses the mode from those the platform offers, when the discovery starts and again whenever it is resumed. The discovery's details in the API report its mode.

| | Checkpointed | Buffered |
|---|---|---|
| Where the discovery's position is kept | In the platform, which sends it with every request | In the `Connector` |
| What the `Connector` holds between requests | Nothing | What it has found and the platform has not yet collected |
| How the `Connector` scans | One bounded part at a time, when the platform asks for results | On its own, between the platform's requests |
| `Connector` instances | Any number; any instance serves any request | One, when the `Connector` holds what it found in memory |

What the mode means for a discovery:

- **Connector restarts.** A checkpointed discovery continues when an instance of its `Connector` stops, restarts or is replaced. When another instance is available, it goes on after a short pause, usually less than a minute. When none is, the platform keeps trying until the limit described in [Time limits](#time-limits). A buffered discovery whose `Connector` holds what it found in memory ends `Failed` when that instance stops, and such a `Connector` runs as a single instance, because no other instance holds what it found.
- **Stopping.** Stopping a checkpointed discovery takes effect at once. What the `Connector` finds after the stop is discarded, and once the discovery is resumed it goes on from the last results the platform collected.
- **Scanning slots.** Each `Core` instance has a limited number of checkpointed discoveries scanning at once, 8 by default. Further checkpointed discoveries stay `In Progress` and wait for a free slot. A `Connector` can also limit how much it scans at once; the platform then asks again shortly, and treats a `Connector` that stays busy for 30 minutes by default as not answering.

### Settings

`Core` reads these settings from its environment. Set them with `additionalEnv.variables` in the platform's Helm chart, or with `spec.core.env` in the `Platform` resource:

| Setting | Default | Description |
|---------|---------|-------------|
| `DISCOVERY_DELIVERY_MODES` | `checkpointed,buffered` | The delivery modes the platform offers, most preferred first; the `Connector` chooses among them. Without `checkpointed`, a `Connector` that supports only checkpointed delivery refuses every new discovery and every resume, while discoveries already in checkpointed delivery continue in it until they end. |
| `DISCOVERY_SLICE_MAX_CONCURRENT_PER_NODE` | `8` | How many checkpointed discoveries one `Core` instance has scanning at once. It must be 11 or less, or `Core` does not start. |
| `DISCOVERY_SLICE_MAX_BUSY_WAIT` | `PT30M` | How long a checkpointed discovery may receive nothing but busy answers from its `Connector` before each of them counts as a request that was not answered. A duration such as `PT30M` or `30m`. |
| `DISCOVERY_DRAIN_MAX_ITEMS`, `DISCOVERY_DRAIN_MAX_BYTES` | `500`, `5242880` | The most items and bytes the platform asks for in one page of results. While checkpointed delivery is offered, they must be at least 100 items and 1 MiB, or `Core` does not start. Keep them at or above these minimums until the discoveries started in checkpointed delivery have ended, also after checkpointed delivery is no longer offered, because a `Connector` never splits one unit of its work across pages. |

How a `Connector` takes part in each mode is described in [Delivery modes](../../connectors/provider-interfaces/discovery-provider-v2.md#delivery-modes) on the Discovery Provider v2 page. Running the Network Discovery Provider on several instances is described in [Network Discovery Provider Deployment](../../installation-guide/deployment/network-discovery-provider.md).

## Discovery process

The following steps explain the process of `Discovery`:

1. `Client` selects the `Connector` that will perform the discovery
2. For a v2 `Connector`, `Client` selects the resources to discover, certificates, keys or both. For a v1 `Connector`, `Client` selects the `Kind`
3. `Client` gets the list of `Attributes` for the selection and provides their values
4. `Client` optionally assigns triggers, and creates the `Discovery`, either to run now or as a scheduled job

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

- **Connector not answering.** A v2 discovery whose `Connector` stops answering ends `Failed` once the platform's retries run out, after more than an hour by default.
- **Work lost.** A v2 discovery the platform can no longer drive ends `Failed`, and the platform asks the `Connector` to cancel it.
- **Stop expired.** A v2 discovery that stays stopped for longer than `DISCOVERY_RUN_STOPPED_MAX_DURATION` (7 days by default) is cancelled, and the platform asks the `Connector` to cancel it too.

Every ending of a v2 discovery, including `Failed` and `Cancelled`, fires the **Discovery finished** event and notifies the user who started the discovery.

### Messages

A v2 discovery records the problems it ran into as messages. A problem that happens again is counted on its existing message rather than repeated. Messages are advisory: an `info` message records something the discovery recovered from, while a `warning` makes a discovery that is processed to the end finish `Warning`. The last message records how the discovery ended.

A v1 discovery reports in its status message instead. It records a message only when the `Connector`'s metadata about the discovery could not be stored, and that message does not change how the discovery ends.

## Results

The results of a discovery list everything it found, certificates and keys, with where each was found, what it became in the inventory, and why it was not imported when it was not. See [Get Discovery Results](../../quick-start/certificate-discovery/get-discovery-results.md) for how to read them.
