---
sidebar_position: 6
---

# Audit Logs

Audit log records all activities and operations in the platform initiated by some user. It can be used to reconstruct any event in case of investigation. It also proves the compliance with the various standards and regulations, such as PCI DSS, ISO 27k, GDPR, WebTrust, etc.

## Audit log structure

Audit logs have specific structure defined by [Log Record Structure](log-record-structure.md). This ensures that structure of audit log is consistent, can be validated and easily parsed by log collectors.

## Audit log persistence

Audit logs are typically shipped to the logging infrastructure, where they are stored and processed, for example, by the SIEM solution. The retention period of audit logs should be defined based on the organization's policy and the requirements of the regulations.

They can be stored in the database of the Core, but it is recommended to store them in a separate system to ensure their integrity and availability, including correlation with other log records, not only from the Core but also from other systems.

In case you do not want to collect audit logs, you can disable them in the settings.

## Delegated requests

For a request authenticated with an allowed [delegation token](../concept-design/architecture/access-control/identification.md#delegation-tokens), the actor remains the user and the audit record also contains `actor.delegate`. See the [delegate fields and example](log-record-structure.md#delegate) for schema 1.2.

Use the **Delegate** filter to find requests from a particular integration. The audit log list shows the delegate identifier. Open a record for **Delegate identifier** and, if supplied, **Delegate subject**. API searches use `AUDIT_LOG_ACTOR_DELEGATE_IDENTIFIER`. CSV exports include `actorDelegateIdentifier` and `actorDelegateSubject`, with empty values for records without a delegate.

If ILM refuses a delegation token, the authentication failure record names the OAuth 2.0 provider and, if available, the delegate identifier. The redacted token in a failure record omits the signature. Its payload may still contain identity claims, so treat the record as sensitive.

Certificate history and other objects' event history continue to name the user. Audit records created asynchronously by triggers and workflows also name the user only; the originating request's delegate is not propagated into those operations.
