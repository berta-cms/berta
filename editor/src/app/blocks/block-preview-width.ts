/** The widths the canvas shows the site at, so its small-screen layout, as a folded menu, can be seen and edited */
export const PREVIEW_WIDTHS = [
  { name: 'desktop', title: 'Desktop', width: null },
  { name: 'tablet', title: 'Tablet', width: 768 },
  { name: 'mobile', title: 'Mobile', width: 390 },
] as const;

export type PreviewWidthName = (typeof PREVIEW_WIDTHS)[number]['name'];

const STORAGE_KEY = 'berta.blocks.previewWidth';

/** The width chosen last in this browser tab, the full width of the canvas at first */
export function readPreviewWidth(): PreviewWidthName {
  try {
    const name = sessionStorage.getItem(STORAGE_KEY);

    return (
      PREVIEW_WIDTHS.find((width) => width.name === name)?.name ?? 'desktop'
    );
  } catch {
    return 'desktop';
  }
}

/** Keeps the chosen width for this browser tab, as when the editor reloads; the site keeps no such setting */
export function keepPreviewWidth(name: PreviewWidthName): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, name);
  } catch {
    // No storage: the width is kept while the canvas is open only
  }
}

/** The site's width in pixels, null to fill the canvas */
export function previewWidthPx(name: PreviewWidthName): number | null {
  return PREVIEW_WIDTHS.find((width) => width.name === name)?.width ?? null;
}
