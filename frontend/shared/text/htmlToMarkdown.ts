/**
 * Serializes the contentEditable DOM back to clean Markdown
 */
export function htmlToMarkdown(rootNode: Node): string {
  function serializeInline(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }
    const el = node as HTMLElement;
    const richType = el.getAttribute('data-rich-type');

    if (richType === 'button') {
      const label = el.getAttribute('data-label') || el.innerText || '';
      const url = el.getAttribute('data-url') || '';
      const variant = el.getAttribute('data-variant') || 'primary';
      const size = el.getAttribute('data-size') || 'md';
      return `[button:${label.trim()}|${url.trim()}|${variant}|${size}]`;
    }

    if (richType === 'link' || el.tagName === 'A') {
      const text = el.innerText || el.textContent || '';
      const url = el.getAttribute('data-url') || el.getAttribute('href') || '';
      return `[${text.trim()}](${url.trim()})`;
    }

    const tag = el.tagName.toLowerCase();
    if (tag === 'strong' || tag === 'b') {
      const inner = Array.from(el.childNodes).map(serializeInline).join('');
      return inner.trim() ? `**${inner}**` : '';
    }
    if (tag === 'em' || tag === 'i') {
      const inner = Array.from(el.childNodes).map(serializeInline).join('');
      return inner.trim() ? `*${inner}*` : '';
    }
    if (tag === 'code') {
      const inner = Array.from(el.childNodes).map(serializeInline).join('');
      return inner ? `\`${inner}\`` : '';
    }
    if (tag === 'br') {
      return '\n';
    }

    return Array.from(el.childNodes).map(serializeInline).join('');
  }

  function serializeBlock(node: Node): string[] {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim();
      return text ? [text] : [];
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return [];
    }
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (el.getAttribute('data-rich-type') === 'button') {
      const label = el.getAttribute('data-label') || el.innerText || '';
      const url = el.getAttribute('data-url') || '';
      const variant = el.getAttribute('data-variant') || 'primary';
      const size = el.getAttribute('data-size') || 'md';
      return [`[button:${label.trim()}|${url.trim()}|${variant}|${size}]`];
    }

    if (tag === 'h1') {
      return [`# ${serializeInline(el).trim()}`];
    }
    if (tag === 'h2') {
      return [`## ${serializeInline(el).trim()}`];
    }
    if (tag === 'h3') {
      return [`### ${serializeInline(el).trim()}`];
    }
    if (tag === 'ul') {
      const items: string[] = [];
      Array.from(el.childNodes).forEach(child => {
        if (child.nodeType === Node.ELEMENT_NODE && (child as HTMLElement).tagName.toLowerCase() === 'li') {
          items.push(`- ${serializeInline(child).trim()}`);
        }
      });
      return items;
    }
    if (tag === 'ol') {
      const items: string[] = [];
      let count = 1;
      Array.from(el.childNodes).forEach(child => {
        if (child.nodeType === Node.ELEMENT_NODE && (child as HTMLElement).tagName.toLowerCase() === 'li') {
          items.push(`${count++}. ${serializeInline(child).trim()}`);
        }
      });
      return items;
    }
    if (tag === 'p' || tag === 'div') {
      if (!el.textContent?.trim() && el.querySelector('br')) {
        return [''];
      }
      const hasBlockChild = Array.from(el.children).some(c =>
        ['h1', 'h2', 'h3', 'ul', 'ol', 'p', 'div'].includes(c.tagName.toLowerCase())
      );
      if (hasBlockChild) {
        const blocks: string[] = [];
        Array.from(el.childNodes).forEach(child => {
          blocks.push(...serializeBlock(child));
        });
        return blocks;
      }
      return [serializeInline(el)];
    }

    return [serializeInline(el)];
  }

  // Browsers can put formatted spans and text directly under contentEditable.
  const blocks: string[] = [];
  let inline = '';
  for (const child of Array.from(rootNode.childNodes)) {
    if (child instanceof HTMLElement && /^(H[1-3]|UL|OL|P|DIV)$/.test(child.tagName)) {
      if (inline) blocks.push(inline);
      inline = '';
      blocks.push(...serializeBlock(child));
    } else {
      inline += serializeInline(child);
    }
  }
  if (inline) blocks.push(inline);

  return blocks.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
