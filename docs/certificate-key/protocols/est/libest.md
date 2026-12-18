---
sidebar_position: 6
---

# libest estclient

[`libest`](https://github.com/cisco/libest) is an open-source EST library from Cisco. Use its example client, `estclient`, for compatibility testing in an isolated lab. For a manual test without legacy dependencies, use [curl and OpenSSL](curl-openssl.md).

## Prerequisites

- An enabled EST Profile with a default RA Profile, or an RA Profile with [EST activated](enable-est-ra-profile.md).
- A trusted CA certificate for the platform's TLS server certificate.
- The [`libest` 3.2.0 example client](https://github.com/cisco/libest/tree/r3.2.0). It uses OpenSSL 1.1.1, which has [reached end of life](https://openssl-library.org/post/2023-09-11-eol-111/). For a lab build, follow the versioned source instructions and include `uriparser` support to use `--path-seg`.
- Bash and OpenSSL to create keys and check results. The examples use `base64 -d`; use your system's decode option if it differs.

## Configure the client

Start a dedicated shell and create a private working directory. Use an absolute path for `EST_OPENSSL_CACERT` so it remains accessible from the working directory. The examples use host `ilm.example.com`, port `443` and EST label `devices`.

```bash
umask 077
WORK_DIR=$(mktemp -d) || exit 1
cd "$WORK_DIR" || exit 1
export EST_OPENSSL_CACERT=/path/to/tls-ca.pem
EST_USER='<lab-user-or-registration-uuid>'
read -rs -p 'Lab password: ' EST_PASSWORD
printf '\n'
```

For Basic authentication, `estclient` takes the password as a command-line argument, which other users may see in the process list. Use disposable lab credentials. Keep production credentials and private keys out of the test environment.

## Get the CA certificates

`-g` gets the certificate chain of the issuing authority from `/cacerts` and writes it as base64-encoded certs-only CMS:

```bash
mkdir cacerts
estclient -g -s ilm.example.com -p 443 --path-seg devices -o cacerts
base64 -d < cacerts/cacert-0-0.pkcs7 | openssl pkcs7 -inform DER -print_certs -out ca-chain.pem
awk '
  /^-----BEGIN CERTIFICATE-----$/ {file = "cert-" ++n ".pem"}
  file {print > file}
  /^-----END CERTIFICATE-----$/ {close(file); file = ""}
' ca-chain.pem
for f in cert-[0-9]*.pem; do openssl x509 -in "$f" -noout -subject -fingerprint -sha256; done
```

Verify the fingerprints of the CA certificates against the issuing authority using a trusted source before using `ca-chain.pem` to verify issued certificates.

## Enroll

`-e` sends a certification request to `/simpleenroll`. With `-x`, `estclient` creates the request itself from an existing key and the subject `CN` given by `--common-name`. `--pem-output` writes the certificate as PEM:

```bash
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out device.key
mkdir enroll
estclient -e -s ilm.example.com -p 443 --path-seg devices -u "$EST_USER" -h "$EST_PASSWORD" \
  -x device.key --common-name device-001 --pem-output -o enroll
openssl verify -CAfile ca-chain.pem enroll/cert-0-0.pem
```

Under the Vendor Certificate and RA Certificate policies, authenticate with the TLS client certificate instead, given with `-c` and `-k`. The Vendor Certificate policy requires the subject and the subject alternative names of that certificate, so send a request created with OpenSSL with `-y`, here for a certificate without subject alternative names. Use absolute paths to the test client certificate and key:

```bash
CLIENT_CERT=/path/to/lab-client.pem
CLIENT_KEY=/path/to/lab-client.key
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout mtls-device.key -out device.csr \
  -subj "$(openssl x509 -in "$CLIENT_CERT" -noout -subject -nameopt compat | sed 's/^subject=//')"
mkdir enroll-mtls
estclient -e -s ilm.example.com -p 443 --path-seg devices -c "$CLIENT_CERT" -k "$CLIENT_KEY" \
  -y device.csr --pem-output -o enroll-mtls
openssl verify -CAfile ca-chain.pem enroll-mtls/cert-0-0.pem
```

## Wait for a pending request

A pending request returns `202` and `Retry-After`. The example client waits for that delay and tries again once. If issuance is still pending, it reports `EST_ERR_CA_ENROLL_RETRY`. To preserve the exact CSR across runs, generate it once and use `-y`:

```bash
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout pending.key -out pending.csr \
  -subj "/CN=device-004"
mkdir pending
estclient -e -w 30 -s ilm.example.com -p 443 --path-seg devices -u "$EST_USER" -h "$EST_PASSWORD" \
  -y pending.csr --pem-output -o pending
```

If issuance is still pending, wait at least the EST Profile's **Retry-After** interval and run only the `estclient` command again. Keep `pending.csr` unchanged. The client timeout set by `-w` should exceed the profile's **Issue wait**. See [Approval and polling](overview.md#approval-and-polling).

## Renew or rekey a certificate

`-r` sends a request to `/simplereenroll`, authenticated with the current certificate and its key given with `-c` and `-k`. `estclient` copies the subject from the current certificate and signs the request with the key given with `-k`, so it can only renew. If a registration authorization is still active, follow the [Certificate Registration reenrollment rules](est-profile.md#reenrollment) and add `-u "$EST_USER" -h "$EST_PASSWORD"`:

```bash
cp enroll/cert-0-0.pem device.pem
mkdir renew
estclient -r -s ilm.example.com -p 443 --path-seg devices -c device.pem -k device.key \
  --pem-output -o renew
openssl verify -CAfile ca-chain.pem renew/cert-0-0.pem
```

When the renewal can stay pending, for example because the RA Profile requires an approval, `estclient` signs the request again when it repeats it. When the new signature changes the CSR, the platform treats it as a different request. For reenrollment that can stay pending, use [curl and OpenSSL](curl-openssl.md#renew-or-rekey-a-certificate) to preserve the same CSR on each retry.

To rekey, use [curl and OpenSSL](curl-openssl.md#renew-or-rekey-a-certificate). The EST Profile decides whether renewal and rekey are allowed and from when; see [Renewal and rekey](overview.md#renewal-and-rekey).

## Server-side key generation

`-q` sends a request to `/serverkeygen` and writes the private key generated by the platform next to the certificate. Without key recovery, the platform generates a key of the same type and size as the key that signs the request. `estclient` accepts only an RSA key for this request, so sign it with an RSA key. The platform waits up to the **Key generation wait** of the EST Profile for the certificate, 30 seconds by default, and a lost response cannot be collected again, so raise the response timeout of `estclient` above that with `-w`:

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out request.key
mkdir keygen
estclient -q -w 60 -s ilm.example.com -p 443 --path-seg devices -u "$EST_USER" -h "$EST_PASSWORD" \
  -x request.key --common-name device-002 --pem-output -o keygen
base64 -d < keygen/key-0-0.key | openssl pkey -inform DER -out server.key
openssl verify -CAfile ca-chain.pem keygen/cert-0-0.pem
openssl x509 -in keygen/cert-0-0.pem -noout -pubkey | cmp -s - <(openssl pkey -in server.key -pubout) && echo "key matches"
rm request.key keygen/key-0-0.key
```

Keep the key generation files in the private working directory. Store the resulting key in your approved key store and remove test artifacts when you finish. See [Server-side key generation](est-profile.md#server-side-key-generation).

## URLs with and without a label

`--path-seg` adds the label to the URL. Without it, `estclient` uses the URL without a label, which the EST Profile marked as the system default serves:

```bash
mkdir default
estclient -g -s ilm.example.com -p 443 -o default
test -s default/cacert-0-0.pkcs7 && echo "CA certificates received"
```

See [URLs and labels](overview.md#urls-and-labels).

## Check the result

The [`estclient` 3.2.0 example](https://github.com/cisco/libest/blob/r3.2.0/example/client/estclient.c) can exit with `0` even if an operation fails. Check for the expected output file and read the reported status, for example `EST_ERR_AUTH_FAIL` for HTTP `401`. When troubleshooting, share redacted errors without the command line, passwords, private keys or response bodies.
