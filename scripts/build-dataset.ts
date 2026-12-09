/**
 * Builds the publishable dataset release into `--out` (default dist-dataset/):
 *
 *   v<schema>/manifest.json
 *   v<schema>/files/<sha256>.json   (content addressed; identical files are never re-uploaded)
 *
 * If DATASET_BASE_URL is set, the live manifest is fetched first: nothing is written when the
 * content is unchanged, and publishing an OLDER version than the live one is refused.
 * Sets `changed=true|false` in $GITHUB_OUTPUT when running in GitHub Actions.
 */
import {appendFileSync, mkdirSync, rmSync, writeFileSync} from "node:fs";
import {join, resolve} from "node:path";
import {compareVersions, datasetUrls, parseManifest, type DatasetManifest} from "../src/dataset/manifest.ts";
import {DATASET_SCHEMA_VERSION} from "../src/dataset/types.ts";
import {buildManifest, collectFiles, resolveVersion} from "./dataset-info.ts";

async function fetchLiveManifest(baseUrl: string): Promise<DatasetManifest | undefined> {
    const res = await fetch(datasetUrls(baseUrl, DATASET_SCHEMA_VERSION).manifest, {cache: "no-store"});
    if (res.status === 404) return undefined; // first publication
    if (!res.ok) throw new Error(`Could not read the live manifest: HTTP ${res.status}`);
    return parseManifest(await res.json());
}

async function main() {
    const outIdx = process.argv.indexOf("--out");
    const out = resolve(outIdx > -1 ? process.argv[outIdx + 1] : "dist-dataset");
    const force = process.env.DATASET_FORCE === "true";

    const files = await collectFiles();
    const manifest = await buildManifest(files, resolveVersion());

    let changed = true;
    const baseUrl = process.env.DATASET_BASE_URL;
    if (baseUrl) {
        const live = await fetchLiveManifest(baseUrl);
        if (live && live.contentHash === manifest.contentHash && !force) {
            changed = false;
            console.log(`Dataset unchanged (contentHash ${manifest.contentHash.slice(0, 12)}…, live v${live.version}). Nothing to publish.`);
        } else if (live && compareVersions(live.version, manifest.version) > 0 && !force) {
            throw new Error(
                `Refusing to publish version ${manifest.version}: the live one is newer (${live.version}). ` +
                `Set DATASET_FORCE=true to override.`,
            );
        }
    }

    if (changed) {
        const root = join(out, `v${DATASET_SCHEMA_VERSION}`);
        rmSync(out, {recursive: true, force: true});
        mkdirSync(join(root, "files"), {recursive: true});
        for (const f of files) writeFileSync(join(root, "files", `${f.sha256}.json`), f.bytes);
        // The manifest is the "publish pointer": the uploader must send it AFTER the files.
        writeFileSync(join(root, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
        console.log(`Built dataset v${manifest.version} (schema ${manifest.schema}, ${files.length} files) in ${out}`);
    }

    if (process.env.GITHUB_OUTPUT) {
        appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\nversion=${manifest.version}\n`);
    }
}

main().catch(e => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
});
