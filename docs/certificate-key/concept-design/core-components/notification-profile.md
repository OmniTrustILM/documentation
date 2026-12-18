---
sidebar_position: 21
---

# Notification Profile

The `Notification Profile` represents configuration how notifications are handled when used:
- **Who** should receive notification (recipients)
- **How** notification should be delivered (internal/external)
- **When** and **how often** notification should be sent
- **Which notification provider** to use for external delivery (like email, webhook, etc.)

`Notification Profile` has the following properties:

| Parameter             | Description                                                                                                                                                                                  |
|-----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Name                  | The distinctive label assigned to the `Notification Profile`                                                                                                                                 |
| UUID                  | The universally unique identifier uniquely representing the `Notification Profile`                                                                                                           |
| Description           | A concise yet informative explanation detailing the purpose and characteristics of the `Notification Profile`                                                                                |
| Recipient type        | Which [notification recipient](../architecture/notifications.md#notification-recipients) type should be used. For **Default**, the recipients of each event are listed in [Default recipients](../architecture/notifications.md#default-recipients) |
| Recipients            | List of specific recipients of chosen type. Applicable with user, groups and roles                                                                                                           |
| Notification instance | Defines which notification provider and instance should be used. It represents notification channel                                                                                          |
| Internal notification | Indicates if internal notification should be executed or not                                                                                                                                 |
| Frequency             | Minimum interval between notifications for a monitoring event, measured from the event that triggered the previous notification. |
| Repetitions           | Maximum count for a monitoring event, including the first notification. For **Certificate not compliant**, failed attempts also count. |
| Event data            | Categories of data about the event's object to include in external notifications. All disabled by default. See [Event data](#event-data)                                                    |

:::note
`Notification Profile` is versioned to ensure that already pending notifications are not influenced by configuration changes. The description and the [event data](#event-data) categories belong to the profile rather than to a version: changing them creates no new version and applies at once, also to pending notifications.
:::

The platform tracks **Frequency** and **Repetitions** separately for each notification profile, object, and [monitoring event](workflow/event.md#supported-events). Leave both fields empty to send one notification attempt per period of non-compliance for **Certificate not compliant**. For **Certificate expiring** and **Certificate renewal due**, a profile with both fields empty can send a notification on each event raise when a trigger matches.

## Send notifications on events

A notification profile is used only when an event trigger sends it. To send notifications when an event occurs:

1. Create the notification profile with its recipients and, for external delivery, its notification instance and the [event data](#event-data) to include.
2. Create an [execution](workflow/execution.md) of the type `Send Notification` that uses the profile, and add the execution to an [action](workflow/action.md).
3. Create a [trigger](workflow/trigger.md) of the type `Event` for the event, and add the action to it. A trigger without [rules](workflow/rule.md) applies to every object of the event; add rules to notify only about some of them.
4. Associate the trigger with the event: in the [platform events settings](../../settings/events.md) for every object of the event, or on an RA profile, a group or a discovery for its objects only. The [supported events](workflow/event.md#supported-events) list which objects can carry triggers for each event.

The [Event Viewer](workflow/event-viewer.md) shows each trigger evaluation and any notification that failed to send. A notification held back by the frequency or repetitions of the profile still shows as sent.

## Reminders for non-compliant certificates

Follow [Send notifications on events](#send-notifications-on-events) and attach the trigger to [Certificate not compliant](workflow/event.md#certificate-not-compliant-event). In the notification profile, set **Frequency**, **Repetitions**, or both. For internal delivery, enable **Send internal notifications** and choose **Owner**, **User**, **Group**, or **Role**. For external delivery, choose a [recipient type](../architecture/notifications.md#notification-recipients). **Default** resolves to the [certificate owner and groups](../architecture/notifications.md#default-recipients).

For example, set **Frequency** to `1d` and **Repetitions** to `3` for one initial attempt and up to two reminders at least one day apart. A failed delivery attempt also counts toward the limit and starts the next interval. The hourly check can raise a reminder once the interval has elapsed.

### Existing profiles and upgrades

Starting with 2.21.0, **Certificate not compliant** uses **Frequency** and **Repetitions** from its notification profiles. Review those settings and their triggers before upgrading. Certificates already **Not compliant** at upgrade time must leave that status and enter it again before reminders can start.

Reminders for an ongoing period of non-compliance use the profile version from the first notification attempt. The latest version applies when the certificate next becomes non-compliant.

## Event data

A notification profile can add data about the object an event concerns to its external notifications. Each category is enabled separately, and all are disabled by default:

| Category          | Included data                                                                                         |
|-------------------|-------------------------------------------------------------------------------------------------------|
| Custom attributes | Content of the [custom attributes](../../settings/custom-attributes.md) assigned to the object         |
| Metadata          | Connector-sourced metadata of the object, grouped by the connector and source object that produced it |
| Associations      | The owner and groups of the object and, for certificates, its RA profile                              |
| Object content    | The content of the object when its type has one: for certificates, the Base64-encoded DER data        |

The data describes the event's **subject**: for approval and comment events, the object the approval or comment is about; for every other event, the event's own object. A category adds data only where the subject supports it, and nothing elsewhere: custom attributes and metadata where its resource has attributes, the owner and groups where its resource has them, and the RA profile and content for certificates.

The data is sent to the [notification provider](../../connectors/provider-interfaces/notification-provider.mdx#sending-notifications) as the `objectData` part of the notification request, next to the event's own data. It is loaded when the notification is sent, and reflects the object at that time. Loading is best effort, and the notification is sent in any case: a category that cannot be loaded or is too large is left out, and a long value is cut short and ends with `...[truncated]`. Treat every part of `objectData` as optional; the templates of the [Email Notification Provider](../../integration-guides/email-notification-provider/templates.md) and the [Webhook Notification Provider](../../integration-guides/webhook-notification-provider/templates.md) show how.

Object data never contains the values of secret or credential attributes, or the content of protected attribute definitions, whichever categories are enabled. This applies to object data only: the event's own data can carry a secret, such as the one-time credential of the [Certificate registered](workflow/event.md#certificate-registered-event) event.

:::info[Required permissions]
Enabling a category authorizes sending the object data to the notification instance of the profile. These categories therefore require additional permissions, without object-level restrictions, of the user who enables them, or who changes the notification instance while they are enabled:

- **Custom attributes** requires the `Members` action on the `Attribute` resource.
- **Object content** requires the `Detail` action on the `Certificate` resource and the `Members` action on the `RA Profile` resource.

The permissions are checked only at that time: losing them later does not disable a configured profile.
:::

:::note[Trust boundary]
Enable event data only for notification instances whose connector you trust with the data. A connector reached through a proxy receives its requests through the message broker, which is then part of that trust boundary.
:::
