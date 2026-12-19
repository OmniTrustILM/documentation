---
sidebar_position: 2
---

# CVC Certificate

A card verifiable certificate (CVC) is a compact certificate used by ePassport and electronic identity card systems. In the Extended Access Control hierarchy, a Country Verifying CA (CVCA) certifies Document Verifiers (DVs), and a DV certifies the terminals that read cards. See [BSI TR-03110 Part 3](https://www.bsi.bund.de/SharedDocs/Downloads/EN/BSI/Publications/TechGuidelines/TR03110/BSI_TR-03110_Part-3_V2-1.pdf?__blob=publicationFile&v=1#page=10).

## Find and inspect a CVC

In **Certificates**, set the **Type** filter to **CVC**. Narrow the results with **CVC Role**, **CVC Terminal Type**, or **CVC Access Right**. Open a certificate to see its CVC details:

| Property | Meaning |
|----------|---------|
| Holder reference | Identifies the certificate holder. |
| Authority reference | Matches the holder reference of the issuer. |
| Role | CVCA, domestic DV, foreign DV, or terminal. |
| Terminal type and access rights | Identify the terminal's purpose and which actions it is authorized to perform. |
| Effective and expiration dates | Whole days in UTC. The certificate remains within its validity period through the expiration date. |
| Public key | An elliptic curve or RSA key. For elliptic curves, DV and terminal certificates use domain parameters from their CVCA. |

CVCs use holder and authority references in place of X.509 subject and issuer names. They have no serial number and can carry CVC-specific extensions.

## Import and download

To add a certificate issued elsewhere, such as a foreign CVCA certificate, [import it from a file](../../../quick-start/certificate-management/import-certificates-and-keys.mdx#import-a-file). Use a separate DER file for each CVC certificate you need to import. Discovery also imports CVCs when the discovery provider supplies them. After a CVCA key rollover in the issuing authority, import the new CVCA certificate and its link certificate individually to inspect or validate them.

From the certificate details, choose **Download**, then **Download** in the dialog. The file contains a single raw DER certificate with the `.cvc` extension. Download the issuer certificates individually if you need the chain in another system.

## Chain validation

The platform matches each certificate's authority reference to the issuer's holder reference and checks the signatures. A complete chain reaches a self-signed CVCA in the inventory. This checks the chain held in the platform. Trust on a card depends on the trust points installed on that card.

Validation checks the effective and expiration dates, signatures, and issuer chain. A terminal's expiration date cannot go beyond that of its DV. When the DV and terminal have the same terminal type, the platform also checks that the terminal's access rights fit within the DV's. For different terminal types, the platform checks the validity dates but skips the access-right comparison because the rights have different meanings. For a CVCA link certificate, the validity check uses its effective date and ignores its expiration date. The other validation checks still apply.

When an issuer or a certificate higher in the chain is missing, the chain check reports **Not checked**. If the incomplete chain is the only issue, the overall status is **Not checked**. The platform preserves a date-based status of **Expired**, **Expiring**, or **Inactive**. Import the missing certificate and run validation again. The platform reports **Invalid** for a signature that fails verification or a chain whose issuer has an incompatible role. CVC validation uses no CRL or OCSP checks.

## Requests

### Issue a new CVC

1. Open **Certificates** and select **Create Certificate**.
2. Select **Request now** and an **RA Profile** whose authority issues CVCs. Under **Certificate Type**, choose **CVC** if the form offers other types.
3. Choose a **Key Source**.
   - **External** uploads a signed CV request for a key you manage outside the platform. The request supplies the holder reference and public key.
   - **Existing Key** lets the platform build and sign the request using the chosen RSA or elliptic curve key and its **Token Profile**. Enter the **Holder Reference** in **Request Attributes**. It uses a two-letter country code, a mnemonic of up to nine printable ASCII characters, and a five-character sequence of digits or uppercase letters, for example `ZZDEMO00001`. The authority must provide its issuer certificate so the platform can set the authority reference.
4. Fill in the required connector attributes and select **Create**. The authority's certificate profile determines the role, access rights and validity of the issued certificate.

The platform provides the **Holder Reference** field for the request it builds. The RA Profile does not define additional CVC request fields. Pre-registration requires an RA Profile that can issue X.509. With a CVC-only profile, use **Request now**.

When [issuing through the Client Operations API](/api/core-client-operations), use `"certificateType": "CVC"`. For an uploaded request, set `"format": "cvc"` and send its Base64-encoded DER in `request`.

### Renew or rekey a CVC

Open the current certificate and choose **Renew** to keep its key or **Rekey** to use a new key. Upload an authenticated CV request prepared outside the platform. Submit it while the current certificate is still within its validity period.

The request carries an inner signature made with the requested key and an outer signature made with the current certificate's key. Keep the country code and mnemonic from the current holder reference. You can change its five-character sequence. For the API, send the entire authenticated request, including the outer signature, as Base64-encoded DER in `request` with `"format": "cvc"`.

CVC renewals require this supplied request, so the platform does not renew them automatically.

## Supported operations

CVCs support issuance, import, download, renewal, rekey, validation, and compliance checks. Discovery requires a provider that delivers CVCs. The platform does not offer CVC revocation, push to a location, or enrollment through ACME, SCEP, CMP or EST.
