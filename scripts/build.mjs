import { build } from 'esbuild';

await build({
  entryPoints: { main: 'src/main.tsx' },
  bundle: true,
  minify: true,
  jsx: 'automatic',
  outdir: 'dist',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.css': 'css' },
});
await build({ entryPoints: ['src/styles.css'], outfile: 'dist/main.css', minify: true });
