---
sidebar_position: 5
---

# Configure OAuth2 Provider

In order to be able to use Keycloak for authentication, it must be configured in  [Authentication Settings](../../settings/authentication.md) as OAuth2 provider.

OpenID Endpoint Configuration can be found at `https://<KEYCLOAK_DOMAIN>/realms/ILM/.well-known/openid-configuration`. An excerpt from the configuration with relevant endpoints could look like this:

```json
{
    "issuer":"https://<KEYCLOAK_DOMAIN>/realms/ILM/",
    "authorization_endpoint":"https://<KEYCLOAK_DOMAIN>/realms/ILM/protocol/openid-connect/auth",
    "token_endpoint":"https://<KEYCLOAK_DOMAIN>/realms/ILM/protocol/openid-connect/token", ...,
    "end_session_endpoint":"https://<KEYCLOAK_DOMAIN>/realms/ILM/protocol/openid-connect/logout", ..., 
    "jwks_uri":"https://<KEYCLOAK_DOMAIN>/realms/ILM/protocol/openid-connect/certs",...
}
```

In the example, the name of provider will be set `keycloak`, authentication with JWT token will be enabled, only tokens with audience `ilm` will be accepted and the user will be logged out after 10 minutes. Since the client is of type OpenID Client, the scopes must include `openid` scope.

To create such provider, a request to the [Update OAuth2 Provider settings API](/api/core-other#tag/settings/PUT/v1/settings/authentication/oauth2Providers/{providerName}) should be made with following JSON body:

```json
{
    "issuerUrl": "https://<KEYCLOAK_DOMAIN>/realms/ILM/",
    "clientId": "ilm",
    "clientSecret": "ilm-client-secret",
    "authorizationUrl": "https://<KEYCLOAK_DOMAIN>/realms/ILM/protocol/openid-connect/auth",
    "tokenUrl": "https://<KEYCLOAK_DOMAIN>/realms/ILM/protocol/openid-connect/token",
    "jwkSetUrl": "https://<KEYCLOAK_DOMAIN>/realms/ILM/protocol/openid-connect/certs",
    "scope": ["openid"],
    "logoutUrl": "https://<KEYCLOAK_DOMAIN>/realms/ILM/protocol/openid-connect/logout",
    "postLogoutUrl": "https://<PLATFORM_DOMAIN>/administrator/",
    "audiences": ["ilm"],
    "sessionMaxInactiveInterval": 600
}
```

## Allow delegated integrations

To let an integration act on behalf of a user, follow [Delegate access through token exchange](delegation.md). That guide covers setting up the actor client in Keycloak and [allowing it in ILM](../../settings/authentication.md#allowed-delegates).
