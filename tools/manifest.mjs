import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';

// GRUB paints canvas children in reverse source order: panels belong last.
export function validateOverlayOrder(source) {
  let overlaySeen = false;
  const uncommented = source.replace(/^\s*#.*$/gm, '');
  for (const match of uncommented.matchAll(/\+\s*(image|label|boot_menu)\s*\{([^}]*?)\}/g)) {
    if (match[1] === 'image' && /file\s*=\s*"overlay\.png"/.test(match[2])) overlaySeen = true;
    else if (overlaySeen && match[1] !== 'image') {
      throw new Error('overlay.png must appear after labels and boot menus: GRUB paints in reverse source order');
    }
  }
}

export function validateManifest(themes, root) {
  const errors = [];
  const add = (slug, message) => errors.push(`${slug}: ${message}`);
  if (!Array.isArray(themes) || !themes.length) throw new Error('Manifest must be a nonempty array');
  const slugs = new Set();
  for (const t of themes) {
    const slug = t?.slug;
    if (typeof slug !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(slug)) { add(String(slug), 'invalid slug'); continue; }
    if (slugs.has(slug)) add(slug, 'duplicate slug');
    slugs.add(slug);
    for (const key of ['title', 'tagline', 'layoutLabel', 'font', 'background']) {
      if (typeof t[key] !== 'string' || !t[key].trim()) add(slug, `missing ${key}`);
    }
    if (!['working', 'maintenance'].includes(t.status)) add(slug, 'invalid status');
    if (!Array.isArray(t.tags) || t.tags.some(x => typeof x !== 'string' || !x.trim())) add(slug, 'invalid tags');
    if (!Array.isArray(t.menu?.entries) || !t.menu.entries.length || t.menu.entries.some(x => typeof x !== 'string' || !x.trim())) add(slug, 'menu entries must be nonempty strings');
    if (!Number.isInteger(t.menu?.selected) || t.menu.selected < 0 || t.menu.selected >= (t.menu?.entries?.length || 0)) add(slug, 'selected index out of bounds');
    const themeDir = resolve(root, slug);
    if (!existsSync(resolve(themeDir, 'theme.txt'))) add(slug, 'missing theme.txt');
    const bg = resolve(root, typeof t.background === 'string' ? t.background : '');
    if (!bg.startsWith(themeDir + sep) || !existsSync(bg)) add(slug, 'background must exist inside theme directory');
    if (Boolean(t.refind) !== existsSync(resolve(themeDir, 'refind/theme.conf'))) add(slug, 'rEFInd metadata differs from files');
    for (const kind of ['artwork', 'fonts']) {
      const credit = t.attribution?.[kind];
      if (!credit || !(kind === 'artwork' ? ['verified', 'owner-confirmed', 'unverified'] : ['verified', 'unverified']).includes(credit.status) || typeof credit.note !== 'string' || !credit.note.trim()) add(slug, `missing ${kind} attribution status/note`);
      if (['verified', 'owner-confirmed'].includes(credit?.status) && (!credit.source || !credit.license || (kind === 'artwork' && !credit.author))) add(slug, `verified attribution requires source, license, and artwork author`);
    }
    if (t.attribution?.fonts?.status === 'verified') {
      const notices = t.attribution.fonts.files;
      if (!Array.isArray(notices) || !notices.length) add(slug, 'verified fonts require file/notice records');
      else for (const item of notices) {
        for (const key of ['file', 'notice']) {
          const target = resolve(root, typeof item[key] === 'string' ? item[key] : '');
          if (!target.startsWith(themeDir + sep) || !existsSync(target)) add(slug, `font ${key} must exist inside theme directory`);
        }
      }
    }
    if (!Array.isArray(t.testing?.runs)) add(slug, 'missing testing.runs');
    else for (const run of t.testing.runs) {
      if (!['grub-bios', 'grub-uefi', 'refind-uefi'].includes(run.engine) || !/^\d+x\d+$/.test(run.resolution || '') || !['captured', 'reviewed', 'failed'].includes(run.status) || !/^\d{4}-\d{2}-\d{2}$/.test(run.date || '')) add(slug, 'invalid testing run');
    }
    if (existsSync(resolve(themeDir, 'theme.txt'))) {
      const source = readFileSync(resolve(themeDir, 'theme.txt'), 'utf8');
      try { validateOverlayOrder(source); } catch (error) { add(slug, error.message); }
      for (const match of source.matchAll(/(?:desktop-image:|(?:file|(?:selected_)?item_pixmap_style|menu_pixmap_style)\s*=)\s*"([^"]+)"/g)) {
        const asset = resolve(themeDir, match[1]);
        if (!asset.startsWith(themeDir + sep)) add(slug, `asset escapes theme: ${match[1]}`);
      }
    }
  }
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isDirectory() && existsSync(resolve(root, entry.name, 'theme.txt')) && !slugs.has(entry.name)) add(entry.name, 'theme missing from manifest');
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return themes;
}
