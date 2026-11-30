import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function boundaryErrors(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'no-restricted-imports')
    .map((message) => message.message);
}

describe('domain import boundary', () => {
  it.each(['react', 'react-dom', 'fastify', '@fastify/basic-auth', 'drizzle-orm', 'pg'])(
    'refuses an import of %s from src/domain',
    async (name) => {
      const errors = await boundaryErrors(`import '${name}';\n`, 'src/domain/example.ts');
      expect(errors).toHaveLength(1);
    },
  );

  it.each(['drizzle-orm/pg-core', '../server/store', '../web/api'])(
    'refuses an import of %s from src/domain',
    async (name) => {
      const errors = await boundaryErrors(`import '${name}';\n`, 'src/domain/example.ts');
      expect(errors).toHaveLength(1);
    },
  );

  it('allows date-fns and the contracts in src/domain', async () => {
    const code = `import 'date-fns';\nimport '../contracts/schemas';\n`;
    expect(await boundaryErrors(code, 'src/domain/example.ts')).toEqual([]);
  });

  it('allows an empty domain file', async () => {
    expect(await boundaryErrors('', 'src/domain/example.ts')).toEqual([]);
  });

  it('lets a domain test import the seed data', async () => {
    const code = `import '../server/seed-data';\n`;
    expect(await boundaryErrors(code, 'src/domain/example.test.ts')).toEqual([]);
  });

  it.each(['react', 'fastify', 'drizzle-orm'])(
    'still refuses %s in a domain test',
    async (name) => {
      const errors = await boundaryErrors(`import '${name}';\n`, 'src/domain/example.test.ts');
      expect(errors).toHaveLength(1);
    },
  );

  it('does not restrict files outside src/domain', async () => {
    expect(await boundaryErrors(`import 'fastify';\n`, 'src/server/example.ts')).toEqual([]);
  });
});
