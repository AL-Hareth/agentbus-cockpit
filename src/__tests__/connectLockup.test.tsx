// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { ConnectScreen, DARK_QUERY } from '../components/ConnectScreen';
import { render, unmountAll } from './helpers';

// A browser whose colour scheme is dark or light: matchMedia answers only the
// dark query.
function setDark(dark: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: dark && query === DARK_QUERY,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
}

const screen = () => (
  <ConnectScreen address="http://127.0.0.1:8787" onAddressChange={() => undefined} checking={false} error={null} onConnect={() => undefined} />
);

afterEach(() => {
  unmountAll();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

describe('sign-in lockup', () => {
  it('shows the light lockup above the sign-in fields', async () => {
    setDark(false);
    const r = await render(screen());
    const img = r.container.querySelector('form.connect > img.connect-lockup') as HTMLImageElement;
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toBe('/lockup.svg');
    expect(img.alt).toBe('AgentBus');
    expect(img.parentElement!.firstElementChild).toBe(img);
  });

  it('picks the transparent dark lockup under the dark theme', async () => {
    setDark(true);
    const r = await render(screen());
    const img = r.container.querySelector('img.connect-lockup') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/lockup-dark-transparent.svg');
  });
});
