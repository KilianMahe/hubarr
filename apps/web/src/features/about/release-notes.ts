// SPDX-License-Identifier: AGPL-3.0-or-later
// Notes de version de Hubarr (Markdown des releases GitHub, tirées du
// CHANGELOG) découpées en blocs affichés par des composants Vue, jamais par
// `v-html` : le HTML éventuel reste du texte, et seuls les liens `https://`
// deviennent des liens. Sous-ensemble suffisant pour le CHANGELOG : titres
// (`#` à `######`), listes à puces (`-`, `*`, `+`, une ligne par élément,
// lignes suivantes indentées rattachées), paragraphes ; en ligne : **gras**,
// *italique*/_italique_, `code` et [lien](https://…).

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'link'; href: string; children: Inline[] };

export type Block =
  | { type: 'heading'; level: number; children: Inline[] }
  | { type: 'list'; items: Inline[][] }
  | { type: 'paragraph'; children: Inline[] };

const SAFE_HREF = /^https:\/\/[^\s"<>]+$/;

/** Découpe une ligne en éléments en ligne (récursif pour le gras, l'italique et les liens). */
export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let text = '';
  const flush = () => {
    if (text !== '') out.push({ type: 'text', text });
    text = '';
  };
  let i = 0;
  while (i < source.length) {
    const rest = source.slice(i);
    // Code : contenu littéral.
    const code = /^`([^`]+)`/.exec(rest);
    if (code?.[1] !== undefined) {
      flush();
      out.push({ type: 'code', text: code[1] });
      i += code[0].length;
      continue;
    }
    const strong = /^(\*\*|__)(.+?)\1/.exec(rest);
    if (strong?.[2] !== undefined) {
      flush();
      out.push({ type: 'strong', children: parseInline(strong[2]) });
      i += strong[0].length;
      continue;
    }
    // Italique : `_` seulement en début de mot (pas dans `snake_case`).
    const em = /^\*([^*\s][^*]*?)\*|^_([^_\s][^_]*?)_(?![A-Za-z0-9])/.exec(rest);
    const emText = em?.[1] ?? em?.[2];
    if (em !== null && emText !== undefined && (em[1] !== undefined || !/\w$/.test(text))) {
      flush();
      out.push({ type: 'em', children: parseInline(emText) });
      i += em[0].length;
      continue;
    }
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(rest);
    if (link?.[1] !== undefined && link[2] !== undefined) {
      flush();
      const children = parseInline(link[1]);
      if (SAFE_HREF.test(link[2])) out.push({ type: 'link', href: link[2], children });
      else out.push(...children);
      i += link[0].length;
      continue;
    }
    text += source.charAt(i);
    i += 1;
  }
  flush();
  return out;
}

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const ITEM = /^\s{0,3}[-*+]\s+(.*)$/;

/** Découpe les notes en blocs. */
export function parseReleaseNotes(markdown: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let items: string[] | null = null;
  const closeParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push({ type: 'paragraph', children: parseInline(paragraph.join(' ')) });
    }
    paragraph = [];
  };
  const closeList = () => {
    if (items !== null) blocks.push({ type: 'list', items: items.map(parseInline) });
    items = null;
  };
  for (const raw of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (line.trim() === '') {
      closeParagraph();
      closeList();
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading?.[1] !== undefined && heading[2] !== undefined) {
      closeParagraph();
      closeList();
      blocks.push({
        type: 'heading',
        level: heading[1].length,
        children: parseInline(heading[2]),
      });
      continue;
    }
    const item = ITEM.exec(line);
    if (item?.[1] !== undefined) {
      closeParagraph();
      items ??= [];
      items.push(item[1].trim());
      continue;
    }
    // Ligne de suite : rattachée au dernier élément de liste s'il y en a un.
    const list: string[] | null = items;
    if (list !== null && list.length > 0) {
      list[list.length - 1] = `${list[list.length - 1] ?? ''} ${line.trim()}`;
      continue;
    }
    paragraph.push(line.trim());
  }
  closeParagraph();
  closeList();
  return blocks;
}
