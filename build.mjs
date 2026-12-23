// node build.mjs  →  public/ (served by server/index.js)  +  dist/dthub-demo.html (single-file live demo)
import * as esbuild from 'esbuild';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';

const common = {
  bundle: true, minify: true, target: 'es2020', format: 'iife', platform: 'browser',
  jsx: 'automatic', jsxImportSource: 'preact', legalComments: 'none',
  loader: { '.wasm': 'binary' },
  external: ['fs', 'path', 'crypto'],
  logLevel: 'warning',
};
const html = (title, head, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
${head}
</head>
<body>
<div id="app"></div>
${body}
</body>
</html>
`;

await mkdir('public', { recursive: true });
await mkdir('dist', { recursive: true });
await esbuild.build({ ...common, entryPoints: ['web/entry-server.jsx'], outfile: 'public/app.js' });
await copyFile('web/styles.css', 'public/styles.css');
await writeFile('public/index.html', html('DTHub · Admin', '<link rel="stylesheet" href="/styles.css" />', '<script src="/app.js"></script>'));

const demo = await esbuild.build({ ...common, entryPoints: ['web/entry-demo.jsx'], write: false });
const css = (await esbuild.transform(await readFile('web/styles.css', 'utf8'), { loader: 'css', minify: true })).code;
const js = demo.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const search = '<meta name="claude:search" content="Working demo of the DTHub admin portal for managing academic mappings and study notes. Staff pick a course, programme, stream and subscription plan, tick its subjects, lock the mapping, upload PDF notes per subject and preview what each subscriber sees. Looks like a clean light admin portal with an app launcher of pastel cards showing live counts and mini charts, a notifications bell, analytics charts, tables and side drawers." />';
await writeFile('dist/dthub-demo.html', html('DTHub · Admin (live demo)', `${search}\n<style>${css}</style>`, `<script>${js}</script>`));
console.log('built public/ and dist/dthub-demo.html');

// Readable single-file build to run locally: open the file in Chrome or Edge, no install needed.
const local = await esbuild.build({ ...common, minify: false, entryPoints: ['web/entry-demo.jsx'], write: false });
const localJs = local.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
await writeFile('dist/DTHub-Dashboard.html', html('DTHub · Admin Dashboard', `<style>\n${await readFile('web/styles.css', 'utf8')}\n</style>`, `<script>\n${localJs}\n</script>`));
console.log('built dist/DTHub-Dashboard.html (standalone)');
