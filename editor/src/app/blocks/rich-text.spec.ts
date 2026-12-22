import { tidyRichText } from './rich-text';

describe('tidyRichText', () => {
  it('drops line breaks at the start and the end of paragraphs, headings and list items', () => {
    expect(
      tidyRichText(
        '<p><br>A<br />B<br></p><h2>T<br><br /></h2><ul><li><p> <br>C </p></li></ul>',
      ),
    ).toBe('<p>A<br />B</p><h2>T</h2><ul><li><p>C</p></li></ul>');
  });

  it('makes a paragraph of only line breaks an empty one, a blank line between others', () => {
    expect(tidyRichText('<p>A</p><p><br><br></p><p>B</p>')).toBe(
      '<p>A</p><p></p><p>B</p>',
    );
  });

  it('drops the empty paragraphs at the start and the end', () => {
    expect(
      tidyRichText(
        '<p></p><p><br></p><p>&nbsp;</p><p>A</p><p></p><p>B</p><p> </p><p><br /></p>',
      ),
    ).toBe('<p>A</p><p></p><p>B</p>');
  });

  it('keeps empty paragraphs between others, and text without empty ones', () => {
    expect(tidyRichText('<p>A</p><p></p><p></p><p>B</p>')).toBe(
      '<p>A</p><p></p><p></p><p>B</p>',
    );
    expect(tidyRichText('<h2>A</h2><ul><li><p>B</p></li></ul>')).toBe(
      '<h2>A</h2><ul><li><p>B</p></li></ul>',
    );
  });

  it('leaves nothing of text that is only empty paragraphs', () => {
    expect(tidyRichText('<p></p><p><br></p>')).toBe('');
  });
});
