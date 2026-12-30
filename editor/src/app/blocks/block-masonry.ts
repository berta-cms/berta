/**
 * Places the files of the masonry galleries of the site the canvas shows as the template's blocks.js does on the site:
 * each file, in the gallery's order, goes to the top of the column that is shortest so far, the first such column when
 * columns are as tall, so files read across the columns as the gallery orders them. The files keep their order in the
 * page. The template's styles place each file from the column and top set here, and the files' height.
 */
export function placeMasonries(site: HTMLElement) {
  for (const items of Array.from(
    site.querySelectorAll<HTMLElement>(
      '.bb-gallery-masonry > .bb-gallery-items',
    ),
  )) {
    placeMasonry(items);
  }
}

export function placeMasonry(items: HTMLElement) {
  const files = Array.from(items.children) as HTMLElement[];
  const style = getComputedStyle(items);
  const columns =
    parseInt(style.getPropertyValue('--bb-gallery-columns'), 10) || 3;
  const gap = parseFloat(style.columnGap) || 0;
  const heights: number[] = Array(columns).fill(0);

  items.classList.add('bb-gallery-placed');

  // Every height is read before anything moves, so the page is laid out once
  const sizes = files.map((file) => file.getBoundingClientRect().height);

  files.forEach((file, index) => {
    let column = 0;

    for (let other = 1; other < columns; other++) {
      if (heights[other] < heights[column] - 0.5) {
        column = other;
      }
    }

    file.style.setProperty('--bb-gallery-masonry-column', `${column}`);
    file.style.setProperty('--bb-gallery-masonry-top', `${heights[column]}px`);
    heights[column] += sizes[index] + gap;
  });

  items.style.setProperty(
    '--bb-gallery-masonry-height',
    `${Math.max(0, Math.max(...heights) - gap)}px`,
  );
}
