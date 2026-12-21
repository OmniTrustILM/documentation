---
sidebar_position: 7
---

# Authorization

Once user is properly authenticated and identified, internal authorization token is issued based on the roles and associated permissions that are assigned to the user.
The authorization token is used by internal services to evaluate authorization of identified user.

The authorization is evaluated using [Open Policy Agent](https://www.openpolicyagent.org/) policies (OPA).

The following diagram shows the interaction with the OPA:

```plantuml
@startuml
autonumber
participant "API Gateway" as API
participant "Auth Service" as Auth

API -> Core: Request with identification token
Core -> Auth: Identification token
Auth -> Auth: Identify user
Auth -> Auth: Assign roles and permissions
Auth --> Core: Authorization token
Core -> OPA: Evaluate authorization
OPA --> Core: Allow / Deny
Core --> API: 200 / 403

@enduml
```

For more information about the authorization policies, refer to [Auth OPA Policies](https://github.com/OmniTrustILM/auth-opa-policies).

## Object access level based on its associations

In addition to evaluation of object access based on individual assigned permissions for resource actions, user can be granted access to some object by its owner and group associations.

Ownership can grant permission for actions that the platform checks on the object. Operations that also check resource-level permission, such as certificate lifecycle operations and most key and secret operations, require that permission too.

A user's `Members` permission on a group can grant `List` and `Detail` access to objects assigned to the group when those actions are checked on the object. An explicit `Members` denial on any of an object's groups removes group-based access. The platform evaluates ownership and other permission grants separately.

In platform 2.21.0, lists of certificates, keys and secrets apply the same group rules. The administrator web interface uses profile and object permissions to decide which actions to offer. See [Permissions in the User Interface](permissions-in-the-ui.md).
