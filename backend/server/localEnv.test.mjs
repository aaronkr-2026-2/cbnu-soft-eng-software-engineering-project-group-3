import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadLocalEnv } from './localEnv.mjs';

const directory = mkdtempSync(join(tmpdir(), 'local-env-'));

afterEach(() => {
  delete process.env.LOCAL_ENV_TEST_VALUE;
});

describe('loadLocalEnv', () => {
  it('says how to create a missing .env file', () => {
    const missing = join(directory, 'missing.env');
    expect(() => loadLocalEnv(missing)).toThrow(
      /Copy \.env\.example to .*missing\.env/,
    );
  });

  it('loads the values of an existing .env file', () => {
    const file = join(directory, 'present.env');
    writeFileSync(file, 'LOCAL_ENV_TEST_VALUE=loaded\n');
    try {
      loadLocalEnv(file);
      expect(process.env.LOCAL_ENV_TEST_VALUE).toBe('loaded');
    } finally {
      rmSync(file);
    }
  });
});
