import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Vercel compiles each server file on its own and Node then resolves imports as written,
 * so a relative import without `.js` fails only once deployed (ERR_MODULE_NOT_FOUND).
 */
const SERVER_SIDE = ['api', 'src/server', 'src/domain', 'src/contracts'];
const RELATIVE_IMPORT = /(?:\bfrom\s+|\bimport\s+|\bimport\()['"](\.{1,2}\/[^'"]+)['"]/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.ts$/.test(entry.name) ? [path] : [];
  });
}

describe('server-side imports', () => {
  it('give every relative import a .js extension', () => {
    const missing = SERVER_SIDE.flatMap(sourceFiles).flatMap((path) =>
      [...readFileSync(path, 'utf8').matchAll(RELATIVE_IMPORT)]
        .map((match) => match[1] ?? '')
        .filter((specifier) => !/\.(js|json)$/.test(specifier))
        .map((specifier) => `${path}: ${specifier}`),
    );
    expect(missing).toEqual([]);
  });
});
