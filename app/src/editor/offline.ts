/**
 * Offline mode: /editor?offline runs the Editor against an in-memory copy of the local
 * snapshot, without signing in, reading or writing the real sheet. Allowed on the dev
 * server, and in a local production build made with VITE_OFFLINE_BUILD=true (to measure
 * the real build). The deploy workflow never sets that, so the published site can't use it.
 * The content is only imported behind `allowed`, which a normal build knows is false, so the
 * bundler leaves it out (vite.config.ts fails the build if it ever gets in).
 */
import type { SheetsAdapter } from '../adapters/sheets/adapter.ts';

const allowed = import.meta.env.DEV || import.meta.env.VITE_OFFLINE_BUILD === 'true';

/** Makes the in-memory adapter, or null when this page isn't offline. */
export const offlineAdapter = allowed && new URLSearchParams(location.search).has('offline')
  ? async (): Promise<SheetsAdapter> => {
      const [{ SheetsAdapter }, { FakeSheets }, { devTables }] = await Promise.all([
        import('../adapters/sheets/adapter.ts'),
        import('../adapters/sheets/fake.ts'),
        import('../dev/devContent.ts'),
      ]);
      if (!devTables) throw new Error('no local snapshot: run npm run snapshot first');
      return new SheetsAdapter(new FakeSheets(devTables));
    }
  : null;
