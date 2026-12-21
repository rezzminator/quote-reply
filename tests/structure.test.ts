import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = new URL('../scripts/check-structure.mjs', import.meta.url).pathname;
const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

function repo(files: Record<string, string>): { code: number | null; out: string } {
  const root = mkdtempSync(join(tmpdir(), 'qr-structure-'));
  roots.push(root);
  for (const [name, text] of Object.entries(files)) { mkdirSync(join(root, name, '..'), { recursive: true }); writeFileSync(join(root, name), text); }
  const run = spawnSync('node', [SCRIPT, '--root', root], { encoding: 'utf8' });
  return { code: run.status, out: (run.stdout + run.stderr).trim() };
}

const slash = String.fromCharCode(47);

describe('check-structure', () => {
  it('passes clean files', () => {
    expect(repo({ 'README.md': 'A plugin.\n', 'plugins/quote-reply/src/a.ts': 'x\n' })).toEqual({ code: 0, out: 'PASS structure: scanned 2 candidate contents' });
  });

  it('fails Professor wording in the plugin code and a machine-absolute path anywhere', () => {
    expect(repo({ 'README.md': `see ${slash}Users${slash}someone\n`, 'plugins/quote-reply/hooks/h.ts': 'run pfm\n', 'plugins/quote-reply/src/a.ts': 'x\n' }).out.split('\n').sort())
      .toEqual(['FAIL structure: scanned 3 candidate contents', 'LEAK README.md', 'STANDALONE plugins/quote-reply/hooks/h.ts']);
  });
});
