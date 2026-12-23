---
sidebar_position: 3
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# DNS-01

For DNS-01 the connector publishes a TXT record at `_acme-challenge.<name>`
and the CA reads it. Choose how the record gets there with
`data_dnsWriterType`:

| Writer | How the record is published |
|---|---|
| `external` | You publish it. The connector writes nothing. |
| `rfc2136` | Dynamic DNS update to a DNS server, signed with TSIG. |
| `acme-dns` | An acme-dns server. |
| `cloudflare` | Cloudflare DNS API. |
| `route53` | Amazon Route 53. |
| `azure` | Azure DNS. |
| `gcloud` | Google Cloud DNS. |

Behaviour common to all writers except acme-dns, which has its own rules
(see [acme-dns](#acme-dns)):

- A writer adds one TXT value with a TTL of 60 seconds next to any other value
  at the name, and removes only its own value when the authorization is done,
  when the order fails or ends, and when the order is cancelled. A wildcard and
  its apex share one name, so both values are present together.
- Concurrent orders for the same name are safe: the cloud writers use
  conditional writes with retries.
- Before the connector asks the CA to validate, it checks that the record is
  published. By default it asks every authoritative name server of the zone and
  waits until all return the value. See [Propagation](#propagation).
- At save, the authority's writer is checked where the provider allows a check
  that writes nothing. No probe record is created.

## The external writer

Nothing is written. The 202 answer carries the record names and values in the
certificate's metadata (`acmeChallenges`). Publish them by hand or with your
own automation. The connector notices the record once it is visible in DNS and
then starts its wait; see [Propagation](#propagation). The order stays in
progress until you publish it, and expires at the CA's own deadline.

## DNS writer secrets

Each writer has fields in the form and one secret, picked from ILM Secrets
(`data_dnsWriterSecret`). The connector requires the secret type shown:

| Writer | Secret holds | Secret type |
|---|---|---|
| `rfc2136` | TSIG secret | Secret Key |
| `acme-dns` | acme-dns password | API Key |
| `cloudflare` | API token | API Key |
| `route53` | Secret access key | API Key |
| `azure` | Client secret | API Key |
| `gcloud` | Service account JSON key | Generic |

A secret of another type is refused when the authority is saved.

## rfc2136

For BIND, Knot, PowerDNS and other servers that accept signed dynamic updates.

| Attribute | Meaning |
|---|---|
| `data_rfc2136Server` | Primary server, as `host:port`. Port 53 when omitted. |
| `data_rfc2136Zone` | Zone to update. Empty finds it from the record name. |
| `data_tsigKeyName` | Name of the TSIG key. |
| `data_tsigAlgorithm` | `hmac-sha256` (default), `hmac-sha384` or `hmac-sha512`. |

Create a TSIG key that may update only the `_acme-challenge` names (a BIND
`update-policy` with `subdomain` or `name` rules limited to TXT records).
Updates travel over TCP. The save checks that the server answers a signed
query.

## acme-dns

[acme-dns](https://github.com/joohoi/acme-dns) answers only the challenge
records of names that delegate to it. Register an account at the server, then
delegate every name with a CNAME to the registration's subdomain.

| Attribute | Meaning |
|---|---|
| `data_acmeDnsUrl` | Base URL of the acme-dns server. |
| `data_acmeDnsSubdomain` | Subdomain of the registration. |
| `data_acmeDnsUsername` | Username of the registration. |

The secret is the registration's password. Notes:

- acme-dns keeps only two TXT values per registration. Use one registration
  for each set of names that validate together. A wildcard and its apex share
  `_acme-challenge.<name>` and are validated one after the other; the
  connector holds at most one value it still needs for an order at a time.
  Orders that run at the same time for names on one registration can displace
  each other's value, so give each such set its own registration.
- acme-dns answers NXDOMAIN to a CNAME query for its own names. A caching
  resolver shared with the CA can therefore hide the TXT record for a short
  time. Set `data_propagationWait`, or do not share the resolver.

## Cloudflare

| Attribute | Meaning |
|---|---|
| `data_cfZone` | Zone name. Empty finds the zone from the record name. |

The secret is an API token. Create a token limited to the zone with the
permissions `Zone:Read` and `DNS:Edit`. The save only proves that the token
can list zones.

## Amazon Route 53

| Attribute | Meaning |
|---|---|
| `data_awsRegion` | Required by the form. The connector signs every request for `us-east-1`, whatever it says. |
| `data_awsHostedZoneId` | Hosted zone ID. Empty finds the zone from the record name. |
| `data_awsAccessKeyId` | Access key ID. |

The secret is the secret access key. The writer needs the access key ID and
secret access key of an IAM user: it supports neither a session token nor
instance or role credentials. Grant `route53:GetHostedZone`,
`route53:ListResourceRecordSets` and `route53:ChangeResourceRecordSets` on the
hosted zone, and `route53:ListHostedZones` and `route53:ListHostedZonesByName`
on `*` (these list actions cannot be limited to a zone).

Route 53 is a global service, and the connector signs its requests for
`us-east-1`. AWS China and GovCloud are not supported. Only public hosted
zones are used, and a TXT set with a routing policy (a `SetIdentifier`) at the
challenge name is not supported.

## Azure DNS

| Attribute | Meaning |
|---|---|
| `data_azTenantId` | Microsoft Entra tenant ID. |
| `data_azSubscriptionId` | Subscription ID. |
| `data_azResourceGroup` | Resource group of the zone. |
| `data_azZone` | Name of the DNS zone. |
| `data_azClientId` | Client ID of the app registration. |

The secret is the app registration's client secret. Assign the app the
"DNS Zone Contributor" role on the zone, or a custom role limited to reading
and writing TXT records.

## Google Cloud DNS

| Attribute | Meaning |
|---|---|
| `data_gcpProject` | Project ID. |
| `data_gcpZone` | Managed zone name (not its DNS name). Empty finds the zone by the record's DNS name. |

The secret is a service account JSON key, stored as a Generic secret. Grant
the service account `roles/dns.admin` on the project, or a custom role with
`dns.managedZones.list`, `dns.managedZones.get`, `dns.resourceRecordSets.list`,
`dns.resourceRecordSets.create`, `dns.resourceRecordSets.update`,
`dns.resourceRecordSets.delete` and `dns.changes.create`. Private zones are
skipped.

## CNAME delegation and `data_challengeZone`

Delegating the challenge names keeps credentials away from your main zone.
For every name, create once:

```
_acme-challenge.<name> CNAME <name>.<challenge zone>.
```

The connector follows the CNAME on its own, up to eight hops, and publishes
the record at its end. The writer has to be able to update the zone at the
target. Delegation also works for wildcards: `*.example.com` uses
`_acme-challenge.example.com`.

`data_challengeZone` does not change this behaviour. It only fills the
`info_cname` box with the CNAME to create for your zone.

## Propagation

Without `data_propagationWait`, the connector queries every authoritative name
server of the zone and triggers validation only when all of them return the
record. Triggering early is avoided on purpose: a failed validation invalidates
the order and counts against the CA's failure limits. When the authoritative
servers cannot be queried (a firewall blocks DNS, say), the connector does not
guess. It fails with a message asking you to set a propagation wait.

With `data_propagationWait` set, in seconds, the connector skips the query and
waits that long after publishing. With the `external` writer the wait starts
when the record is first seen in DNS. Use a wait when:

- the name servers are not reachable from the connector;
- the writer's provider confirms a change before every server serves it;
- a caching resolver shared with the CA could hold a stale negative answer, as
  with acme-dns above.

`ACME_DNS_RESOLVERS` (a connector setting, see the README) sets the resolvers
the connector uses to find the zone's name servers, follow CNAMEs and read
DNS-PERSIST-01 records.

## Windows DNS

The connector has no GSS-TSIG, so it cannot update a Windows DNS server
directly. Delegate a challenge zone to a server that accepts TSIG updates
(BIND, Knot, PowerDNS) or to a cloud zone, create the CNAME for every name as
above, and point `rfc2136` or the cloud writer at the challenge zone. The
Windows zone then holds only static CNAME records.

## RA profile DNS override

An RA profile can publish its records differently from its authority, for
example to send one business unit's names to another zone with its own
credentials. `data_raDnsWriterType` takes the authority's choices and
`authority` (the default), which uses the authority's writer. The profile has
its own copy of every writer field (`data_raRfc2136Server`,
`data_raCfZone`, `data_raAwsRegion`, and so on), its own secret
(`data_raDnsWriterSecret`) and its own `data_raChallengeZone`.

ILM makes no connector call when an RA profile is saved, so the override is
not checked then. It is checked when a certificate is issued: the issue call
fails before any order is placed, with a message naming the field, such as
`RA profile: DNS writer rfc2136 requires TSIG key name`.
