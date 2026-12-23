---
sidebar_position: 4
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: "https://github.com/OmniTrustILM/ip-discovery-provider/blob/HEAD/docs/site/integration-guide.md"
---

# Integration guide

The connector needs nothing prepared on the systems it scans: it only connects to them. This guide
registers it in the platform and runs a discovery through it.

## Registering the connector

The connector serves two generations of the Discovery Provider at one URL, and the platform registers each
generation as a connector of its own:

| Registration | Serves | Discovered from |
|---|---|---|
| v2 | Discovery Provider v2: resources `certificates` and `keys`, stop and resume | `GET /v2/info` |
| v1 | Discovery Provider v1, kind `IP-Hostname`; deprecated | `GET /v1` |

Register v2. The ILM operator registers it when its manifest keeps the `registration` block.
Register v1 yourself only if something still needs it. In the examples below the connector runs in
the namespace `ilm`; with Helm its Service is `network-discovery-provider-service`, with the
operator it is `network-discovery-provider`.

Through the API, with the Core API URL including its `/api` prefix:

```bash
# v2 generation; not needed when the operator registered it
curl -X POST -H "Content-Type: application/json" \
  --data '{"name": "Network-Discovery-Provider-v2", "version": "v2", "url": "http://network-discovery-provider-service.ilm.svc.cluster.local:8080", "authType": "none", "customAttributes": []}' \
  <ILM_CORE_API_URL>/v2/connector/register

# v1 generation (deprecated), only if still needed
curl -X POST -H "Content-Type: application/json" \
  --data '{"name": "Network-Discovery-Provider-v1", "url": "http://network-discovery-provider-service.ilm.svc.cluster.local:8080", "authType": "none"}' \
  <ILM_CORE_API_URL>/v1/connector/register
```

A connector registered through the API above, or by the operator, waits for approval. An
administrator approves it in the platform before a discovery can use it.

Through the ILM web interface, open **Connectors**, add a connector with the same URL and
authentication type **None**, and pick the **v2** tab, or the **v1** tab for the deprecated
generation. A connector added there is connected at once, with no approval step.

The connector accepts calls without authentication, so keep it reachable only from Core; see
[Deployment](deployment.md) for the NetworkPolicy to add.

An installation may already have a v1 registration, for example under the name
`Network-Discovery-Provider`. The platform refuses a second connector with the same name, whatever
its version, so give the v2 registration another name, for example `Network-Discovery-Provider-v2`;
with the operator, set it in `spec.registration.name`.

## Running a discovery

The user who creates the discovery needs permission to create certificates and to create keys, in
addition to permission for discoveries. Core checks each when it imports what the discovery found:
without one of them, the discovery ends in the state `Warning` and that half of the inventory is
not imported.

On the v2 registration, create a discovery in the platform:

1. Open **Discoveries** and add a discovery.
2. Choose this connector as the **Discovery Provider**, and the resources **Certificate** and
   **Key**.
3. On the **Connector Attributes** tab, fill in:
   - **Hosts**, required: one target per entry, as an IP address (`10.100.2.14`), a hostname
     (`www.example.com`), an address range (`10.1.1.20-10.1.1.150`) or a CIDR subnet
     (`172.16.1.0/24`). A subnet skips its network and broadcast addresses, except a `/31`, which
     scans both of its addresses, and a `/32`, which scans the one host it names.
   - **Ports**, optional: one port (`443`) or range (`9000-10000`) per entry; empty scans 443.
   - **Number of parallel executions**, optional: how many probes run at once, from 1 to 1000.
4. Create the discovery. Core drives it in slices and shows its progress. It can be stopped, resumed
   and canceled while it runs.

A discovery probes every combination of a host and a port, so a wide subnet with a wide port range is
a large scan: ports `1-65535` against a `/24` are over sixteen million probes. Narrow either side
where you can. A connector instance shares its limit on probes in flight between the discoveries it
serves, so a busy instance may run fewer probes at once than a discovery asks for.

The certificates a discovery finds go to the inventory, and the public keys they carry to the key
inventory. Each item records where it was found, as the address and port.

The certificate-discovery quick start on the documentation site,
[Create Discovery](https://docs.otilm.com/docs/certificate-key/quick-start/certificate-discovery/create-discovery),
shows the same steps through the API.

On a v1 registration, the discovery takes the kind `IP-Hostname` and the attributes
**IPs/Hostnames** (comma-separated), **Ports**, **All Ports?** and **Number of parallel
executions** (1 to 100), and discovers certificates only.

## Verification

- `GET /v2/health` on the connector reports `UP` with the state of the database connection;
  `/v2/health/liveness` and `/v2/health/readiness` serve the probes.
- `GET /v2/info` lists the v2 interfaces, including `discovery` v2 with `discoveryStopResume`.
- In the platform, the registration shows the connector as connected after approval.
- A discovery of a host you know serves TLS, for example a platform endpoint on port 443, completes with
  its certificate.

## Known limitations

- A v1 discovery is bound to the replica that accepted it. If that pod stops, the discovery stays in
  progress: by default Core marks it `Warning` after six hours and `Failed` after twelve. Create
  it again. Discovery v2 continues on another replica.
- The connector reads the certificates a server presents in a TLS handshake. It does not speak
  STARTTLS.
- The `HTTP_PROXY` and `HTTPS_PROXY` variables do not route the scans; see
  [Configuration](configuration.md#proxy).

## Troubleshooting

| Symptom | Cause and remedy |
|---|---|
| The pod restarts during start-up | The connector cannot reach the database or migrate its schema. The log names the cause: a wrong `JDBC_URL`, wrong credentials, or a user that may not create the schema. |
| Every target of a discovery counts as empty | Nothing listens on the given ports, the services there do not speak TLS, or a NetworkPolicy or firewall drops the connector's outbound traffic. |
| A sweep over an address range takes very long | Every unreachable address waits out the connect timeout. Lower `DISCOVERY_PROBE_CONNECT_TIMEOUT_MS`, narrow the targets, or raise the parallel executions. |
| Results calls are answered as busy and the discovery slows down | The instance serves `DISCOVERY_SLICE_MAX_CONCURRENT` slices already, or too many probes are stuck past their deadline. Add replicas, or see [Tuning the scanner](configuration.md#tuning-the-scanner). |
| The pod runs out of memory during large discoveries | Concurrent slices hold their result pages in memory. Raise the memory and the heap, or lower `DISCOVERY_SLICE_MAX_CONCURRENT`; see [Overview](overview.md#sizing). |
| No discovery provider is offered for a v2 discovery | The v2 connector is not approved under **Connectors**, Core is older than 2.21.0, or only the v1 generation is registered. Approve it, upgrade Core, or register v2 as shown in [Registering the connector](#registering-the-connector). |
