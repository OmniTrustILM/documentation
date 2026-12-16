---
sidebar_position: 12
---

# Certificate

The `Certificate` holds the information about the certificate and its lifecycle. It represents the certificate in a human-readable format. `Certificate` holds the following information of any certificate:

- Human understandable parsed certificate content
- Base64 certificate content
- Certificate state
- Certificate validation status
- Certificate compliance status
- Metadata including discovery information

In addition to the above details, the following are mapped to the `Certificate` for the ease of management,

- Certificate owner
- Binding `RA Profile`
- `Entity`
- `Group` it belongs to



## Certificate type

A **certificate type** is the family a `Certificate` belongs to. Every certificate and every certificate request in the platform has one, and the platform reads, checks, stores and displays it with the handling of its type. What is described on the other sections of this page is common to all types.

| Type    | Certificates                                                       | Request format            | Page                  |
|---------|--------------------------------------------------------------------|---------------------------|-----------------------|
| `X.509` | Web, email, document signing, and most enterprise PKI certificates | PKCS#10 (default) or CRMF | [X.509](./x509.md)    |
| `CVC`   | Card verifiable certificates for ePassports and eID cards, as defined in BSI TR-03110 Part 3 | CVC | [CVC](./cvc.md) |

A certificate keeps its type for its whole life. A request that names no type is handled as an `X.509` request in PKCS#10 format.

### Requesting a certificate of a type

The type of a request is stated in the request and is `X.509` when the request names none. The `RA Profile` decides which types are accepted, because the [`Authority`](../authority.md) of the `RA Profile` issues certain types only.

- Only the types that the authority issues are offered when a certificate is requested in the web interface. The list of an `RA Profile` is available in the [Core RA Profile API](/api/core-ra-profile) as the operation **List supported Certificate types**.
- In the API, issue requests state the `certificateType`, and issue, renew and rekey requests state the request `format`. When they are left out, the platform assumes `X.509` and PKCS#10.
- The platform reads the request with the handling for its type before it forwards it.
- A request for a type that the authority does not issue, or in a format that the type does not support, is refused with an error that names the type or the format, and nothing is sent to the authority.

An uploaded certificate is recognized by its content, and stored with the type it turns out to have. Content that is not a certificate of a supported type is refused as invalid or unsupported. A recognized type whose certificates cannot be stored is refused with an error that names the type.

### Authority connectors

An authority tells the platform which certificate types it issues through its [`Connector`](../../architecture/connector.md).

- A connector of the [Authority Provider v3](../../../connectors/provider-interfaces/authority-provider-v3.md) interface lists the types in its [certificate types operation](../../../connectors/provider-interfaces/authority-provider-v3.md#certificate-types). The platform asks it per `RA Profile`, with the attributes of the authority and of the `RA Profile`.
- A connector that does not list any type, and every connector of the legacy and v2 interfaces, issues `X.509` only.
- A type that the platform does not know is ignored.

## Certificate state

Certificate status represents the stage of the certificate lifecycle. A transition to a different state depends on certificate operations (e.g. issue, register, revoke) and/or events (approval expired, registration confirmed by the authority, certificate revoked externally). Every state change is validated against a fixed set of allowed transitions — an operation that would move a certificate to a state not reachable from its current one is rejected.

Certificate can be in the following states:

| Status                 | Description                                                                                                          | Transition                                                                                                                                                                                                                                                                       |
|------------------------|----------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `Requested`            | The `Certificate` is created (requested) and ready to be issued or registered.                                       | Initial state when a user requests a certificate, or when a pre-registration placeholder is created.                                                                                                                                                                              |
| `Pending Registration` | The `Certificate` pre-registration has been accepted but is not yet confirmed, and is waiting to be finalized.       | While a pre-registration is carried out — an authority that supports certificate registration accepted it asynchronously, or the platform is setting up the placeholder (see [Registration lifecycle](#registration-lifecycle)).                                                   |
| `Registered`           | A pre-registration placeholder exists and is awaiting a request-driven issuance.                                         | When a pre-registration completes successfully. Also restored here when the approval of a placeholder's issuance is rejected.                                                                                                                                                     |
| `Pending Approval`     | The `Certificate` action is waiting to be approved.                                                                  | When a certificate action — issue, revoke, or the issuance of a registered placeholder — needs to be approved.                                                                                                                                                                    |
| `Pending Issue`        | The `Certificate` issuance has been accepted but cannot be completed synchronously and is waiting to be finalized.   | When the certification authority accepts an issue or renew request but cannot complete it synchronously (see [Asynchronous operations](#asynchronous-operations)).                                                                                                                |
| `Pending Revoke`       | The `Certificate` revocation has been accepted but cannot be completed synchronously and is waiting to be confirmed. | When the certification authority accepts a revoke request but cannot complete it synchronously.                                                                                                                                                                                   |
| `Rejected`             | The `Certificate` request was rejected by an approver or failed a compliance check.                                  | When approval for a certificate action was rejected or expired, or when a request failed the compliance check.                                                                                                                                                                    |
| `Failed`               | The `Certificate` issuance or registration failed, or the parked issuance was cancelled.                             | When issuance or registration fails at the authority due to an error or invalid request, or when an operator cancels a `Pending Issue`.                                                                                                                                           |
| `Issued`               | The `Certificate` is issued.                                                                                         | Initial state when a certificate is uploaded or discovered.<br />When a certificate is successfully issued.<br/>When a certificate revocation fails, the state returns to `Issued`.<br/>When an operator cancels a `Pending Revoke`.                                               |
| `Revoked`              | The `Certificate` is revoked.                                                                                        | When a certificate is successfully revoked.                                                                                                                                                                                                                                      |

Certificate state transition diagram is as follows:

> Approval transitions are omitted to simplify the diagram. When a certificate action (issue, revoke, or issuing a registered placeholder) requires approval, it first passes through a `Pending Approval` state. Once approved, it continues along the path shown here. If the approval is rejected (or the action fails), the outcome depends on the action: a rejected issuance ends in `Rejected` or `Failed`, a rejected revocation returns the certificate to `Issued`, and a rejected issuance of a registered placeholder restores it to `Registered`. See the transition table above for the complete set of transitions.

```plantuml
@startuml
hide empty description

state "Pending Registration" as PendingRegistration #E1F5FE
state "Registered" as Registered #E1F5FE
state "Pending Issue" as PendingIssue #FFF8E1
state "Pending Revoke" as PendingRevoke #FFF8E1
state "Issued" as Issued #E8F5E9
state "Revoked" as Revoked #E8F5E9
state "Failed" as Failed #FFEBEE
state "Rejected" as Rejected #FFEBEE

[*] --> Requested
[*] --> Issued

' forward progress
Requested -[#2E7D32,bold]-> PendingIssue
PendingIssue -[#2E7D32,bold]-> Issued : finalize issue
Requested -[#2E7D32,bold]-> PendingRegistration
PendingRegistration -[#2E7D32,bold]-> Registered
Registered -[#2E7D32,bold]-> PendingIssue
Issued -[#2E7D32,bold]-> PendingRevoke
PendingRevoke -[#2E7D32,bold]-> Revoked : confirm revocation
Issued -[#2E7D32,bold]-> Revoked

' failure / rejection / restore
Requested -[#C62828,dashed]-> Failed
Requested -[#C62828,dashed]-> Rejected : compliance rejected
PendingIssue -[#C62828,dashed]-> Failed : cancel or failure
PendingRegistration -[#C62828,dashed]-> Failed
Registered -[#C62828,dashed]-> Failed
PendingRevoke -[#C62828,dashed]-> Issued : cancel or revoke failed

Rejected --> [*]
Failed --> [*]
Issued --> [*]
Revoked --> [*]
@enduml
```

### Registration lifecycle

Some authorities support **certificate registration** (pre-registration): a certificate placeholder is created before any certificate request exists, so an end entity's identity can be registered with the certification authority ahead of issuance. Completing the certificate — attaching a CSR and issuing it — happens later through the normal issue path.

A pre-registration always moves the placeholder through `Requested → Pending Registration → Registered`:

1. The placeholder is created in `Requested`.
2. It transitions to `Pending Registration` while the registration is carried out.
3. On success it reaches `Registered`; on failure it moves to `Failed`.

There are two registration modes:

- **Connector-backed registration** — for an authority that supports certificate registration, the platform calls the authority's `register` operation. If the authority completes synchronously, the placeholder reaches `Registered` without an asynchronous wait. If the authority accepts the registration asynchronously, the placeholder stays in `Pending Registration` and is finalized later by status polling (or is left for out-of-band completion when polling is not available) — see [Asynchronous operations](#asynchronous-operations).
- **Platform-level pre-registration** — when the authority does not support certificate registration, the placeholder is created and owned entirely by the platform, with no connector `register` call, and reaches `Registered` without an asynchronous wait.

**Completing a registered certificate.** A `Registered` placeholder is completed through the issue path:

- `Registered → Pending Issue → Issued` when no approval is required.
- `Registered → Pending Approval` when the issuance requires approval — an approved request continues to `Pending Issue`, while a rejected one restores the placeholder to `Registered`.
- `Registered → Failed` if the issuance of the placeholder fails.

For a connector-backed registration, the platform replays the registration's tracking handle to the authority when it issues, so the issued certificate is linked back to the original registration.

#### Authorization secret (challenge)

A registration can be protected with an **authorization secret** (a challenge), so that only a caller who presents the same secret can complete the issuance of the registered placeholder.

- The operator supplies the secret — and, optionally, an expiry window — when registering. It is opt-in; the platform never generates one.
- The secret is stored **encrypted**; the same secret must be presented with the issue request to complete a `Registered` certificate. Verification is constant-time, and repeated failures lock the registration. The number of failed attempts allowed is a [platform setting](../../../settings/platform.md#registration) (five by default).
- The challenge is a control between the operator and the platform — the authority connector is not involved and never sees the secret.
- While a registration is `Active`, renewing or rekeying the certificate through the platform's renew and rekey operations requires the same secret. See [Renew and rekey with a challenge](#renew-and-rekey-with-a-challenge).
- A [pre-registered successor](../../../quick-start/certificate-management/register-certificate.mdx#register-a-successor) of the certificate has a challenge of its own.

#### Renew and rekey with a challenge

A certificate that has a registration in the `Active` state can be renewed or rekeyed through the platform's renew and rekey operations only by a caller who presents the challenge, in the `authorizationSecret` property of the request. A certificate without a registration, or with a `Closed` one, is renewed and rekeyed without it.

| Situation                                                      | Result                                                                                                              |
|----------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|
| The challenge is correct                                       | The operation proceeds, the failed-attempts counter is reset, and the registration follows the new certificate     |
| The challenge is wrong                                         | The request is refused and **one failed attempt is counted**, even when the request would have failed anyway        |
| No challenge is presented                                      | The request is refused and **no attempt is counted**                                                                |
| The registration is `Locked` or `Expired`                      | The request is refused                                                                                              |

A `Locked` registration cannot be reset. If the certificate is still `Registered`, it can no longer be completed; if it is issued, it can no longer be renewed or rekeyed this way. Issue a new certificate or [register a successor](../../../quick-start/certificate-management/register-certificate.mdx#register-a-successor) instead. The issuance window applies to the first issuance only: once the registered certificate is issued, there is no deadline for renewing or rekeying it.

Renewing a certificate in a location cannot carry the challenge, and neither can a CMP key update through a profile whose challenge source is `Protocol Default`. On a certificate with an `Active` registration, both are refused without counting an attempt. A CMP profile whose challenge source is `Certificate Registration` authenticates key updates with the challenge; see [CMP Profile](../../../protocols/cmp/cmp-profile.md#challenge-source). A SCEP renewal is signed with the key of the certificate it renews and needs no challenge; see [SCEP Profile](../../../protocols/scep/scep-profile.md#challenge-source).

#### Registration and issuance flow

The diagrams below trace the whole flow, from registration through issuance completion, across the operator, the platform, and (when the authority supports it) the connector and CA.

```plantuml Certificate registration
@startuml
autonumber
actor Operator
participant "Core" as Core
participant "Connector" as Conn
participant "CA" as CA

== Registration ==
Operator -> Core : Register identity\n(subject, optional authorization secret)
opt authorization secret supplied
  Core -> Core : Store challenge (encrypted)
end
Core -> Core : Create placeholder\n(Requested → Pending Registration)
alt Connector supports registration
  Core -> Conn : POST /register (identity, no request)
  Conn -> CA : Register identity
  alt Synchronous (200)
    CA --> Conn : Registered
    Conn --> Core : 200 OK (meta)
  else Asynchronous (202)
    CA --> Conn : Accepted
    Conn --> Core : 202 Accepted (meta)
    Core -> Conn : Poll /register/status\nuntil completed
    Conn --> Core : status = completed
  end
else Platform-level (connector has no registration support)
  Core -> Core : Register at platform level\n(no connector call)
end
Core -> Core : state = Registered
Core --> Operator : Registered certificate

@enduml
```

Issuance continues from the `Registered` placeholder returned above, using its registration metadata and the authorization secret when a challenge is configured. The numbering continues from the registration diagram.

```plantuml Issuance completion after certificate registration
@startuml
autonumber 15
actor Operator
participant "Core" as Core
participant "Connector" as Conn
participant "CA" as CA

== Issuance completion ==
Operator -> Core : Issue (request + authorization secret)
opt registration has a challenge
  Core -> Core : Verify challenge (constant-time;\nlock on repeated failure)
end
Core -> Conn : POST /issue\n(request, replayed registration meta)
Conn -> CA : Issue against\nthe registered identity
alt Synchronous (200)
  CA --> Conn : Certificate
  Conn --> Core : 200 OK (certificate)
  Core -> Core : state = Issued
else Asynchronous (202)
  Conn --> Core : 202 Accepted (meta)
  Core -> Core : state = Pending Issue\n(Issued after polling)
end
Core --> Operator : Issued certificate
@enduml
```

A failure at any step (a rejected challenge, a connector or CA error, a rejected approval) follows the paths shown in the [state diagram](#certificate-state) above — the certificate moves to `Failed`, or is restored to `Registered` on a rejected placeholder-issuance approval.

### Asynchronous operations

Some certification authorities cannot complete `issue`, `renew`, `revoke`, or `register` synchronously — for example, manual or air-gapped CAs, CAs that process requests in batches, or authorities where the operation is performed by a human operator out-of-band. In these cases the operation is **parked** and the certificate moves to `Pending Issue`, `Pending Revoke`, or `Pending Registration` until it is finalized. There is no platform-level "offline" or "external" flag on `Authority`, `RA Profile`, or anywhere else — behavior is determined entirely by the certificate state.

An asynchronously-accepted **registration** is finalized by status polling on authorities that support asynchronous status polling: the platform polls the authority and, on completion, moves the placeholder to `Registered` (or to `Failed`). If the authority accepts the registration asynchronously but polling is not available, the placeholder is left in `Pending Registration` for out-of-band completion. The operator-driven finalization actions below apply to `Pending Issue` and `Pending Revoke`.

#### Finalizing a parked operation

Three operator-driven actions move a parked certificate to its terminal state. They are exposed both in the platform UI — in the certificate inventory and on a certificate's detail — and via the `Core` client API.

| Action             | Applicable state                  | Resulting state                                                            | Description                                                                                                                       |
|--------------------|-----------------------------------|----------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------|
| **Finalize Issue** | `Pending Issue`                   | `Issued`                                                                   | The operator uploads the externally-issued certificate. The platform validates the upload and stores it against the request.      |
| **Confirm Revoke** | `Pending Revoke`                  | `Revoked`                                                                  | The operator confirms that the revocation has been completed. The preserved revoke attributes and `destroyKey` flag are applied.  |
| **Cancel Pending** | `Pending Issue` or `Pending Revoke` | `Failed` (from `Pending Issue`) or `Issued` (from `Pending Revoke`) | The operator aborts the parked operation. An optional `reason` is recorded in the certificate event history.                       |

When `Finalize Issue` is invoked, the uploaded certificate's public key must match the public key of the original request (hard check); the subject DN is a soft check (a mismatch is logged in the event history but does not block the upload).

When `Cancel Pending` is invoked, the platform also notifies the underlying authority so it can release any state it tracks for the operation. If the authority cannot abort the operation (for example, the underlying CA does not support aborts), the certificate stays in its pending state and the failure reason is surfaced to the operator.

#### Operations blocked while pending

While a certificate is in `Pending Issue` or `Pending Revoke`, the following actions are blocked:

- Renew
- Rekey
- Revoke (when state is `Pending Issue`)
- Re-issue of the same `Requested` certificate
- Switch RA profile

The escape hatch from a stuck pending state is `Cancel Pending`.

### Archived Certificate

Certificate can be marked as archived. When certificate is archived, it will not be validated, and cannot be managed. It is intended for certificates that are not going to be used anymore and should be tracked only for historical reasons, eventually removed from the inventory.

Archived certificate can be unarchived to again allow all operations for the certificate.

## Certificate validation status

Certificate validation status represents the result of the certificate validation process in time. It is periodically checked by system scheduled job to keep up-to-date certificate validation status. The validation status is calculated based on the validation result of the certificate and its chain.

The following validation statuses are supported:

| Status       | Description                                                                          |
|--------------|--------------------------------------------------------------------------------------|
| `NotChecked` | The `Certificate` validation was not run yet.                                        |
| `Failed`     | The `Certificate` validation process failed.                                         |
| `Inactive`   | The `Certificate` is not yet active (before its validation period starts).           |
| `Valid`      | The `Certificate` is valid according to validation described on the [X.509](./x509.md#validation) and [CVC](./cvc.md#chain-validation) pages. |
| `Invalid`    | The `Certificate` is invalid according to validation described on the [X.509](./x509.md#validation) and [CVC](./cvc.md#chain-validation) pages. |
| `Revoked`    | The `Certificate` is revoked.                                                        |
| `Expiring`   | The `Certificate` is marked as expiring when its expiry is in less than 30 days.     |
| `Expired`    | The `Certificate` is expired.                                                        |

The `Certificate` status transition diagram is as follows:

```plantuml
@startuml
hide empty description

state "Not Checked" as NotChecked

[*] --> NotChecked
NotChecked --> Failed
NotChecked --> Inactive
NotChecked --> Valid
NotChecked --> Invalid
NotChecked --> Expiring
NotChecked --> Expired
NotChecked --> Revoked
Failed --> Inactive
Failed --> Valid
Failed --> Invalid
Failed --> Expiring
Failed --> Expired
Failed --> Revoked
Inactive --> Valid
Inactive --> Revoked
Valid --> Invalid
Valid --> Revoked
Valid --> Expiring
Invalid --> Valid
Invalid --> Revoked
Invalid --> Expired
Revoked --> Invalid
Revoked --> Expired
Expiring --> Invalid
Expiring --> Revoked
Expiring --> Expired
Failed --> [*]
Expired --> [*]
Invalid --> [*]
Revoked --> [*]

@enduml
```

## Attributes

`Certificate` attributes hold information related to the platform. Once a certificate request is submitted platform creates the `Certificate` with a specific identification, defines certificate type, and assigns validity status. `Certificate` attributes also include connection to the other part of platform components.

## Metadata

Metadata provides any additional information about the `Certificate` that can be technology specific.
Metadata can be used for further processing of the `Certificate` by different components and modules of the platform.

## Relations

Certificates can be linked to each other through **successor** and **predecessor** relationships. A *successor* certificate is intended to replace its *predecessor*.

This relationship is established in one of the following ways:
- **Automatically** — when a successor certificate is created as a result of a **rekey** or **renewal** operation.
- **By pre-registration** — when the successor of a certificate is [registered](../../../quick-start/certificate-management/register-certificate.mdx#register-a-successor) before it is issued.
- **Manually** — by explicitly associating existing certificates.

When setting up a **manual relationship**, the following conditions must be met:
- Both certificates must have the **same subject type** (Root CA, Intermediate CA, or End Entity).
- The **predecessor certificate** must be in either the **Issued** or **Revoked** state.
- The **successor certificate** must **not** be in the **Failed** or **Rejected** state.

The **predecessor** certificate is always the one issued earlier, and the **successor** certificate is the one issued later.

### Relation Type Determination

The type of relationship between the two certificates is determined as follows:

- **`Pending`** — The successor certificate has not yet been issued. The relation type will be automatically updated once issuance is complete.
- **`Renewal`** — Both certificates share the same subject, issuer, public key, and (if applicable) alternative public key.
- **`Rekey`** — Both certificates share the same subject and issuer, but their public keys differ.
- **`Replacement`** — Any other case that does not fit the above criteria.

### Relation Type Transitions

The following diagram illustrates possible state transitions between relation types:

```plantuml
@startuml
hide empty description

[*] --> Pending
Pending --> Replacement
Pending --> Rekey
Pending --> Renew
[*] --> Replacement
[*] --> Rekey
[*] --> Renew
Replacement --> [*]
Rekey --> [*]
Renew --> [*]

@enduml
```
