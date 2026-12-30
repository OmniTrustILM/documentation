---
sidebar_position: 3
---

# Signing request attributes

A signing request attribute is a value of the signature that a request may set, such as the reason for signing or the place of a visible signature. The operator decides on the [Signing Profile](./configuration.md) which of them a request may set. The profile supplies the value of every attribute a request leaves out.

---

## What the operator fixes and what a request may vary

The formatting connector declares each attribute once, as one of two kinds:

- A **signing profile attribute** is set only by the operator, on the Signing Profile. A request that carries one is refused.
- A **signing request attribute** is set by the operator on the Signing Profile too, and a request may also carry it. Its profile value is the value a request inherits.

The connector puts related signing request attributes in a **permission group**, such as all the attributes that place a visible signature. The Signing Profile's **Allowed Signing Request Attributes** names what a request may set:

- A **group name** allows every signing request attribute in that group.
- An **attribute name** allows that attribute alone, whether or not it belongs to a group.

An empty list, the default, allows a request to set none.

## How a request and the profile combine

| Allowed by the profile | Sent by the request | Result |
|---|---|---|
| No | No | The profile value, or unset |
| No | Yes | Refused, even when the values match |
| Yes | No | The profile value, or unset |
| Yes | Yes | The request value |

A request may send some attributes of an allowed group and inherit the rest. An attribute that neither side sets takes the connector's own default.

The connector merges the request's values over the profile's and checks that the result is complete and consistent. Its rules may replace related values together, such as the profile's whole placement of a visible signature when a request places the signature in another way. Each connector's own documentation describes its rules.

---

## Checks

**When the profile is saved,** the platform refuses an allowed name that the connector declares neither as a group nor as a signing request attribute. The connector then checks that the profile's values fit together and that every value a signature still needs can come from the profile or from an allowed request.

**When a document is signed,** the platform refuses a request that carries:

- a signing profile attribute, or a name the connector does not declare;
- the same attribute twice;
- an attribute the Signing Profile does not allow;
- a value its definition refuses.

One refusal names every attribute it refuses and why, and leaves out the values. The connector then refuses a merged result it cannot complete or that contradicts itself.

---

## When a connector is upgraded

The attributes and groups come from the connector. A connector release can therefore change what an allowed group grants:

- A release can **add an attribute to a group** the profile allows. Requests can then set it without any change on the profile.
- A release can **rename a group.** The profile's entry then names a group the connector no longer declares, and requests that set the group's attributes are refused until the operator allows the new name.

Review the attribute listing of a new connector version before rolling it out, and adjust the profiles that allow its groups.

---

## Related pages

- [Configuration](./configuration.md) — the document-signing settings of a Signing Profile
- [ILM Native API](./native-signing-api.md) — how a request carries its attributes
