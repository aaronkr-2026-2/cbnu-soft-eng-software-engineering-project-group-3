import { existsSync } from 'node:fs';

// Local development only: Vercel injects its own environment variables.
export function loadLocalEnv(file = '.env') {
  if (!existsSync(file)) {
    throw new Error(
      `${file} was not found. Copy .env.example to ${file}, set your own ` +
        'server-side values, then run the command again. See ' +
        'docs/guides/GOOGLE_TRANSLATE_SETUP.md.',
    );
  }
  process.loadEnvFile(file);
}

export function loadLocalEnvOrExit(file = '.env') {
  try {
    loadLocalEnv(file);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
