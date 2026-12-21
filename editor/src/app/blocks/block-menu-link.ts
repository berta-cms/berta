/**
 * What a click on a menu link opens: a section of the site or a subsection of the current section in the editor, or
 * an external link in a new tab
 */
export type MenuLinkTarget =
  { section: string } | { subsection: string } | { url: string };

/**
 * What a click in the canvas opens: a menu's link, when its menu is already selected or the click is a Cmd/Ctrl+click.
 * A link to a section or subsection of the site opens it, an external link its address. Other clicks only
 * select the menu, so it stays easy to select.
 */
export function menuLinkToOpen(
  target: Element,
  selectedId: string | null,
  isOpenClick: boolean,
): MenuLinkTarget | null {
  const link = target.closest<HTMLAnchorElement>(
    'a[data-bb-section], a[data-bb-subsection], a[data-bb-external]',
  );

  if (!link) {
    return null;
  }

  const menuId = link.closest<HTMLElement>('[data-bb-id]')?.dataset['bbId'];

  if (!isOpenClick && (menuId === undefined || menuId !== selectedId)) {
    return null;
  }

  const section = link.dataset['bbSection'];
  const subsection = link.dataset['bbSubsection'];
  const url = link.getAttribute('href');

  if (section) {
    return { section };
  }

  if (subsection) {
    return { subsection };
  }

  return url ? { url } : null;
}
