---
sidebar_position: 8
---

# Permissions in the User Interface

:::info[New in 2.21.0]
The behavior described on this page is available from platform version 2.21.0.
:::

The administrator web interface uses your permissions to decide which menu entries to show and which actions to enable. For some actions on selected rows, the platform checks which objects you can act on when you submit the request.

:::warning[The server still decides]
The platform checks permissions on every protected request. An API request requires permission even when a control is hidden or disabled in the web interface. See [Authorization](authorization.md).
:::

## Hidden and disabled controls

Menu entries are hidden when their listing requirements are absent. An action gated by permission generally appears disabled, with a tooltip explaining the permission check. A permission check can also hide a control. Controls that need permission information are disabled while it loads.

The tooltip describes the result of the permission check.

- **You need the _action_ permission on _resource_.** The user profile has no resource-level grant for the action. For example, _You need the Update permission on Secrets._
- **Your permissions do not allow _action_ on this object.** The profile grants the action on the resource. The check for this object or a related resource denied it.

## Menu sections

The menu uses the `allowedListings` in your user profile. A menu group appears when at least one of its entries is visible. The platform includes Dashboard and Approvals in `allowedListings` by default. Individual dashboard views and controls such as the **Approvals** tab on a certificate have their own permission requirements.

A `list` grant on a resource or on at least one of its objects can make its menu entry visible. A `detail` grant alone does not add the entry. You can use a direct link to open an object when you have the permissions its detail page requires.

Group permissions and ownership can also make an entry visible.

- **Resources that can be assigned to a group and have no owner.** The `members` action on at least one group allows listing the resource.
- **Certificates, Keys and Secrets.** You can also see these entries when you hold the resource's `create` action, own at least one object of that resource, or have group-based list access to at least one of its objects. For the group case, you need the `members` action on an assigned group, with no explicit `members` denial on any of the object's groups.

For example, owning a secret makes the **Secrets** entry visible. The list shows the secrets your access allows. Seeing a key or secret in the list does not mean you can open it. See [Opening a key or a secret](#opening-a-key-or-a-secret).

## Operations on a resource

The web interface uses `permissions.allowedActions` in your user profile to check actions such as **Create**. This field contains resource-level grants. **Create** is disabled when the profile lacks the `create` action for the resource that owns the operation.

The platform checks permissions on selected rows according to the action.

- **Actions checked on each object.** An action such as **Delete** on a list of certificates or RA profiles can stay available when individual grants or ownership can permit it. The platform checks the selected objects when you submit the action.
- **Actions checked on the resource.** Operations such as **Delete** on the Keys or Secrets list require the resource-level action.

## Operations on one object

A detail page can request the allowed actions for the current object alongside the details. That answer takes into account resource grants, individual grants, [ownership](authorization.md#object-access-level-based-on-its-associations) and [group access](authorization.md#object-access-level-based-on-its-associations) as they apply to the action. The same control can be available on one object and disabled on another.

Controls that depend on the object answer wait for both the profile and that answer. If the permission request fails, they use the resource-level grants in the profile. If the request succeeds and omits the object, the interface leaves its object-specific actions unavailable.

Some operations also require a resource-level grant. Examples include renewing or revoking a certificate, and most key and secret operations. An operation can also require access to related objects, such as the authority of an RA profile. Some controls check permissions for multiple related objects, such as locations that a certificate can be pushed to.

### Opening a key or a secret

Ownership or group access can make a key or a secret visible in the list, but is not always enough to open it.

- **Secrets.** Opening a secret requires the `detail` action on the Secrets resource and the `members` action on the secret's source vault profile. Ownership and group access do not replace the `detail` grant.
- **Keys.** Opening a key requires the `detail` action on the key, which ownership or group access can provide. When the key belongs to a token, it also requires the `members` action on that token. Ownership or group access alone does not show the event history of its key items, which needs a `detail` grant on Keys.

## Allowed actions API

Read resource-level grants from the signed-in user's profile. The [Resource Management API](/api/core-other#tag/resource-management) reports allowed actions for specific objects in a separate request.

### User profile

[`GET /v1/auth/profile`](/api/core-auth#tag/authentication-management/GET/v1/auth/profile) returns the signed-in user's profile. The `permissions` object includes these fields:

| Field | Content |
|---|---|
| `permissions.allowedListings` | Resources the user may list, following the [menu rules](#menu-sections). |
| `permissions.allowedActions` | An array of entries with a `resource` and its granted `actions`. Each entry covers resource-level grants. Resources with no granted action are omitted. |

Use `allowedListings` for menu visibility and `allowedActions` for actions the interface checks at resource level.

### Allowed actions on objects

`POST /v1/resources/{resource}/objects/allowed-actions` reports, for each object, the actions the caller may run on it.

```json title="Request"
{
  "uuids": ["11111111-1111-4111-8111-111111111111"]
}
```

```json title="Response"
{
  "items": [
    {
      "uuid": "11111111-1111-4111-8111-111111111111",
      "allowedActions": ["delete", "detail", "enable", "update"]
    }
  ]
}
```

- Send 1 to 1,000 non-null UUIDs in `uuids`. Each distinct UUID is evaluated once.
- Objects the caller may neither list nor view, and objects that do not exist, are omitted.
- The response omits actions such as `create` and `list` that do not target an existing object. If different operations use the same action, the response uses the strictest permission check. The platform checks the actual request when it runs.
- The resource must support individual authorization for objects identified by UUID. Unsupported resources, an empty list, more than 1,000 entries or null entries return HTTP 422.

The allowed-actions request is separate from the detail response.

## Lists and group access

In platform 2.21.0, lists of certificates, keys and secrets use the same group rules as object access. An object reached through multiple allowed groups appears once and counts once in the list total.

An explicit `members` denial on any of an object's groups removes group-based access. The platform evaluates ownership and permission grants on the resource or object separately.
