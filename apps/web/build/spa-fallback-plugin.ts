import type { Plugin } from 'vite'

/** GitHub Pages serves 404.html for unknown paths; make it the app so deep links work. */
export function spaFallbackPlugin(): Plugin {
  return {
    name: 'beacon:spa-fallback',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html']
      if (index?.type === 'asset') {
        this.emitFile({ type: 'asset', fileName: '404.html', source: index.source })
      }
    },
  }
}
