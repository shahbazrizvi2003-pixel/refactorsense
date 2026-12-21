import { describe, expect, it, vi } from 'vitest';
import { BUILD_STAMP } from '../../src/diagnostics/trace';

vi.mock('vscode', () => ({}));

describe('Phase 05C.2 build stamp', () => {
  it('is defined and appears in the sidebar footer HTML', async () => {
    const { RefactorSensePanel } = await import('../../src/ui/panel');
    const panel = new RefactorSensePanel({} as ConstructorParameters<typeof RefactorSensePanel>[0]);
    const html = (panel as unknown as { buildHtml(): string }).buildHtml();
    expect(BUILD_STAMP.length).toBeGreaterThan(0);
    expect(html).toContain(`build ${BUILD_STAMP}`);
    expect(html).toMatch(/<div id="footer">[^<]*<br>build /);
  });
});
