---
sidebar_position: 2
---

# CVC Certificate

A `CVC` certificate is a card verifiable certificate as defined in BSI TR-03110 Part 3, used by ePassport and eID card infrastructures. It is a compact binary certificate that carries its own set of properties instead of X.509 extensions, and it is requested in the `CVC` request format.

## Properties

A `CVC` certificate has no serial number, no subject name and no X.509 extensions. It can carry extensions of its own, which the platform checks for being well formed. The detail of a certificate shows these properties in a section of its own.

- **Holder reference**, which names the holder and is the identity the CA signs. It is a 2 letter country code, a mnemonic of up to 9 printable characters and a 5 character sequence number of digits and upper case letters, for example `SEILMTERM00001`. The platform accepts printable ASCII characters when an operator states a holder reference, while a certificate that it reads may use any printable character of ISO/IEC 8859-1.
- **Authority reference**, which is the holder reference of the certificate that signed this one.
- **Role** of the holder: `cvca`, `dv-domestic`, `dv-foreign` or `terminal`.
- **Terminal type** and **access rights**, which state what a terminal may read from a card. The detail shows the terminal type (inspection system, authentication terminal or signature terminal) and the rights by name. The role, the terminal type and the access rights are also available as filters of the certificate inventory.
- **Effective date** and **expiration date**, which are whole days in UTC. The whole expiration date counts as valid.
- **Public key** of the holder, an elliptic curve key or an RSA key. A certificate of a Country Verifying CA carries the domain parameters of its curve, and a Document Verifier or terminal certificate uses those of its CVCA.

A `CVC` certificate is downloaded as raw DER only.

## Chain validation

A `CVC` certificate names its issuer by the holder reference of the issuer, not by a name, so its chain is found by comparing the authority reference of a certificate with the holder reference of the others. The platform checks each certificate of the chain, from the Country Verifying CA down to the holder certificate:

- The **validity**: whether the certificate is valid, not yet valid, expiring or expired. A link certificate of a Country Verifying CA is never expiring or expired.
- The **signature**, which is verified with the public key of the issuer.
- The **chain**, which is the issuers up to the trust anchor.
- The **authorization**: a terminal certificate may not exceed the access rights or the validity of its Document Verifier.

A certificate is invalid when its signature does not verify, when its chain is refused, or when a terminal certificate exceeds the rights of its Document Verifier. A certificate whose issuer is not known cannot be checked, so it stays `Not checked` unless its dates already make it expired, expiring or not yet valid. The platform does not use CRLs or OCSP for the type, because the format has no revocation, so a certificate is never `Revoked`.

## Requests

The request attributes of a `CVC` are fixed: the **Holder Reference** is the only one, and an `RA Profile` cannot change it. An `RA Profile` of an authority that issues only `CVC` certificates takes no request attributes, and the web interface offers the fixed attribute instead of the configured ones.

- **New certificate:** the platform builds the request from a key that it already holds and signs it through the token of the key, so the private key never leaves the token. The request names the authority reference of the CA that issues it and the holder reference that the operator states. The key is an elliptic curve key or an RSA key, and the request has no alternative key.
- **Renewal and rekey:** the client sends the request, because it carries the signature of the current key of the certificate in addition to the signature of the key of the request. A renewal keeps the key and a rekey uses a new key. Both keep the country code and the mnemonic of the holder reference, while the sequence number may change, as it normally does with a new key. The request must be authenticated by a certificate that is valid, so a request that follows an expired certificate is refused.

A `CVC` certificate is therefore never renewed automatically, because the platform builds no renewal request.

## Operations

A `CVC` certificate can be issued, renewed, rekeyed, validated, and checked for compliance, and a `CVC` that a discovery provider delivers is imported into the certificate inventory with its type. It cannot be revoked, pushed to a location, or enrolled through ACME, SCEP, CMP or EST.
