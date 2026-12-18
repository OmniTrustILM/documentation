---
sidebar_position: 5
---

# Configure OAuth2 Provider

Add Keycloak as an OAuth 2.0 provider in [Authentication Settings](../../settings/authentication.md).

Find the realm's OpenID Connect discovery document at `https://identity.example.com/realms/ILM/.well-known/openid-configuration`. Copy the issuer exactly as the discovery document reports it. For example:

```json
{
    "issuer":"https://identity.example.com/realms/ILM",
    "authorization_endpoint":"https://identity.example.com/realms/ILM/protocol/openid-connect/auth",
    "token_endpoint":"https://identity.example.com/realms/ILM/protocol/openid-connect/token",
    "end_session_endpoint":"https://identity.example.com/realms/ILM/protocol/openid-connect/logout",
    "jwks_uri":"https://identity.example.com/realms/ILM/protocol/openid-connect/certs"
}
```

This example creates a provider named `keycloak`, accepts tokens with the `ilm` audience, and sets a ten-minute idle timeout for browser sessions. Include the `openid` scope for OpenID Connect sign-in.

To create the provider through the [OAuth 2.0 provider settings API](/api/core-other#tag/settings/PUT/v1/settings/authentication/oauth2Providers/{providerName}), replace the example URLs and the confidential client secret with your own values. For an existing provider, follow [Concurrent changes](../../settings/authentication.md#concurrent-changes) and keep its other settings.

```json
{
    "issuerUrl": "https://identity.example.com/realms/ILM",
    "clientId": "ilm",
    "clientSecret": "<confidential-client-secret>",
    "authorizationUrl": "https://identity.example.com/realms/ILM/protocol/openid-connect/auth",
    "tokenUrl": "https://identity.example.com/realms/ILM/protocol/openid-connect/token",
    "jwkSetUrl": "https://identity.example.com/realms/ILM/protocol/openid-connect/certs",
    "scope": ["openid"],
    "logoutUrl": "https://identity.example.com/realms/ILM/protocol/openid-connect/logout",
    "postLogoutUrl": "https://ilm.example.com/administrator/",
    "audiences": ["ilm"],
    "sessionMaxInactiveInterval": 600
}
```

## Sign-in for applications

Create a separate public OpenID Connect client in the **ILM** realm for desktop clients and command-line tools. Keep the confidential `ilm` client for the platform's browser sign-in.

1. In Keycloak, create a client named `ilm-applications`. Turn **Client authentication** off and enable only **Standard flow** for authorization code sign-in. Select **S256** for PKCE in the client's advanced settings.
2. Enter the exact callback URIs specified by your applications under **Valid redirect URIs**.
3. Configure the [Audience and Username mappers](create-realm.md#configure-the-dedicated-scope) on the public client's dedicated scope. Include the audience that the platform accepts and the username claim selected on the provider. Enable both mappers for the access token. If you use Keycloak groups for ILM roles, configure their mapping into the access token too.
4. In the platform, [enable Application](../../settings/authentication.md#enable-a-provider-for-applications) on the Keycloak provider. Set **Display name** to `Keycloak`, **Public client Id** to `ilm-applications`, and **Application scopes** to `openid`.

If you configure the provider through the API, include the following fragment in the full provider update body. Preserve settings such as the confidential client ID, accepted audiences and allowed delegates. To keep the stored client secret, omit it from the request.

```json
{
  "applications": {
    "enabled": true,
    "name": "Keycloak",
    "clientId": "ilm-applications",
    "scopes": ["openid"]
  }
}
```

[Check the published metadata](../../settings/authentication.md#check-the-published-metadata) from the platform's public address before distributing the sign-in configuration.

## Allow delegated integrations

To let an integration act on behalf of a user, follow [Delegate access through token exchange](delegation.md). That guide covers setting up the actor client in Keycloak and [allowing it in ILM](../../settings/authentication.md#allowed-delegates).
