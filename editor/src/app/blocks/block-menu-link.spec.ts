import { menuLinkToOpen } from './block-menu-link';

describe('menuLinkToOpen', () => {
  let menu: HTMLElement;

  beforeEach(() => {
    menu = document.createElement('nav');
    menu.dataset['bbId'] = 'm1';
    menu.innerHTML = `
      <ul>
        <li><a href="/about/" data-bb-section="about"><span>About</span></a></li>
        <li><a href="https://example.com/" target="_blank" data-bb-external>Elsewhere</a></li>
      </ul>
      <ul>
        <li><a href="/about/team/" data-bb-subsection="team">Team</a></li>
      </ul>`;
  });

  const at = (selector: string) => menu.querySelector(selector)!;

  it('opens the section of a link in the selected menu', () => {
    expect(menuLinkToOpen(at('a[href="/about/"]'), 'm1', false)).toEqual({
      section: 'about',
    });
    expect(menuLinkToOpen(at('span'), 'm1', false)).toEqual({
      section: 'about',
    });
  });

  it('opens the subsection of a submenu link in the selected menu', () => {
    expect(menuLinkToOpen(at('a[href="/about/team/"]'), 'm1', false)).toEqual({
      subsection: 'team',
    });
    expect(
      menuLinkToOpen(at('a[href="/about/team/"]'), null, false),
    ).toBeNull();
  });

  it('opens the address of an external link in the selected menu', () => {
    expect(menuLinkToOpen(at('a[data-bb-external]'), 'm1', false)).toEqual({
      url: 'https://example.com/',
    });
  });

  it('only selects a menu that is not selected yet', () => {
    expect(menuLinkToOpen(at('a[href="/about/"]'), null, false)).toBeNull();
    expect(menuLinkToOpen(at('a[data-bb-external]'), 'h1', false)).toBeNull();
  });

  it('opens a link on a Cmd/Ctrl+click, whatever is selected', () => {
    expect(menuLinkToOpen(at('a[href="/about/"]'), null, true)).toEqual({
      section: 'about',
    });
    expect(menuLinkToOpen(at('a[data-bb-external]'), null, true)).toEqual({
      url: 'https://example.com/',
    });
  });

  it('opens nothing for a click beside the links', () => {
    expect(menuLinkToOpen(at('ul'), 'm1', true)).toBeNull();
  });
});
