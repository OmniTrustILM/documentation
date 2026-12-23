---
sidebar_position: 3
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Integration guide

This guide assumes the OTPKI Connector is deployed, registered and approved in the platform, as
described in [Deployment](../deployment/index.md). It is written for the administrator who connects an OTPKI
installation to the platform, and covers the configuration in OTPKI, the configuration in the
platform, verification and troubleshooting.

## Before you start

Check the [requirements](../overview.md#requirements) and the
[compatibility](../overview.md#compatibility) of OTPKI and the connector.

## Steps at a glance

[Prepare OTPKI](otpki/index.md) in this order:

1. [Create role and permissions](otpki/create-role.md): creates the role for the connector and grants it the permissions it needs.
2. [Create OAuth client](otpki/create-oauth-client.md): creates the OAuth client the connector authenticates with, and puts the role into its token.
3. [Configure CA and profiles](otpki/configure-profiles.md): prepares the certification authority, the certificate profile and the end entity profile, and explains approvals, password expiration and ephemeral end entities.

Then [configure the platform](platform/index.md) to connect the prepared OTPKI:

4. [Create authority](platform/create-authority.md): stores the OAuth client credentials and connects OTPKI as an `Authority`.
5. [Create RA profile](platform/create-ra-profile.md): selects the certificate type and the OTPKI profiles, and configures how end entities are named.
6. [Discover certificates](platform/discover-certificates.md): brings the certificates that OTPKI already stores into the inventory, through the `Authority` from step 4. Optional.

## Verification

[Test integration](test-integration.md) runs the certificate lifecycle end to end, one check at a
time, so the first check that fails narrows down where the problem is.

## Troubleshooting

[Troubleshooting](troubleshooting.md) lists the problems most commonly seen during the setup and in
operation, by symptom, with their cause and resolution. The connector logs JSON; set `LOG_LEVEL` to
`DEBUG` for more detail, see [Configuration reference](../deployment/configuration.md).
