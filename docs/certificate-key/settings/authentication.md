---
sidebar_position: 30
---

# Authentication

`Authentication` settings include options for customizing how authentication is handled, with a focus on managing OAuth 2.0 providers.

## OAuth 2.0 provider management

Manage providers in **Settings → Authentication** or through the [OAuth 2.0 provider settings API](/api/core-other#tag/settings/PUT/v1/settings/authentication/oauth2Providers/{providerName}). See [Configure an OAuth 2.0 provider in Keycloak](../integration-guides/keycloak/provider-settings.md) for a setup example.

In **Authentication schemes**, choose **OAuth2 Flow** for browser sign-in, **JWT Bearer** for API requests with access tokens, or **Application** to [publish sign-in settings for applications](#sign-in-for-applications). You can use more than one scheme on a provider.

### Concurrent changes

If another administrator changes the provider while the edit form is open, a save may be refused. Reload the provider, review the current settings, and reapply your changes.

When using the API, read the [provider settings](/api/core-other#tag/settings/GET/v1/settings/authentication/oauth2Providers/{providerName}) and send the returned `ETag` value, including its quotes, in the `If-Match` header of the [update request](/api/core-other#tag/settings/PUT/v1/settings/authentication/oauth2Providers/{providerName}). If the tag has changed or the provider has been deleted, the API returns `412 Precondition Failed`. `If-Match: *` requires the provider to exist. An update without `If-Match` can overwrite concurrent changes.

The update replaces the provider's writable configuration. Include the settings you want to keep, such as allowed delegates. Omitting `applications` disables application sign-in. A provider read omits the client secret. Leave `clientSecret` out of the update to retain the stored secret. Changing only the secret leaves the `ETag` unchanged.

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

## Sign-in for applications

Applications such as desktop clients and command-line tools can discover where users sign in from the platform address. The platform publishes OAuth 2.0 Protected Resource Metadata ([RFC 9728](https://www.rfc-editor.org/rfc/rfc9728.html)) at a public URL for the API. An application can discover an authorization server there, sign the user in, and send the access token in the `Authorization: Bearer` header. The user's existing permissions still control what the application can do.

### Enable a provider for applications

1. Register a public client with your identity provider. Use the authorization code flow with PKCE and register the application's redirect URIs. For Keycloak, follow [Sign-in for applications](../integration-guides/keycloak/provider-settings.md#sign-in-for-applications).
2. In **Settings → Authentication**, open the OAuth 2.0 provider and select **Edit**. Under **Authentication schemes**, add **Application**. This also adds **JWT Bearer**. Keep the other schemes you use.
3. In **Sign-in for applications**, enter the public settings your applications need and select **Save**.

| Setting | API field | What to enter |
|---|---|---|
| **Application** | `enabled` | Publishes the provider when selected. The issuer must be an absolute HTTP or HTTPS URL with a valid host and without credentials, a query, or a fragment. In production, use the public HTTPS issuer that applications can reach. |
| **Display name** | `name` | The name applications display. The provider name is used by default. |
| **Public client Id** | `clientId` | The client ID that applications use, if you want to publish one. It must differ from the confidential client ID used for the platform's browser sign-in. |
| **Application scopes** | `scopes` | The scopes applications should request. Empty entries are rejected and duplicates are removed. |
| **Resource** | `resource` | Set this [RFC 8707 resource indicator](https://www.rfc-editor.org/rfc/rfc8707.html) only when the identity provider expects it. Use an absolute HTTP or HTTPS URI without credentials or a fragment. |

In the API, these fields are part of the provider's `applications` object. A provider with the object absent or disabled stays out of the public document. To disable discovery in the administrator interface, remove **Application** from the provider's schemes and save.

The provider's issuer and the application settings you enter are public. Use the issuer URL that the identity provider publishes and keep credentials and private addresses out of the published fields. The access token must satisfy the provider's audience checks and supply the [username claim](#username-resolution).

### Check the published metadata

Fetch the document from the platform's public address. This request needs no credentials:

```bash
curl --fail-with-body --silent --show-error \
  https://ilm.example.com/.well-known/oauth-protected-resource/api
```

With the example Keycloak provider enabled for applications, the response looks like this:

```json
{
  "resource": "https://ilm.example.com/api",
  "resource_name": "OmniTrust ILM",
  "authorization_servers": ["https://identity.example.com/realms/ILM"],
  "bearer_methods_supported": ["header"],
  "otilm_authorization_servers": [
    {
      "issuer": "https://identity.example.com/realms/ILM",
      "name": "Keycloak",
      "client_id": "ilm-applications",
      "scopes": ["openid"]
    }
  ]
}
```

`authorization_servers` and `otilm_authorization_servers` list the providers with application sign-in enabled, ordered by provider name. Both are empty when none is enabled. Applications that understand the ILM extension `otilm_authorization_servers` can also read the sign-in settings for each provider. It omits `client_id` and `resource` when they are unset and always includes the `scopes` list. The top-level `resource` uses the request's scheme, host, and port to identify the API.

### Discover the metadata from the API

When the platform's main API authentication layer refuses a request with HTTP `401 Unauthorized`, it includes the metadata URL in the `WWW-Authenticate` challenge. Try a protected API request without an access token:

```bash
curl --include https://ilm.example.com/api/v1/auth/profile
```

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer resource_metadata="https://ilm.example.com/.well-known/oauth-protected-resource/api"
```

If a bearer token was sent and refused, the challenge also retains the [RFC 6750 error parameters](https://www.rfc-editor.org/rfc/rfc6750.html#section-3) that describe the refusal. If the reported metadata URL uses an unexpected host or scheme, check the public address forwarded by your gateway.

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
