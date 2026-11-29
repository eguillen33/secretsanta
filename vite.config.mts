import { defineConfig, Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages has no SPA rewrite: opening /secretsanta/pairing?... directly
// would 404. Pages serves 404.html for unknown paths, so make it the app too.
function githubPagesFallback(): Plugin {
  return {
    name: 'github-pages-404-fallback',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') {
        this.error('index.html was not found in the bundle');
      }
      this.emitFile({ type: 'asset', fileName: '404.html', source: index.source });
    },
  };
}

export default defineConfig({
  base: '/secretsanta/',
  plugins: [react(), githubPagesFallback()],
})
