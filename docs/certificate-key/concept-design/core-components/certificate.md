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


## Hybrid Certificate

In addition to classic X.509 certificates with public key, the platform also supports hybrid certificates with alternative extensions. Hybrid certificates are important for migration to post-quantum technology. They contain two public keys - the one with classical public key like RSA or ECDSA and an alternative public key with quantum-safe algorithm. When the hybrid CA signs certificate, the signed certificate will also have corresponding alternative signature extension that is created using corresponding alternative private key. The alternative extensions are specified in [ITU-T X509 (10/2019)](https://www.itu.int/rec/T-REC-X.509-201910-I/en).

## Certificate state

Certificate status represents the stage of the certificate lifecycle. A transition to a different state depends on certificate operations (e.g. issue, register, revoke) and/or events (approval expired, registration confirmed by the authority, certificate revoked externally). Every state change is validated against a fixed set of allowed transitions — an operation that would move a certificate to a state not reachable from its current one is rejected.

Certificate can be in the following states:

| Status                 | Description                                                                                                          | Transition                                                                                                                                                                                                                                                                       |
|------------------------|----------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `Requested`            | The `Certificate` is created (requested) and ready to be issued or registered.                                       | Initial state when a user requests a certificate, or when a pre-registration placeholder is created.                                                                                                                                                                              |
| `Pending Registration` | The `Certificate` pre-registration has been accepted but is not yet confirmed, and is waiting to be finalized.       | While a pre-registration is carried out — an authority that supports certificate registration accepted it asynchronously, or the platform is setting up the placeholder (see [Registration lifecycle](#registration-lifecycle)).                                                   |
| `Registered`           | A pre-registration placeholder exists and is awaiting a CSR-driven issuance.                                         | When a pre-registration completes successfully. Also restored here when the approval of a placeholder's issuance is rejected.                                                                                                                                                     |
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

Some authorities support **certificate registration** (pre-registration): a certificate placeholder is created before any CSR exists, so an end entity's identity can be registered with the certification authority ahead of issuance. Completing the certificate — attaching a CSR and issuing it — happens later through the normal issue path.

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
- The secret is stored **encrypted**; the same secret must be presented with the issue request to complete a `Registered` certificate. Verification is constant-time, and repeated failures lock the registration. The number of failed attempts allowed is a [platform setting](../../settings/platform.md#registration) (five by default).
- The challenge is a control between the operator and the platform — the authority connector is not involved and never sees the secret.
- While a registration is `Active`, renewing or rekeying the certificate through the platform's renew and rekey operations requires the same secret. See [Renew and rekey with a challenge](#renew-and-rekey-with-a-challenge).
- A [pre-registered successor](../../quick-start/certificate-management/register-certificate.mdx#register-a-successor) of the certificate has a challenge of its own.

#### Renew and rekey with a challenge

A certificate that has a registration in the `Active` state can be renewed or rekeyed through the platform's renew and rekey operations only by a caller who presents the challenge, in the `authorizationSecret` property of the request. A certificate without a registration, or with a `Closed` one, is renewed and rekeyed without it.

| Situation                                                      | Result                                                                                                              |
|----------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|
| The challenge is correct                                       | The operation proceeds, the failed-attempts counter is reset, and the registration follows the new certificate     |
| The challenge is wrong                                         | The request is refused and **one failed attempt is counted**, even when the request would have failed anyway        |
| No challenge is presented                                      | The request is refused and **no attempt is counted**                                                                |
| The registration is `Locked` or `Expired`                      | The request is refused                                                                                              |

A `Locked` registration cannot be reset. If the certificate is still `Registered`, it can no longer be completed; if it is issued, it can no longer be renewed or rekeyed this way. Issue a new certificate or [register a successor](../../quick-start/certificate-management/register-certificate.mdx#register-a-successor) instead. The issuance window applies to the first issuance only: once the registered certificate is issued, there is no deadline for renewing or rekeying it.

Renewing a certificate in a location cannot carry the challenge, and neither can a CMP key update through a profile whose challenge source is `Protocol Default`. On a certificate with an `Active` registration, both are refused without counting an attempt. A CMP profile whose challenge source is `Certificate Registration` authenticates key updates with the challenge; see [CMP Profile](../../protocols/cmp/cmp-profile.md#challenge-source). A SCEP renewal is signed with the key of the certificate it renews and needs no challenge; see [SCEP Profile](../../protocols/scep/scep-profile.md#challenge-source). An EST reenrollment carries the challenge as its Basic password only under the Certificate Registration policy; see [EST Profile](../../protocols/est/est-profile.md#reenrollment).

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
  Core -> Conn : POST /register (identity, no CSR)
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
Operator -> Core : Issue (CSR + authorization secret)
opt registration has a challenge
  Core -> Core : Verify challenge (constant-time;\nlock on repeated failure)
end
Core -> Conn : POST /issue\n(CSR, replayed registration meta)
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

The platform stores the latest validation result for each certificate in the chain. Scheduled validation refreshes the result, and you can also run validation on demand.

The following validation statuses are supported:

| Status       | Description                                                                          |
|--------------|--------------------------------------------------------------------------------------|
| `NotChecked` | The `Certificate` validation was not run yet.                                        |
| `Failed`     | The platform could not complete validation. For example, a revocation check failed and no other source gave a conclusive answer. See [effects on enrollment and signing](#effects-of-failed-validation-on-enrollment-and-signing). |
| `Inactive`   | The `Certificate` is not yet active (before its validation period starts).           |
| `Valid`      | The `Certificate` is valid according to validation described [below](#validation).   |
| `Invalid`    | The `Certificate` is invalid according to validation described [below](#validation). |
| `Revoked`    | The `Certificate` is revoked.                                                        |
| `Expiring`   | The certificate is valid and within the configured expiry warning period. |
| `Expired`    | The `Certificate` is expired.                                                        |

A validation status of `Failed` leaves an issued certificate in the `Issued` state. A certificate in the `Revoked` state stays in that state, even when a later validation cannot confirm the revocation and changes its validation status to `Failed`.

The diagram shows how the validation status can change on subsequent checks.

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
Inactive --> Failed
Valid --> Invalid
Valid --> Revoked
Valid --> Expiring
Valid --> Failed
Invalid --> Valid
Invalid --> Revoked
Invalid --> Expired
Invalid --> Failed
Revoked --> Invalid
Revoked --> Expired
Revoked --> Failed
Expiring --> Invalid
Expiring --> Revoked
Expiring --> Expired
Expiring --> Failed
Expired --> [*]
Invalid --> [*]
Revoked --> [*]

@enduml
```

## Validation

Certificate validation is a complex process that ensures the security and trustworthiness of digital certificates in various applications, including secure web browsing, email encryption, and digital signatures.
It plays a crucial role in establishing secure and authenticated communication over the internet.

In the platform, certificate validation is periodically checked by system scheduled job to keep up-to-date certificate status.
To achieve that, crucial part of validation algorithm is to update and construct certificate chain (path). Currently, only `X.509` certificates are supported.
Therefore, following description of certificate validation is valid for `X.509` certificate type.

### Certificate chain

Certificate chain is constructed by following algorithm:
1. Add certificates to chain by recursively following the issuer certificate reference stored in DB.
2. If last certificate is self-signed certificate (presumed root CA), return certificate chain with indication that chain is complete.
3. Search for issuer certificate in inventory by issuer subject DN. If more candidates are present, take first where verification of certificate signature with its public key is successful.
4. If no candidate in inventory found, check if Authority Information Access (AIA) extension is available and try to download certificate from URL from AIA extension
5. Construct certificate chain further by repeating step 3 and 4 until no more certificates are available from both sources
6. Return available certificate chain with indication that chain is complete when last certificate is self-signed

```plantuml
@startuml

start

:construct chain from DB;
while (last cert is not self-signed?)
 :search issuer in inventory;
 if (found?) then (no)
  :download from AIA extension;
  if (downloaded?) then (no)
   :isComplete = false;
   break
  endif
 endif
endwhile (isComplete = true)

:return chain with isComplete flag;

stop

@enduml
```

### Validation algorithm

Construct the certificate chain and validate certificates from root CA to subject certificate as following based on [RFC5280](https://datatracker.ietf.org/doc/html/rfc5280#section-6):

1. **Check the completeness of chain**
2. **Verify signature of certificate** using issuer public key - [Section 6.1.3 (a)(1)](https://datatracker.ietf.org/doc/html/rfc5280#section-6.1.3). If certificate has alternative signature, it is validated as well - according to tge [ITU-T X509 (10/2019) Clause 7.2.2](https://www.itu.int/rec/T-REC-X.509-201910-I/en). 
3. **Check certificate validity** by comparing `notBefore` and `notAfter` dates with current date - [Section 6.1.3 (a)(2)](https://datatracker.ietf.org/doc/html/rfc5280#section-6.1.3)
4. **Consult Revocation Authorities** - [Section 6.1.3 (a)(3)](https://datatracker.ietf.org/doc/html/rfc5280#section-6.1.3)
   - Check each OCSP responder until one confirms revocation or all have answered or failed.
   - Check the CRL if the certificate has a CRL distribution points extension.
   - If the certificate names no revocation source, both checks show `not_checked`. See [Validation result evaluation](#validation-result-evaluation) for how the checks affect the overall result.
5. **Check if certificate issuer DN equals to issuer subject DN** - [Section 6.1.3 (a)(4)](https://datatracker.ietf.org/doc/html/rfc5280#section-6.1.3)
6. **Check basic constraints**
   - if certificate is version 3 and not end certificate, check if basic constraint extension is present and CA flag is set to true - [Section 6.1.4 (k)](https://datatracker.ietf.org/doc/html/rfc5280#section-6.1.4)
   - if certificate is CA, check path length greater than zero and less than its issuer - [Section 6.1.4 (l)](https://datatracker.ietf.org/doc/html/rfc5280#section-6.1.4)
7. **Check key usage** of CA certificate [Section 6.1.4 (n)](https://datatracker.ietf.org/doc/html/rfc5280#section-6.1.4)

### Validation check types

Certificate validation algorithm consists of different validation check types. `Certificate` is validated by different criteria to provide partial validation result.

The following validation checks are performed for `Certificate`:

| # | Validation check       | Description                                                                                                               | Result                                                                                                                                                                                                                                                                                                                                                                                                                                     |
|---|------------------------|---------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 1 | Certificate chain | Check the chain, issuer names and trust. | <span class="badge badge--success">VALID</span> for a complete, trusted chain. <span class="badge badge--danger">INVALID</span> for a missing or untrusted issuer, an issuer name mismatch, or an invalid or revoked issuer. <span class="badge badge--danger">FAILED</span> if validation of an issuer was inconclusive and the chain otherwise passes. |
| 2 | Signature verification | Check the signature of `Certificate` using public key of the issuer certificate.                                          | <span class="badge badge--secondary">NOT CHECKED</span> if issuer is missing.<br/><span class="badge badge--success">VALID</span> if signature verified and if applicable, alternative signature is verified.<br/><span class="badge badge--danger">FAILED</span> if signature verification fails or, if applicable, alternative signature validation fails.                                                                               |
| 3 | Certificate validity | Compare the current time with `notBefore` and `notAfter`. | <span class="badge badge--secondary">INACTIVE</span> before the validity period, <span class="badge badge--danger">EXPIRED</span> after it, <span class="badge badge--warning">EXPIRING</span> within the configured warning period, and <span class="badge badge--success">VALID</span> otherwise. |
| 4 | OCSP check | Query the OCSP responders in the `authorityInfoAccess` extension. | <span class="badge badge--danger">REVOKED</span> if any trusted answer reports revocation. Otherwise, one trusted `good` answer gives <span class="badge badge--success">VALID</span>. <span class="badge badge--danger">FAILED</span> if the extension is malformed or no queried responder gives a conclusive, trusted answer. <span class="badge badge--secondary">NOT CHECKED</span> if the issuer or an OCSP URL is absent. |
| 5 | CRL check | Check the certificate serial number against the CRL published by the issuer. | <span class="badge badge--danger">REVOKED</span> if the CRL lists the certificate. <span class="badge badge--success">VALID</span> if a current, verified CRL clears it. <span class="badge badge--danger">FAILED</span> if the platform cannot retrieve or verify the required CRL. <span class="badge badge--secondary">NOT CHECKED</span> if no distribution point URL is available or the issuer is missing from an incomplete chain. |
| 6 | Basic Constraints      | Check the basic constraints if extension is present.                                                                      | <span class="badge badge--danger">INVALID</span> if certificate is version 3, not end certificate and does not have CA flag set or path length is greater than its issuer.<br/><span class="badge badge--danger">FAILED</span> if cannot check if certificate is CA (not version 3)<br/><span class="badge badge--success">VALID</span> otherwise.                                                                                         |
| 7 | Certificate Key Usage  | Check if certificate key can be used to verify signatures. Applicable for CA certificates.                                | <span class="badge badge--secondary">NOT CHECKED</span> if certificate is not CA.<br/><span class="badge badge--success">VALID</span> if certificate has `keyCertSign` bit set in key usage extension.<br/><span class="badge badge--danger">INVALID</span> otherwise.                                                                                                                                                                     |

The above is true for a single `Certificate`, but all certificates in the certificate chain are validated the same way.

### Validation result evaluation

The platform evaluates each X.509 certificate from the root to the requested certificate. The validation response includes the overall `resultStatus` and the individual `validationChecks`.

For each certificate, **one conclusive revocation source is sufficient**. For example, if the CRL exceeds the download limit but a trusted OCSP responder reports `good`, the CRL check still shows `failed` and the certificate can be valid. A confirmed revocation takes precedence over a good answer. If both checks are `not_checked`, the platform uses the other checks to determine the overall status.

If the platform cannot determine an intermediate CA’s revocation status after a failed check, the next certificate’s chain check reports `failed`. A successful check on the child cannot resolve the issuer’s status.

An explicitly trusted, self-signed root CA is the trust anchor. If its own CRL cannot be verified, the CRL check still shows `failed`, but that failure alone does not affect the overall result for the root or its descendants. A verified CRL that lists the root as revoked still invalidates the chain.

```plantuml
@startuml
!pragma useVerticalIf on
start
if (Invalid chain or signature?) then (yes)
  :**Invalid**;
elseif (Outside the validity period?) then (yes)
  :**Inactive** or **Expired**;
elseif (OCSP or CRL confirms revocation?) then (yes)
  :**Revoked**;
elseif (Issuer validation inconclusive?) then (yes)
  :**Failed**;
elseif (Revocation check failed with no\nconclusive answer on a certificate\nother than the trust anchor?) then (yes)
  :**Failed**;
elseif (Within the expiry warning period?) then (yes)
  :**Expiring**;
else (no)
  :**Valid**;
endif
stop
@enduml
```

When revocation is inconclusive, the overall result can be `failed` while the validity check shows `expiring`. The certificate remains eligible for expiry reminders.

### Effects of failed validation on enrollment and signing

SCEP and CMP can deliver a newly issued end-entity certificate when only its own revocation check is inconclusive. The certificate keeps its `failed` validation status. This exception does not apply to a failed issuer check or a validation error with no individual results.

For example, SCEP and CMP withhold a newly issued subordinate CA certificate while its validation status is `failed`, even when only its own revocation check is inconclusive.

SCEP rejects a CA chain that contains a certificate with a `failed` status. CMP rejects affected response signing chains and client protection certificates. A managed signing or timestamping service cannot use a signing certificate with this status.

Check the individual results for the affected certificate and its issuers. Make sure Core can reach a usable CRL distribution point or OCSP responder for each certificate that requires a revocation check. After restoring access, run validation on demand for the affected certificate to refresh its chain. Scheduled validation uses the configured interval, which defaults to one day and can be overridden by the RA profile.

### Certificate revocation lists handling

When validating certificate and checking for revocation by existence of certificate in authority CRL, whole CRL needs to be downloaded and processed.
To prevent downloading CRL each time when doing revocation validation check (even multiple times when certificates are issued by same authority), CRL and its entries are stored in database.

When certificate is checked for revocation:
- check if `cRLDistributionPoints` extension is set, if not we do not check CRL revocation and check result is <span class="badge badge--secondary">NOT CHECKED</span>
- check if exists CRL in database by certificate issuer DN and issuer serial number, if does not exist or current UTC time is past its `Next Update` timestamp, download it from CRL URL, process it and store its all entries in DB.
- update CRL information - CRL number, next update timestamp and last revocation date from last processed entry
- check if certificate has `freshestCRL` extension present and using delta CRL ([more info in RFC](https://datatracker.ietf.org/doc/html/rfc5280#section-5.2.4)). If yes, process as follows:
   - check in CRL if last processed delta is still valid by its `Next update` timestamp
   - if not valid or not set, download delta CRL and check its validity (compare CRL issuer with issuer stored in CRL entity). If they are not same, revocation check is <span class="badge badge--danger">FAILED</span>.
   - if DeltaCRLIndicator base CRL number is not equal to one from CRL entity, redownload full CRL (new one was probably published), if received again old one, revocation check is <span class="badge badge--danger">FAILED</span>.
   - if delta CRL number is greater than one in DB entity, process its entries which revocation date is >= revocation date of last processed entry. Update entries in following manner:
      - when entry by serial number is not present, add new one
      - when entry by serial number is present, probably reason changed so update its revocation reason and date
      - when entry by serial number is present and revocation reason is `REMOVE_FROM_CRL`, remove this entry
   - update delta CRL information - CRL number, next update timestamp and last revocation date from last processed entry
- CRL is updated with newest entries and certificate can be searched in its entries by serial number

## Attributes

`Certificate` attributes hold information related to the platform. Once a certificate request is submitted platform creates the `Certificate` with a specific identification, defines certificate type, and assigns validity status. `Certificate` attributes also include connection to the other part of platform components.

## Metadata

Metadata provides any additional information about the `Certificate` that can be technology specific.
Metadata can be used for further processing of the `Certificate` by different components and modules of the platform.

## Relations

Certificates can be linked to each other through **successor** and **predecessor** relationships. A *successor* certificate is intended to replace its *predecessor*.

This relationship is established in one of the following ways:
- **Automatically** — when a successor certificate is created as a result of a **rekey** or **renewal** operation.
- **By pre-registration** — when the successor of a certificate is [registered](../../quick-start/certificate-management/register-certificate.mdx#register-a-successor) before it is issued.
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
