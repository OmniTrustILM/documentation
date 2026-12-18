---
sidebar_position: 5
---

# Platform

Platform settings represent general configuration of the platform.

Currently there are following platform settings categories:
- [Util](#util-settings)
- [Certificates](#certificates-settings)
- [Signing](#signing-settings)
- [Request Attributes](request-attributes.md) — stored in the certificates category
- [Appearance](appearance.md) — logos, brand colors and the default theme, stored in the branding category

## Util settings


| Name                  | Description                            | Required                                             |
|-----------------------|----------------------------------------|------------------------------------------------------|
| **Utils Service URL** | URL of the Utils Service, if available | <span class="badge badge--danger" size="s">NO</span> |
| **CBOM Repository URL** | Base URL of the CBOM Repository, without `/api`, for example `http://cbom-repository:8080`; required for the [CBOM synchronization](../concept-design/core-components/cbom.md#synchronization) | <span class="badge badge--danger" size="s">NO</span> |

### CBOM synchronization

The **Utils** tab also holds the settings of the [CBOM synchronization](../concept-design/core-components/cbom.md#synchronization). Clearing a field returns it to its default value.

| Name                                                                | Description                                                                                                                                                                                                                                                                            | Default Value |
|---------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------|
| **CBOM Sync Overlap (seconds)**<br/>`cbomSyncOverlapSeconds`        | How far before the start of the last successful sync run each run lists the CBOM Repository again, from 0 to 86400 seconds                                                                                                                                                             | 60 seconds    |
| **CBOM Sync Retries (runs)**<br/>`cbomSyncSkippedRetryRuns`         | How many later sync runs retry a document that could not be stored before it is permanently skipped, from 0 to 1000; `0` gives it up at the first failure                                                                                                                              | 3 runs        |
| **CBOM Sync Catch-up (documents)**<br/>`cbomSyncMaxIngestDocuments` | The number of `CBOMs` whose assets one sync run adds to the inventory in addition to those of the documents it has just stored, from 0 to 10000. These are `CBOMs` still waiting for their assets, such as uploaded ones. `0` turns this off, and uploaded `CBOMs` then stay `Pending` | 50 documents  |
| **CBOM Sync Skip Retention (days)**<br/>`cbomSyncSkipRetentionDays` | How many days after its last attempt a permanently skipped document stays among the [skipped documents](../concept-design/core-components/cbom.md#skipped-documents), from 1 to 3650; a document still retrying is never removed                                                       | 90 days       |

:::warning
Saving the **Utils** tab returns the values that can be set only through the API, listed below, to their defaults, except `cbomSyncAssetIngestEnabled`. If you have changed them, set them again through the API afterwards.
:::

:::note
The `utils` settings are stored as sent. An [Update platform settings](/api/core-other#tag/settings/PUT/v1/settings/platform) request that leaves a value out returns it to its default, and one that leaves out the **Utils Service URL** or the **CBOM Repository URL** clears that URL; without the CBOM Repository URL, the CBOM synchronization stops. Only `cbomSyncAssetIngestEnabled` keeps its stored value when it is left out. Send the whole `utils` section, as [Get platform settings](/api/core-other#tag/settings/GET/v1/settings/platform) returns it, together with your change.

The following values of the `utils` settings are set through the API:

| API key                           | Description                                                                                                                  | Default Value |
|-----------------------------------|------------------------------------------------------------------------------------------------------------------------------|---------------|
| `cbomSyncAssetIngestEnabled`      | Turns asset synchronization on or off; while it is off, sync runs still store new `CBOMs` but add no assets to the inventory | `true`        |
| `cbomSyncIngestRetryAfterSeconds` | How long a `CBOM` whose asset synchronization is running or has failed is left alone before it is tried again                | 1800 seconds  |
| `cbomSyncAssetBatchSize`          | How many cryptographic assets are added to or removed from the inventory in one step                                         | 100           |
| `cbomSyncPageSize`                | How many entries the platform reads from the CBOM Repository in one request                                                  | 1000          |
:::

## Certificates Settings

Certificate settings contains configuration of certificate validation behaviour that is applied to all certificates that does not have assigned any RA Profile or does not override these settings. The following options are available:

| Name                     | Description                                                                                   | Default Value |
|--------------------------|-----------------------------------------------------------------------------------------------|---------------|
| **Validation Enabled**   | Enable or disable validation of certificates                                                  | `enabled`     |
| **Validation Frequency** | Validation frequency of certificates specified in days                                        | Everyday      |
| **Expiring Threshold**   | How many days before expiration should validation status of certificates change to `Expiring` | 30 days       |

### Registration

The **Registration** section of the Certificates tab holds the platform defaults for [certificate pre-registration](../quick-start/certificate-management/register-certificate.mdx):

| Name                                | Description                                                                                     | Default Value |
|-------------------------------------|-------------------------------------------------------------------------------------------------|---------------|
| **Default Issuance Window (days)**  | Default issuance window in days, applied to a challenge-protected pre-registration that omits an explicit expiry | 7 days        |
| **Max Failed Attempts**             | Maximum failed challenge-verification attempts before the registration authorization locks     | 5             |

### Upload

In **Settings → Platform**, open the **Certificates** tab. Under **Upload**, turn on **Automatic Ownership** and save to make the importing or uploading user the owner of each new certificate. The switch is off by default.

- The setting covers manual uploads and [file imports](../quick-start/certificate-management/import-certificates-and-keys.mdx), including any new issuer certificates added with an imported chain. When an administrator uploads a certificate for another user in user management, the administrator is the uploader.
- If a [Certificate Uploaded trigger](../concept-design/core-components/workflow/event.md#certificate-uploaded-event) assigns or clears the owner, the trigger decides who owns the certificate. With the switch off, an upload starts without an owner unless a trigger assigns one.
- Certificates already in the inventory keep their owners. Certificates added through discovery or issuance follow their existing ownership rules.

In a deployment with multiple Core replicas, the replica that saves the change applies it immediately. Other replicas use the new value after their next settings refresh, which runs every 30 seconds by default. The `SETTINGS_CACHE_REFRESH_INTERVAL` environment variable sets this interval in seconds. Uploads processed before a refresh can still use the previous setting.

:::warning[Owner rights]
An owner can open and manage their certificate without general access to the inventory. This includes actions such as editing or archiving the certificate and deleting it when the inventory permits deletion. Enable **Automatic Ownership** only if uploaders should have these rights over the certificates they add.
:::

### Renewal Information

The **Renewal Information** section of the Certificates tab controls how often the platform refreshes the [renewal windows](../concept-design/core-components/renewal-window.md#renewal-information-from-the-certificate-authority) that certificate authorities suggest. The refresh itself is turned on per `RA Profile`, in its [renewal settings](../concept-design/core-components/ra-profile.md#renewal-settings); these values apply to every `RA Profile` that uses it. The web interface edits the intervals in hours and days; the API (`certificates.renewalInfo`) takes seconds.

| Name | API key | Description | Default Value |
|---|---|---|---|
| **Refresh Minimum Interval** | `refreshMinInterval` | Lower bound for the delay between two refreshes of a renewal window, from 60 to 604800 seconds | 1 hour |
| **Refresh Maximum Interval** | `refreshMaxInterval` | Upper bound for the delay between two refreshes of a renewal window, from 60 to 604800 seconds | 24 hours |
| **Refresh Default Interval** | `refreshDefaultInterval` | Delay between refreshes when the certificate authority gives no retry-after time, from 60 to 604800 seconds. The first refreshes of the certificates of an `RA Profile` are also spread over it | 6 hours |
| **Refresh Batch Size** | `refreshBatchSize` | How many certificates are asked about in one request to the connector, from 1 to 50 | 20 |
| **Refresh Re-check Interval** | `refreshRecheckInterval` | How long to wait before asking again about a certificate that the certificate authority does not know or has no advice for, from 3600 to 31536000 seconds | 7 days |

The minimum must not exceed the default, and the default must not exceed the maximum.

:::note
An [Update platform settings](/api/core-other#tag/settings/PUT/v1/settings/platform) request that carries the `renewalInfo` section replaces it as a whole: a value left out returns to its default. A request without the section leaves it unchanged.
:::

## Signing settings

The **Signing** tab holds the limits of the ILM Native API, the same for every Signing Profile.

| Name                                                  | Description                                                                                                                                                                                                                   | Default Value |
|-------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------|
| **Max Items per Request**<br/>`maxItemsPerRequest`    | How many items one request of the ILM Native API may carry, from 1 to 1000: the documents of a [content-signing](../../signing/content-signing/native-signing-api.md) request or the digests of a [raw-signing](../../signing/raw-signing/native-signing-api.md) request | 100           |
