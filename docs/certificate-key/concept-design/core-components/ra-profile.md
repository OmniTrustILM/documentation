---
sidebar_position: 7
---

# RA Profile

## What is `RA Profile`?

`RA Profile` is a representation of attributes that collectively provides a complete configuration of the certificate service which can be used by users and applications in a consistent and convenient way.

`RA Profile` provides an abstraction of the certificate management service configuration attributes:

- Certification Authority and its related information
- Certificate management technology-specific attributes
- Service-related configuration
- Access control configuration

Additionally, `RA Profile` uses the following attributes to identify the service:

- `RA Profile` Name
- Description

### Characteristics

Characteristics of `RA Profile` are:

- Binds the `Authority` and act as a specific certificate management service
- Configures the certificate specific attributes and defines the compliance rules and behavior
- Provide rules for issuing, renewing, and revocation of the certificate

### Process Flow

The following steps illustrate the process of requesting the certificate through the `RA Profile`:

1. `Client` requests the `RA Profile` to issue certificate providing the certificate signing request
2. `RA Profile` validates the certificate signing request against its configuration
3. `RA Profile` forwards the certificate signing request and related attributes to the `Authority Provider`
4. `Authority Provider` validates the certificate signing request and issues the certificate
5. `RA Profile` forwards the certificate to the `Client`

### Certificate Validation Settings

`RA Profile` can override platform certificate validation settings for certificates that are assigned to it. The following attributes are used to configure the certificate validation for the `RA Profile`:

| Name                                  | Description                                                                                                                                                         | Default Value |
|---------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------|
| **Platform Validation Settings Used** | If enabled, platform settings will be used for validation of certificates associated with the RA Profile, otherwise RA Profile settings will be used for validation | `enabled`     |
| **Validation Enabled**                | Enable or disable validation of certificates associated with the RA Profile                                                                                         | `disabled`    |
| **Validation Frequency**              | Validation frequency of certificates associated with the RA Profile specified in days                                                                               | Everyday      |
| **Expiring Threshold**                | How many days before expiration should validation status of certificates associated with the RA Profile change to `Expiring`                                        | 30 days       |

## Renewal settings

The **Renewal** section of an `RA Profile` decides whether its certificates get a [renewal window](./renewal-window.md) and whether they are renewed automatically. All settings are off by default.

| Name | API key | Description | Default Value |
|---|---|---|---|
| **Enable Renewal Window** | `windowEnabled` | Gives each certificate of the profile a policy window, computed from its validity period | `disabled` |
| **Window Start (% of validity)** | `windowStartPercent` | Share of the validity period after which the window starts, from 1 to 99 | 67 |
| **Window End (% of validity)** | `windowEndPercent` | Share of the validity period after which the window ends, from 1 to 99 and higher than the start | 80 |
| **Use Renewal Window From Certificate Authority** | `useAuthorityRenewalInfo` | Asks the certificate authority for the window of each certificate and refreshes it regularly; see [Renewal information from the certificate authority](./renewal-window.md#renewal-information-from-the-certificate-authority). Refresh requires the `Authority` connector to support renewal information, which the profile shows (`authorityRenewalInfoSupported`) | `disabled` |
| **Enable Automatic Renewal** | `autoRenewalEnabled` | Allows a trigger to [renew the certificates](./workflow/execution.md#renew-certificate) of the profile when their renewal is due | `disabled` |
| **Maximum Renewal Attempts** | `autoRenewalMaxAttempts` | How many failed automatic renewals of a certificate, or of a certificate in one location, are tried before automatic renewal stops for it, from 1 to 20 | 5 |

Editing the renewal settings requires `Detail` on the `Authority` and `Update` on the `RA Profile`. The settings are saved together: a request through the API that leaves a setting out returns it to its default.

Changing the settings takes effect at once on the issued, unarchived and unexpired certificates of the profile:

- Turning the window on, or changing its percentages while it is on, computes the policy window of every certificate whose window is missing or came from the policy. A window set by the certificate authority or forced by an administrator is kept.
- Turning the window off removes the policy windows.
- Turning the certificate authority window on schedules its certificates for a refresh. Turning it off stops the refresh and removes only windows set by the certificate authority. Those certificates fall back to a policy window if policy windows are enabled. Forced windows stay in place.
- The automatic renewal settings are read each time the [Certificate renewal due](./workflow/event.md#certificate-renewal-due-event) event fires.

Enabling automatic renewal does not renew anything by itself: it also needs a trigger on the **Certificate renewal due** event whose action runs a `Renew certificate` execution.

## Early renewal

An administrator can ask for the early renewal of certificates without revoking them, for example before a planned change of the CA. **Request early renewal** forces a [renewal window](./renewal-window.md) from now to now plus a **spread** on each eligible certificate. The window tells certificate holders when to renew. Configured ACME clients and automatic renewal can use it to schedule renewal. The spread distributes the renewals over time and goes from 1 hour to 30 days; the web interface proposes 24 hours. An optional **Explanation URL**, an absolute `http` or `https` URL of at most 2048 characters, is stored with the window. ACME clients can receive it without signing in. Use a URL safe to share with certificate holders and omit secrets or sensitive query parameters.

Early renewal can be requested for:

- **All certificates of an `RA Profile`**, from the **Renewal** section of the `RA Profile`. You need `Detail` on the `Authority` and `Update` on the `RA Profile`. The response gives the number of affected certificates.
- **Selected certificates**, from the certificate list. You need `Detail` on the certificate’s `RA Profile` and `Renew` on each certificate. The response counts ineligible certificates and certificates you lack permission to renew as skipped.

A certificate is eligible when it is issued, is unarchived and unexpired, and has no issued successor. Certificates issued later are not affected. Early renewal works whether or not the renewal window settings of the profile are on.

Each affected certificate gets an `Update renewal window` entry with the source `Forced` in its history, and the request is recorded in the audit log as `Request early renewal` with the spread and the explanation URL. Nothing is revoked and no approval is asked; the renewals that follow go through the approval rules of the `RA Profile` as usual.

A forced window stays when the `RA Profile` of the certificate changes, unless a CA window that starts earlier has already replaced it. See [Effective window](./renewal-window.md#effective-window).

## Request attributes

`RA Profile` defines the request attributes of its certificate service — what the requester fills in on the request form and where each value lands in the issued certificate. If you are new to request attributes, read the [Request Attribute](./request-attribute.md) concept first.

Each `RA Profile` can author its own **static set** of request attributes — see [Configure request attributes](../../quick-start/certificate-management/create-ra-profile.mdx#configure-request-attributes) for the authoring walkthrough.

The set the profile actually uses is the **resolved set**. The profile's **merge mode** decides how its static set combines with the request attributes its authority connector declares (`Static only`, `Connector only` or `Merge`), and the platform default set applies when the result is empty. See [Where request-attribute sets come from](./request-attribute.md#where-request-attribute-sets-come-from).

## External CSR validation

Request-attribute validation applies to [X.509 certificate requests](./certificate/certificate.md#certificate-type).

When a client supplies its own CSR (an external CSR), the `RA Profile` validates it against the resolved request-attribute set. The legacy client issue operation of the [legacy authority provider](../../connectors/provider-interfaces/authority-provider-legacy.md) is the exception: it passes the CSR to the connector unchecked, whichever mode is set. Two modes exist:

- **Strict** — non-compliant external CSRs are rejected.
- **Lenient** — non-compliant external CSRs are accepted; violations become warnings. The certificate is issued. The warnings are informational: they are returned as `requestAttributeWarnings` in the response of the REST issuance operations and shown on the issue form. See [Warnings under lenient validation](#warnings-under-lenient-validation).

Validation checks:

- every mapped field of a required attribute has a matching subject component, SAN entry, or extension in the CSR
- matched values satisfy the attribute's value constraints
- a whitelist pass, in both modes: anything present in the CSR — a subject component, SAN type, Key Usage, Extended Key Usage, or extension — that is not covered by the resolved set is a violation

:::warning[Strict mode needs a deliberately authored set]
The whitelist runs against the resolved request-attribute set, which depends on the profile's [merge mode](./request-attribute.md#merge-mode). When it falls back to the platform default set and that set was never edited, the built-in seed applies: six subject (RDN) attributes with no SAN types and no extensions, and a required Common Name. **Strict** then rejects any CSR that carries a SAN entry, an extension or another subject component, or that has no Common Name, so an ACME client that sends the name as a `dNSName` SAN is rejected. Enable strict mode only on profiles whose resolved set covers what your clients send; otherwise use **Lenient**.

Key Usage and Extended Key Usage are admitted by mapping an attribute to their own [typed targets](./request-attribute.md#mapping-targets); a new generic extension mapping for them is not accepted, while definitions saved earlier with one keep working. Other extensions that clients commonly place in a CSR, such as Basic Constraints, are [built in to the OID registry](../../settings/oid.md#built-in-certificate-extensions), so admitting them is a matter of mapping an attribute to them; no Custom OID entry is needed. Vendor-specific extensions, such as the [Microsoft certificate-template OIDs](../../settings/oid.md#windows--adcs-enrolment) sent by Windows autoenrolment, must be registered first.
:::

The mode is inherited along a chain: the profile's own setting, then the platform default, then **lenient** as the final fallback.

Configuration is per profile, in the web interface or API — see [Configure external CSR validation](../../quick-start/certificate-management/create-ra-profile.mdx#configure-external-csr-validation).

### Warnings under lenient validation

A warning is raised only for a CSR supplied by the client. A request the platform builds from a platform key never raises one. When the platform cannot check the request, because the connector's request attributes are unavailable, the request is accepted with a warning saying that the validation could not be performed.

The warnings are returned as `requestAttributeWarnings` in the response of the issue, issue-existing, renew and rekey operations. The field is also present in the response of the register operation but is always empty: registration is checked when the registered certificate is completed. The certificate is issued whether or not there are warnings.

For ACME, SCEP, CMP and EST requests, read validation warnings in the Core log. Under **Strict** validation, clients receive a protocol error.

### Before you choose Strict

Under **Strict**, any violation rejects the request, so find out what your enrollment clients send before you switch a profile:

1. Keep the profile on **Lenient**, and let each client that submits its own CSR through the profile request a certificate: ACME, SCEP, CMP and EST clients, and every REST integration other than the legacy client issue operation. Also renew a certificate without a new CSR: the renewal reuses the stored CSR, which is checked against the current set.
2. Read the warnings in the Core log, which records all of them. The issue form and the response of the issue, renew and rekey operations show only their own; a request created on its own, and requests through ACME, SCEP, CMP and EST, return none. A warning names content the resolved set does not cover, a required value that is missing, or a value that fails a constraint. A warning that the validation could not be performed means that nothing was checked, not that the request passed.
3. Resolve each warning. For content the set does not cover, add a mapping to the definitions that the profile's [merge mode](./request-attribute.md#merge-mode) takes the resolved set from, or change the client so that it no longer requests it. For a missing or invalid value, correct the CSR or change the attribute's definition. Repeat until the clients' requests raise no warnings.
4. Switch the profile to **Strict**.

**Strict** also changes what happens when the profile's merge mode reads the request attributes of the authority connector and that lookup fails with an error: **Lenient** accepts the request unchecked, with a warning, and **Strict** refuses it. A connector that offers no request attributes is not an error; it [contributes an empty set](./request-attribute.md#merge-mode).
