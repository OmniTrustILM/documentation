---
sidebar_position: 8
toc_max_heading_level: 2
---

# Command reference

Every `ilmctl` command and flag. This page is generated from the command tree —
do not edit it by hand; run `make docs` in the cli repository instead.

## ilmctl

ilmctl — manage ILM on Kubernetes

### Synopsis

ilmctl (also installed as kubectl-ilm) installs, operates, inspects and diagnoses ILM on any Kubernetes cluster.

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
  -h, --help[=true|false]                          help for ilmctl
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl check](#ilmctl-check)	 - Diagnose prerequisites (--pre) or running health via the analyzer engine
* [ilmctl completion](#ilmctl-completion)	 - Generate shell completion script
* [ilmctl connector](#ilmctl-connector)	 - Inspect ILM Connector instances
* [ilmctl deps](#ilmctl-deps)	 - Manage upstream operator dependencies
* [ilmctl diagnostics](#ilmctl-diagnostics)	 - Collect a redacted, versioned ILM support bundle
* [ilmctl init](#ilmctl-init)	 - Install the ILM operator
* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances
* [ilmctl proxy](#ilmctl-proxy)	 - Inspect ILM Proxy instances
* [ilmctl status](#ilmctl-status)	 - Cluster/namespace-wide health: operator, platforms, managed infra, connectors, proxies
* [ilmctl uninstall](#ilmctl-uninstall)	 - Remove the ILM operator
* [ilmctl upgrade](#ilmctl-upgrade)	 - Upgrade the ILM operator to a newer manifest
* [ilmctl version](#ilmctl-version)	 - Print the ilmctl client version and build info

## ilmctl check

Diagnose prerequisites (--pre) or running health via the analyzer engine

```
ilmctl check [flags]
```

### Options

```
  -A, --all-namespaces[=true|false]                check across all namespaces
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
      --db-mode string                             intended database mode for --pre (external|managed)
      --edge string                                intended edge for --pre (ingress|gatewayAPI)
  -h, --help[=true|false]                          help for check
      --keycloak-mode string                       intended keycloak mode for --pre (none|external|managed)
      --messaging-mode string                      intended messaging mode for --pre (external|managed)
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --pre[=true|false]                           check install prerequisites for the intended modes
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-source string                          intended TLS source for --pre (internal|letsEncrypt|issuerRef|secret)
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes

## ilmctl completion

Generate shell completion script

### Synopsis

Generate the autocompletion script for ilmctl for the specified shell.

See each sub-command's help for details on how to use the generated script.

When installed as a kubectl plugin, source the script for kubectl-ilm.

```
ilmctl completion [bash|zsh|fish|powershell]
```

### Options

```
  -h, --help[=true|false]   help for completion
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes

## ilmctl connector

Inspect ILM Connector instances

### Options

```
  -h, --help[=true|false]   help for connector
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes
* [ilmctl connector describe](#ilmctl-connector-describe)	 - Spec summary, conditions, child Deployment, and recent events
* [ilmctl connector events](#ilmctl-connector-events)	 - Show recent events for a Connector
* [ilmctl connector generate](#ilmctl-connector-generate)	 - Scaffold a Connector CR
* [ilmctl connector get](#ilmctl-connector-get)	 - List or get Connector instances (wide: phase, ready, endpoint, registration status, age)
* [ilmctl connector logs](#ilmctl-connector-logs)	 - Tail a Connector's pod logs
* [ilmctl connector status](#ilmctl-connector-status)	 - Show a Connector's phase and platform registration status

NOTE: registration status reflects a runtime handshake with a running ILM Core
      platform instance. The status will not show 'connected' until the platform
      is reachable and has approved the connector.
* [ilmctl connector wait](#ilmctl-connector-wait)	 - Block until a Connector reaches a condition or phase

## ilmctl connector describe

Spec summary, conditions, child Deployment, and recent events

```
ilmctl connector describe NAME [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for describe
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl connector](#ilmctl-connector)	 - Inspect ILM Connector instances

## ilmctl connector events

Show recent events for a Connector

```
ilmctl connector events NAME [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for events
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl connector](#ilmctl-connector)	 - Inspect ILM Connector instances

## ilmctl connector generate

Scaffold a Connector CR

### Synopsis

Scaffold a Connector custom resource. Pass --platform-url and --name to add a registration block; note that connector registration needs a running platform (the operator registers the connector against the live platform URL), so apply the registration only once the platform is up. Use --apply to server-side apply directly.

```
ilmctl connector generate [flags]
```

### Options

```
      --apply[=true|false]             Server-side apply the generated CR (field manager ilmctl)
      --auth-type string               Registration auth type: none|basic|certificate|apiKey|jwt (default "none")
      --dry-run string                 Dry-run mode for --apply: none|client|server (default "none")
      --force-conflicts[=true|false]   Force-apply on field-manager conflicts
  -h, --help[=true|false]              help for generate
      --image string                   Container image (repository/name:tag, required)
      --name string                    Connector resource name (required)
      --name-registration string       Registration name (defaults to --name when registering)
  -n, --namespace string               Target namespace
      --platform-url string            Platform URL to register the connector with
      --replicas int32                 Number of replicas (default 1)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl connector](#ilmctl-connector)	 - Inspect ILM Connector instances

## ilmctl connector get

List or get Connector instances (wide: phase, ready, endpoint, registration status, age)

```
ilmctl connector get [NAME] [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for get
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl connector](#ilmctl-connector)	 - Inspect ILM Connector instances

## ilmctl connector logs

Tail a Connector's pod logs

```
ilmctl connector logs NAME [flags]
```

### Options

```
  -f, --follow[=true|false]   stream logs
  -h, --help[=true|false]     help for logs
      --since duration        only return logs newer than this duration
      --tail int              lines of recent log to show (-1 = all) (default 100)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl connector](#ilmctl-connector)	 - Inspect ILM Connector instances

## ilmctl connector status

Show a Connector's phase and platform registration status

NOTE: registration status reflects a runtime handshake with a running ILM Core
      platform instance. The status will not show 'connected' until the platform
      is reachable and has approved the connector.

```
ilmctl connector status NAME [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for status
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl connector](#ilmctl-connector)	 - Inspect ILM Connector instances

## ilmctl connector wait

Block until a Connector reaches a condition or phase

```
ilmctl connector wait NAME --for=condition=<Type>|phase=<Phase> [flags]
```

### Options

```
      --for string          condition=<Type> or phase=<Phase>
  -h, --help[=true|false]   help for wait
      --timeout duration    maximum time to wait (default 5m0s)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl connector](#ilmctl-connector)	 - Inspect ILM Connector instances

## ilmctl deps

Manage upstream operator dependencies

### Synopsis

Check for and install upstream operators that ILM managed modes depend on.

### Options

```
  -h, --help[=true|false]   help for deps
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes
* [ilmctl deps check](#ilmctl-deps-check)	 - Report which upstream operators are present and required
* [ilmctl deps install](#ilmctl-deps-install)	 - Install pinned upstream operators

## ilmctl deps check

Report which upstream operators are present and required

```
ilmctl deps check [flags]
```

### Options

```
      --db-managed[=true|false]          intended Platform uses managed database
      --edge string                      intended Platform edge: ingress|gatewayAPI
  -h, --help[=true|false]                help for check
      --keycloak-managed[=true|false]    intended Platform uses managed Keycloak
      --messaging-managed[=true|false]   intended Platform uses managed messaging
      --tls-source string                intended Platform TLS source
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl deps](#ilmctl-deps)	 - Manage upstream operator dependencies

## ilmctl deps install

Install pinned upstream operators

### Synopsis

Install selected upstream operators at pinned versions. The CLI never installs OLM.

```
ilmctl deps install [flags]
```

### Options

```
      --dry-run[=true|false]   do not contact the server
  -h, --help[=true|false]      help for install
      --only strings           subset to install: cert-manager,cnpg,rabbitmq,keycloak (default: all)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl deps](#ilmctl-deps)	 - Manage upstream operator dependencies

## ilmctl diagnostics

Collect a redacted, versioned ILM support bundle

### Synopsis

Collect a portable support bundle: versions, configuration (all CR specs+status, non-secret), state (conditions, phases, events, managed-infra, capability report, cluster/node/CRD info) and component logs. Secrets are redacted by default.

```
ilmctl diagnostics [flags]
```

### Options

```
  -A, --all-namespaces[=true|false]   collect across all namespaces
      --format string                 archive format: zip|tgz (default "zip")
  -h, --help[=true|false]             help for diagnostics
      --include-logs[=true|false]     include component logs (default true)
  -n, --namespace string              namespace to collect
      --no-redact[=true|false]        collect unredacted secrets (requires -y)
      --output string                 write the bundle to this file
      --output-dir string             unpack the bundle into this directory (CI-friendly)
      --sign[=true|false]             sign the bundle with cosign
      --since duration                only logs newer than this duration
  -y, --yes[=true|false]              assume yes to confirmations
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes
* [ilmctl diagnostics analyze](#ilmctl-diagnostics-analyze)	 - Analyze a collected support bundle offline

## ilmctl diagnostics analyze

Analyze a collected support bundle offline

```
ilmctl diagnostics analyze BUNDLE [flags]
```

### Options

```
  -h, --help[=true|false]   help for analyze
  -o, --output string       output format: md|html|json (default "md")
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl diagnostics](#ilmctl-diagnostics)	 - Collect a redacted, versioned ILM support bundle

## ilmctl init

Install the ILM operator

### Synopsis

Install the ILM operator using the manifest method (CRDs-first ordered server-side apply) or the OLM method (CatalogSource, OperatorGroup, Subscription). With no source flag the latest published operator release is installed; release manifests are verified against the release checksums before anything is applied. Use --dry-run=client|server to render the resolved objects without applying (GitOps).

```
ilmctl init [flags]
```

### Options

```
      --catalog-image string            OLM catalog image override (method=olm)
      --channel string                  OLM subscription channel (method=olm) (default "stable")
      --create-namespace[=true|false]   create the operator namespace if absent
      --dry-run string                  dry-run mode: client|server (omit to apply)
      --force-conflicts[=true|false]    force server-side apply on field-ownership conflict
      --from-source string              local operator checkout path (development only)
  -h, --help[=true|false]               help for init
      --manifest string                 explicit manifest file or URL
      --method string                   install method: manifest|olm (default "manifest")
  -n, --namespace string                operator namespace (default "ilm-operator-system")
      --ref string                      git commit, tag, or branch to read committed manifests from
      --timeout duration                wait timeout (used with --wait) (default 5m0s)
      --version string                  operator release tag to install (default: the latest published release)
      --wait[=true|false]               wait for the applied Deployments to become Available (ignored with --dry-run)
      --with-deps[=true|false]          also install pinned upstream dependencies
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes

## ilmctl platform

Inspect ILM Platform instances

### Options

```
  -h, --help[=true|false]   help for platform
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes
* [ilmctl platform apply](#ilmctl-platform-apply)	 - Apply a Platform CR from a file (server-side apply)
* [ilmctl platform credentials](#ilmctl-platform-credentials)	 - Show first-admin credential references (never generates)
* [ilmctl platform delete](#ilmctl-platform-delete)	 - Delete a Platform
* [ilmctl platform describe](#ilmctl-platform-describe)	 - Spec summary, conditions, child resources, events and resolved endpoints
* [ilmctl platform edit](#ilmctl-platform-edit)	 - Edit a Platform CR in $EDITOR and apply the result
* [ilmctl platform events](#ilmctl-platform-events)	 - Show recent events for a Platform and its children
* [ilmctl platform generate](#ilmctl-platform-generate)	 - Scaffold a Platform CR
* [ilmctl platform get](#ilmctl-platform-get)	 - List or get Platform instances (wide: phase, version, ready, age)
* [ilmctl platform logs](#ilmctl-platform-logs)	 - Tail a Platform component's logs
* [ilmctl platform migrate](#ilmctl-platform-migrate)	 - Convert a Helm values.yaml into a Platform CR scaffold
* [ilmctl platform status](#ilmctl-platform-status)	 - Show one Platform's phase, state and condition summary
* [ilmctl platform upgrade](#ilmctl-platform-upgrade)	 - Upgrade a Platform to a newer version (forward-only)
* [ilmctl platform wait](#ilmctl-platform-wait)	 - Block until a Platform reaches a condition or phase

## ilmctl platform apply

Apply a Platform CR from a file (server-side apply)

### Synopsis

Server-side apply Platform/Connector/Proxy documents from a file or stdin with field manager ilmctl. Use --dry-run=server for CEL validation.

```
ilmctl platform apply [flags]
```

### Options

```
      --dry-run string                 Dry-run mode: none|client|server (default "none")
  -f, --filename string                Path to the CR manifest or - for stdin (required)
      --force-conflicts[=true|false]   Force-apply on field-manager conflicts
  -h, --help[=true|false]              help for apply
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform credentials

Show first-admin credential references (never generates)

### Synopsis

Resolve the registerAdmin certificate/password Secret references and report the active method(s), Secret name, keys, and namespace. Values are redacted unless -y. No credentials are ever generated or modified.

```
ilmctl platform credentials NAME [flags]
```

### Options

```
  -h, --help[=true|false]   help for credentials
  -n, --namespace string    Namespace of the Platform (default from context)
  -y, --yes[=true|false]    Reveal secret values instead of redacting
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform delete

Delete a Platform

### Synopsis

Delete a Platform CR. The effective deletionPolicy is reported before deletion. Use -y to skip the confirmation prompt; in non-interactive streams -y is required.

```
ilmctl platform delete NAME [flags]
```

### Options

```
  -h, --help[=true|false]   help for delete
  -n, --namespace string    Namespace of the Platform (default from context)
      --wait[=true|false]   Wait until the Platform is fully removed
  -y, --yes[=true|false]    Skip the confirmation prompt
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform describe

Spec summary, conditions, child resources, events and resolved endpoints

```
ilmctl platform describe NAME [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for describe
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform edit

Edit a Platform CR in $EDITOR and apply the result

### Synopsis

Fetch the live Platform CR, open it in $EDITOR (fallback: vi), and server-side apply the edited buffer with field manager ilmctl.

```
ilmctl platform edit NAME [flags]
```

### Options

```
      --dry-run string                 Dry-run mode: none|client|server (default "none")
      --force-conflicts[=true|false]   Force-apply on field-manager conflicts
  -h, --help[=true|false]              help for edit
  -n, --namespace string               Namespace of the Platform (default from context)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform events

Show recent events for a Platform and its children

```
ilmctl platform events NAME [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for events
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform generate

Scaffold a Platform CR

### Synopsis

Scaffold a Platform custom resource. A --profile seeds defaults (minimal|external|managed-ha); any explicit flag always overrides the profile, and the effective values are echoed as YAML comments. Use --apply to server-side apply directly, or --dry-run=server to validate against the cluster's CEL rules; --apply is refused while the output still holds placeholders.

```
ilmctl platform generate [flags]
```

### Options

```
      --apply[=true|false]             Server-side apply the generated CR (field manager ilmctl)
      --broker-type string             Broker type: rabbitmq|servicebus
      --db-mode string                 Database mode: external|managed
      --deletion-policy string         Deletion policy: Retain|Delete
      --dry-run string                 Dry-run mode for --apply: none|client|server (server runs CEL validation) (default "none")
      --edge string                    Edge type: ingress|gatewayAPI
      --force-conflicts[=true|false]   Force-apply on field-manager conflicts
      --ha[=true|false]                Enable the high-availability profile
  -h, --help[=true|false]              help for generate
      --host string                    Public FQDN for the platform edge (sets common.hostName)
      --interactive[=true|false]       Run an interactive TTY wizard
      --keycloak-mode string           Keycloak mode: none|external|managed (none omits spec.keycloak)
      --messaging-mode string          Messaging mode: external|managed
      --name string                    Platform resource name (required)
  -n, --namespace string               Target namespace
      --network-policy[=true|false]    Render default-deny NetworkPolicies (default true)
      --profile string                 Profile: minimal|external|managed-ha (default "external")
      --provisioning-mode string       Provisioning mode: external|deploy
      --tls-source string              TLS source: internal|letsEncrypt|issuerRef|secret
      --version string                 Platform version bundle (default: the operator's default version)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform get

List or get Platform instances (wide: phase, version, ready, age)

```
ilmctl platform get [NAME] [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for get
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform logs

Tail a Platform component's logs

```
ilmctl platform logs NAME --component <component> [flags]
```

### Options

```
      --component string      component to tail: core, auth, auth-opa-policies, scheduler, fe-administrator, utils, api-gateway, provisioning-rabbitmq (default "core")
  -f, --follow[=true|false]   stream logs
  -h, --help[=true|false]     help for logs
      --since duration        only return logs newer than this duration
      --tail int              lines of recent log to show (-1 = all) (default 100)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform migrate

Convert a Helm values.yaml into a Platform CR scaffold

### Synopsis

Convert a legacy Helm values.yaml into a Platform custom-resource scaffold. Secret-bearing fields are surfaced as TODO comments; review the output before applying.

```
ilmctl platform migrate [flags]
```

### Options

```
  -h, --help[=true|false]   help for migrate
      --name string         Platform resource name (required)
  -n, --namespace string    Target namespace
      --values string       Path to the Helm values.yaml (required)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform status

Show one Platform's phase, state and condition summary

```
ilmctl platform status NAME [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for status
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform upgrade

Upgrade a Platform to a newer version (forward-only)

### Synopsis

Patch spec.version forward. Downgrades and same-version re-applies are rejected. A major bump of managed database/messaging/Keycloak is blocked by the operator until acknowledged: pass --ack-database/--ack-messaging/--ack-keycloak to set the managed UpgradeAcknowledged flags.

```
ilmctl platform upgrade NAME [flags]
```

### Options

```
      --ack-database[=true|false]    Acknowledge a major managed-database upgrade
      --ack-keycloak[=true|false]    Acknowledge a major managed-Keycloak upgrade
      --ack-messaging[=true|false]   Acknowledge a major managed-messaging upgrade
      --dry-run[=true|false]         Report the planned change without patching
      --force[=true|false]           Allow a preview or unknown target with a warning (forward upgrades only)
  -h, --help[=true|false]            help for upgrade
  -n, --namespace string             Namespace of the Platform (default from context)
      --to string                    Target version (required)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl platform wait

Block until a Platform reaches a condition or phase

```
ilmctl platform wait NAME --for=condition=<Type>|phase=<Phase> [flags]
```

### Options

```
      --for string          condition=<Type> or phase=<Phase>
  -h, --help[=true|false]   help for wait
      --timeout duration    maximum time to wait (default 5m0s)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl platform](#ilmctl-platform)	 - Inspect ILM Platform instances

## ilmctl proxy

Inspect ILM Proxy instances

### Options

```
  -h, --help[=true|false]   help for proxy
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes
* [ilmctl proxy describe](#ilmctl-proxy-describe)	 - Spec summary, conditions, child pods, and recent events
* [ilmctl proxy events](#ilmctl-proxy-events)	 - Show recent events for a Proxy
* [ilmctl proxy generate](#ilmctl-proxy-generate)	 - Scaffold a Proxy CR
* [ilmctl proxy get](#ilmctl-proxy-get)	 - List or get Proxy instances (columns: namespace, phase, version, ready, age)
* [ilmctl proxy logs](#ilmctl-proxy-logs)	 - Tail a Proxy's pod logs
* [ilmctl proxy status](#ilmctl-proxy-status)	 - Show a Proxy's phase, version, config checksum, and conditions
* [ilmctl proxy wait](#ilmctl-proxy-wait)	 - Block until a Proxy reaches a condition or phase

## ilmctl proxy describe

Spec summary, conditions, child pods, and recent events

```
ilmctl proxy describe NAME [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for describe
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl proxy](#ilmctl-proxy)	 - Inspect ILM Proxy instances

## ilmctl proxy events

Show recent events for a Proxy

```
ilmctl proxy events NAME [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for events
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl proxy](#ilmctl-proxy)	 - Inspect ILM Proxy instances

## ilmctl proxy generate

Scaffold a Proxy CR

### Synopsis

Scaffold a Proxy custom resource from a provisioning-issued config-token Secret. The token carries the proxy's entire broker configuration; --config-token-secret is required.

```
ilmctl proxy generate [flags]
```

### Options

```
      --apply[=true|false]             Server-side apply the generated CR (field manager ilmctl)
      --config-token-secret string     Secret holding the proxy config token (required)
      --dry-run string                 Dry-run mode for --apply: none|client|server (default "none")
      --force-conflicts[=true|false]   Force-apply on field-manager conflicts
  -h, --help[=true|false]              help for generate
      --image string                   Override the BOM-resolved proxy image (repository/name:tag)
      --name string                    Proxy resource name (required)
  -n, --namespace string               Target namespace
      --replicas int32                 Number of replicas (default 1)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl proxy](#ilmctl-proxy)	 - Inspect ILM Proxy instances

## ilmctl proxy get

List or get Proxy instances (columns: namespace, phase, version, ready, age)

```
ilmctl proxy get [NAME] [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for get
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl proxy](#ilmctl-proxy)	 - Inspect ILM Proxy instances

## ilmctl proxy logs

Tail a Proxy's pod logs

```
ilmctl proxy logs NAME [flags]
```

### Options

```
  -f, --follow[=true|false]   stream logs
  -h, --help[=true|false]     help for logs
      --since duration        only return logs newer than this duration
      --tail int              lines of recent log to show (-1 = all) (default 100)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl proxy](#ilmctl-proxy)	 - Inspect ILM Proxy instances

## ilmctl proxy status

Show a Proxy's phase, version, config checksum, and conditions

```
ilmctl proxy status NAME [flags]
```

### Options

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for status
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl proxy](#ilmctl-proxy)	 - Inspect ILM Proxy instances

## ilmctl proxy wait

Block until a Proxy reaches a condition or phase

```
ilmctl proxy wait NAME --for=condition=<Type>|phase=<Phase> [flags]
```

### Options

```
      --for string          condition=<Type> or phase=<Phase>
  -h, --help[=true|false]   help for wait
      --timeout duration    maximum time to wait (default 5m0s)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl proxy](#ilmctl-proxy)	 - Inspect ILM Proxy instances

## ilmctl status

Cluster/namespace-wide health: operator, platforms, managed infra, connectors, proxies

```
ilmctl status [flags]
```

### Options

```
  -A, --all-namespaces[=true|false]                report across all namespaces
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --color[=true|false]                         Force colored output even when not a TTY.
  -h, --help[=true|false]                          help for status
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
  -v, --verbose count                              increase detail (connectors/proxies, then managed-infra)
      --watch[=true|false]                         refresh the status table on an interval
```

### Options inherited from parent commands

```
      --as string                               Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                    Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                           UID to impersonate for the operation.
      --as-user-extra stringArray               User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                        Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string            Path to a cert file for the certificate authority
      --client-certificate string               Path to a client certificate file for TLS
      --client-key string                       Path to a client key file for TLS
      --cluster string                          The name of the kubeconfig cluster to use
      --context string                          The name of the kubeconfig context to use
      --disable-compression[=true|false]        If true, opt-out of response compression for all requests to the server
      --ilmconfig string                        Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]   If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                       Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                        If present, the namespace scope for this CLI request
      --proxy-url string                        Proxy URL to use for requests to the API server
      --request-timeout string                  The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                           The address and port of the Kubernetes API server
      --tls-server-name string                  Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                            Bearer token for authentication to the API server
      --user string                             The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes

## ilmctl uninstall

Remove the ILM operator

### Synopsis

Remove the ILM operator. CRDs are KEPT by default because deleting them cascades and deletes every Platform/Connector/Proxy custom resource in the cluster.

```
ilmctl uninstall [flags]
```

### Options

```
  -h, --help[=true|false]        help for uninstall
      --keep-crds[=true|false]   keep CRDs (deleting them cascades all custom resources) (default true)
  -n, --namespace string         operator namespace (default "ilm-operator-system")
  -y, --yes[=true|false]         skip the confirmation prompt
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes

## ilmctl upgrade

Upgrade the ILM operator to a newer manifest

### Synopsis

Re-apply a newer operator manifest. This upgrades the OPERATOR, not a Platform instance (use `platform upgrade NAME --to X.Y.Z` for that). Reports CRD/RBAC deltas before applying. With no source flag the latest published operator release is used; release manifests are verified against the release checksums before anything is applied.

```
ilmctl upgrade [flags]
```

### Options

```
      --dry-run string                 dry-run mode: client|server
      --force-conflicts[=true|false]   force server-side apply on field-ownership conflict
      --from-source string             local operator checkout path (development only)
  -h, --help[=true|false]              help for upgrade
      --manifest string                explicit manifest file or URL
  -n, --namespace string               operator namespace (default "ilm-operator-system")
      --ref string                     git commit, tag, or branch
      --timeout duration               wait timeout (used with --wait) (default 5m0s)
      --version string                 operator release tag to upgrade to (default: the latest published release)
      --wait[=true|false]              wait for the applied Deployments to become Available (ignored with --dry-run)
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
      --no-color[=true|false]                      Disable colored output.
  -o, --output string                              Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes

## ilmctl version

Print the ilmctl client version and build info

```
ilmctl version [flags]
```

### Options

```
  -h, --help[=true|false]    help for version
  -o, --output string        Output format: json|yaml.
      --short[=true|false]   Print just the client version string.
```

### Options inherited from parent commands

```
      --allow-missing-template-keys[=true|false]   If true, ignore any errors in templates when a field or map key is missing in the template. Only applies to golang and jsonpath output formats. (default true)
      --as string                                  Username to impersonate for the operation. User could be a regular user or a service account in a namespace.
      --as-group stringArray                       Group to impersonate for the operation, this flag can be repeated to specify multiple groups.
      --as-uid string                              UID to impersonate for the operation.
      --as-user-extra stringArray                  User extras to impersonate for the operation, this flag can be repeated to specify multiple values for the same key.
      --cache-dir string                           Default cache directory (default "$HOME/.kube/cache")
      --certificate-authority string               Path to a cert file for the certificate authority
      --client-certificate string                  Path to a client certificate file for TLS
      --client-key string                          Path to a client key file for TLS
      --cluster string                             The name of the kubeconfig cluster to use
      --color[=true|false]                         Force colored output even when not a TTY.
      --context string                             The name of the kubeconfig context to use
      --disable-compression[=true|false]           If true, opt-out of response compression for all requests to the server
      --ilmconfig string                           Path to the ilmctl context file (reserved for the ILM Core layer; overrides $ILMCONFIG).
      --insecure-skip-tls-verify[=true|false]      If true, the server's certificate will not be checked for validity. This will make your HTTPS connections insecure
      --kubeconfig string                          Path to the kubeconfig file to use for CLI requests.
  -n, --namespace string                           If present, the namespace scope for this CLI request
      --no-color[=true|false]                      Disable colored output.
      --proxy-url string                           Proxy URL to use for requests to the API server
      --request-timeout string                     The length of time to wait before giving up on a single server request. Non-zero values should contain a corresponding time unit (e.g. 1s, 2m, 3h). A value of zero means don't timeout requests. (default "0")
  -s, --server string                              The address and port of the Kubernetes API server
      --show-managed-fields[=true|false]           If true, keep the managedFields when printing objects in JSON or YAML format.
      --template string                            Template string or path to template file to use when -o=go-template, -o=go-template-file. The template format is golang templates [http://golang.org/pkg/text/template/#pkg-overview].
      --tls-server-name string                     Server name to use for server certificate validation. If it is not provided, the hostname used to contact the server is used
      --token string                               Bearer token for authentication to the API server
      --user string                                The name of the kubeconfig user to use
```

### SEE ALSO

* [ilmctl](#ilmctl)	 - ilmctl — manage ILM on Kubernetes

###### Auto generated by spf13/cobra
