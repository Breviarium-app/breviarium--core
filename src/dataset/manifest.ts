import {DATASET_FILE_PATHS} from "./files.ts";

export interface DatasetManifestFile {
    /** Path relative to the dataset root, one of DATASET_FILE_PATHS. */
    path: string;
    /** sha256 (hex) of the exact bytes of the file. Also its name in the content-addressed store. */
    sha256: string;
    size: number;
}

/** What the server publishes to describe one dataset release. */
export interface DatasetManifest {
    /** DATASET_SCHEMA_VERSION the data was built for. Clients only apply manifests with their own schema. */
    schema: number;
    /** Version of this package (x.y.z) the texts were published with. Clients only move forward. */
    version: string;
    /** Hash over (path, sha256) of every file; equal contentHash means identical texts. */
    contentHash: string;
    publishedAt: string;
    files: DatasetManifestFile[];
    /** Reserved for the manifest signature (not produced yet). */
    signature?: string;
}

/** Description of the dataset embedded in this package at build time. */
export interface BundledDatasetInfo {
    /** Version of this package, i.e. of the texts bundled in it. */
    version: string;
    contentHash: string;
    /** path -> sha256 of the bundled file. */
    files: Record<string, string>;
}

const toBytes = (data: ArrayBuffer | Uint8Array | string): Uint8Array =>
    typeof data === "string" ? new TextEncoder().encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);

/** sha256 as lowercase hex, through WebCrypto (browsers, WebViews and Node >= 19). */
export async function sha256Hex(data: ArrayBuffer | Uint8Array | string): Promise<string> {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", toBytes(data) as BufferSource);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

/** Order independent hash of the dataset content. */
export async function computeContentHash(files: readonly { path: string; sha256: string }[]): Promise<string> {
    const lines = [...files]
        .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
        .map(f => `${f.path}\t${f.sha256}\n`)
        .join("");
    return sha256Hex(lines);
}

const SHA256_RE = /^[0-9a-f]{64}$/;
const VERSION_RE = /^(\d+)\.(\d+)\.(\d+)$/;

/** Compares two x.y.z versions numerically: negative if a < b, 0 if equal, positive if a > b. */
export function compareVersions(a: string, b: string): number {
    const parse = (v: string) => {
        const m = VERSION_RE.exec(v);
        if (!m) throw new Error(`Invalid version "${v}", expected x.y.z`);
        return [Number(m[1]), Number(m[2]), Number(m[3])];
    };
    const [pa, pb] = [parse(a), parse(b)];
    for (let i = 0; i < 3; i++) {
        if (pa[i] !== pb[i]) return pa[i] - pb[i];
    }
    return 0;
}

/**
 * Validates untrusted JSON as a manifest. The file list must be EXACTLY DATASET_FILE_PATHS:
 * adding/removing files means the code that reads them changes too, which is a schema bump.
 */
export function parseManifest(json: unknown): DatasetManifest {
    const fail = (why: string): never => {
        throw new Error(`Invalid dataset manifest: ${why}`);
    };
    if (!json || typeof json !== "object") return fail("not an object");
    const m = json as Record<string, unknown>;

    if (!Number.isInteger(m.schema)) fail("schema");
    if (typeof m.version !== "string" || !VERSION_RE.test(m.version)) fail("version");
    if (typeof m.contentHash !== "string" || !SHA256_RE.test(m.contentHash)) fail("contentHash");
    if (typeof m.publishedAt !== "string") fail("publishedAt");
    if (!Array.isArray(m.files)) return fail("files");
    if (m.signature !== undefined && typeof m.signature !== "string") fail("signature");

    const expected = new Set(DATASET_FILE_PATHS);
    const seen = new Set<string>();
    for (const f of m.files as any[]) {
        if (!f || typeof f.path !== "string" || !expected.has(f.path)) fail(`unexpected file ${JSON.stringify(f?.path)}`);
        if (seen.has(f.path)) fail(`duplicated file "${f.path}"`);
        seen.add(f.path);
        if (typeof f.sha256 !== "string" || !SHA256_RE.test(f.sha256)) fail(`sha256 of "${f.path}"`);
        if (!Number.isInteger(f.size) || f.size < 0) fail(`size of "${f.path}"`);
    }
    for (const path of expected) {
        if (!seen.has(path)) fail(`missing file "${path}"`);
    }
    return m as unknown as DatasetManifest;
}

/** Where a dataset release lives under the public base URL. Releases are namespaced by schema. */
export function datasetUrls(baseUrl: string, schema: number) {
    const root = `${baseUrl.replace(/\/+$/, "")}/v${schema}`;
    return {
        manifest: `${root}/manifest.json`,
        file: (sha256: string) => `${root}/files/${sha256}.json`,
    };
}
