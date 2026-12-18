---
sidebar_position: 3
---

# Enable EST for RA Profile

EST can be served in two ways:

- by an `EST Profile` with a default RA Profile, under the label of the EST Profile's name, and without a label when it is the system default;
- by an `RA Profile` with EST activated, under the label of the RA Profile's name, with the settings of the activated `EST Profile` and the issue attributes of the activation.

One EST Profile can serve several RA Profiles. Each RA Profile needs an authority connector that issues X.509 certificates. The examples below use an RA Profile named `devices`.

## Configure the `EST Profile`

Create the [`EST Profile`](est-profile.md) with the authentication policy and the other settings that the clients of the RA Profile need. It needs no default RA Profile when it serves only RA Profiles that activate it.

In the administrator interface, create and enable the profile under **EST Profiles**. If you use the [EST Profile API](/api/core-est#tag/est-profile-management/POST/v1/estProfiles), replace the example host, certificate file paths and UUID placeholders. This example uses `curl` 7.82 or later and a PEM client certificate registered for management API access:

```bash
ILM_URL=https://ilm.example.com
ADMIN_CERT=/path/to/admin.pem
ADMIN_KEY=/path/to/admin.key
TLS_CA=/path/to/tls-ca.pem

curl --fail-with-body --cacert "$TLS_CA" --cert "$ADMIN_CERT" --key "$ADMIN_KEY" \
  --json '{
    "name": "example-est",
    "authenticationPolicy": "vendorMtls",
    "trustedCaCertificateUuids": ["<trusted-ca-uuid>"]
  }' \
  "$ILM_URL/api/v1/estProfiles"
```

Copy the `uuid` from the response and [enable the profile](/api/core-est#tag/est-profile-management/PATCH/v1/estProfiles/{uuid}/enable). New profiles start disabled. Their EST routes return `404` until enabled.

```bash
EST_PROFILE_UUID='<est-profile-uuid>'
curl --fail-with-body --cacert "$TLS_CA" --cert "$ADMIN_CERT" --key "$ADMIN_KEY" \
  --request PATCH "$ILM_URL/api/v1/estProfiles/$EST_PROFILE_UUID/enable"
```

## Activate EST on the `RA Profile`

The name of the RA Profile becomes its EST label, so the activation is accepted only when the name:

- consists of letters, digits, `-`, `.`, `_` and `~`, and is not an operation name (`cacerts`, `csrattrs`, `simpleenroll`, `simplereenroll`, `serverkeygen`, `fullcmc`, in any letter case), `.` or `..`;
- is not the name of an `EST Profile`, since EST Profile names and the names of RA Profiles with EST activated share one namespace of labels. Once EST is activated, no `EST Profile` can be created with the name of the RA Profile.

Issue attributes are validated by the authority connector and applied to certificates issued through the RA Profile's label. Use [Get issue attributes](/api/core-ra-profile#tag/ra-profile-management/GET/v1/authorities/{authorityUuid}/raProfiles/{raProfileUuid}/attributes/issue) to find what the connector expects.

Open the RA Profile in the administrator interface and choose **Activate** on the **EST** protocol row. Select the enabled EST Profile and enter any issue attributes. To do the same through the [RA Profile API](/api/core-ra-profile), replace the authority and RA Profile UUIDs:

```bash
AUTHORITY_UUID='<authority-uuid>'
RA_PROFILE_UUID='<ra-profile-uuid>'
RA_URL="$ILM_URL/api/v1/authorities/$AUTHORITY_UUID/raProfiles/$RA_PROFILE_UUID"

curl --fail-with-body --cacert "$TLS_CA" --cert "$ADMIN_CERT" --key "$ADMIN_KEY" \
  --request PATCH --json '{"issueCertificateAttributes":[]}' \
  "$RA_URL/protocols/est/activate/$EST_PROFILE_UUID"
```

The response identifies the activated EST Profile and includes the RA Profile's EST URL:

```json
{
    "uuid": "<est-profile-uuid>",
    "name": "example-est",
    "estAvailable": true,
    "label": "devices",
    "estUrl": "https://ilm.example.com/.well-known/est/devices",
    "issueCertificateAttributes": []
}
```

EST clients append the operation to the URL, for example `https://ilm.example.com/.well-known/est/devices/simpleenroll`. Read the URL through the platform's public address so it has the correct scheme and host. The label returns `404` while either profile is disabled. To change the attached EST Profile or issue attributes, activate EST again with the new settings. Use `GET` on `$RA_URL/protocols/est` to read the current activation.

The active **EST** row shows the **Label** and **EST URL**.

## Deactivate EST

Deactivate EST on the RA Profile with `PATCH /v1/authorities/{authorityUuid}/raProfiles/{raProfileUuid}/protocols/est/deactivate`. Its label is then free, and requests to it are answered with `404`. An `EST Profile` cannot be deleted while RA Profiles have it activated, unless it is force deleted, which deactivates EST on all of them; see [Operations](est-profile.md#operations).
