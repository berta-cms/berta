import { foldMenus } from './block-menu-fold';

// The template's rules the measuring depends on: a menu's links in a wrapping row, kept on one line while measured,
// and a row that wraps its blocks
const STYLES = `
  .bb-site { width: 400px; margin-left: 30px; font: 16px/20px sans-serif; }
  .bb-menu { position: relative; }
  .bb-menu-list { display: flex; flex-wrap: wrap; gap: 8px 16px; margin: 0; padding: 0; list-style: none; }
  .bb-menu-measuring .bb-menu-list { flex-wrap: nowrap; white-space: nowrap; }
  .bb-menu-folded .bb-menu-list { display: none; }
  .bb-row { display: flex; flex-wrap: wrap; gap: 16px; }
  .bb-row > * { flex: 0 1 auto; min-width: 0; margin: 0; }
  .wide-title { width: 300px; }
`;

describe('foldMenus', () => {
  let site: HTMLElement;
  let style: HTMLStyleElement;

  beforeEach(() => {
    style = document.createElement('style');
    style.textContent = STYLES;
    document.head.appendChild(style);
    site = document.createElement('div');
    site.className = 'bb-site';
    document.body.appendChild(site);
  });

  afterEach(() => {
    site.remove();
    style.remove();
  });

  function menu(fold: string, links: number, linkText = 'Works'): string {
    const items = Array.from(
      { length: links },
      (_, i) => `<li><a href="/">${linkText} ${i}</a></li>`,
    ).join('');

    return `<nav class="bb bb-menu bb-menu-${fold}"><button class="bb-menu-button"></button><ul class="bb-menu-list">${items}</ul></nav>`;
  }

  function foldedClasses(): boolean[] {
    return Array.from(site.querySelectorAll('.bb-menu')).map((nav) =>
      nav.classList.contains('bb-menu-folded'),
    );
  }

  it("folds a menu whose links don't fit on one line, and leaves one whose links fit", () => {
    site.innerHTML = menu('auto', 2) + menu('auto', 12);

    expect(foldMenus(site).length).toBe(1);
    expect(foldedClasses()).toEqual([false, true]);
  });

  it('folds a menu a row has pushed under its first block, though its links fit on a line of their own', () => {
    site.innerHTML = `<div class="bb-row"><p class="wide-title">Studio</p>${menu('auto', 2)}</div>`;

    foldMenus(site);

    expect(foldedClasses()).toEqual([true]);
  });

  it('leaves a menu that fits beside the first block of its row', () => {
    site.innerHTML = `<div class="bb-row"><p>Studio</p>${menu('auto', 2)}</div>`;

    foldMenus(site);

    expect(foldedClasses()).toEqual([false]);
  });

  it('folds a menu set to fold always whatever its width, and never one set to fold never', () => {
    site.innerHTML = menu('fold-always', 1) + menu('fold-never', 12);

    foldMenus(site);

    expect(foldedClasses()).toEqual([true, false]);
  });

  it('unfolds a menu whose links fit again, and leaves no measuring behind', () => {
    site.innerHTML = menu('auto', 12);
    foldMenus(site);
    site.style.width = '2000px';

    foldMenus(site);

    const nav = site.querySelector('.bb-menu') as HTMLElement;

    expect(nav.className).toBe('bb bb-menu bb-menu-auto');
  });

  it("starts a folded menu's panel at the site's left edge", () => {
    site.innerHTML = `<div class="bb-row"><p class="wide-title">Studio</p>${menu('fold-always', 2)}</div>`;

    const [nav] = foldMenus(site);
    const offset =
      site.getBoundingClientRect().left - nav.getBoundingClientRect().left;

    expect(offset).toBeLessThan(0);
    expect(nav.style.getPropertyValue('--bb-menu-panel-left')).toBe(
      `${offset}px`,
    );
  });
});
