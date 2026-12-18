# Over-the-air texts (dataset)

The prayer texts are published to Cloudflare R2 together with every npm release (`ci-package.yml`), so the
apps can download them without a store release. The upload runs as the last steps of that workflow, after `pnpm publish`
succeeded, so a failed npm publish never leaves newer texts on R2.

```
<DATASET_BASE_URL>/v<schema>/manifest.json            short cache (60 s) - the "publish pointer"
<DATASET_BASE_URL>/v<schema>/files/<sha256>.json      immutable, content addressed
```

* `schema` is `DATASET_SCHEMA_VERSION`. Apps only read their own `v<schema>/` folder, so a data format that
  needs new code goes to a new folder and old apps keep receiving fixes for the old one.
* `version` is the package version (`package.json`) the texts were published with. CI bumps it right before
  building, so the dataset on R2, the npm package and the texts bundled in that package share one version, and
  an app compares the downloaded `version` with the version of the `breviarium` package it was built with.
  Apps only move forward, and the publisher refuses to publish a version older than the live one.
* The manifest is uploaded **last**, after all its files, so a client never sees a half-published release.
* Nothing is uploaded when the content (`contentHash`) is identical to the live manifest.

## One-time setup

1. **R2 bucket**: create one (e.g. `breviarium-texts`).
2. **Public access**: connect a custom domain to the bucket (e.g. `texts.example.com`). Do not use the
   `r2.dev` URL in production. Cloudflare compresses JSON on the fly for custom domains.
3. **Cache Rule** for that hostname (Caching -> Cache Rules): *Eligible for cache*, Edge TTL *Use cache-control
   header if present*. Cloudflare may not cache `.json` by default, and requests answered from the edge are not
   R2 operations, so this keeps almost all manifest checks out of R2's free-tier counters.
4. **CORS** on the bucket (the app runs on `capacitor://localhost` (iOS), `https://localhost` /
   `http://localhost` (Android) and on your web origin):
   ```json
   [{
     "AllowedOrigins": ["capacitor://localhost", "https://localhost", "http://localhost", "https://YOUR-WEB-DOMAIN"],
     "AllowedMethods": ["GET", "HEAD"],
     "AllowedHeaders": ["*"],
     "MaxAgeSeconds": 3600
   }]
   ```
5. **API token**: R2 -> Manage API tokens -> *Object Read & Write*, scoped to that bucket.
6. **GitHub** (repo settings). Until `R2_BUCKET` exists the dataset steps of `ci-package.yml` are skipped, so npm
   releases keep working:
   * Secrets: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`
   * Variables: `R2_BUCKET`, `DATASET_BASE_URL` (e.g. `https://texts.example.com`, no trailing slash)
7. **App**: set `VITE_TEXTS_BASE_URL` to the same `DATASET_BASE_URL` (see the app's `.env.example`).

## Cost

R2's free tier (Standard storage, per month): 10 GB, 1 M Class A (writes/lists) and 10 M Class B (reads)
operations, and egress is always free. The dataset is about 16 MB, and each release only adds the files that
changed, so storage stays far below the limit. Reads are one manifest check per app open plus the changed files
of an update. Old files are never deleted; they could be pruned by hand if the bucket ever grows.

## Local use

```bash
pnpm dataset:build                       # writes dist-dataset/ (no network)
DATASET_BASE_URL=https://texts.example.com pnpm dataset:build   # also skips if unchanged / refuses downgrades
R2_BUCKET=... R2_ENDPOINT=... AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=... ./scripts/publish-dataset.sh
```

`DATASET_FORCE=true` publishes even if unchanged or older than the live one. The version is always the one in
`package.json`. `.github/workflows/publish-dataset.yml` republishes by hand (Actions -> Run workflow).

## Changing the data format

If a change needs new code to be read (new/removed files, different JSON shape, mapper changes that need
new fields), bump `DATASET_SCHEMA_VERSION` in `src/dataset/types.ts`. It publishes to a new `v<n>/` folder and
only apps built with the new code read it. Content-only changes never bump it.
