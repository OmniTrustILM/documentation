---
sidebar_position: 10
---

# Trigger

When an [event](./event.md) occurs, the platform checks each affected object against the [rules](./rule.md) of the associated triggers. An **action trigger** runs its [actions](./action.md) when the object matches. An **ignore trigger** excludes a matching object from the action triggers in the same list.

## Trigger types

Choose a **Resource** first. To reuse a trigger across compatible events for that resource, leave **Type** and **Event** blank. Associate the trigger with each event where it should run in [Settings → Events](../../../settings/events.md) or on a supported object such as a Group.

- **Event** — Select a specific event to restrict the trigger to that event. Scheduled monitoring also raises events, such as **Certificate expiring**.
- **Manual** — The API defines this type without requiring an event. The administrator interface offers only **Event** as a type. There is no operation to run a trigger on demand.

## Trigger attributes

| Attribute          | Description                                                                |
|--------------------|----------------------------------------------------------------------------|
| **Trigger Name**   | A unique name for the trigger.                                             |
| **Description**    | A brief explanation of the trigger's purpose.                              |
| **Type**           | Optional. Select **Event** to restrict the trigger to one event.          |
| **Event**          | Required when **Type** is **Event**.                                      |
| **Ignore Trigger** | **Yes** filters out matching objects. **No** runs actions on matches.      |
| **Resource**       | The type of object to evaluate. It must match the event's resource.        |
| **Rules**          | All applicable rules must match. With no rules, every object matches.      |
| **Actions**        | At least one for an action trigger. None for an ignore trigger.            |

## Evaluation order

For each object, the platform evaluates a trigger list in two stages. It preserves the configured order within each stage, even if the list mixes ignore and action triggers.

1. **Ignore triggers run first.** If any matches, the platform skips every action trigger in the list for this object. It still checks the remaining ignore triggers unless the event is **Certificate discovered**. Other objects are evaluated independently.
2. **Action triggers run only if no ignore trigger matched.** Each checks its own rules. A match runs that trigger's actions and the platform continues to the next trigger.

Use an ignore trigger when the exclusion applies to **every action trigger in the list**. To skip just one action trigger, put the [condition](./condition.md) in a rule used only by that trigger. Editing a shared rule affects every trigger that uses it.

For example, to import lab certificates without assigning an owner, create a rule that excludes lab certificates. Attach it only to the owner assignment trigger.

## What an ignore match affects

The event still occurs. An ignore match cannot undo the operation that raised it. For example, ignoring [Comment created](./event.md#comment-events) leaves the comment in place and preserves the [built-in notifications](../comment.md#built-in-notifications). A skipped action sends no notifications through its [notification profile](../comment.md#notification-profiles), including internal notifications.

For events that support Groups or RA profiles, the platform evaluates each Group's list separately, then the RA profile's list if applicable, then the platform list. An ignore match in one list does not suppress actions in another.

Two events check ignore triggers **before adding a certificate to the inventory**.

- [Certificate uploaded](./event.md#certificate-uploaded-event) uses only the platform list. An ignore match prevents the upload from adding the certificate to the inventory, even if the platform has already accepted the request for asynchronous processing.
- [Certificate discovered](../../modules/discovery.md#triggers) combines the discovery and platform lists. In each stage, discovery triggers come first. At the first ignore match, this discovery skips the import and neither list's actions run for that certificate. If another run has already imported it, the existing inventory record remains.

## Examples

Use two RSA certificates that are not already in the inventory. Associate both triggers with **Certificate discovered** on the same discovery. Both use type **Event** and resource **Certificate**.

| Trigger Name | Ignore Trigger | Rules | Actions |
|---|---|---|---|
| Exclude lab certificates | Yes | Common name contains `.lab.example.com` | None |
| Assign an owner to RSA certificates | No | [Common name contains `example.com` and public key algorithm is RSA](./rule.md#examples) | [Update owner and category](./action.md#examples) |

- **Common name `api.lab.example.com`** matches both rules. This discovery skips the import before the owner assignment rule runs. In the discovery results, open **Discovered Certificates → New**. The **Triggers** column shows a crossed-circle icon with the tooltip **Ignored**.
- **Common name `api.example.com`** passes the filter. The discovery imports the certificate and runs the owner assignment trigger. In the certificate's [Event History](./event-viewer.md), look for a check mark in the **Actions** column for that trigger.

Platform triggers can change the values set by the discovery. To verify the final values, check **Owner** under **Details → Other Properties** and the **Category** custom attribute under **Attributes**.
