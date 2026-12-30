---
sidebar_position: 1
---

# Custom signing overview

Custom signing signs the data of one application domain in the format defined by that domain.
The security object of a passport chip, for example, is signed in the format that passport readers expect.
The platform signs with a key it manages, and a signature formatting connector builds the signature structure
around the signature value.

Use [document signing](../document-signing/overview.md) for documents that people read and exchange, such as contracts and invoices.

---

## What custom signing shares with document signing

A custom-signing [Signing Profile](../signing-profile.md) works as a document-signing profile does, and these pages describe both:

- [Families and levels](../document-signing/overview.md#families-and-levels), [document transfer modes](../document-signing/overview.md#document-transfer-modes) and the [request flow](../document-signing/overview.md#how-a-request-is-signed)
- [Configuration](../document-signing/configuration.md) of the certificate, the connector and the timestamp source
- [Signing request attributes](../document-signing/signing-request-attributes.md), which let a request vary the signature within limits the operator sets
- [ILM Native API](../document-signing/native-signing-api.md), which signs with the profile

The profile offers only the families that a connector declares for custom signing. Such a family follows the standards
of its own domain, which the connector's documentation lists.

---

## Connectors

[Available connectors](/docs/certificate-key/connectors/available-connectors) lists the signature formatting connectors.
The [MRTD SOD Formatting Connector](/docs/certificate-key/connectors/available-connectors/mrtd-sod-formatting-connector/overview), for example, serves the security object of machine-readable travel documents.
