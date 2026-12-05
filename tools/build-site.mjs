import { cp, mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateManifest } from './manifest.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'artifacts/site');
const themes = validateManifest(JSON.parse(await readFile(resolve(root, 'themes.json'), 'utf8')), root);
await mkdir(output, { recursive: true });
for (const name of ['index.html', 'styles.css', 'app.js', 'catalog.generated.js', 'themes.json', 'fonts']) {
  await cp(resolve(root, name), resolve(output, name), {recursive:true});
}
for (const theme of themes) {
  await cp(resolve(root, theme.slug), resolve(output, theme.slug), {
    recursive:true,
    filter: source => !/\.(?:mp4|pf2|asset\.json)$/i.test(source),
  });
}
console.log(`Website staged at ${output}`);
