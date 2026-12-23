---
sidebar_position: 3
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# DLM Connector — Integration Guide

This guide is for ILM administrators and RA officers configuring and
operating certificate issuance through an already-deployed DLM connector.
It assumes the connector is registered and reachable from ILM as a
connector instance; it does not cover deploying or running the connector
itself.

DLM (the INTEGRITY Security Services / OmniTrust appliance) is reached over
HTTPS and authenticated with a bearer JWT. The connector is stateless: it
never stores DLM credentials of its own, and every request resolves its DLM
connection and RA-profile selection from the Authority and RA Profile you
configure in ILM.

## 1. Generate a JWT in DLM

In the DLM portal, generate a **long-lived JWT** for the connector to use.
The JWT is the sole credential the connector presents to DLM on every call
— note the following before generating it:

- The JWT must carry whatever DLM-side permissions are needed for every
  Group ID / Keyspace / Issuance Profile combination this connector will be
  used with, plus the ACL when you select one in the RA Profile. DLM does
  not separate "read" from "write" permission checks in a way the connector
  can distinguish (see [Known limitations](#9-known-limitations)), so
  under-provisioning shows up as persistently empty selects during RA
  Profile configuration, or as access-denied errors during issuance, rather
  than at generation time.
- Treat the JWT like any other long-lived credential: rotating it means
  generating a new one in DLM and updating the ILM Secret described below;
  the connector reads it fresh from the Secret on every request, so no
  connector restart is needed.

## 2. Store the JWT as an ILM Secret

In ILM, create a **Secret** of type **`jwtToken`** and paste the JWT
generated in step 1 into it. The connector's Authority attributes only
accept a Secret of this exact type — selecting a Secret of any other type
fails validation when you create the Authority.

## 3. Create the Authority

Create a new Authority in ILM using this connector, and provide:

- **Base URL** — the DLM appliance's HTTPS base URL, e.g.
  `https://dlm.example.com:52443` or `https://dlm.example.com/gateway` (a
  path prefix is supported; the URL must be `https`, with no embedded
  credentials, query string, or fragment).
- **JWT Secret** — pick the `jwtToken` Secret created in step 2 from the
  Secret picker.

Once saved, ILM performs a **connection check** against the Base URL. This
check only proves the host is reachable over HTTPS — it does **not**
validate the JWT or any permission (see
[Known limitations](#9-known-limitations)). A successful connection check
does not guarantee that RA Profile configuration or issuance will succeed;
JWT and permission problems surface later, as `401`-style access-denied
errors, when you configure an RA Profile or issue a certificate.

## 4. Create an RA Profile

Create an RA Profile against the Authority from step 3 and fill in, in
order:

1. **Group ID** — typed freely; DLM has no API to list groups, so there is
   no picker for this field.
2. **Keyspace** — a list populated by calling DLM for the Group ID you
   typed.
3. **Issuance Profile** — a list populated by calling DLM for the Group ID
   and Keyspace you selected.
4. **ACL** (optional) — a list populated by calling DLM for the Group ID
   you typed. The ACL is the issuance "site": every certificate issued or
   renewed through this RA Profile is amended into this ACL's certificate
   list. Select one only when the certificates need DLM ACL access, for
   example DLM client TLS certificates. Leave it empty for other
   certificates, such as code-signing certificates: issue and renew then
   make no ACL calls, and the JWT needs no ACL permissions to issue. The
   picker still lists the Group ID's ACLs, so it can show an access error
   when the JWT cannot read ACLs; leave it empty in that case.

Keyspace, Issuance Profile, and ACL all load their options **on demand**
from DLM as you fill in the fields above them. **While the typed Group ID
does not resolve in DLM, these selects simply show no options** — an empty
list is the expected state as you type, not an error. **If a select stays
empty for a Group ID you know is correct, it means the JWT does not have
permission for that Group ID (or the Group ID / Keyspace combination)** —
DLM does not distinguish "does not exist" from "not permitted". It is not a
sign that the connector or DLM is unreachable (the connection check in step
3 already proved reachability, and a genuine DLM outage or throttle DOES
surface as an error on the select). Fix the JWT's permissions in DLM (or
correct the Group ID/Keyspace) and reload the field; the connector's DEBUG
log line `callback group did not resolve; returning no options` confirms
this condition server-side.

## 5. Issuing and renewing certificates

### Issue

Issuing a certificate against this RA Profile runs, inside DLM, the full
CSR workflow synchronously in one call:

1. Import the CSR into the selected Keyspace, tagged with the selected
   Issuance Profile.
2. Submit the imported CSR for approval.
3. Approve the resulting work item.
4. Download the issued certificate.
5. **Amend the ACL** (only when the RA Profile has an ACL selected): read
   the ACL's current certificate list, add the new certificate to it, and
   write it back. The connector then re-reads the ACL to confirm both the
   new certificate and everything that was already there are still present,
   and — if a concurrent edit is detected — makes one corrective re-write
   before giving up.

The certificate is returned as soon as it is issued, whether or not step 5
succeeds — see `meta_aclUpdateFailed` below for what happens when the ACL
step fails.

### Renew

DLM has no dedicated renewal API, so **renewing is re-issuance**: renewing
runs the identical pipeline above against the renewal request's own CSR.
A few consequences follow directly from this:

- A renewal request must supply a CSR. There is no way to renew "in place"
  from the previous certificate alone.
- **The previous certificate is left in the ACL** (when one is selected) —
  renewing only appends the new certificate; it never removes the old one.
  Retiring a superseded
  certificate from the ACL is a manual DLM-side action.

## 6. Identifying certificates

Presenting a certificate to the connector's identify operation looks it up
in DLM by group, keyspace, subject, issuer, serial number, and validity
dates. Three outcomes are possible:

- Exactly one match — the certificate is identified.
- No match — reported as certificate-not-found.
- More than one match — reported as not-identifiable (DLM holds more than
  one certificate consistent with what was presented; this is a DLM data
  condition, not a connector fault).

## 7. Certificate metadata attributes

Every issue, renew, and identify response can carry these metadata
attributes:

- **`meta_certId` (Certificate ID)** — the DLM certificate ID of the
  issued, renewed, or identified certificate. It always reflects the most
  recent operation; it is not cumulative across renewals.
- **`meta_aclUpdateFailed` (ACL Update Failed)** — present only when the
  ACL amendment step (issue/renew step 5 above) could not be completed or
  verified. It carries the ACL id, the certificate id, which stage failed
  (reading, writing, or verifying the ACL), and a short reason. **The
  certificate itself is still issued and still returned** — this attribute
  only means the ACL bookkeeping needs manual attention.

  **Manual remediation**: when you see `meta_aclUpdateFailed`, open the ACL
  named in the attribute in the DLM portal and confirm whether the
  certificate id from the attribute is present in its certificate list. If
  it is missing, add it manually. Alternatively, re-running the same issue
  or renew request performs the same fresh-read-and-append sequence again
  and often succeeds on retry if the condition that caused the failure
  (e.g. a concurrent edit) has cleared.

## 8. Unsupported operations

DLM's API does not support the following, so the connector answers them
with a not-supported error rather than attempting them:

- **Revoke** — DLM has no certificate revocation API.
- **CRL retrieval** — DLM has no CRL endpoint.
- **CA certificate / chain retrieval** — DLM has no API to hand back its CA
  certificates. **If you need DLM's CA certificates to appear as trusted
  issuers in ILM (for correct certificate validation status), an
  administrator must upload them to the ILM certificate inventory
  manually** — the connector cannot fetch or supply them automatically.
- **Registration** — DLM has no pre-registration API.
- Status/cancel polling for issue, register, and revoke — every DLM
  operation the connector performs is synchronous, so there is nothing
  asynchronous to poll or cancel.

## 9. Known limitations

These stem from the DLM API itself and are accepted, documented behavior
rather than defects:

1. **ACL updates cannot be made fully atomic.** DLM's ACL update replaces
   the whole certificate list rather than appending to it, and offers no
   locking. The connector narrows the resulting race (read, append, write,
   then verify and — if needed — one corrective re-write) but cannot
   eliminate it entirely: a certificate written by a different, concurrent
   editor that the connector never observed can, in rare cases, still be
   lost. Cases the connector can detect are surfaced as
   `meta_aclUpdateFailed` for manual remediation (see section 7); cases it
   cannot detect are, by definition, silent.
2. **A failure partway through issuance can leave DLM and ILM out of
   sync.** DLM has no idempotency keys, so the connector never retries the
   import/submit/approve steps automatically. If one of those steps fails
   or times out after DLM may already have received the request, the
   result is reported as a non-retryable "outcome unknown" error naming the
   stage that failed, rather than being retried blindly (which could create
   a duplicate certificate). A CSR or work item orphaned earlier in the
   pipeline is harmless and can be cleaned up in DLM at any time; a
   certificate that was issued but never confirmed back to ILM can be
   recovered using the identify operation or found directly in the DLM
   portal.
3. **The Authority connection check only proves reachability.** It
   confirms DLM answers over HTTPS at the configured Base URL; it does not
   and cannot validate the JWT or any DLM permission. Those problems only
   surface later — as persistently empty Keyspace / Issuance Profile / ACL
   selects on an RA Profile (see step 4), or as access-denied errors when a
   certificate is issued.
4. **DLM's rejection of an unresolvable Group ID is intentionally
   ambiguous.** DLM answers the same way for "the JWT is invalid or
   expired," "the JWT lacks permission for this Group ID/Keyspace/
   resource," and "the resource does not exist." The connector cannot
   distinguish these cases: during the RA-profile selects they all present
   as an empty option list, and during issuance as the same access-denied
   error. Diagnosing which one applies requires checking the JWT and its
   permissions in DLM directly.

## 10. Troubleshooting

| Symptom | Likely cause | Action |
|---|---|---|
| Keyspace / Issuance Profile / ACL select stays empty for a Group ID you know is correct | The JWT is invalid or expired, or lacks permission for the Group ID / Keyspace combination in use — DLM answers an unresolvable group the same way as a nonexistent one (see limitation 4), and the connector presents both as an empty option list | Check the JWT's validity and its permissions for that exact Group ID/Keyspace/resource combination in DLM; regenerate and re-store it in the ILM Secret if needed. The connector's DEBUG log confirms with `callback group did not resolve; returning no options` |
| Access-denied error (401-style) while issuing/renewing | Same causes as above, surfacing at issuance time — DLM reports invalid token, missing permission, and nonexistent resource the same way | Same JWT/permission checks as above |
| Authority shows unreachable, or issuance fails with an unreachable/connection error | DLM host is down, the Base URL is wrong, a network path or proxy is blocking the connection, or `TRUSTED_CERTIFICATES` on the connector does not include DLM's issuing CA | Verify the Base URL, confirm DLM is up and reachable from the connector's network location, and confirm the connector trusts DLM's TLS certificate |
| Issuance or a select fails as "throttled" | DLM is rate-limiting requests | Wait and retry — this is a retryable, transient condition; back off before retrying repeatedly |
| Issuance or renewal fails as "outcome unknown" | A network failure or timeout occurred after the request may already have reached DLM during import, submit, or approve | Do not blindly retry (it could create a duplicate certificate). Use the identify operation, or check the DLM portal directly, to determine whether the certificate was actually issued before deciding whether to reissue |
| Issuance fails as "validation failed" | The CSR is malformed, or the selected Keyspace/Issuance Profile/ACL no longer matches what DLM currently has (e.g. a profile was deleted or renamed in DLM after the RA Profile was configured), or the JWT Secret is not of type `jwtToken` | Re-check the CSR; re-open the RA Profile and re-select the Keyspace/Issuance Profile/ACL fields so they reload current DLM state; confirm the Secret type |
| `meta_aclUpdateFailed` appears on an otherwise successful issue/renew | The ACL could not be read, written, or verified — often a concurrent edit to the same ACL | Follow the manual remediation steps in section 7: check the named ACL in the DLM portal for the certificate id, add it manually if missing, or re-run the issue/renew request |
