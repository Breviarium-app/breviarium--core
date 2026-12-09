import {describe, expect, it} from "vitest";
import {
    BUNDLED_DATASET_INFO, DATASET_FILE_PATHS, DATASET_SCHEMA_VERSION,
    compareVersions, computeContentHash, datasetUrls, parseManifest, sha256Hex,
} from "@/breviarium.ts";
import {buildManifest, collectFiles, resolveVersion} from "../../../scripts/dataset-info.ts";

const validManifest = async () => buildManifest(await collectFiles(), "3.4.5", new Date("2026-01-01T00:00:00Z"));

describe("sha256Hex / computeContentHash", () => {
    it("matches the known sha256 of 'abc'", async () => {
        expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    });

    it("content hash does not depend on file order but does on content", async () => {
        const a = {path: "a", sha256: "1".repeat(64)};
        const b = {path: "b", sha256: "2".repeat(64)};
        expect(await computeContentHash([a, b])).toBe(await computeContentHash([b, a]));
        expect(await computeContentHash([a, b])).not.toBe(await computeContentHash([a, {...b, sha256: "3".repeat(64)}]));
    });
});

describe("parseManifest", () => {
    it("accepts a manifest built from the files on disk", async () => {
        const m = await validManifest();
        expect(parseManifest(JSON.parse(JSON.stringify(m)))).toEqual(m);
        expect(m.schema).toBe(DATASET_SCHEMA_VERSION);
        expect(m.files.map(f => f.path).sort()).toEqual([...DATASET_FILE_PATHS].sort());
    });

    it.each([
        ["not an object", () => "x"],
        ["bad schema", (m: any) => ({...m, schema: "1"})],
        ["bad version", (m: any) => ({...m, version: "3.4"})],
        ["numeric version", (m: any) => ({...m, version: 3})],
        ["bad contentHash", (m: any) => ({...m, contentHash: "nope"})],
        ["missing file", (m: any) => ({...m, files: m.files.slice(1)})],
        ["unknown file", (m: any) => ({...m, files: [...m.files, {path: "../evil.json", sha256: "0".repeat(64), size: 1}]})],
        ["duplicated file", (m: any) => ({...m, files: [...m.files, m.files[0]]})],
        ["bad sha256", (m: any) => ({...m, files: [{...m.files[0], sha256: "xyz"}, ...m.files.slice(1)]})],
        ["bad size", (m: any) => ({...m, files: [{...m.files[0], size: -5}, ...m.files.slice(1)]})],
    ])("rejects %s", async (_name, mutate) => {
        const m = JSON.parse(JSON.stringify(await validManifest()));
        expect(() => parseManifest(mutate(m))).toThrow(/Invalid dataset manifest/);
    });
});

describe("bundled dataset info", () => {
    it("describes exactly the files and content of the bundled dataset", async () => {
        const files = await collectFiles();
        expect(Object.keys(BUNDLED_DATASET_INFO.files).sort()).toEqual([...DATASET_FILE_PATHS].sort());
        for (const f of files) expect(BUNDLED_DATASET_INFO.files[f.path]).toBe(f.sha256);
        expect(BUNDLED_DATASET_INFO.contentHash).toBe(await computeContentHash(files));
        expect(BUNDLED_DATASET_INFO.version).toBe(resolveVersion()); // linked to package.json / the npm version
    });
});

describe("compareVersions", () => {
    it("compares numerically, not as text", () => {
        expect(compareVersions("3.2.10", "3.2.9")).toBeGreaterThan(0);
        expect(compareVersions("3.10.0", "3.9.99")).toBeGreaterThan(0);
        expect(compareVersions("4.0.0", "3.99.99")).toBeGreaterThan(0);
        expect(compareVersions("3.2.1", "3.2.1")).toBe(0);
        expect(compareVersions("3.2.0", "3.2.1")).toBeLessThan(0);
    });

    it("rejects anything that is not x.y.z", () => {
        expect(() => compareVersions("3.2", "3.2.1")).toThrow(/Invalid version/);
        expect(() => compareVersions("3.2.1-beta", "3.2.1")).toThrow(/Invalid version/);
    });
});

describe("datasetUrls", () => {
    it("namespaces releases by schema and ignores trailing slashes", () => {
        const u = datasetUrls("https://cdn.example.com/texts//", 2);
        expect(u.manifest).toBe("https://cdn.example.com/texts/v2/manifest.json");
        expect(u.file("ab")).toBe("https://cdn.example.com/texts/v2/files/ab.json");
    });
});
