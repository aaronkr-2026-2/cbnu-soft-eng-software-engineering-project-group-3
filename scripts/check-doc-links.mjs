import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

async function markdownFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    // The git-ignored local transcript copy is not part of the published docs.
    if (entry.isDirectory() && entry.name !== 'previous-conversation')
      files.push(...(await markdownFiles(join(directory, entry.name))));
    else if (entry.name.endsWith('.md'))
      files.push(join(directory, entry.name));
  }
  return files;
}

// Only these three Markdown files live at the root; everything else is in docs/.
const files = [
  'README.md',
  'AGENTS.md',
  'AI_LOG.md',
  '.claude/CLAUDE.md',
  '.gemini/GEMINI.md',
  ...(await markdownFiles('docs')),
];
const missing = [];
for (const file of files) {
  const content = await readFile(file, 'utf8');
  for (const match of content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
    const href = match[1].split('#')[0];
    if (!href || /^(?:https?:|mailto:)/.test(href)) continue;
    const target = resolve(dirname(file), decodeURIComponent(href));
    try {
      await stat(target);
    } catch {
      missing.push(`${file}: ${match[1]}`);
    }
  }
}
if (missing.length) {
  console.error(`Missing local documentation targets:\n${missing.join('\n')}`);
  process.exitCode = 1;
} else {
  console.log(
    `PASS: local Markdown links resolve across ${files.length} files.`,
  );
}
