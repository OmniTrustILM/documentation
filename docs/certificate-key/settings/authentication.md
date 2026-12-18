---
sidebar_position: 30
---

# Authentication

`Authentication` settings include options for customizing how authentication is handled, with a focus on managing OAuth 2.0 providers.

## OAuth 2.0 provider management

OAuth 2.0 providers can be managed using [OAuth2 provider settings API](/api/core-other#tag/settings/PUT/v1/settings/authentication/oauth2Providers/{providerName}).

Example of how to set a provider can be found in [Keycloak Integration Guide](../integration-guides/keycloak/provider-settings).

OAuth 2.0 providers support both sessions, that are useful for browser-based authentication, and also token-based authentication using `Authorization: Bearer` header that is useful for system-based integration.

## Username resolution

When a user authenticates with an OAuth 2.0 provider (browser session or `Authorization: Bearer` token), the platform identity is taken from a single token claim:

- If the provider setting `usernameClaim` is set, that claim is used.
- Otherwise the `username` claim is used.

The effective claim must be present as a non-empty string in the token claims (access token, ID token, or User Info response). There is no fallback: if the claim is missing, authentication fails.

The resolved claim value is the username under which the user is identified. When automatic registration is enabled (`createUnknownUsers`), the user is created with this username. Additionally, roles from the token's `roles` claim are registered automatically when `createUnknownRoles` is enabled.

:::info[Identity providers without a username claim]
Some identity providers, for example Microsoft Entra ID, do not issue a `username` claim and provide `preferred_username` instead. For these providers, set `usernameClaim` to `preferred_username` in the [OAuth2 provider settings](/api/core-other#tag/settings/PUT/v1/settings/authentication/oauth2Providers/{providerName}).
:::

:::warning[Changing the username claim of an existing provider]
The resolved username is the user's identity. Changing `usernameClaim` (or switching identity providers) changes the username resolved from tokens for existing users, but the platform does not rename accounts automatically. Existing users may no longer match on login if their new resolved username differs from their account name. Audit existing usernames for collisions and rename affected users before changing this setting.
:::

Issuer URLs must be unique across configured OAuth 2.0 providers — the provider is selected by the token's `iss` claim. If multiple providers share the same issuer URL, authentication is rejected.

## Allowed delegates

Allow a delegate when an integration presents an [access token issued on behalf of a user](../concept-design/architecture/access-control/identification.md#delegation-tokens). Set up delegation at your identity provider first. For Keycloak, follow [Delegate access through token exchange](../integration-guides/keycloak/delegation.md).

1. In **Settings → Authentication**, edit the OAuth 2.0 provider that issues the integration's tokens.
2. In **Allowed delegates**, enter the integration's exact identifier, such as `automation-client`. Press **Enter** to add it. Matching is case-sensitive and wildcards are unsupported.
3. Leave **Delegate claim** blank to use `client_id`, or enter the claim your provider uses inside `act`. For example, enter `sub` if the provider identifies the delegate solely by its subject. With Keycloak client delegation, prefer the client ID because the service account's subject can change when a realm is recreated.
4. Save the provider and test a request from the integration. In [Audit Logs](../logging/audit-logs.md#delegated-requests), confirm that the record names the user and the expected delegate.

To remove a delegate, remove its entry and save the provider. Changes apply on the next bearer request. An empty list rejects every delegation token from that provider.

You can also configure delegation through the [OAuth 2.0 provider settings API](/api/core-other#tag/settings/PUT/v1/settings/authentication/oauth2Providers/{providerName}). Include these fields in the complete provider configuration:

```json
{
  "allowedDelegates": ["automation-client"],
  "delegateClaim": "client_id"
}
```

ILM trims surrounding whitespace from allowlist entries and ignores empty entries. It rejects duplicate identifiers and identifiers longer than 255 characters. Omit `delegateClaim` to use `client_id` in the API. An explicit claim name must contain a non-blank string.

### Upgrading existing delegated integrations

Before upgrading to 2.21.0, identify integrations that already send tokens with an `act` claim. An upgraded Core instance returns HTTP `401` for these requests until you allow the delegate on the issuing provider. Pause delegated requests during the upgrade to avoid failed requests or missing audit attribution. Tokens without `act` continue to work as before.

1. Make a consistent [backup of your database and deployment configuration](../installation-guide/backup-recovery.md). Update log collectors and SIEM validation to accept [log record schema 1.2](../logging/log-record-structure.md#delegate) before upgrading Core.
2. Follow the [upgrade guide for your deployment](../installation-guide/upgrade-instructions.md). Finish upgrading every Core instance before saving delegation settings or resuming delegated requests. During a mixed-version rollout, older nodes cannot read saved provider settings that include delegation fields. They can also drop delegate attribution from incoming audit messages and fail to list or export stored records that contain a delegate.
3. Configure the allowed delegates, resume requests, and verify [audit attribution](../logging/audit-logs.md#delegated-requests).

If you need to downgrade, older Core versions cannot read provider settings saved with the delegation fields or stored audit records containing `actor.delegate`. Changing the provider alone leaves those audit records in the database. Keep a compatible Core version to read them, or export the records you must retain while 2.21.0 is running and restore the database and deployment configuration together from the pre-upgrade backup. Restoring the backup rolls back other ILM data and configuration changes made after it was taken. Downgrading restores the earlier behavior of ignoring `act`.
