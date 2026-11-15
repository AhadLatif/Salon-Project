import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useIsMobile, useMediaQuery } from '../use-media-query';

function TestQueryComponent({ query }: { query: string }) {
  const matches = useMediaQuery(query);
  return <div data-testid="result">{matches ? 'matches' : 'no-match'}</div>;
}

function TestMobileComponent() {
  const isMobile = useIsMobile();
  return <div data-testid="result">{isMobile ? 'mobile' : 'desktop'}</div>;
}

describe('useMediaQuery & useIsMobile', () => {
  it('returns false during SSR / server snapshot without throwing', () => {
    const htmlQuery = renderToStaticMarkup(<TestQueryComponent query="(min-width: 1024px)" />);
    expect(htmlQuery).toContain('no-match');

    const htmlMobile = renderToStaticMarkup(<TestMobileComponent />);
    expect(htmlMobile).toContain('desktop');
  });
});
