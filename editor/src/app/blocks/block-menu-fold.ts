/**
 * Folds the menus of the site the canvas shows behind their buttons as the template's blocks.js does on the site. A menu set to
 * fold automatically folds when its links don't fit on one line, or when a row has pushed it under the row's first
 * block; a menu set to fold always or never does so whatever its width. A folded menu's panel starts at the site's
 * left edge.
 *
 * @returns the menus that are folded
 */
export function foldMenus(site: HTMLElement): HTMLElement[] {
  const folded: HTMLElement[] = [];

  for (const menu of Array.from(
    site.querySelectorAll<HTMLElement>('.bb-menu'),
  )) {
    const isFolded =
      menu.classList.contains('bb-menu-fold-always') ||
      (menu.classList.contains('bb-menu-auto') && !menuLinksFit(menu));

    menu.classList.toggle('bb-menu-folded', isFolded);

    if (isFolded) {
      const offset =
        site.getBoundingClientRect().left - menu.getBoundingClientRect().left;

      menu.style.setProperty('--bb-menu-panel-left', `${offset}px`);
      folded.push(menu);
    }
  }

  return folded;
}

/**
 * Whether a menu's links fit on one line where it is, measured with the menu unfolded and its links on one line
 */
function menuLinksFit(menu: HTMLElement): boolean {
  const list = menu.querySelector('.bb-menu-list');

  if (!list) {
    return true;
  }

  menu.classList.remove('bb-menu-folded');
  menu.classList.add('bb-menu-measuring');

  const fits = list.scrollWidth <= list.clientWidth && !isUnderRowStart(menu);

  menu.classList.remove('bb-menu-measuring');

  return fits;
}

function isUnderRowStart(menu: HTMLElement): boolean {
  const row = menu.parentElement;
  const first = row?.classList.contains('bb-row')
    ? row.firstElementChild
    : null;

  return (
    !!first &&
    first !== menu &&
    menu.getBoundingClientRect().top >= first.getBoundingClientRect().bottom
  );
}
