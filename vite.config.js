import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    // Разделяем математику / геометрию и WebGL, оба модуля кэшируются отдельно.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\.core\.js/ },
            { name: 'three-webgl', test: /three\.module\.js/ },
          ],
        },
      },
    },
    license: { fileName: 'licenses.md' },
  },
})
