---
sidebar_position: 12
---

# Events

Events can occur when there is a change in the lifecycle of objects (for example, change of state, performed action, etc.).
Monitoring events fire as part of scheduled monitoring, when an object's state or properties require user attention.

Events are linked to a resource to specify the type of objects that are the subject of the event (e.g. certificate, discovery, etc.).

## Events automation

The platform provides a sophisticated workflow system that can be utilized for automation.
Each event can be associated with triggers that are executed when the event occurs. Triggers can be configured in [platform settings](../../../settings/events.md) or on an overriding resource object. To inspect what happened when triggers ran, use the [Event Viewer](./event-viewer.md).

Event triggers are automated mechanisms that respond to specific events within the platform and allow you to:
- Automate responses to certificate lifecycle events
- Implement custom business logic for event handling
- Create complex workflow automation
- Ensure compliance with organizational policies
- Integrate with external systems and processes
- Notify based on configured notification profiles

A notification profile with the **Default** recipient type notifies the recipients that the event defines, listed in [Default recipients](../../architecture/notifications.md#default-recipients).

## Supported events

| Event                        | Resource      | Overridden By     | Monitoring                                    | Description                                                                                    | Event Data                                                                                                                                                                                                  |
|------------------------------|---------------|-------------------|-----------------------------------------------|------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Certificate validation status changed | Certificate   | RA profile, Group | <span class="badge badge--danger">NO</span>   | Occurs when the certificate validation status changes                                          | [`CertificateStatusChangedEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CertificateStatusChangedEventData.java)     |
| Certificate action performed | Certificate   | RA profile, Group | <span class="badge badge--danger">NO</span>   | Occurs after certificate operation (e.g.: issue, renew, rekey, revoke, etc.) was completed     | [`CertificateActionPerformedEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CertificateActionPerformedEventData.java) |
| Certificate expiring         | Certificate   | RA profile, Group | <span class="badge badge--success">YES</span> | Occurs every hour when there are expiring certificates that do not contain a valid replacement | [`CertificateExpiringEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CertificateExpiringEventData.java)               |
| [Certificate renewal due](#certificate-renewal-due-event) | Certificate | RA profile, Group | <span class="badge badge--success">YES</span> | Occurs every hour while a certificate remains due for renewal after its window starts | [`CertificateRenewalDueEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CertificateRenewalDueEventData.java) |
| [Certificate not compliant](#certificate-not-compliant-event) | Certificate   | RA profile, Group | <span class="badge badge--success">YES</span> | Occurs when a certificate becomes non-compliant and when a reminder is due                                      | [`CertificateNotCompliantEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CertificateNotCompliantEventData.java)       |
| Certificate discovered       | Certificate   | Discovery         | <span class="badge badge--danger">NO</span>   | Occurs when the certificate has been newly discovered                                          | [`CertificateDiscoveredEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CertificateDiscoveredEventData.java)           |
| [Certificate uploaded](#certificate-uploaded-event) | Certificate |                   | <span class="badge badge--danger">NO</span>   | Occurs when a certificate is uploaded or imported                                             | [`CertificateEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CertificateEventData.java)                                                                |
| [Certificate registered](#certificate-registered-event) | Certificate | RA profile, Group | <span class="badge badge--danger">NO</span>   | Occurs when a challenge-protected certificate registration completes, carrying the credential and completion deadline to finish issuance | [`CertificateRegisteredEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CertificateRegisteredEventData.java) |
| Discovery finished           | Discovery     |                   | <span class="badge badge--danger">NO</span>   | Occurs when discovery process has been finished                                                | [`DiscoveryFinishedEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/DiscoveryFinishedEventData.java)                   |
| Approval requested           | Approval      |                   | <span class="badge badge--danger">NO</span>   | Occurs when requesting approval                                                                | [`ApprovalEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/ApprovalEventData.java)                                     |
| Approval closed              | Approval      |                   | <span class="badge badge--danger">NO</span>   | Occurs after approval was closed                                                               | [`ApprovalEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/ApprovalEventData.java)                                     |
| [Comment created](#comment-events) | Comment | Group | <span class="badge badge--danger">NO</span>   | Occurs when a thread or a reply is written on an object | [`CommentEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CommentEventData.java) |
| [Comment resolved](#comment-events) | Comment | Group | <span class="badge badge--danger">NO</span>   | Occurs when a thread is resolved or reopened | [`CommentEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CommentEventData.java) |
| [CBOM synced](../cbom.md#synchronization) | CBOM |                   | <span class="badge badge--danger">NO</span>   | Occurs once for each CBOM, when its cryptographic assets have been added to the inventory for the first time | [`CbomSyncedEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CbomSyncedEventData.java) |
| [Cryptographic asset not PQC ready](../../modules/cryptographic-asset-inventory.md#post-quantum-readiness) | Cryptographic Asset |                   | <span class="badge badge--danger">NO</span>   | Occurs when the post-quantum readiness verdict of a cryptographic asset becomes `Not PQC ready` | [`CryptoAssetPqcNotReadyEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/CryptoAssetPqcNotReadyEventData.java) |
| Scheduled job finished       | Scheduled job |                   | <span class="badge badge--danger">NO</span>   | Occurs when scheduled job execution finished                                                   | [`ScheduledJobFinishedEventData`](https://github.com/OmniTrustILM/interfaces/blob/main/src/main/java/com/otilm/api/model/common/events/data/ScheduledJobFinishedEventData.java)             |

External notifications can also carry data about the event's object, when the notification profile enables [event data](../notification-profile.md#event-data).

### Certificate not compliant event

A compliance check raises **Certificate not compliant** when the certificate's compliance status changes to **Not compliant**. A matching notification trigger sends the first notification as part of that event. To set up repeat notifications, see [Reminders for non-compliant certificates](../notification-profile.md#reminders-for-non-compliant-certificates).

The hourly [Certificate status update](../../architecture/scheduler.md#supported-task-types) task raises the event again when at least one notification profile for that certificate is due to send a reminder. The platform reevaluates all applicable triggers on each raise. Before enabling reminders, check that any other actions on those triggers can safely run again.

Only issued certificates that stay **Not compliant** qualify for reminders. The check skips archived and expired certificates and any certificate with an issued replacement. A later transition to **Not compliant** starts a new notification count.

### Certificate Uploaded event

The **Certificate Uploaded** event fires when a certificate is uploaded or [imported](../../../quick-start/certificate-management/import-certificates-and-keys.mdx). It does not fire for certificates that enter the inventory through issuance or discovery — those have their own events.

When the event fires, the platform evaluates the [triggers](./trigger.md) configured for it in [Settings → Events](../../../settings/events.md) in two stages:

1. **Ignore triggers** are evaluated first. If any trigger matches, the platform stops processing the upload before adding the certificate to the inventory or running any action triggers.
2. **Action triggers** are evaluated for certificates that pass the ignore stage. They categorize the certificate — setting its Groups, RA profile, Owner, and [custom attributes](../../../settings/custom-attributes.md) — and can send notifications through the configured notification profiles.

Unlike most certificate events, **Certificate Uploaded cannot be overridden per RA profile or Group**. Its triggers are configured only at the platform level.

Custom attribute values supplied in the upload request take precedence: they are applied after the action triggers run and override any conflicting values the triggers set.

With [Automatic Ownership](../../../settings/platform.md#upload) enabled, the platform sets the uploader as owner after the upload is stored and the action triggers have run. If a trigger assigns or clears the owner, its choice takes precedence. An automatic assignment appears under **Event History** in the certificate detail. The [default internal notification](../../architecture/notifications.md#default-recipients) goes to the certificate's owner and groups, so the uploader receives it when they become the owner.

In the certificate inventory, [Import certificates and keys](../../../quick-start/certificate-management/import-certificates-and-keys.mdx) waits for processing and shows the result for each entry, including a single-certificate import. For an asynchronous API upload, `202 Accepted` confirms submission for processing. An ignore trigger can still prevent the certificate from entering the inventory. A synchronous API upload waits for processing and reports an error if the certificate was not added.

#### Why a certificate was not added {/* #rejected-uploads */}

- **Ignore trigger match** — Check the **Certificate Uploaded** event history for the matching trigger. Processing stops before the platform sends any upload notification. To identify the certificate, check the [audit logs](../../../logging/audit-logs.md) if verbose audit logging was enabled in the [logging settings](../../../settings/logging.md).
- **Duplicate** — If a certificate with the same fingerprint already exists in the inventory, the upload request reports the duplicate before **Certificate Uploaded** fires. There is no event history entry for that request.

### Certificate Registered event

The **Certificate Registered** event fires when a **challenge-protected** certificate registration completes successfully — the moment its placeholder reaches the `Registered` state, ready for the holder to complete issuance. It fires exactly once per registration, on both the synchronous and asynchronous registration-completion paths, and does not fire for ordinary issuance. A pre-registration created without an authorization secret does not raise this event — there is no credential to deliver.

Its payload carries the certificate identity, the issuance-completion deadline, and the **one-time credential** the recipient presents to [complete issuance](../../../quick-start/certificate-management/register-certificate.mdx#complete-the-registration). By default the event notifies the certificate **owner**; the recipient is configurable through the notification profile.

**Delivering the credential requires an external notification provider.** The credential is included only in the payload sent to an external notification provider (for example e-mail) configured for this event — it is deliberately excluded from the in-platform (internal) notification, from event history, and from logs. If no external notification provider is configured for the event, the platform does not deliver the credential automatically: the operator who set the challenge relays it to the recipient out of band.

### Certificate Renewal Due event

The **Certificate renewal due** event fires for certificates whose [renewal window](../renewal-window.md) has started. The hourly certificate status update raises it for each certificate that is [due for renewal](../renewal-window.md#renewal-due) and not archived or expired. A certificate that is being [renewed per location](./execution.md#renewal-modes) keeps raising it while one of its locations still waits for its new certificate, also after another location has succeeded.

The event fires again every hour while these conditions hold, not once. Notifications are damped by the suppression of the notification profile, and the [`Renew certificate`](./execution.md#renew-certificate) execution has its own guards, so a trigger can run on every firing. The event is independent of **Certificate expiring**: both can fire for the same certificate.

Its payload carries the fields of the **Certificate expiring** event and the window: `windowStart`, `windowEnd`, `explanationUrl`, `source` (`policy`, `authority` or `forced`) and `advanced`, which is true when the last change of the window moved its start earlier and came from the certificate authority or an administrator. The notification reads, for example, `Certificate identified as 'web01' with serial number '1a2b' issued by 'Example CA' should be renewed between 2026-12-01T10:00:00Z and 2026-12-15T10:00:00Z`, followed by the explanation URL when there is one.

Nothing fires until a certificate has a window, see [renewal settings](../ra-profile.md#renewal-settings).

### Comment events

The **Comment created** and **Comment resolved** events fire for [comments](../comment.md) on any commentable object. The event is linked to the comment, and the payload carries the comment text exactly as written, the object it belongs to, and, for resolution, who resolved the thread and when. Reopening a resolved thread raises **Comment resolved** with the thread marked as not resolved.

The triggers of these events can be overridden per **Group**: a trigger associated with a group applies to comments on objects that belong to that group, in addition to the triggers configured in [Settings → Events](../../../settings/events.md). Nothing is delivered through a notification profile unless one of these triggers uses it, in a `Send Notification` execution of its action; see [Send notifications on events](../notification-profile.md#send-notifications-on-events).

The owner of the object and the participants of the thread are notified internally without any association. See [Notifications](../comment.md#notifications) for details, including the note on who receives the comment text.
