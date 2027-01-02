---
sidebar_position: 5
---

# Deployment on OpenShift

Use the Kubernetes Operator for a new deployment of the platform on OpenShift. Check the workload and edge requirements before installing the Operator. [Running on OpenShift](deployment-operator/custom-resources/platform.md#running-on-openshift) · [Operator installation](deployment-operator/installation.md)

## Before installing with Helm

Render the chart with `helm template` using the version, project and values you plan to install. Check the pod templates for all enabled workloads, including subcharts, init containers and Helm hook jobs. Keep rendered Secrets private.

- **Pod admission.** Confirm which security context constraints (SCCs) apply to the workloads' service accounts. An SCC such as `restricted-v2` uses project allocations for the container UID and pod `fsGroup`. For example, chart 2.20.0's bundled RabbitMQ sets `fsGroup: 999`, and the optional Time Quality Monitor sets a fixed UID and primary GID of `10001`. Use a project-compatible configuration or dependency when a fixed ID conflicts with the policy. [Red Hat SCC documentation](https://docs.redhat.com/en/documentation/openshift_container_platform/4.20/secure-security_context_constraints_pre_allocated_values)
- **Persistent storage.** Verify that the storage class provisions the required volumes and that each workload can write to its mounted storage with the IDs assigned to it.
- **Resources.** Check the project's quotas and limit ranges against the rendered requests and limits for the enabled workloads and installation jobs.

If the project's SCC rejects the RabbitMQ default in chart 2.20.0, add this override to your Helm values:

```yaml
messagingService:
  podSecurityContext:
    fsGroup: null
```

This omits the fixed `fsGroup` from the RabbitMQ pod template, allowing `restricted-v2` to assign a group from the project. Before applying the change, verify that your storage driver supports the required access and check the ownership of any existing RabbitMQ data volume.

## Configure the HTTPS endpoint

The chart's Ingress has no default host name, class or annotations from 2.22.0. Set `global.hostName`, `ingress.class` and the annotations of your controller. If you use an OpenShift passthrough Route, point it at a TLS-capable endpoint that terminates the connection. The chart's default API gateway backend serves HTTP. [Red Hat Route documentation](https://docs.redhat.com/en/documentation/openshift_container_platform/4.20/networking-nw_ingress_creating_a_passthrough_route)

At the TLS terminator, clear any caller-supplied value for the configured client certificate header on every request. For client certificate sign-in, request an optional certificate and set the header only from the TLS handshake. [Client Certificate Authentication](client-certificate-authentication.md)

## Install and verify

Follow the [Helm installation steps](deployment-helm/overview.md#installation) with your checked values and HTTPS configuration. Confirm that the platform workloads are ready, installation jobs have completed and persistent volume claims are bound. Sign in as an administrator at the public HTTPS address.
