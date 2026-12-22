---
sidebar_position: 8.5
---

# Discovery Provider v2

## Overview

Discovery Provider v2 is the interface between `Core` and a connector that finds certificates and keys in a technology, such as a network, a certificate store or a key management service. A connector offers it by reporting the `discovery` interface at version `v2` through its [Info interface](../common-interfaces/info-interface.md), and serves it under `/v2/discoveryProvider`. It differs from the [v1 interface](./discovery-provider.md) as follows:

- **Several resources per run.** A run targets one or more resource types, certificates or keys, chosen when the discovery is created from those the connector supports.
- **Run scope on every request.** Each request identifies the run, its resources, and attributes. A replayed checkpoint lets a connector reconstruct progress in checkpointed delivery.
- **Incremental results.** `Core` collects items while the run is still scanning, in sequence, and acknowledges them as it goes. The connector does not have to hold a run's whole result until it ends.
- **Two delivery modes.** In buffered delivery the connector scans on its own and holds the items it has found until `Core` collects them. In checkpointed delivery it holds nothing between requests, so any instance of the connector can serve any request. See [Delivery modes](#delivery-modes).
- **Stop, resume and cancel.** A run can be stopped with a checkpoint and resumed later, or cancelled.

`Core` serves both interfaces side by side. It drives the `discovery` interface at version `v2` only, and refuses to create a discovery on any other version. A connector service that implements both interfaces is registered twice, once as a legacy connector and once as a v2 connector. How the platform chooses between them, and how it presents discovery runs, their statuses and their results, is described on the [Discovery](../../concept-design/modules/discovery.md#discovery-provider-v1-and-v2) page. This page describes the connector interface itself.

## How it works

### Run scope

`Core` mints a `runId` for each run and never reuses it. Every operation request carries the run's whole scope: its `runId`, the resources it targets, its run-level and per-resource attributes, and, after initiate, the connector's `checkpoint`. Each request includes the `deliveryModes` that `Core` offers for that operation. The request bodies are defined in the [API reference](/api/connector-discovery-provider-v2#tag/discovery-operations-v2).

The `checkpoint` records the connector’s position in the run. `Core` stores it as opaque data and sends the stored value with later requests. In buffered delivery, initiate, stop and resume can return a checkpoint. Core keeps the stored checkpoint when one of those responses leaves it out. In checkpointed delivery, the results page advances the checkpoint. Stop and resume leave it out. The serialized checkpoint can be at most 64 KiB. An oversized checkpoint causes the run to fail. If it came from initiate, stop or resume, `Core` also attempts to cancel the run at the connector.

### Resources and attributes

Three metadata endpoints under `/v2/discoveryProvider` describe what the connector discovers and how it is configured:

| Endpoint | Returns |
|----------|---------|
| `GET /resources` | The resource types the connector discovers. Each entry carries the resource type only. |
| `GET /attributes` | The attribute schema of a run, independent of the resources it targets. |
| `GET /{resource}/attributes` | The attribute schema of one resource type, for example `GET /certificates/attributes`. |

`Core` asks for the resource types when a discovery is created, and refuses one that targets a resource type the connector does not list. Whether a run can be stopped is not declared here; it is declared per run, in the initiate response.

### Run lifecycle

All operations are `POST` requests under `/v2/discoveryProvider/discoveries`:

| Operation | Path | Success | Purpose |
|-----------|------|---------|---------|
| Initiate | `/initiate` | `202 Accepted` | Start a run. Returns the first `checkpoint`, the `deliveryMode` and, optionally, `stoppable`. |
| Status | `/status` | `200 OK` | Report the run's state, progress, highest sequence and run metadata. |
| Results | `/results` | `200 OK` | Return one page of discovered items, and acknowledge the items before it. In checkpointed delivery, also scan the next part of the run. |
| Stop | `/stop` | `200 OK` | Stop scanning. In buffered delivery, returns the `checkpoint` to resume from. |
| Resume | `/resume` | `202 Accepted` | Continue a stopped run from the replayed `checkpoint`. Returns the `deliveryMode` the run continues in. |
| Cancel | `/cancel` | `204 No Content` | End the run for good. |

There is no delete operation. Deleting a discovery in the platform removes `Core`'s record only and never calls a v2 connector.

```plantuml
@startuml
autonumber
Core -> Connector : POST /initiate (runId, resources, attributes, deliveryModes)
Connector --> Core : 202 Accepted (checkpoint, deliveryMode, stoppable)
loop until the run is terminal and every item is collected
  Core -> Connector : POST /status
  Connector --> Core : state, progress, highestSequence, meta
  Core -> Connector : POST /results (afterSequence)
  Connector --> Core : items, highestSequence, more,\ncheckpoint in checkpointed delivery
end
Core -> Connector : POST /results (afterSequence = highestSequence)
note over Core, Connector : Full acknowledgement after a terminal state
@enduml
```

The status response reports the run's `state`: `running`, `stopped`, `completed`, `failed` or `cancelled`.

`Core` polls the status and drains the results on its own schedule. A run in progress gets status polls at intervals that lengthen to 30 seconds, and a drain that finds nothing new is repeated after 30 seconds; a page that makes progress and reports `more: true` prompts another drain. In checkpointed delivery, a page that reports `more: false` can also bring the next status poll forward. A stopped run is polled every 5 minutes in buffered delivery, and not at all in checkpointed delivery until it is resumed. When the connector reports `completed` and every item up to the highest sequence has been collected, `Core` moves the run to processing and sends the full acknowledgement described below. A connector that reports `failed` or `cancelled` ends the run with that status.

### Delivery modes

A run delivers its items in one of two modes:

- **Buffered.** The connector scans on its own between requests and holds the items it has found until `Core` drains and acknowledges them. Its position is set by initiate, stop and resume, never by a results page.
- **Checkpointed.** The connector holds nothing between requests. Each results request does a bounded amount of scanning from the replayed checkpoint and returns the items it found together with the checkpoint after them, which `Core` stores with the items and replays on the next request. Any instance of the connector can therefore serve any request, and a run continues when an instance stops, restarts or is replaced.

`Core` sends its `deliveryModes` in preference order. On initiate and each resume, choose an offered mode and return it in `deliveryMode`. A resume can select a different offered mode. Core treats a missing `deliveryMode` as buffered for compatibility. Return `422` [`VALIDATION_FAILED`](/problems/common/VALIDATION_FAILED) with a reason if you support none of the offered modes. A refused resume leaves the run stopped. If a successful response names a mode Core did not offer, Core fails the run and attempts to cancel it. See [Delivery modes](../../concept-design/modules/discovery.md#delivery-modes) for Core settings.

Choose the mode by the shape of the connector's work:

- **Checkpointed** suits work that splits into units small enough to finish within one request, such as scanning one address and port, reading one CA or one secrets mount, with a position that fits in a 64 KiB checkpoint. `Core` sets the pace and limits how many runs scan at once, and the connector can run on several instances.
- **Buffered** suits a source that has to be read in one long operation, which cannot be cut into requests of a bounded duration or resumed from a small position. A connector that holds the items in memory must run as a single instance, and its runs end when that instance stops.

A connector may support both modes and choose per run, for example checkpointed when it is offered and buffered otherwise.

### Sequencing and acknowledgement

Every item carries a `sequence`, a number that is unique within the run. Sequences start at 1, are dense with no gaps, and continue across a stop and resume; the connector never restarts numbering for a run. The status and results responses both report `highestSequence`, the highest sequence the run has assigned so far, across the whole run rather than one page.

`Core` drains with a cursor:

- **`afterSequence`** is the highest sequence `Core` has stored. The response returns items above it, in order.
- **`maxItems`** and **`maxBytes`** bound the page. `Core` asks for 500 items and 5 MiB by default; `maxBytes` may not exceed 10 MiB, and in checkpointed delivery `Core` asks for at most 10 MiB less 128 KiB, which leaves room for the page's checkpoint. When a limit is omitted, apply a bound of your own. In checkpointed delivery leave room for the checkpoint.
- The response carries the `items`, an explicit empty list when there are none, the `highestSequence`, and `more`, which tells whether further items are ready beyond the page.

Submitting an `afterSequence` acknowledges every item at or below it, and the connector may discard them once it has answered. Items above the cursor are served again if `Core` repeats the cursor, for example after a failed request. `Core` deduplicates items by their `uniqueRef`, so serving an item twice is harmless.

A drain that acknowledges the last sequence after the run reaches a terminal state is the **full acknowledgement**. `Core` sends it after moving a completed run to processing. An ordinary drain can acknowledge the latest sequence while the run is still active, so check the run state before releasing it. In buffered delivery, keep terminal state and any unacknowledged items until full acknowledgement. If it never arrives, retain them for at least 24 hours after the run ended. In checkpointed delivery, answer from the replayed checkpoint.

In buffered delivery, `/results` drains items the connector has already collected. `Core` treats a `422` response as an unanswered drain and uses the ordinary retry budget. If the connector can rebuild a run but no longer holds the items a drain asks for, it answers `404` rather than serving a later page. `Core` advances the cursor to the highest sequence of the items it received. The response’s `highestSequence` describes the whole run. Serving items past a gap skips the missing items.

### Checkpointed delivery

In checkpointed delivery, each results request scans the next part of the run from the replayed checkpoint and answers with what it found. The status request reports the run's state and progress from the replayed checkpoint too. Each results request follows these rules:

- **Numbering.** Number the page's items densely from `afterSequence + 1`.
- **Checkpoint on every page.** Return the checkpoint after the page’s items on every page, including empty pages and the full acknowledgement. It may be at most 64 KiB serialized. The checkpoint does not count against `maxBytes`.
- **`more` and the pending page.** Use `more: true` when another page is ready. `Core` requests it promptly if the current page advances. Use `more: false` when nothing more is ready now. The status response tells `Core` whether the run has finished. A connector waiting on its source answers a pending page: no items, the checkpoint unchanged and `more: false`. `Core` calls again at its next poll, as described in [Run lifecycle](#run-lifecycle), and does not count it as a failure. A page with no items but a moved checkpoint is progress, not repetition.
- **Page size.** `Core` never asks for fewer than 100 items or less than 1 MiB per page, except in the full acknowledgement.
- **Whole units of work.** Never split one unit of work, such as one scanned target, across pages. If a single unit's items exceed `maxItems` or `maxBytes`, answer `422` [`VALIDATION_FAILED`](/problems/common/VALIDATION_FAILED) and name the limit.
- **Refusals end the run.** In checkpointed delivery, a `422` problem response to a results request ends the run immediately. Use it for permanent errors such as an oversized unit of work or an unreadable checkpoint.
- **Busy.** A connector too busy to take the request answers `503` [`SERVICE_UNAVAILABLE`](/problems/common/SERVICE_UNAVAILABLE), optionally with `retryAfterSeconds`. `Core` uses a positive retry hint up to the time remaining in the busy window. Without a hint, it schedules another attempt after about five seconds. By default, busy responses start using the retry budget after 30 minutes of consecutive busy responses.
- **Checkpointed delivery not offered.** For a checkpointed run, answer `503` [`SERVICE_UNAVAILABLE`](/problems/common/SERVICE_UNAVAILABLE) if the results request omits `checkpointed` from `deliveryModes`, including when the field is absent. A Core instance that supports checkpointed delivery can serve a subsequent attempt.
- **Time.** Bound the work so that the request is answered within 20 seconds. By default `Core` stops waiting after 30 seconds through the messaging proxy, and after 35 seconds over a direct connection.
- **Stale checkpoint.** When `afterSequence` and the replayed checkpoint disagree, answer `404` [`OPERATION_NOT_TRACKED`](/problems/connector/OPERATION_NOT_TRACKED): the checkpoint is stale or items were lost, and serving a page anyway would hide it.

### Progress and run metadata

The status response can carry two further statements about the run:

- **`progress`** — how far the run has got, counted in targets and in items per resource, as described below. The platform stamps `updatedAt` itself and ignores a value the connector sends.
- **`meta`** — the connector's metadata about the run, as metadata attributes, shown on the discovery. When `meta` is absent, `Core` keeps the metadata it holds; when it is present, it replaces that metadata whole; an empty list clears it. `meta` larger than 64 KB serialized, or malformed, is dropped with a `runMetadataNotRecorded` run message. The run goes on, but the warning makes it end `Warning`. The counts `progress` has fields for belong there, not in `meta`; `meta` can say what `progress` has no field for, such as why targets failed.

`progress` counts the connector's work in targets. A target is one unit of the connector's work that a person would recognize, such as an address and port, a CA, a CA and certificate template, a secrets mount or a report. One target can yield many items or none.

Every processed target ends one way: it yielded items, it held nothing to discover, or the connector expected to read it and could not, because access was refused, a source it was configured to read was unreachable, or it could not read the answer. `targetsProcessed` counts all of them; `targetsEmpty` and `targetsFailed` count the two kinds of target that yielded nothing, within `targetsProcessed` rather than in addition to it, and never the same target twice. `targetsTotal` is how many targets the run will attempt, exact or estimated; leave it out when the connector cannot know it, and clients then show no percentage. `phase` is a free-text label for what the connector is doing, and `byResource` reports per resource the items produced, an estimated total and a phase. The fields are defined with the [status operation](/api/connector-discovery-provider-v2#tag/discovery-operations-v2/POST/v2/discoveryProvider/discoveries/status).

An empty target is a normal outcome, not a failure, even when the connector had to try it to learn that it was empty, as a scan of an address range does. Leave out a counter you cannot keep: `targetsProcessed` when the connector cannot count its work, `targetsEmpty` when it does not tell empty targets apart.

A connector whose unit of work would only be a page of search results leaves all the target counters out, because a count of pages means nothing to the person watching the run, and reports `byResource` and `phase` instead. When such a run targets one resource and reports its `totalEstimate`, the platform shows the run's progress in items against that estimate.

Failed targets do not make the run fail, but part of what it was asked to examine went unexamined, and the platform reports that. When the connector has finished the run and its last `progress` reports `targetsFailed` above zero, `Core` files a `targetsFailed` warning counting the failed targets, and the discovery ends `Warning`. Empty targets never produce a run message.

### Stop, resume and cancel

Stopping and resuming are an optional capability. A connector that supports them lists the [`discoveryStopResume`](../common-interfaces/info-interface.md#feature-flags) feature flag on its `discovery` interface. The flag is enforced: without it, the platform never sends a stop or a resume.

Stoppability is decided per run, not per resource type. The initiate response may carry `stoppable`, which narrows the flag for that run:

- `false` — this run cannot be stopped, even though the connector can stop others.
- `true` — this run can be stopped. Without the flag it is ignored; `stoppable` never widens the flag.
- Absent — the flag alone decides.

Every resume response replaces the value. A resume response without `stoppable` reverts the run to the flag alone.

| Operation | Behavior |
|-----------|----------|
| Stop | In buffered delivery, the connector stops scanning and returns a best-effort `checkpoint` that preserves the sequence counter. Items found but not yet drained must stay drainable; `Core` collects them once the run is resumed. In checkpointed delivery, the connector answers without a checkpoint, and `Core` keeps the one it holds. It discards a results page that arrives after the stop, and sends no status or results request until the run is resumed. In both modes, a run past the point of no return, such as one that has already finished, is refused with `422` [`OPERATION_PAST_POINT_OF_NO_RETURN`](/problems/connector/OPERATION_PAST_POINT_OF_NO_RETURN). In buffered delivery, so is a run that cannot be checkpointed. |
| Resume | `Core` replays the stored `checkpoint`, and the connector continues the run from it, numbering on from the last sequence. The response carries the `deliveryMode` the run continues in and `stoppable`, and, in buffered delivery, the possibly updated `checkpoint`. In checkpointed delivery, the connector answers without a checkpoint, and `Core` keeps the one it holds: from the last page, from initiate before any page, or from the stop when the run was in buffered delivery before it stopped. A checkpoint from a buffered stop can count items `Core` never received; the first drain then finds `afterSequence` and the checkpoint disagreeing, and the connector answers it as a [stale checkpoint](#checkpointed-delivery). A checkpoint that can no longer be continued is answered with `410` [`CHECKPOINT_LOST`](/problems/connector/discovery/CHECKPOINT_LOST). |
| Cancel | The connector ends the run and discards its state once it has answered. A run the connector does not track counts as already cancelled. A run past the point of no return is refused with `422` [`OPERATION_PAST_POINT_OF_NO_RETURN`](/problems/connector/OPERATION_PAST_POINT_OF_NO_RETURN). |

A run that stays stopped too long is cancelled by the platform, which then sends the connector a cancel on a best-effort basis.

### Incremental discovery

A connector that supports incremental discovery advertises `discoveryIncremental` on its `discovery` interface. The platform offers a [discovery window](../../concept-design/modules/discovery.md#discovery-window) for that interface.

`Core` sends the optional `discoverSince` field on [initiate](/api/connector-discovery-provider-v2#tag/discovery-operations-v2/POST/v2/discoveryProvider/discoveries/initiate). The value is an RFC 3339 timestamp and can include fractional seconds.

```json
{
  "runId": "00000000-0000-4000-8000-000000000001",
  "resources": ["certificates"],
  "attributes": [],
  "deliveryModes": ["checkpointed", "buffered"],
  "discoverSince": "2026-11-17T12:00:00Z"
}
```

- **Present.** Discover items created or changed at or after this instant, using the dates the source provides.
- **Absent.** Scan everything in scope. This includes unflagged connectors, full runs and **Since the last successful run** jobs without a successful execution in their history.

`Core` sends this field only to interfaces that advertise support. A client or handler that strictly decodes requests may reject fields it does not recognize. Status, results, stop, resume and cancel omit `discoverSince`. Preserve the original value across the run, including when resuming from a checkpoint.

### Errors

The connector answers errors as `application/problem+json`, following [Error Handling](../error-handling.md). These codes carry a meaning of their own in the run lifecycle:

| Code | Status | Operations | What `Core` does |
|------|--------|------------|------------------|
| [`VALIDATION_FAILED`](/problems/common/VALIDATION_FAILED) | `422` | All | On initiate, a discovery created through the API is discarded and its creation refused with the connector's answer; a scheduled one ends `Failed`. On resume, the resume is refused and the run stays stopped. On results in checkpointed delivery, the run ends `Failed`. In buffered delivery, the refusal uses the ordinary retry budget. |
| [`OPERATION_NOT_TRACKED`](/problems/connector/OPERATION_NOT_TRACKED) | `404` | Status, results, stop, resume, cancel | The run ends `Failed` (after a refused stop, at the next status poll; after a resume, as *checkpoint lost*). On cancel, the run ends `Cancelled`. |
| [`CHECKPOINT_LOST`](/problems/connector/discovery/CHECKPOINT_LOST) | `410` | Resume | The run ends `Failed` with the message *checkpoint lost*. |
| [`OPERATION_PAST_POINT_OF_NO_RETURN`](/problems/connector/OPERATION_PAST_POINT_OF_NO_RETURN) | `422` | Stop, cancel | The request is refused with the same status, and the run goes on unchanged. |
| [`SERVICE_UNAVAILABLE`](/problems/common/SERVICE_UNAVAILABLE) | `503` | Results | In checkpointed delivery, `Core` calls again shortly, and counts busy answers as failures only after 30 minutes of them, by default. In buffered delivery, it counts as an unanswered drain. |

Answer `404` only when you cannot serve the run from the request: a `runId` you cannot rebuild or, in checkpointed delivery, a replayed checkpoint that disagrees with `afterSequence`. It ends the run at once, and a stopped run may wait days for its resume. `410` is different from `404`: the run is known, but its checkpoint cannot be continued. In checkpointed delivery, a checkpoint you cannot read at all is an invalid request, answered with `422` `VALIDATION_FAILED`.

## Items

A discovered item carries its `sequence`, its `uniqueRef`, which is the connector's key for the item, the `payload` that says what was found, and optionally `discoveredAt` and `meta`. `meta` says where the item was found, such as a host, port or path, as metadata attributes, and `Core` keeps it on the inventory object as discovery metadata; location belongs there, never in the payload. The item is defined with the [results operation](/api/connector-discovery-provider-v2#tag/discovery-operations-v2/POST/v2/discoveryProvider/discoveries/results).

`Core` keeps one item per resource and `uniqueRef` in a run, with the `meta` of the first one it receives. Give each occurrence its own `uniqueRef` when every place an item was found should be kept.

The `payload` is polymorphic: its `resource` property names the resource type, and the other properties depend on it. In the OpenAPI document it is the `oneOf` schema `DiscoveredItemPayload` with `resource` as its discriminator. A connector written in Java gets this from the `interfaces` library; a connector written in another language must write `resource` into every payload itself, because the item carries no resource field of its own and `Core` reads the type from the payload alone.

A certificate payload has `resource` set to `certificates` and carries the Base64-encoded DER certificate. A key payload has `resource` set to `keys` and carries the key's type and algorithm, and optionally its length, fingerprint and public key.

```json
{ "sequence": 1, "uniqueRef": "10.0.0.5:443:0", "payload": { "resource": "certificates", "certificateData": "MIIF..." } }
{ "sequence": 2, "uniqueRef": "kms/keys/7f3a", "payload": { "resource": "keys", "type": "Public", "algorithm": "RSA", "length": 2048, "publicKeyFormat": "SubjectPublicKeyInfo", "publicKey": "MIIBIjAN..." } }
```

A key payload never carries private material. For a `Private`, `Secret` or `Split` key, `publicKey` and `publicKeyFormat` must be absent, and `publicKeyFormat` is never `PrivateKeyInfo` or `EncryptedPrivateKeyInfo`. `Core` checks every item against the contract and skips one that breaks it, with a warning in the discovery's messages. It computes a key's fingerprint, algorithm and size from the public key itself rather than taking the connector's values. Which keys are added to the inventory is described in [Discovered keys](../../concept-design/modules/key-inventory.md#discovered-keys).

## For connector developers

A v2 connector implements the metadata endpoints (`/resources`, `/attributes`, `/{resource}/attributes`) and the run operations `initiate`, `status`, `results` and `cancel`. A connector that lists `discoveryStopResume` also implements `stop` and `resume`, and answers `stop` and `resume` for every run it declares stoppable.

When implementing the lifecycle:

- **Validate the whole initiate request.** Refuse it with `422` when any requested resource type or attribute is not supported, rather than silently scanning fewer resource types. Answer a repeated initiate with the same `runId` and an identical request with another `202`.
- **Choose the delivery mode on initiate and on every resume** from the offered `deliveryModes`, as described in [Delivery modes](#delivery-modes).
- **Refuse a stop on a finished run** with `422` `OPERATION_PAST_POINT_OF_NO_RETURN`. Accepting it makes `Core` record the run as stopped and stop draining it, and the run may then never complete.
- **Expect concurrent requests for one run.** `Core` checks whether an operation is legal before it calls the connector, so two resumes, or a resume and a stop, can reach the connector at the same time. Serialize initiate, stop and resume per run.
- **In buffered delivery, size result buffers for the polling interval.** After a drain that finds nothing new, the next one comes only at the next poll, as described in [Run lifecycle](#run-lifecycle).
- **In checkpointed delivery, bound each results request** by time and by the page limits, and keep everything the next request needs in the checkpoint, as described in [Checkpointed delivery](#checkpointed-delivery). Several instances of the connector may serve one run's requests, one after another.

When implementing incremental discovery:

- Store the original `discoverSince` in the first checkpoint for checkpointed delivery and carry it forward as the checkpoint advances. In buffered delivery, keep it with the run and include it in any checkpoint used to continue the run.
- Use a stable upper bound when the source supports one, so newly arriving records do not move the pages during a run. Keep that bound in the checkpoint if another request or connector instance needs it.
- Allow for clock skew, delayed records and coarse source timestamps. If the source cannot filter at the exact instant, round toward an earlier start or scan a wider range. The platform displays the start point it sent, even if the connector reads further back.
- Document which records and changes the source can report, which timestamps the connector uses, and any extra time it scans. Put a short explanation in the connector's discovery info attribute so users can see it while configuring a run.

## Specification

Discovery Provider v2 implements the [Common Interfaces](../common-interfaces/overview.md) and these interfaces of its own:

- [Discovery Metadata v2](/api/connector-discovery-provider-v2#tag/discovery-metadata-v2)
- [Discovery Operations v2](/api/connector-discovery-provider-v2#tag/discovery-operations-v2)

The OpenAPI specification of the Discovery Provider v2 is published in the platform API reference: [Connector API - Discovery Provider v2](/api/connector-discovery-provider-v2).
