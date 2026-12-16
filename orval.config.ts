import {defineConfig} from 'orval';

export default defineConfig({
  task: {
    input: './openapi.json',
    output: {
      target: './src/data/generated',
      schemas: './src/data/generated/models',
      mode: 'tags',
      client: 'fetch',
      clean: true,
      formatter: 'prettier',
      urlEncodeParameters: true,
      override: {
        mutator: {path: './src/data/apiFetch.ts', name: 'apiFetch'},
        fetch: {includeHttpResponseReturnType: false},
      },
    },
  },
});
