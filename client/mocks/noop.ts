/** Server/SSR no-op stub for `msw/browser` (which exports `"node": null` in MSW v3). */
export function setupWorker() {
  return {
    start: async () => undefined,
    stop: () => undefined,
  }
}
