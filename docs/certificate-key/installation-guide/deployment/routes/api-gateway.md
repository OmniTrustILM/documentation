---
sidebar_position: 3
---

# With the API Gateway

This is the default. The API gateway, Kong, knows all [public routes](index.md), so the edge sends every path to it.

## Trust the edge

Tell the API gateway the addresses of the edge. Use the smallest range that holds them, because the API gateway believes the [forwarded headers](edge-requirements.md#forwarded-headers) of every caller in it.

With Helm:

```yaml
apiGateway:
  trustedIps: "192.0.2.10/32"
```

With the Operator:

```yaml
spec:
  gateway:
    trustedIps: ["192.0.2.10/32"]
```

## Route everything to it

Send `/` to the Service of the API gateway: `api-gateway-service` with Helm, `api-gateway` with the Operator, port `8000`.

The Helm chart and the Operator can create this route as an Ingress or, for Gateway API, as an `HTTPRoute`. See [Let Helm or the Operator create the route](gateway-api.md#let-helm-or-the-operator-create-the-route) for the second one.

To create an `HTTPRoute` yourself, put it in the namespace of the platform. Replace the host name, the name of the `Gateway` and of its listener, and with the Operator the name of the Service. Replace `ssl-client-cert` when your platform uses another header:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: ilm
spec:
  parentRefs:
    - name: ilm-edge
      sectionName: https
  hostnames:
    - ilm.example.com
  rules:
    - matches:
        - path: {type: PathPrefix, value: /}
      filters:
        - {type: RequestHeaderModifier, requestHeaderModifier: {remove: [ssl-client-cert]}}
      backendRefs:
        - {name: api-gateway-service, port: 8000}
```

This route removes the client certificate header. When your edge [passes on client certificates](edge-requirements.md#client-certificate-header), configure that at the `Gateway` and remove the filter here, because it would also remove the header that the `Gateway` sets.

## What differs from the routes

The API gateway compares paths as plain text, so `/apix` also reaches Core, and it answers for every host name. It adds the headers `X-Forwarded-Path` and `X-Forwarded-Prefix`. Do not rely on any of this when you plan to turn it off.
