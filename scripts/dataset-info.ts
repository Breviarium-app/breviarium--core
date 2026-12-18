import {readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {DATASET_FILE_PATHS} from "../src/dataset/files.ts";
import {compareVersions, computeContentHash, sha256Hex, type BundledDatasetInfo, type DatasetManifest} from "../src/dataset/manifest.ts";
import {DATASET_SCHEMA_VERSION} from "../src/dataset/types.ts";

const here = dirname(fileURLToPath(import.meta.url));
export const DB_ROOT = resolve(here, "../src/prayers/db");

export interface CollectedFile {
    path: string;
    sha256: string;
    size: number;
    bytes: Uint8Array;
}

/**
 * Version of the texts = version in package.json. CI bumps it right before building and publishing
 * the npm package, so the bundled texts, the npm release and the published dataset all share it.
 */
export function resolveVersion(root = resolve(here, "..")): string {
    const {version} = JSON.parse(readFileSync(join(root, "package.json"), "utf-8"));
    if (typeof version !== "string") throw new Error("package.json has no version");
    compareVersions(version, version); // throws if it is not x.y.z
    return version;
}

export async function collectFiles(root = DB_ROOT): Promise<CollectedFile[]> {
    return Promise.all(DATASET_FILE_PATHS.map(async path => {
        const bytes = new Uint8Array(readFileSync(join(root, path)));
        return {path, bytes, size: bytes.length, sha256: await sha256Hex(bytes)};
    }));
}

export async function buildManifest(files: CollectedFile[], version: string, publishedAt = new Date()): Promise<DatasetManifest> {
    return {
        schema: DATASET_SCHEMA_VERSION,
        version,
        contentHash: await computeContentHash(files),
        publishedAt: publishedAt.toISOString(),
        files: files.map(({path, sha256, size}) => ({path, sha256, size})),
    };
}

/** Value for the `__BUNDLED_DATASET_INFO__` define used by the library build and the tests. */
export async function bundledInfo(root = DB_ROOT): Promise<BundledDatasetInfo> {
    const files = await collectFiles(root);
    return {
        version: resolveVersion(),
        contentHash: await computeContentHash(files),
        files: Object.fromEntries(files.map(f => [f.path, f.sha256])),
    };
}
