---
sidebar_position: 1
sidebar_label: "ILM operator"
mdx:
  format: "md"
parse_number_prefixes: false
custom_edit_url: null
---

# Deploy with the ILM operator

The ILM operator renders the Deployment, Service and ServiceAccount from one `Connector` resource
and registers the connector with ILM Core once it runs.

Deploy the connector into the namespace of ILM Core, or into the namespace of the proxy that calls
the connector. The operator also renders a NetworkPolicy for the connector, enabled by default,
that admits traffic to the connector's Service port only from pods in the connector's own namespace
and from the operator's pods. When Core runs in another namespace, its calls are dropped until you
allow them: add a NetworkPolicy of your own that selects the connector's pods
(`app.kubernetes.io/name=otpki-connector`) and admits Core's namespace on port 8080, since
NetworkPolicies add up, or set `spec.networkPolicy.enabled: false` and manage the isolation
yourself. The operator's policy offers no setting to admit further namespaces.

1. Create the Secret with the login password key described in
   [Login password key](index.md#login-password-key), `otpki-connector-secret`, in the target namespace.
   The sample maps its key `login_password_key` to `OTPKI_LOGIN_PASSWORD_KEY` through
   `spec.secretRefs`.
2. Save the manifest below as `otpki-connector.connector.yaml` and replace its placeholders: the
   namespace, the image tag, the image pull secret and the Core API URL, which includes the `/api`
   prefix. To use a proxy or `TRUSTED_CERTIFICATES`, add their entries to `env` and `secretRefs`.

   ```yaml
   apiVersion: otilm.com/v1alpha1
   kind: Connector
   metadata:
     name: otpki-connector
     namespace: <NAMESPACE>
     labels:
       app.kubernetes.io/part-of: ilm-platform
   spec:
     image:
       repository: hub.omnitrustregistry.com/ilm-private/otpki-connector
       tag: "<IMAGE_TAG>"
       pullPolicy: IfNotPresent
       pullSecrets:
         - <PULL_SECRET_NAME>
     strategy:
       type: Recreate
     service:
       port: 8080
       type: ClusterIP
     securityContext:
       runAsNonRoot: true
       readOnlyRootFilesystem: true
     resources: {}
     lifecycle:
       terminationGracePeriodSeconds: 40
     volumes:
       - name: tmp
         mountPath: /tmp
         emptyDir:
           medium: Memory
           sizeLimit: 64Mi
     env:
       - name: PORT
         value: "8080"
       - name: LOG_LEVEL
         value: "INFO"
       - name: OTEL_SERVICE_NAME
         value: "otpki-connector"
       - name: TRACING_SAMPLING_PROBABILITY
         value: "1.0"
     secretRefs:
       - name: otpki-connector-secret
         type: env
         keys:
           - secretKey: login_password_key
             envVar: OTPKI_LOGIN_PASSWORD_KEY
     probes:
       liveness:
         path: /v2/health/liveness
         initialDelaySeconds: 10
         periodSeconds: 10
         failureThreshold: 3
       readiness:
         path: /v2/health/readiness
         initialDelaySeconds: 5
         periodSeconds: 10
         failureThreshold: 3
       startup:
         path: /v2/health/liveness
         initialDelaySeconds: 10
         periodSeconds: 10
         failureThreshold: 10
     metrics:
       enabled: true
       path: /v1/metrics
     registration:
       name: "OTPKI-Connector"
       platformUrl: "<ILM_CORE_API_URL>"
       authType: none
   ```

3. Apply it and wait for the resource to report `Running`:

   ```bash
   kubectl apply -f otpki-connector.connector.yaml
   kubectl -n <NAMESPACE> get connector otpki-connector
   ```

   `Running` means only that the connector's pods are ready. The operator registers the connector
   after that, and reports the result on the `Connector` resource, not in the connector's log.

4. Check that the registration succeeded. A registered connector has the UUID that Core assigned
   in `.status.registration.uuid`:

   ```bash
   kubectl -n <NAMESPACE> get connector otpki-connector -o jsonpath='{.status.registration.uuid}{"\n"}'
   ```

   When it is empty, look for the reason `RegistrationFailed`, which the operator sets on the
   `Degraded` condition and records as a warning event with Core's message:

   ```bash
   kubectl -n <NAMESPACE> get connector otpki-connector \
     -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
   kubectl -n <NAMESPACE> get events --field-selector involvedObject.kind=Connector,involvedObject.name=otpki-connector
   ```

   A wrong Core API URL, or a NetworkPolicy that drops Core's call to the connector, shows up here.

5. Core registers the connector in the state waiting for approval. Once the registration has a
   UUID, an administrator approves it in the platform before an `Authority` can use it.

`TRUSTED_CERTIFICATES` and the OTLP headers are never written into the manifest. Create a Secret
for each and map its key to the variable through `spec.secretRefs`, as for the login password key;
the sample has a commented entry for the Secret `trusted-certificates-otpki-connector`, key
`ca.crt`.
See [Delivering configuration and secrets](https://docs.otilm.com/docs/certificate-key/installation-guide/deployment/deployment-operator/custom-resources/connector#delivering-configuration-and-secrets).

The operator does not deregister the connector when the resource is deleted; remove the
registration in the platform by hand. Deleting the resource does not delete the Secret with the
login password key; keep it.
