import type {BundledDatasetInfo} from "./manifest.ts";

// Injected by Vite/Vitest (`define`) from the files in src/prayers/db when the package is built.
declare const __BUNDLED_DATASET_INFO__: BundledDatasetInfo | undefined;

/**
 * Version and per-file hashes of the dataset bundled in this package. Lets an app tell whether a
 * downloaded dataset is newer than the bundled one, and skip downloading files that the bundle
 * already contains.
 */
export const BUNDLED_DATASET_INFO: BundledDatasetInfo =
    typeof __BUNDLED_DATASET_INFO__ !== "undefined" ? __BUNDLED_DATASET_INFO__ : {version: "0.0.0", contentHash: "", files: {}};
