---
sidebar_position: 3
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Integration guide

This guide assumes `digicert-connector` is already deployed and reachable
from your OmniTrust ILM platform. It is written for the ILM operator
configuring and using a DigiCert CertCentral authority through it, not for
someone deploying the connector itself — see the top-level
`README.md` in the repository for that.

## Registering the authority

Create an authority in ILM against this connector and fill in:

- **API key** — a CertCentral API key, stored beforehand as an ILM Secret of
  type `apiKey`, then picked from the list ILM shows (the field only offers
  secrets of that type). A CertCentral API key inherits whatever permissions
  the CertCentral user who created it has, so cut the key from a user
  holding only the roles this connector actually needs for ordering and
  managing certificates — never a full administrator key. CertCentral's
  **Orders** API key role covers orders, requests and certificates
  (CertCentral's glossary of API key roles), so it also lets the connector
  read the approval requests it tracks.
- **API base URL** — the CertCentral origin this authority talks to.
  Defaults to DigiCert's own production origin; only that origin, or one
  your deployment's `DIGICERT_ALLOWED_ORIGINS` configuration separately
  allows, is accepted. Anything else is rejected before the authority is
  ever used.
- **Container ID** (optional) — the numeric id of the division or
  sub-account this authority represents, if your CertCentral account uses
  one. Leave it blank to use the account's own default container. When set,
  it also scopes which products and organizations the RA-profile and
  certificate forms below can see.

ILM runs a connection check against these values before it saves the
authority. It succeeds as soon as either of two things the API key can do —
read account details, or list orders — works; if neither does, you'll be
told the key may be invalid or may simply lack the permission either check
needs.

## Creating an RA profile

An RA profile captures a reusable certificate-issuance policy for this
authority. Start by picking a **Product**: the list is populated live from
your CertCentral account's own catalog (scoped to the authority's container,
if one is set) and only ever offers products that accept a certificate
signing request — DigiCert's code-signing, document-signing and
hardware-provisioned products cannot be issued through this connector and
are never listed.

Choosing a product reveals that product's own options:

| Field | Applies to | What it does |
|---|---|---|
| Organization | Every product except domain-validated ones: OV, EV, Private SSL and X9 PKI for TLS. The account's catalog decides, by the product's type. | The validated CertCentral organization certificates under this profile are issued against. Only active organizations are offered. Not shown at all for a domain-validated product. |
| CA certificate | Only Private SSL products for which the account allows more than one private CA | The private CA that issues certificates under this profile. When the product allows one CA, orders use it without asking; when the catalog lists none, CertCentral's default applies. |
| Accept DigiCert's Certificate Subscriber Agreement | Only X9 PKI for TLS | Off until you turn it on. X9 PKI for TLS orders must accept DigiCert's Certificate Subscriber Agreement: with this on, every order placed under this profile accepts it, and while it is off, issuing is refused before anything is sent to CertCentral. |
| Maximum certificate validity (days) | Every product | This profile's own ceiling on certificate validity, from 1 to 199 days. CertCentral enforces each product's own real validity limit separately, server-side, at issuance; this connector has no per-product figure to check that against in advance, so the certificate actually issued can come out narrower than this ceiling if the chosen product's own limit is lower. |
| Signature hash | Every product | `sha256` (the default), `sha384` or `sha512`. |
| Allow validity override at issue time | Every product | Off by default. When on, the per-certificate validity field described under **Requesting a certificate** below has effect; when off, every certificate under this profile is issued for exactly this profile's own ceiling. |
| Allow a new order when the renewal window has closed | Every product | Off by default. Governs what happens when a renewal is requested after the original order's own validity window has run out — see **Renewing a certificate**. |
| Skip approval | Every product | On by default (the opposite of the two switches above). Asks CertCentral to skip its manual approval workflow on every order, reissue and revocation placed under this profile. For a revocation specifically, DigiCert only honors this for an API key with admin privileges; for an order or reissue, DigiCert's own documentation states no such condition. Either way, when CertCentral does not skip approval, the request waits for an administrator's decision in the CertCentral console — see **Waiting on validation or approval**. |

The product options above are not part of the profile's initial schema.
Choosing a product triggers the product picker's callback, and the connector
answers with the options that apply to that product — so the fields appear
once the product is selected, not before.

## Requesting a certificate

Issuing a certificate takes a certificate signing request (CSR); the
certificate's subject and subject alternative names come from the CSR
itself; nothing here lets you specify or override them.

IP addresses in the CSR, in its common name or subject alternative names,
are passed to CertCentral as they are. Private SSL and X9 PKI for TLS
document IP addresses; for any other product CertCentral decides, and its
own error reaches ILM when it refuses one.

Every RA profile also exposes a **Certificate validity (days)** field on the
issue form, but it only has any effect when that profile's own **Allow
validity override at issue time** switch is on — otherwise the value is
ignored and the certificate is issued for the profile's own ceiling
regardless of what you enter.

**A caveat worth knowing before you rely on this field**: it accepts any
value from 1 to 199 days on the form, not just values up to your specific
RA profile's own ceiling — a value above that ceiling is accepted when you
fill in the form and only rejected when you actually submit the request.
This is deliberate: the same field is shared by every RA profile and
product, so its form-level range can't be narrowed to one profile's own
ceiling without making it lie for every other profile. Enter a value at or
under the ceiling your RA profile actually sets, rather than trusting the
form's own range to stop you.

## Renewing a certificate

A renewal tries to extend the existing order first: if the requested
validity still fits inside that order's own remaining window, this is a
reissue against the same order — cheaper, and the fastest path. Once an
order's window has run out, what happens next depends on the RA profile's
**Allow a new order when the renewal window has closed** switch: on, a
fresh, separately billable order is placed instead; off, the renewal is
refused outright and you'll need to issue a new certificate.

A reissue shows as in progress until CertCentral issues it, including one
that skips approval: CertCentral validates it first.

CertCentral can also refuse the new order a renewal places: when the order
it renews is outside its renewal window, or has already been renewed,
because an order can be renewed only once. ILM shows each with its own
reason. For the first, issue a new certificate, or renew once the order is
within its renewal window; for the second, renew the certificate of the
order that renewed it.

## Revoking a certificate

A revocation needs a reason. CertCentral accepts five for the TLS/SSL
certificates this connector issues:

- `unspecified` (the default)
- `keyCompromise`
- `affiliationChanged`
- `superseded`
- `cessationOfOperation`

Four CRL-specific reason codes are refused outright by this connector,
before any request reaches CertCentral, because DigiCert's own revocation
endpoint does not accept them for this certificate family: `cACompromise`,
`certificateHold`, `privilegeWithdrawn` and `aACompromise`.

An optional **Revocation comments** note can be attached; CertCentral
discards it whenever the RA profile's **Skip approval** switch takes
effect, so it only ever shows up on a profile that uses the approval
workflow.

CertCentral does not revoke a certificate while a reissue of its order is
pending: cancel the reissue first, or revoke the certificate once the
reissue completes.

## Waiting on validation or approval

Domain control validation and CertCentral's own manual approval step both
happen entirely in the CertCentral console (or through CertCentral's own
approver email flow) — never in ILM. While either is outstanding, ILM simply
shows the certificate request as still in progress; there is nothing in ILM
that drives, previews, or shows which of the two is being waited on. Once it
is decided in CertCentral, ILM's next status check picks up the result: the
issued certificate, or a failure with a short, fixed reason.

While an operation is still open, ILM can cancel it, by the state
CertCentral reports for it:

- **An issue**: an order still `pending` or `waiting_pickup` is canceled,
  and one waiting for approval (`needs_approval`) has its request rejected.
  An order already being processed or issued is past the point where
  CertCentral allows canceling it, and one already rejected, canceled,
  revoked or expired has nothing left to cancel.
- **A renewal that reissued the same order**: a reissue still pending
  (`reissue_pending`) is canceled, which returns the order to the
  certificate it already has, and a reissue request still waiting is
  rejected. A reissue that has completed cannot be canceled: revoke the
  reissued certificate if it is not wanted.
- **A revocation**: a request still waiting for approval is rejected.

Once CertCentral has already decided the request, canceling it from ILM is
refused, with an explanation of why.

## Discovering certificates

A discovery reads the certificates of a CertCentral account into ILM's
inventory. It needs ILM platform 2.21.0 or later, which delivers discovery
results in checkpoints; an older platform is refused with a message saying so.

Create a discovery in ILM against this connector and fill in:

- **Authority** (required) — the DigiCert authority to reach CertCentral
  through. The discovery uses that authority's API key, base URL and container,
  so with a container set it reads only that container's orders. The list
  offers every authority in ILM; one that belongs to another connector is
  refused when the run starts.
- **Certificate status** — keep only active, expired or revoked certificates.
  Empty keeps all three. An order awaiting a reissue still holds its current
  certificate and is filed as active or expired by that certificate's expiry.
- **Products** and **Organizations** — keep only the orders of the picked ones.
  The lists are offered once the authority is picked and cover everything its
  container may order, not only the products this connector can issue. Empty
  keeps every one.
- **Domains** — keep only orders whose common name or any DNS name contains one
  of the domains you enter, such as `example.com`.
- **Skip renewed orders** — leave out orders that have been renewed.
- **Expires from / to** and **Created from / to** — keep only certificates that
  expire, or were created, on or between the dates. Either end may be left open.
  An order's certificate counts from when the order was placed or, if issued
  later, when its status changed; a reissued certificate from when it was
  issued. CertCentral records no issue time for a duplicate: with Created
  from, every issued duplicate of the selected orders is read; with only
  Created to, a duplicate counts from its request.
- **Include reissued and duplicate certificates** — on by default. Also
  discovers the certificates of an order's reissues and duplicates.

Orders placed while a discovery runs are not part of it; run it again to pick
them up.

### Discovery window

The discovery's run settings or schedule choose its window:

- **Full** — every certificate the attributes select.
- **Since the last successful run** — for a scheduled discovery: only what was
  created since the previous run succeeded.
- **Lookback** — only what was created in the last period, such as 7 days.

The connector widens the start ILM sends by 15 minutes, so a certificate
created just before it is not missed. A certificate read twice is not
duplicated.

**What a windowed run reads.** A run with a window start reads:

- the orders placed since the start;
- the older orders whose status changed since the start, such as an OV or EV
  order issued after validation. CertCentral reports status changes by whole
  days in its own time zone, so the run reads from the day before the start
  and may read a few certificates more.

With reissued and duplicate certificates included, it also reads the reissues
and duplicates of every selected order: the reissues issued since the start,
and every issued duplicate, as CertCentral records no issue time for a
duplicate. This part grows with the account, not the window. An older certificate that expires is
not read again: ILM's certificate status checks cover it.

**Created range and window combine.** The later start and the earlier end
apply, and an empty overlap discovers nothing.

| Goal | Settings |
|---|---|
| Daily delta | Schedule daily, window Since the last successful run |
| Rolling lookback | Window Lookback, such as 7 days |
| Everything | Window Full |
| Created after a date | Created from |
| Created before a date | Created to |
| Created between two dates | Created from and Created to |
| Expiring soon | Expires from and Expires to, status Active |
| Combinations | Any of the above together |

## Known limitations

- **No CRL retrieval, and no CA-certificate (chain) retrieval.** Both are
  recognized operations that answer "not implemented": no endpoint for
  either is documented in the CertCentral reference this connector is built
  against.
- **Four revocation reasons are refused**: `cACompromise`,
  `certificateHold`, `privilegeWithdrawn` and `aACompromise` — see
  **Revoking a certificate** above for the five that are accepted.
- **The issue-time certificate validity field's range is not narrowed to
  your RA profile's own ceiling** — see **Requesting a certificate** above.
- **Orders are always paid from the account balance**: an account without
  balance billing cannot order through this connector.
- **An EV order needs an organization already validated for EV**: for an
  organization never submitted for EV validation, CertCentral needs a
  verified contact, which this connector does not send.
- **Certificate validity is capped at 199 days for every product**,
  including Private SSL and X9 PKI for TLS, whose own limits can be longer.
- **Domain validation uses CertCentral's default method, email**: this
  connector does not choose DNS or HTTP validation.

## Troubleshooting

When CertCentral rejects a call, the error ILM shows ends with `CertCentral
reported:` followed by CertCentral's own code in square brackets and its
message, for example `CertCentral reported: [dns_invalid_domain] The domain is
invalid. Make sure the domain string is correct.` The same entries are in the
error's `properties.upstreamErrors`. Start there: the message is often the
whole answer. A message over 400 characters is cut and no more than ten
entries are shown, and the error says so when it has done either.

| Symptom | Likely cause | What to do |
|---|---|---|
| Authority connection check fails | The API key is invalid, or it lacks permission to read account details or list orders (whichever the check tried). | Confirm the key is active in CertCentral and has at least one of those two permissions. |
| Authority connection check, or any operation, reports the API base URL as not an allowed origin | The base URL names a CertCentral origin this deployment has not allowlisted. | Use the default origin, or have the connector's operator add yours to `DIGICERT_ALLOWED_ORIGINS`. |
| An operation reports the configured API key as rejected | The key is invalid, inactive, or has been revoked in CertCentral. | Issue a new API key in CertCentral and update the authority's Secret. |
| An operation reports the API key as forbidden | The key lacks a CertCentral role the operation requires. | Grant the missing role to the key in CertCentral, or configure a key that already has it. |
| Creating an RA profile fails once you pick a product that requires an organization | No CertCentral organization is assigned to this authority's container (or to the account at all). | Add a validated organization to that container in CertCentral, or point the authority at a different container. |
| A renewal is refused because its order's window has closed | The RA profile's "Allow a new order when the renewal window has closed" switch is off. | Turn that switch on for future renewals, or issue a new certificate now. |
| A renewal is refused because the order is outside its renewal window | CertCentral does not allow renewing the order yet, or any longer. | Issue a new certificate instead, or renew once the order is within its renewal window. |
| A renewal is refused because the order has already been renewed | An order can be renewed only once. | Renew the certificate of the order that renewed it. |
| Canceling an issue, renewal or revocation is refused | CertCentral already approved or rejected the request, or the order is past the point where CertCentral allows canceling it, before the cancellation reached it. | Check the operation's current status; if it was rejected, it is already stopped, if approved, act on the result instead (revoke an unwanted certificate, for example). |
| An operation intermittently fails with a rate-limit error | CertCentral is throttling this connector's API key. | Wait and retry; this failure is safe to retry as-is. |
| An operation fails with `DigiCert CertCentral did not answer in time` | CertCentral did not answer within the time the connector waits, 30 seconds by default. Placing an order can be slow, because CertCentral validates the domains before it answers. The request was sent, so for one that places or changes something (an order, a reissue, a revocation, a cancellation) CertCentral may have processed it anyway, and the operation can have succeeded although ILM shows a failure. | Do not repeat it straight away: CertCentral can still be working on the request after the connector has stopped waiting for it. Look in CertCentral for the order, reissue or revocation the request would have made, on its Orders page and, for a request waiting for approval, its Requests page. If it is there, decide what to do with it (let it finish, or cancel it) before trying again, so you are not billed for two. If it is not there, look again a few minutes later before trying again: not finding it at once does not prove the request failed. If it keeps happening for requests that are valid, check CertCentral's own status, and ask whoever runs the connector whether `DIGICERT_OPERATION_TIMEOUT` is sensible next to ILM's own timeout for calling connectors (see the top-level `README.md`). |
| An operation fails with `could not connect to DigiCert CertCentral`, an upstream error, or a "cannot be used" error | The connector could not reach CertCentral (the connection was refused, the name did not resolve or the certificate did not verify, and nothing was sent), the connection broke after the request may have been sent, CertCentral returned a server error, or it returned a response this connector could not parse. | Retry later; if it persists, check CertCentral's own status, the configured API base URL and the network path from the connector to CertCentral. If the operation placed or changed something and ILM does not retry it for you, check CertCentral for its effect before you repeat it, as for `did not answer in time`. |
| An error does not say why CertCentral refused a call | CertCentral's response carried no message the connector could show. | Ask whoever runs the connector to turn on `DIGICERT_LOG_BODIES` for a short time and repeat the operation. It logs the exchange, which includes customer domain names and organization contact details, so it is for time-boxed debugging only and must not be left on where logs are shipped to an aggregator. |
| A certificate request stays in progress in ILM although CertCentral has already decided it | ILM checks a request's status only for a connector that advertises status checking, and reads that from the connector only when the connector is registered, edited or reconnected in ILM. A registration made before a connector version that advertises it never checks. | Reconnect the connector in ILM. A request that was already waiting is not checked again: do not resubmit it, since its order already exists in CertCentral; download the certificate there and upload it to ILM instead. |
