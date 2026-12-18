import { defineConfig } from "vitest/config";
import path from "path";
import {bundledInfo} from "./scripts/dataset-info.ts";

export default defineConfig(async () => ({
    define: {
        __BUNDLED_DATASET_INFO__: JSON.stringify(await bundledInfo()),
    },
    test: {
        globals: true,
        coverage: {
            reporter: ["text", "json", "json-summary"]
        }
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
}));
