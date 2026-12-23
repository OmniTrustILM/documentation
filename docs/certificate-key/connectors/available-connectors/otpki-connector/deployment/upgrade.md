---
sidebar_position: 4
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Upgrade notes

The connector keeps no state, so an upgrade needs no migration. Keep the Secret with the login
password key and its value unchanged across upgrades.

After the upgrade, reconnect the `Connector` in the platform; until then pending requests are not
followed and discovery is not offered. A discovery that runs during a rolling upgrade can fail and
has to be started again. Both are described in
[Upgrading the connector](../overview.md#upgrading-the-connector), with the move from connector 1.1.x
to 2.x.

When a pod stops, it finishes the requests it is serving for up to 30 seconds, then flushes traces
for up to 5. The sample operator manifest allows 40 seconds. The chart keeps the Kubernetes default
of 30 seconds, so a request still running at that point can be cut off.
