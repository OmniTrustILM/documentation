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

## Request attributes

`RA Profile` defines the request attributes of its certificate service — what the requester fills in on the request form and where each value lands in the issued certificate. If you are new to request attributes, read the [Request Attribute](./request-attribute.md) concept first.

Each `RA Profile` can author its own **static set** of request attributes — see [Configure request attributes](../../quick-start/certificate-management/create-ra-profile.mdx#configure-request-attributes) for the authoring walkthrough.

The set the profile actually uses is the **resolved set**. The profile's **merge mode** decides how its static set combines with the request attributes its authority connector declares (`Static only`, `Connector only` or `Merge`), and the platform default set applies when the result is empty. See [Where request-attribute sets come from](./request-attribute.md#where-request-attribute-sets-come-from).

## External CSR validation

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

Requests that arrive through ACME, SCEP and CMP are validated the same way, but nobody reads the warnings: they are written to the log. A violation under strict validation is returned as the error of the protocol.

### Before you choose Strict

Under **Strict**, any violation rejects the request, so find out what your enrollment clients send before you switch a profile:

1. Keep the profile on **Lenient**, and let each client that submits its own CSR through the profile request a certificate: ACME, SCEP and CMP clients, and every REST integration other than the legacy client issue operation. Also renew a certificate without a new CSR: the renewal reuses the stored CSR, which is checked against the current set.
2. Read the warnings in the Core log, which records all of them. The issue form and the response of the issue, renew and rekey operations show only their own; a request created on its own, and requests through ACME, SCEP and CMP, return none. A warning names content the resolved set does not cover, a required value that is missing, or a value that fails a constraint. A warning that the validation could not be performed means that nothing was checked, not that the request passed.
3. Resolve each warning. For content the set does not cover, add a mapping to the definitions that the profile's [merge mode](./request-attribute.md#merge-mode) takes the resolved set from, or change the client so that it no longer requests it. For a missing or invalid value, correct the CSR or change the attribute's definition. Repeat until the clients' requests raise no warnings.
4. Switch the profile to **Strict**.

**Strict** also changes what happens when the profile's merge mode reads the request attributes of the authority connector and that lookup fails with an error: **Lenient** accepts the request unchecked, with a warning, and **Strict** refuses it. A connector that offers no request attributes is not an error; it [contributes an empty set](./request-attribute.md#merge-mode).
