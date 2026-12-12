import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import { defineConfig } from "orval";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const input = process.env.OPENAPI_INPUT;
if (!input) {
  throw new Error(
    "OPENAPI_INPUT is not set. Copy frontend/.env.example to frontend/.env and set OPENAPI_INPUT to the OpenAPI spec URL or path.",
  );
}

export default defineConfig({
  pkka: {
    input,
    output: {
      mode: "split",
      // Empty src/generated before writing, so schemas removed from the spec do not leave stale files.
      clean: true,
      target: "./src/generated/api.ts",
      schemas: "./src/generated/schemas",
      client: "react-query",
      override: {
        mutator: { path: "./mutator.ts", name: "apiFetch" },
        query: { useQuery: true, useMutation: true, signal: true, usePrefetch: true },
        operations: {
          listAlumni: {
            query: { useInfinite: true, useInfiniteQueryParam: "page" },
          },
          listPosts: {
            query: { useInfinite: true, useInfiniteQueryParam: "page" },
          },
          listEvents: {
            query: { useInfinite: true, useInfiniteQueryParam: "page" },
          },
          listMaterials: {
            query: { useInfinite: true, useInfiniteQueryParam: "page" },
          },
          listActiveSurveys: {
            query: { useInfinite: true, useInfiniteQueryParam: "page" },
          },
        },
      },
      formatter: "prettier",
    },
  },
});
