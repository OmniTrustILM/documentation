---
sidebar_position: 5
---

# curl and OpenSSL

Use `curl` and OpenSSL to check an [EST Profile](est-profile.md) before deploying it to clients. The examples retrieve the issuing CA certificates, enroll a certificate, and verify the result.

## Prerequisites

- Bash, `curl` 7.84 or later, and OpenSSL 3. The server-side key generation example also uses Python 3. The examples use `base64 -d`; use your system's decode option if it differs.
- An enabled EST Profile with a default RA Profile, or an RA Profile with [EST activated](enable-est-ra-profile.md).
- A trusted CA certificate for the server's TLS certificate. Set `TLS_CA` to its absolute path.

Run the examples in a dedicated interactive shell. Create a private working directory first because the examples write unencrypted private key files. Use the EST URL shown in the EST Profile or RA Profile:

```bash
umask 077
WORK_DIR=$(mktemp -d) || exit 1
cd "$WORK_DIR" || exit 1
EST=https://ilm.example.com/.well-known/est/devices
TLS_CA=/path/to/tls-ca.pem
EST_USER='<registration-uuid-or-ra-username>'
```

For Basic authentication, `curl` prompts for the password when you supply only the username. Enter the registration's authorization secret for **Certificate Registration**, or the password of the matching Basic authentication Secret for **RA Basic Credential**. See [Authentication policies](est-profile.md#authentication-policies).

The working directory can hold private keys and server responses. Move the keys you need into your approved key store and remove the temporary files when you finish.

## Get the CA certificates

`/cacerts` returns the issuing authority's certificate chain as base64-encoded certs-only CMS:

```bash
curl -sS --fail-with-body --cacert "$TLS_CA" -o cacerts.p7b "$EST/cacerts"
base64 -d < cacerts.p7b | openssl pkcs7 -inform DER -print_certs -out ca-chain.pem
awk '
  /^-----BEGIN CERTIFICATE-----$/ {file = "cert-" ++n ".pem"}
  file {print > file}
  /^-----END CERTIFICATE-----$/ {close(file); file = ""}
' ca-chain.pem
for f in cert-[0-9]*.pem; do openssl x509 -in "$f" -noout -subject -fingerprint -sha256; done
```

Verify the CA fingerprints against the issuing authority using a trusted source before using `ca-chain.pem`. Use the verified chain in the remaining examples.

## Get the CSR attributes

`/csrattrs` returns the required CSR attributes or HTTP `204` with an empty body:

```bash
curl -sS --fail-with-body --cacert "$TLS_CA" -o csrattrs.b64 -w '%{http_code}\n' "$EST/csrattrs"
if test -s csrattrs.b64; then base64 -d < csrattrs.b64 | openssl asn1parse -inform DER; fi
```

## Enroll with HTTP Basic credentials

Use a subject and request attributes that meet the RA Profile's policy. Under **Certificate Registration**, use the subject and subject alternative names from the registration.

```bash
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout device.key \
  -subj "/CN=device-001" -outform DER -out device.der
openssl base64 -A -in device.der -out device.b64
curl -sS --fail-with-body --cacert "$TLS_CA" --user "$EST_USER" \
  -H 'Content-Type: application/pkcs10' --data-binary @device.b64 \
  -D headers.txt -o device.p7b -w '%{http_code}\n' "$EST/simpleenroll"
```

After HTTP `200`, decode and verify the issued certificate:

```bash
base64 -d < device.p7b | openssl pkcs7 -inform DER -print_certs -out device.pem
openssl verify -CAfile ca-chain.pem device.pem
```

For HTTP `202`, see [Wait for a pending request](#wait-for-a-pending-request). On 4xx or 5xx, `curl` exits with an error and `--fail-with-body` retains the server's error text in the output file. See [Response statuses](overview.md#response-statuses).

## Enroll with a client certificate

For **Vendor Certificate** or **RA Certificate**, authenticate with a client certificate and its private key. Set their absolute paths. **Vendor Certificate** also requires the same subject and subject alternative names in the CSR. This example uses a certificate without subject alternative names.

```bash
CLIENT_CERT=/path/to/client.pem
CLIENT_KEY=/path/to/client.key
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout device.key \
  -subj "$(openssl x509 -in "$CLIENT_CERT" -noout -subject -nameopt compat | sed 's/^subject=//')" \
  -outform DER -out device.der
openssl base64 -A -in device.der -out device.b64
curl -sS --fail-with-body --cacert "$TLS_CA" --cert "$CLIENT_CERT" --key "$CLIENT_KEY" \
  -H 'Content-Type: application/pkcs10' --data-binary @device.b64 \
  -D headers.txt -o device.p7b -w '%{http_code}\n' "$EST/simpleenroll"
```

After HTTP `200`, decode and verify `device.p7b` as shown for [Basic authentication](#enroll-with-http-basic-credentials). If the edge cannot forward the client certificate, see [Deployment and security](deployment-security.md#tls-and-client-certificates).

## Wait for a pending request

An enrollment, renewal or rekey can return HTTP `202` with an empty body while issuance is pending. Read `Retry-After` in `headers.txt`, wait that many seconds, then repeat the same `curl` command using the same route, credentials and CSR file. Keep the CSR file unchanged across attempts.

Continue polling while the status is `202`. Decode the certificate after `200`. For an error status, read the response text instead. See [Approval and polling](overview.md#approval-and-polling).

## Renew or rekey a certificate

Authenticate to `/simplereenroll` with the current certificate and its key. Preserve its subject and subject alternative names. The examples use a certificate without subject alternative names. If a registration authorization is still active, follow the [Certificate Registration reenrollment rules](est-profile.md#reenrollment) and add `--user "$EST_USER"` to enter the challenge.

To renew, sign the CSR with the current key:

```bash
openssl req -new -key device.key \
  -subj "$(openssl x509 -in device.pem -noout -subject -nameopt compat | sed 's/^subject=//')" \
  -outform DER -out renew.der
openssl base64 -A -in renew.der -out renew.b64
curl -sS --fail-with-body --cacert "$TLS_CA" --cert device.pem --key device.key \
  -H 'Content-Type: application/pkcs10' --data-binary @renew.b64 \
  -D headers.txt -o renewed.p7b -w '%{http_code}\n' "$EST/simplereenroll"
```

After HTTP `200`, verify the renewed certificate:

```bash
base64 -d < renewed.p7b | openssl pkcs7 -inform DER -print_certs -out renewed.pem
openssl verify -CAfile ca-chain.pem renewed.pem
```

To rekey, generate a new key and use it to sign the CSR. Authenticate with the current certificate and key:

```bash
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout rekeyed.key \
  -subj "$(openssl x509 -in device.pem -noout -subject -nameopt compat | sed 's/^subject=//')" \
  -outform DER -out rekey.der
openssl base64 -A -in rekey.der -out rekey.b64
curl -sS --fail-with-body --cacert "$TLS_CA" --cert device.pem --key device.key \
  -H 'Content-Type: application/pkcs10' --data-binary @rekey.b64 \
  -D headers.txt -o rekeyed.p7b -w '%{http_code}\n' "$EST/simplereenroll"
```

After HTTP `200`, verify the issued certificate and check that it pairs with the new key before installing it.

```bash
base64 -d < rekeyed.p7b | openssl pkcs7 -inform DER -print_certs -out rekeyed.pem
openssl verify -CAfile ca-chain.pem rekeyed.pem
openssl x509 -in rekeyed.pem -noout -pubkey | cmp - <(openssl pkey -in rekeyed.key -pubout)
```

The EST Profile controls whether renewal and rekey are allowed and when a certificate becomes eligible. See [Renewal and rekey](overview.md#renewal-and-rekey).

## Server-side key generation

If the EST Profile allows it, `/serverkeygen` returns a private key and its certificate. Without key recovery, the P-256 CSR below requests a P-256 key. Use the private working directory created above. The example uses Basic authentication. For a certificate policy, replace `--user "$EST_USER"` with `--cert "$CLIENT_CERT" --key "$CLIENT_KEY"`.

```bash
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout /dev/null \
  -subj "/CN=device-002" -outform DER -out keygen.der
openssl base64 -A -in keygen.der -out keygen.b64
content_type=$(curl -sS --fail-with-body --cacert "$TLS_CA" --user "$EST_USER" \
  -H 'Content-Type: application/pkcs10' --data-binary @keygen.b64 \
  -o keygen.body -w '%header{content-type}' "$EST/serverkeygen")
```

After a successful request, use the `multipart/mixed` content type to decode the key and certificate. Keep all intermediate files in the private working directory.

```bash
{ printf 'Content-Type: %s\r\n\r\n' "$content_type"; cat keygen.body; } > keygen.mime
python3 - keygen.mime <<'PY'
import sys
from email.parser import BytesParser
from pathlib import Path

message = BytesParser().parsebytes(Path(sys.argv[1]).read_bytes())
parts = message.get_payload()
if not message.is_multipart() or len(parts) != 2:
    raise SystemExit("Expected the EST key and certificate parts.")
key, certificates = parts
if key.get_content_type() != "application/pkcs8" or certificates.get_content_type() != "application/pkcs7-mime":
    raise SystemExit("Unexpected EST response content types.")
Path("server-key.der").write_bytes(key.get_payload(decode=True))
Path("server-cert.p7b").write_bytes(certificates.get_payload(decode=True))
PY
openssl pkey -inform DER -in server-key.der -out server.key
openssl pkcs7 -inform DER -in server-cert.p7b -print_certs -out server.pem
openssl verify -CAfile ca-chain.pem server.pem
openssl x509 -in server.pem -noout -pubkey | cmp - <(openssl pkey -in server.key -pubout)
rm keygen.body keygen.mime server-key.der
```

The key is protected in transit by TLS. Store `server.key` in your approved key store. Before retrying a failed or interrupted key generation request, review [Server-side key generation](est-profile.md#server-side-key-generation), which explains what happens to the first key and certificate.

## URLs with and without a label

The examples use a labeled EST URL. If your client requires an unlabeled URL, verify that the system-default EST Profile serves the default route:

```bash
curl -sS --fail-with-body --cacert "$TLS_CA" \
  -o default-cacerts.p7b https://ilm.example.com/.well-known/est/cacerts
```

See [URLs and labels](overview.md#urls-and-labels).
