## Changelog

Breviarium major changes through versions.

### v3.2
* feat: texts are now an injectable **Dataset**. `new Breviarium(date, {dataset})` / `setDataset(dataset)` read the texts from a dataset you provide (e.g. one downloaded over the air); with no dataset the one bundled in the package is used, so existing code keeps working.
* feat: `loadDataset(reader)`, `loadBundledDataset()`, `DATASET_FILE_PATHS` and `DATASET_SCHEMA_VERSION` exported for building/verifying/publishing datasets.
* feat: `BUNDLED_DATASET_INFO` (version + per-file hashes of the bundled texts) and `parseManifest`/`datasetUrls`/`sha256Hex`/`computeContentHash` for clients that download datasets. A GitHub workflow publishes the texts to R2 (see docs/ota-dataset.md).
* change: the package is ESM-only. The CJS and UMD builds are removed (the CJS one never worked under `"type": "module"`).
* change: bundled JSON is now loaded with dynamic imports (separate chunks) instead of being inlined in the main entry.

### v3.0
* feat: **getVesperae()** returns an array of elements to pray instead of just one. Merge memorial with ferial if needed.
* fix: Officium lectiones if memorial in same day. Merge content of ferial and memory

### v2
* feat: **getLaudes()** returns an array of elements to pray instead of just one

### v1

* All functionality of liturgy of the hours