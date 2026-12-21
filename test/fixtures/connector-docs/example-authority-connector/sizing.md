---
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: "https://github.com/example/example-authority-connector/blob/HEAD/docs/site/sizing.md"
---
Before.


These figures are measured.

| Resource | Value |
|---|---|
| Minimum replicas | `1` |
| Replicas for high availability | `2` |
| Ephemeral storage | `128Mi` |
| Persistent storage | None |
| Initial database size | `1Gi` |
| Scales with | Concurrent requests. |

| Container | Requests | Limits |
|---|---|---|
| `connector` | `cpu: 100m`, `memory: 256Mi` | `memory: 512Mi` |


After.
