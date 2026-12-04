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

In case of owner association, if authorized user is the owner of accessed object, it has granted access for all actions that are checked on that object. Operations that also check the action on the resource as a whole, such as certificate lifecycle operations and most key and secret operations, still need that action.

In case of group associations, user permissions for action `Members` for resource `Group` is evaluated and checked if it is allowed for any group associated to accessed object. If it is true, user has granted access for `List` and `Detail` action on that object, unless the object is also assigned to a group on which the `Members` action is denied.

The web interface reflects these rules: it offers on each object the actions that ownership, group access and grants on that object allow. See [Permissions in the User Interface](permissions-in-the-ui.md).
