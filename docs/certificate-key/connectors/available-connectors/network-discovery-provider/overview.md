---
sidebar_position: 1
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: "https://github.com/OmniTrustILM/ip-discovery-provider/blob/HEAD/docs/site/overview.md"
---

# Network Discovery Provider

|  |  |
|---|---|
| Version | `1.8.0` |
| Lifecycle | Active |
| Support | Official |
| Platform version | `^2.21.0` |
| Image | `hub.omnitrustregistry.com/ilm/ip-discovery-provider:1.8.0` |
| Helm chart | `oci://hub.omnitrustregistry.com/ilm-helm/network-discovery-provider`, version `1.8.0` |
| Source repository | [github.com/OmniTrustILM/ip-discovery-provider](https://github.com/OmniTrustILM/ip-discovery-provider) |


The Network Discovery Provider finds TLS certificates on the network. It connects to the hosts,
address ranges and subnets a discovery names, on the ports it names, completes the TLS handshake
far enough to read the certificate chain each server presents, and hands the certificates, and the
public keys they carry, to the platform.

It reaches whatever its pods can reach: inside the organization it finds certificates on
applications and sites that are not exposed to the internet, and with internet access it finds them
on any public address.

## What it connects to

- **Core** calls the connector to create and run discoveries.
- **The scanned targets.** The connector opens outbound TCP connections to every host and port a
  discovery names and speaks TLS on them. It sends no application data: it reads the certificates
  from the handshake and closes the connection. It needs no special network capabilities, only
  outbound TCP to the targets.
- **PostgreSQL** holds the runs of the v1 Discovery Provider and the certificates they found.

## Supported functions

The connector serves both generations of the Discovery Provider at one URL. The platform registers each
generation as a connector of its own.

| Item | Value |
|---|---|
| v2 interfaces | `discovery` v2 (feature `discoveryStopResume`), `attributes` v2, `info` v2, `health` v2, `metrics` v1 (feature `openMetrics`) |
| v2 resources | `certificates`, and `keys`: the public keys of the certificates found |
| v1 function group | `discoveryProvider`, kind `IP-Hostname`; deprecated |
| Targets | IP address, hostname, IP address range (`10.1.1.20-10.1.1.150`) and CIDR subnet (`172.16.1.0/24`), on single ports or port ranges; 443 when no port is given |
| Parallelism | Probes at once per discovery: 1 to 1000 for v2, 1 to 100 for v1 |

### Discovery v2 and v1

**Discovery Provider v2** is the current generation. Core drives a v2 discovery in slices: each call
asks the connector to scan the next part of the targets and returns what it found, together with a
checkpoint that Core keeps. Any replica of the connector can serve the next call, a discovery can be
stopped and resumed, and a run survives a restart of the connector.

**Discovery Provider v1** is deprecated and will be removed. A v1 discovery runs on the replica that
accepted it, from start to end, and stores its results in the connector's database until Core
collects them. The ILM operator registers v2 only; see
[Integration guide](integration-guide.md#registering-the-connector).

## Requirements

- ILM platform 2.21.0 or later for Discovery v2.
- PostgreSQL, reachable from the connector, with a user that may create a schema. The connector
  creates its schema (`network` by default) and migrates it on start.
- Outbound TCP from the connector's pods to the hosts and ports you intend to scan. A NetworkPolicy
  that restricts egress must admit them.
- Kubernetes on `amd64` or `arm64`, with the ILM operator 1.1.0 or later for the operator path.

## Sizing

The figures are estimates, not measurements.

| Item | Value |
|---|---|
| Replicas | 1 minimum, 2 for high availability |
| Requests of the connector container | CPU `50m`, memory `512M`; no limits |
| Database | `128Mi` to start with; it grows only with the results of v1 discoveries |

Memory, not CPU, is what a busy connector needs. Each v2 slice holds a page of results in memory:
across the default 32 concurrent slices that is about 240 MB when runs use parallelism 100, about
590 MB at parallelism 1000, and about 750 MB at parallelism 1000 with 10 MiB result pages, on top of
the connector's own footprint. Size the memory and the Java heap (`JAVA_OPTS`) for the largest runs
you expect, or lower `DISCOVERY_SLICE_MAX_CONCURRENT`; see
[Configuration](configuration.md#tuning-the-scanner).

The database figure assumes about 40,000 certificates found by v1 discoveries, at about 3 KiB each.
Discovery v2 keeps no results in the database.

## Limitations

- A v1 discovery is bound to the replica that accepted it. If that pod stops, the discovery stays in
  progress: by default Core marks it `Warning` after six hours and `Failed` after twelve. Create
  it again. Discovery v2 has no such limit.
- The connector reads only certificates that a server presents in a TLS handshake. It does not
  speak STARTTLS, so mail and directory services that upgrade a plain connection are not read.
- The proxy values of the Helm chart (`httpProxy`, `httpsProxy`, `noProxy`) do not route the
  scans; Java proxy properties in `JAVA_OPTS` do. See [Configuration](configuration.md#proxy).
- The image carries a reduced Java runtime. Java options that need a module outside it stop the
  connector from starting; see [Configuration](configuration.md#java-runtime).

## Further reading

- [Deployment](deployment.md)
- [Configuration](configuration.md)
- [Integration guide](integration-guide.md)
