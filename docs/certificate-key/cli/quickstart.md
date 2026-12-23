---
sidebar_position: 2
---

# Quickstart

## Install

| Channel | Command |
|---|---|
| Go | `go install github.com/OmniTrustILM/cli/cmd/ilmctl@latest` |
| Binary (signed) | Download from [Releases](https://github.com/OmniTrustILM/cli/releases), verify the checksum and cosign signature |
| kubectl plugin | Place `kubectl-ilm` on `$PATH`; kubectl auto-discovers it as `kubectl ilm` |
| Container | `docker run --rm -v ~/.kube:/home/nonroot/.kube hub.omnitrustregistry.com/ilm/cli:latest version` |

`.deb`/`.rpm` packages are attached to each release. A Homebrew tap, a Scoop bucket
and a custom krew index are prepared but **not published yet**; submission to the
public indexes (homebrew-core, krew-index) is held pending the trademark question.

## Use an already-running platform (no install step)

Point your kubeconfig at the cluster. The CLI discovers the operator and custom
resources from the API server; no local install is required.

```console
$ ilmctl version              # client + operator + platform versions (compat check)
$ ilmctl status -A            # operator, platforms, managed infra, connectors, proxies
$ ilmctl check                # diagnose the running install
$ ilmctl platform get         # list platforms, then describe / logs / events as needed
```

## Bootstrap a fresh cluster

Both `ilmctl deps install --only keycloak` and `ilmctl init --with-deps` install
Keycloak Operator 26.8.4 in the `keycloak` namespace. If the cluster already
runs Keycloak, [review the upgrade steps](./upgrades.md#upgrading-the-keycloak-prerequisite)
before running either command.

```console
# 1. Check prerequisites for the modes you intend to run (here: all managed,
#    matching the Platform generated in step 4). Without mode flags, --pre has
#    no intended modes and requires no upstream operators.
$ ilmctl check --pre --db-mode managed --messaging-mode managed --keycloak-mode managed

# 2. On a fresh cluster, start cert-manager before RabbitMQ submits certificates.
$ ilmctl deps install --only cert-manager
$ kubectl -n cert-manager rollout status deployment/cert-manager-webhook --timeout=5m
#    Install the remaining prerequisites here or pass --with-deps to init.
$ ilmctl deps install --only cnpg,rabbitmq,keycloak

# 3. Install the ILM operator.
#    Default: latest published release (CRDs applied first, then the controller).
#    The release manifests are verified against the release checksums.txt first.
$ ilmctl init --wait
#    To pin the operator for ILM 2.21.0, use its v1.2.0 release:
$ ilmctl init --version v1.2.0 --wait
#    Development only — install from a commit or a local checkout (checksum-free):
$ ilmctl init --ref <commit-sha> --wait

# 4. Generate a Platform CR.
$ ilmctl platform generate \
    --name ilm \
    --host ilm.example.com \
    --profile managed-ha \
    --db-mode managed \
    --messaging-mode managed \
    --broker-type rabbitmq \
    --keycloak-mode managed \
    > platform.yaml

# 5. Replace the values the header comments mark as placeholders (here the
#    provisioning bootstrap Secret), review the file, commit it to Git, then apply.
$ kubectl apply -f platform.yaml
#    --apply is refused while placeholders remain. With external provisioning
#    nothing is left to replace, so steps 4-5 combine into one:
$ ilmctl platform generate --name ilm --host ilm.example.com --profile managed-ha --provisioning-mode external --apply

# 6. Wait for the platform to become available.
$ ilmctl platform wait ilm --for=condition=Available --timeout 10m

# 7. Verify.
$ ilmctl status
```

When installing a published release (the default, or a pinned `--version`),
`ilmctl init` is more than a bare `kubectl apply`: it fetches the release manifests
from the operator's GitHub release and verifies them against that release's
published `checksums.txt` before anything reaches the cluster. The developer
sources (`--ref`, `--manifest`, `--from-source`) are deliberately checksum-free —
no published checksums exist for a working tree or an arbitrary commit. The
sequence below covers the whole bootstrap — checking prerequisites, installing the
upstream operators the intended modes need, then installing the ILM operator
itself:

```plantuml
@startuml
skinparam sequence {
    ArrowColor #1573B5
    ActorBorderColor #1573B5
    ParticipantBorderColor #1573B5
    ParticipantBackgroundColor #E1F5E0
    NoteBackgroundColor #F7F7F7
}
skinparam defaultFontSize 12
autonumber

participant ilmctl
participant "GitHub Releases" as GH
participant "Kubernetes API" as K8s
participant Operator

== ilmctl check --pre (intended modes) ==
ilmctl -> K8s: Check cluster capabilities
K8s --> ilmctl: Missing dependencies, if any

== ilmctl deps install ==
ilmctl -> K8s: Apply upstream operator manifests
K8s --> ilmctl: Applied

== ilmctl init --wait ==
ilmctl -> GH: Fetch release manifests
GH --> ilmctl: CRDs, controller, checksums.txt
ilmctl -> ilmctl: Verify checksums
ilmctl -> K8s: Apply release manifests
K8s --> ilmctl: Applied
K8s -> Operator: Start controller
Operator --> K8s: Ready

opt with --wait
ilmctl -> K8s: Wait for ready
K8s --> ilmctl: Deployment available
end

@enduml
```

## What to read next

- [Configuration](./configuration.md) — flags, environment variables, output formats.
- [GitOps](./gitops.md) — the generate→commit→sync workflow with Argo/Flux.
- [Upgrades](./upgrades.md) — forward-only operator and platform upgrades.
- [Troubleshooting](./troubleshooting.md) — `check`, `status`, logs and events.
