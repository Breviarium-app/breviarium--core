#!/usr/bin/env bash
# Uploads the output of build-dataset.ts to Cloudflare R2 through its S3-compatible API.
# Files go first (immutable, content addressed); manifest.json goes LAST so clients never see a
# manifest whose files are not there yet.
#
# Required env: R2_BUCKET, R2_ENDPOINT (https://<account id>.r2.cloudflarestorage.com),
#               AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY (an R2 API token with Object Read & Write)
set -euo pipefail

OUT="${1:-dist-dataset}"
: "${R2_BUCKET:?R2_BUCKET is required}" "${R2_ENDPOINT:?R2_ENDPOINT is required}"

export AWS_DEFAULT_REGION=auto
# Newer AWS CLI versions add checksum headers R2 does not accept unless forced off.
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required

shopt -s nullglob
releases=("$OUT"/v*)
[ ${#releases[@]} -gt 0 ] || { echo "Nothing to upload in $OUT"; exit 0; }

for release in "${releases[@]}"; do
  name="$(basename "$release")"
  # --size-only: a file name is its sha256, so same name + same size means already uploaded.
  aws s3 sync "$release/files" "s3://$R2_BUCKET/$name/files" \
    --endpoint-url "$R2_ENDPOINT" --size-only --only-show-errors \
    --content-type application/json \
    --cache-control "public, max-age=31536000, immutable"
  aws s3 cp "$release/manifest.json" "s3://$R2_BUCKET/$name/manifest.json" \
    --endpoint-url "$R2_ENDPOINT" --only-show-errors \
    --content-type application/json \
    --cache-control "public, max-age=60"
  echo "Published $name"
done
