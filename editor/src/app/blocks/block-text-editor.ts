import type { Editor } from '@tiptap/core';

import { tidyRichText } from './rich-text';

/**
 * Rich text is a text block's: paragraphs, headings and lists with bold, italic and links. Plain text is a heading
 * block's. A caption is a gallery file's: paragraphs and line breaks with bold, italic and links.
 */
export type BlockTextKind = 'rich' | 'plain' | 'caption';

export type BlockTextMark = 'strong' | 'em';

/** Paragraph, or a heading level */
export type BlockTextType = 'p' | 'h2' | 'h3' | 'h4';

export type BlockTextList = 'bullet' | 'ordered';

/**
 * The formatting where the caret or the selection is, for the toolbar
 */
export interface BlockTextFormat {
  type: BlockTextType | null;
  list: BlockTextList | null;
  marks: BlockTextMark[];
  /** The address of the link at the caret or the selection's start */
  link: string | null;
  /** Whether that link opens in a new window */
  linkNewWindow: boolean;
}

export interface BlockTextEditorOptions {
  kind: BlockTextKind;
  /** Where to put the caret, as the click that started editing */
  caretAt?: { left: number; top: number };
  /** Escape, or Enter in plain text: the editing is done */
  onDone: () => void;
  onFormatChange?: (format: BlockTextFormat) => void;
  /** Whether the caret goes into the text right away; it does unless told not to */
  focus?: boolean;
}

export interface BlockTextEditor {
  /** The text as the block keeps it: HTML for rich text, plain text otherwise */
  value(): string;
  toggleMark(mark: BlockTextMark): void;
  setType(type: BlockTextType): void;
  toggleList(list: BlockTextList): void;
  /**
   * Links the selection, or the link at the caret, to an address; an empty address removes the link. With nothing
   * selected and no link at the caret, the address is inserted as linked text.
   */
  setLink(href: string, newWindow?: boolean): void;
  focus(): void;
  /** Stops editing and leaves the block element showing the text as edited */
  destroy(): void;
}

export const NO_FORMAT: BlockTextFormat = {
  type: null,
  list: null,
  marks: [],
  link: null,
  linkNewWindow: false,
};

/** Links only to web pages, e-mail and phone, and to paths on the site */
const SAFE_HREF = /^(https?:|mailto:|tel:|\/|#|[^:]*$)/i;

const HEADING_LEVELS = [2, 3, 4] as const;

/** The editor's names of the marks */
const MARKS: { [mark in BlockTextMark]: string } = {
  strong: 'bold',
  em: 'italic',
};

/**
 * An address as typed: a domain without a scheme gets https://, and an unsafe address, as a javascript: one, is
 * refused with ''.
 */
export function normalizeHref(value: string): string {
  const href = value.trim();

  if (!href) {
    return '';
  }

  if (/^[^\s/:]+\.[^\s/:]+(\/.*)?$/.test(href) && !href.startsWith('.')) {
    return `https://${href}`;
  }

  return SAFE_HREF.test(href) ? href : '';
}

/**
 * Edits the text of a block element in place with Tiptap. The element itself becomes the editor, so the text keeps
 * the block's styles. Tiptap is loaded the first time a block is edited.
 */
/** On the element while the text being edited is empty, so the canvas can show what to type */
export const EMPTY_CLASS = 'bb-empty';

export async function createBlockTextEditor(
  element: HTMLElement,
  options: BlockTextEditorOptions,
): Promise<BlockTextEditor> {
  const [{ Editor, Extension, Node }, { StarterKit }, { UndoRedo }] =
    await Promise.all([
      import('@tiptap/core'),
      import('@tiptap/starter-kit'),
      import('@tiptap/extensions'),
    ]);

  const rich = options.kind !== 'plain';
  const caption = options.kind === 'caption';
  const done = () => {
    options.onDone();

    return true;
  };
  const keys = Extension.create({
    name: 'blockTextKeys',
    addKeyboardShortcuts: (): Record<string, () => boolean> =>
      rich ? { Escape: done } : { Escape: done, Enter: done },
  });

  const extensions = rich
    ? [
        StarterKit.configure({
          heading: caption ? false : { levels: [...HEADING_LEVELS] },
          bulletList: caption ? false : undefined,
          orderedList: caption ? false : undefined,
          listItem: caption ? false : undefined,
          listKeymap: caption ? false : undefined,
          link: {
            openOnClick: false,
            autolink: false,
            // Links open in the same window unless set to open in a new one
            HTMLAttributes: { target: null, rel: null },
            isAllowedUri: (url, { defaultValidate }) =>
              defaultValidate(url) && SAFE_HREF.test(url.trim()),
          },
          blockquote: false,
          code: false,
          codeBlock: false,
          horizontalRule: false,
          strike: false,
          underline: false,
          dropcursor: false,
          gapcursor: false,
          // Text may end with a heading or a list, without an empty paragraph after it
          trailingNode: false,
        }),
        keys,
      ]
    : [
        // A heading's text: plain text without marks or line breaks
        Node.create({ name: 'doc', topNode: true, content: 'text*' }),
        Node.create({ name: 'text', group: 'inline' }),
        UndoRedo,
        keys,
      ];

  const initialText = element.textContent ?? '';
  const editor: Editor = new Editor({
    element: { mount: element },
    extensions,
    content: rich
      ? element.innerHTML
      : {
          type: 'doc',
          content: initialText ? [{ type: 'text', text: initialText }] : [],
        },
    // The editor's styles would go to the page's head, which the shadow root of the canvas doesn't see
    injectCSS: false,
    onTransaction: () => {
      markEmpty();
      options.onFormatChange?.(formatOf(editor, rich));
    },
  });

  // The element holds the editor's own empty paragraph or line break while the text is empty, so CSS can't tell
  const markEmpty = () => element.classList.toggle(EMPTY_CLASS, editor.isEmpty);

  markEmpty();

  const position = options.caretAt
    ? editor.view.posAtCoords(options.caretAt)
    : null;

  if (position) {
    editor.commands.setTextSelection(position.pos);
  }

  if (options.focus !== false) {
    editor.commands.focus();
  }

  options.onFormatChange?.(formatOf(editor, rich));

  // Empty rich text is nothing rather than the editor's empty paragraph, so the block shows as empty. It is tidied as
  // the server does.
  const value = () =>
    rich
      ? editor.isEmpty
        ? ''
        : tidyRichText(editor.getHTML())
      : editor.state.doc.textContent;

  return {
    value,
    toggleMark(mark) {
      editor.chain().focus().toggleMark(MARKS[mark]).run();
    },
    setType(type) {
      const chain = editor.chain().focus();

      if (type === 'p') {
        chain.setParagraph().run();
      } else {
        chain.setHeading({ level: Number(type.slice(1)) as 2 | 3 | 4 }).run();
      }
    },
    toggleList(list) {
      const chain = editor.chain().focus();

      if (list === 'bullet') {
        chain.toggleBulletList().run();
      } else {
        chain.toggleOrderedList().run();
      }
    },
    setLink(href, newWindow = false) {
      const chain = editor.chain().focus();

      if (!href) {
        chain.extendMarkRange('link').unsetLink().run();

        return;
      }

      const attrs = newWindow
        ? { href, target: '_blank', rel: 'noopener' }
        : { href, target: null, rel: null };

      if (editor.state.selection.empty && !editor.isActive('link')) {
        chain
          .insertContent({
            type: 'text',
            text: href,
            marks: [{ type: 'link', attrs }],
          })
          .run();
      } else {
        chain.extendMarkRange('link').setLink(attrs).run();
      }
    },
    focus() {
      editor.commands.focus();
    },
    destroy() {
      const text = value();

      // The editor empties the element it was mounted on, and leaves its attributes on it
      editor.destroy();
      element.removeAttribute('contenteditable');
      element.removeAttribute('translate');
      element.removeAttribute('role');
      element.classList.remove(
        'tiptap',
        'ProseMirror',
        'ProseMirror-focused',
        EMPTY_CLASS,
      );
      delete (element as HTMLElement & { editor?: Editor }).editor;

      if (rich) {
        element.innerHTML = text;
      } else {
        element.textContent = text;
      }
    },
  };
}

function formatOf(editor: Editor, rich: boolean): BlockTextFormat {
  if (!rich) {
    return NO_FORMAT;
  }

  const level = HEADING_LEVELS.find((level) =>
    editor.isActive('heading', { level }),
  );
  const link = editor.getAttributes('link');

  return {
    type: level ? `h${level}` : editor.isActive('paragraph') ? 'p' : null,
    list: innermostList(editor),
    marks: (Object.keys(MARKS) as BlockTextMark[]).filter((mark) =>
      editor.isActive(MARKS[mark]),
    ),
    link: (link['href'] as string | undefined) ?? null,
    linkNewWindow: link['target'] === '_blank',
  };
}

/**
 * The kind of the list the caret is in; in a list inside another, the inner one's
 */
function innermostList(editor: Editor): BlockTextList | null {
  const { $from } = editor.state.selection;

  for (let depth = $from.depth; depth > 0; depth--) {
    const name = $from.node(depth).type.name;

    if (name === 'bulletList') {
      return 'bullet';
    }

    if (name === 'orderedList') {
      return 'ordered';
    }
  }

  return null;
}
