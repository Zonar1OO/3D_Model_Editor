import { defineConfig } from 'vite';

export default defineConfig({
  // Relative URLs work both on GitHub Pages project paths and inside Capacitor's WebView.
  base: './',
  server: {
    host: '0.0.0.0',
    allowedHosts: true
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true
  },
  build: {
    target: 'es2022',
    // Avoid shipping multi-megabyte source maps inside the APK.
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three-vrm',
              test: /node_modules[\\/]@pixiv[\\/]three-vrm[\\/]/,
              priority: 2,
              includeDependenciesRecursively: false
            },
            {
              name: 'three',
              test: /node_modules[\\/]three[\\/]/,
              maxSize: 400 * 1024,
              priority: 1,
              includeDependenciesRecursively: false
            }
          ]
        }
      }
    }
  }
});
