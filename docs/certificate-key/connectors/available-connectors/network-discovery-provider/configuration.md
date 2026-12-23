---
sidebar_position: 3
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: "https://github.com/OmniTrustILM/ip-discovery-provider/blob/HEAD/docs/site/configuration.md"
---

# Configuration

The connector reads its configuration from the environment. The Helm chart and the operator
manifest set it as described in [Deployment](deployment.md).

## Configuration reference


| Variable | Default | Chart value | Meaning |
|---|---|---|---|
| `JDBC_URL` | none, required | `database.*` | JDBC URL of the PostgreSQL database, for example `jdbc:postgresql://postgres:5432/ilmdb?characterEncoding=UTF-8`. |
| `JDBC_USERNAME` | none, required | `existingSecret`, key `username` | Database user. Read from a Secret. |
| `JDBC_PASSWORD` | none, required | `existingSecret`, key `password` | Database password. Read from a Secret. |
| `DB_SCHEMA` | `network` | `additionalEnv.variables` | Database schema the connector creates and uses. |
| `PORT` | `8080` | `service.port` | Port the connector listens on. Keep it equal to the Service port. |
| `JAVA_OPTS` | empty | `javaOpts` | Options passed to the Java virtual machine, for example `-Xmx768m`. See [Java runtime](#java-runtime). |
| `DISCOVERY_PROBE_CONNECT_TIMEOUT_MS` | `500` | `discovery.probe.connectTimeoutMs`, `300` in the chart | Milliseconds to wait for the TCP connection to a scanned target. |
| `DISCOVERY_PROBE_READ_TIMEOUT_MS` | `2000` | `additionalEnv.variables` | Milliseconds to wait between reads during the TLS handshake with a target. |
| `DISCOVERY_PROBE_TOTAL_TIMEOUT_MS` | `10000` | `additionalEnv.variables` | Milliseconds a single probe may take in total. |
| `DISCOVERY_SLICE_SCAN_BUDGET_MS` | `8000` | `additionalEnv.variables` | Milliseconds one Discovery v2 results call keeps starting probes. |
| `DISCOVERY_SLICE_MAX_CONCURRENT` | `32` | `additionalEnv.variables` | Discovery v2 results calls one instance scans at once. |
| `DISCOVERY_SLICE_MAX_PROBES_IN_FLIGHT` | `2000` | `additionalEnv.variables` | Probes one instance runs at once across all its results calls. |
| `DISCOVERY_SLICE_MAX_ABANDONED_PROBES` | `256` | `additionalEnv.variables` | Probes past their deadline one instance tolerates before it answers results calls as busy. |


The chart also sets `LOGGING_LEVEL_COM_OTILM` from `logging.level` (default `INFO`).

The chart and the operator manifest read the database credentials from a Secret; neither writes them
into the workload.

## Tuning the scanner

The defaults suit most installations. Every value must be positive.

- `DISCOVERY_PROBE_CONNECT_TIMEOUT_MS` drives the duration of a sweep over address space: every
  unreachable address waits out the whole value. The chart sets `300`, which keeps the sweep times
  of earlier releases; the connector's own default of `500` makes a long sweep about 1.7 times
  longer. Clear `discovery.probe.connectTimeoutMs` to use the connector default.
- `DISCOVERY_PROBE_TOTAL_TIMEOUT_MS` and `DISCOVERY_SLICE_SCAN_BUDGET_MS` together must not exceed
  `18000`, so that a results call answers within the 20 seconds Core allows it.
- `DISCOVERY_SLICE_MAX_CONCURRENT` bounds memory: each concurrent slice holds a page of results.
  Beyond it a results call is answered as busy and Core retries it. Lower it, or raise the memory
  and the heap, when the connector runs short of memory; see [Overview](overview.md#sizing).
- `DISCOVERY_SLICE_MAX_PROBES_IN_FLIGHT` bounds open sockets across all slices of an instance. A
  slice that finds none free launches fewer probes rather than failing. A slice that finds none free
  for its whole budget still launches one, so the limit can be exceeded by one probe per running
  slice.
- `DISCOVERY_SLICE_MAX_ABANDONED_PROBES` bounds probe threads blocked past their deadline, such as a
  host-name lookup that cannot be interrupted.

With the chart, set the variables other than the connect timeout through `additionalEnv.variables`;
with the operator, add them to `spec.env`.

## Health probes

The chart probes `/v2/health/readiness` and, at start, `/v2/health/liveness`; its liveness probe
on the same path is off by default (`image.probes.liveness.enabled`). The operator manifest sets
the liveness and readiness probes, and the operator adds a startup probe on the liveness path.

- Liveness and readiness reflect the application only. With the database down the pod stays ready:
  Discovery v2 does not use the database, and every replica shares it, so taking replicas out of
  rotation would stop v2 discovery without helping v1.
- `GET /v2/health` reports the database as a component of its own. With the database down the
  overall status is `DEGRADED` and the answer is still 200; it turns to 503 only when liveness or
  readiness fails. While the database is unreachable the answer takes up to 30 seconds, the
  connection timeout of the database pool, so give a client that checks it a longer timeout. The
  ILM operator's `Healthy` condition reads `/v2/health` with a 10-second timeout: while the
  database is down it turns `False` (`Degraded`) or `Unknown` (`NoAnswer`), and the pod stays
  ready.
- The report carries only the status of each component, never connection details.

Earlier charts probed the actuator paths `/health/liveness` and `/health/readiness`, which the
connector still serves.

## Proxy

The chart's `httpProxy`, `httpsProxy` and `noProxy` values, and the same values under `global`, set
`HTTP_PROXY`, `HTTPS_PROXY` and `NO_PROXY` in the container. The connector's Java runtime does not
read these variables, so with them alone the scans do not go through the proxy: the connector
connects to every target directly. The values are kept so that existing values files stay valid.

To send the scans through an HTTP proxy that accepts `CONNECT`, pass the Java proxy properties in
`JAVA_OPTS` (chart value `javaOpts`), for example
`-Dhttps.proxyHost=proxy.example.com -Dhttps.proxyPort=3128`, and list the hosts to reach directly
in `-Dhttp.nonProxyHosts`. Every probe then opens its connection through the proxy, so the proxy
must reach the targets and allow `CONNECT` to their ports.

## Java runtime

The image does not ship a full Java runtime. It carries one built with `jlink` that contains only the
modules the application resolves, plus `jdk.crypto.ec` for the elliptic-curve handshakes and
certificates the scanner meets.

This constrains `JAVA_OPTS`. An option that needs a module outside that set stops the connector from
starting rather than being ignored, for example a `-javaagent` APM agent whose own dependencies are
missing, remote JMX (`jdk.management.agent`) or an additional security provider. List the modules
that are present with:

```bash
docker run --rm --entrypoint sh hub.omnitrustregistry.com/ilm/ip-discovery-provider:<TAG> -c 'java --list-modules'
```
