import {defineConfig} from "vite";
import dts from "vite-plugin-dts";
import path, {resolve} from 'path';
import {bundledInfo} from "./scripts/dataset-info.ts";


export default defineConfig(async () => ({
    define: {
        __BUNDLED_DATASET_INFO__: JSON.stringify(await bundledInfo()),
    },
    build: {
        sourcemap: true,
        lib: {
            entry: "src/breviarium.ts",
            name: "Breviarium",
            fileName: (format) => `breviarium.${format}.js`,
            formats: ["es"]
        },
        rollupOptions: {
            output: {
                exports: "named"
            }
            // input: ["src/prayers"],
        }
    },
    // publicDir: './src/',
    plugins: [dts({
        exclude: ["src/__tests__"]
    })],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
            romcal: resolve(__dirname, 'node_modules/romcal/rites/roman1969/dist/esm/romcal.js'),
        },
    },
}));
