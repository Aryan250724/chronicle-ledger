import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Mock fetch for /api/health in offline jsdom unit/integration tests
if (!globalThis.fetch) {
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ ok: false }), { status: 503 }));
} else {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ ok: true, mode: 'local_fallback_only' }), { status: 200 })),
  );
}
