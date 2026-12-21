// Bundles the server: workspace packages (TypeScript source) are inlined, npm
// dependencies stay external and are installed in the runtime image.
import { build } from 'esbuild'

await build({
  entryPoints: ['src/main.ts'],
  outfile: 'dist/main.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  plugins: [
    {
      name: 'externalize-npm-dependencies',
      setup(b) {
        b.onResolve({ filter: /^[^./]/ }, (args) =>
          args.path.startsWith('@beacon/') ? undefined : { path: args.path, external: true },
        )
      },
    },
  ],
})
console.info('built dist/main.js')
