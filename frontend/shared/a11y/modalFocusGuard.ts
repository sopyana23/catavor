/**
 * Accessible LIFO modal keyboard guard for Desktop & Tablet SPAs.
 * Provides:
 * - Focus trapping (Tab / Shift+Tab cycling within the topmost active dialog)
 * - Escape key dismissal in strict LIFO order (defers to native <dialog open>)
 * - Automatic ARIA dialog semantics upgrade (role="dialog", aria-modal="true") when absent
 * - Focus movement into the dialog on open and focus restoration on close
 */

export interface FocusableElementLike {
  focus?: (options?: { preventScroll?: boolean }) => void;
  getAttribute?: (name: string) => string | null;
  setAttribute?: (name: string, value: string) => void;
  hasAttribute?: (name: string) => boolean;
  matches?: (selector: string) => boolean;
  contains?: (node: never) => boolean;
  querySelectorAll?: (selector: string) => Iterable<FocusableElementLike> | ArrayLike<FocusableElementLike>;
  querySelector?: (selector: string) => FocusableElementLike | null;
  getClientRects?: () => { length: number };
  tabIndex?: number;
  disabled?: boolean;
  hidden?: boolean | string;
  isConnected?: boolean;
  tagName?: string;
}

export interface DocumentLike {
  activeElement: FocusableElementLike | null;
  body?: FocusableElementLike | null;
  querySelector: (selector: string) => FocusableElementLike | null;
  querySelectorAll: (selector: string) => Iterable<FocusableElementLike> | ArrayLike<FocusableElementLike>;
  addEventListener: (type: string, listener: (event: KeyboardEventLike) => void) => void;
  removeEventListener: (type: string, listener: (event: KeyboardEventLike) => void) => void;
}

export interface KeyboardEventLike {
  key: string;
  shiftKey?: boolean;
  defaultPrevented?: boolean;
  preventDefault: () => void;
}

export interface ModalA11yGuardOptions {
  /** Optional explicit dialog root element; otherwise auto-discovered from DOM. */
  container?: FocusableElementLike | null;
  /** Optional document override for headless unit testing. */
  doc?: DocumentLike;
  /** Optional scheduler override (defaults to requestAnimationFrame / setTimeout). */
  schedule?: (cb: () => void) => () => void;
}

interface A11yModalEntry {
  key: string;
  onEscape: () => void;
  previouslyFocused: FocusableElementLike | null;
  dialogEl: FocusableElementLike | null;
  doc: DocumentLike;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const stacksByDoc = new WeakMap<DocumentLike, A11yModalEntry[]>();
const listenersByDoc = new WeakMap<DocumentLike, (event: KeyboardEventLike) => void>();

function getStack(doc: DocumentLike): A11yModalEntry[] {
  let stack = stacksByDoc.get(doc);
  if (!stack) {
    stack = [];
    stacksByDoc.set(doc, stack);
  }
  return stack;
}

function toArray<T>(list: Iterable<T> | ArrayLike<T> | null | undefined): T[] {
  if (!list) return [];
  return Array.from(list);
}

function isElementVisible(el: FocusableElementLike): boolean {
  if (el.hidden === true || el.hidden === 'until-found') return false;
  if (el.disabled) return false;
  if (el.getAttribute?.('aria-hidden') === 'true') return false;
  if (typeof window !== 'undefined' && typeof Element !== 'undefined' && el instanceof Element) {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
  }
  if (typeof el.getClientRects === 'function') {
    return el.getClientRects().length > 0;
  }
  return true;
}

export function getFocusableElements(container: FocusableElementLike): FocusableElementLike[] {
  if (!container.querySelectorAll) return [];
  return toArray(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
    if (typeof el.focus !== 'function') return false;
    if (!isElementVisible(el)) return false;
    const rawTabIndex = el.getAttribute?.('tabindex');
    if (rawTabIndex !== null && rawTabIndex !== undefined && Number(rawTabIndex) < 0) {
      return false;
    }
    return true;
  });
}

function findTopmostVisibleDialog(doc: DocumentLike): FocusableElementLike | null {
  const dialogs = toArray(doc.querySelectorAll('[role="dialog"], [aria-modal="true"], dialog[open]')).filter(
    isElementVisible
  );
  if (dialogs.length > 0) {
    return dialogs[dialogs.length - 1];
  }

  // Fallback for custom fixed full-viewport modal backdrops lacking explicit role="dialog".
  if (typeof window !== 'undefined' && typeof HTMLElement !== 'undefined') {
    const candidates: Array<{ el: HTMLElement; z: number }> = [];
    const bodyChildren = doc.body && 'querySelectorAll' in doc.body
      ? toArray((doc.body as unknown as HTMLElement).querySelectorAll('div, section, aside'))
      : [];
    for (const node of bodyChildren) {
      if (!(node instanceof HTMLElement)) continue;
      const style = window.getComputedStyle(node);
      if (style.position !== 'fixed') continue;
      const z = parseInt(style.zIndex, 10);
      if (!Number.isFinite(z) || z < 50) continue;
      if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') continue;
      const rect = node.getBoundingClientRect();
      if (rect.width < 200 || rect.height < 120) continue;
      candidates.push({ el: node, z });
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => a.z - b.z);
      const topmost = candidates[candidates.length - 1].el;
      if (!topmost.getAttribute('role')) {
        topmost.setAttribute('role', 'dialog');
      }
      if (!topmost.getAttribute('aria-modal')) {
        topmost.setAttribute('aria-modal', 'true');
      }
      return topmost;
    }
  }

  return null;
}

function resolveDialogContainer(entry: A11yModalEntry): FocusableElementLike | null {
  if (entry.dialogEl && entry.dialogEl.isConnected !== false) {
    return entry.dialogEl;
  }
  const found = findTopmostVisibleDialog(entry.doc);
  if (found) {
    entry.dialogEl = found;
  }
  return found;
}

function focusSafely(el: FocusableElementLike | null | undefined): void {
  if (!el || el.isConnected === false || typeof el.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    try {
      el.focus();
    } catch {
      // Ignore unfocusable detached elements
    }
  }
}

function moveInitialFocusIntoDialog(entry: A11yModalEntry): void {
  const container = resolveDialogContainer(entry);
  if (!container) return;

  if (container.getAttribute && !container.getAttribute('role')) {
    container.setAttribute?.('role', 'dialog');
  }
  if (container.getAttribute && !container.getAttribute('aria-modal')) {
    container.setAttribute?.('aria-modal', 'true');
  }

  const active = entry.doc.activeElement;
  if (active && container.contains?.(active as never)) {
    return;
  }

  const autofocusEl = container.querySelector?.('[autofocus]');
  if (autofocusEl && isElementVisible(autofocusEl)) {
    focusSafely(autofocusEl);
    return;
  }

  const focusables = getFocusableElements(container);
  if (focusables.length > 0) {
    focusSafely(focusables[0]);
    return;
  }

  if (container.getAttribute?.('tabindex') === null || container.getAttribute?.('tabindex') === undefined) {
    container.setAttribute?.('tabindex', '-1');
  }
  focusSafely(container);
}

function ensureKeydownListener(doc: DocumentLike): void {
  if (listenersByDoc.has(doc)) return;

  const listener = (event: KeyboardEventLike) => {
    const stack = getStack(doc);
    if (stack.length === 0) return;

    const top = stack[stack.length - 1];
    if (!top) return;

    if (event.key === 'Escape') {
      if (event.defaultPrevented) return;
      // Native <dialog open> handles its own Escape/cancel flow unless explicitly managed here.
      const nativeDialog = doc.querySelector('dialog[open]');
      if (nativeDialog && nativeDialog !== top.dialogEl) {
        return;
      }
      event.preventDefault();
      try {
        top.onEscape();
      } catch (err) {
        console.error('[ModalA11yGuard] Error handling Escape:', err);
      }
      return;
    }

    if (event.key === 'Tab') {
      const container = resolveDialogContainer(top);
      if (!container) return;

      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        event.preventDefault();
        if (container.getAttribute?.('tabindex') === null || container.getAttribute?.('tabindex') === undefined) {
          container.setAttribute?.('tabindex', '-1');
        }
        focusSafely(container);
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = doc.activeElement;
      const isInside = Boolean(active && (active === container || container.contains?.(active as never)));

      if (!isInside) {
        event.preventDefault();
        focusSafely(event.shiftKey ? last : first);
        return;
      }

      if (event.shiftKey) {
        if (active === first || active === container) {
          event.preventDefault();
          focusSafely(last);
        }
      } else if (active === last) {
        event.preventDefault();
        focusSafely(first);
      }
    }
  };

  doc.addEventListener('keydown', listener);
  listenersByDoc.set(doc, listener);
}

function detachListenerIfEmpty(doc: DocumentLike): void {
  const stack = getStack(doc);
  if (stack.length > 0) return;
  const listener = listenersByDoc.get(doc);
  if (listener) {
    doc.removeEventListener('keydown', listener);
    listenersByDoc.delete(doc);
  }
}

function defaultSchedule(cb: () => void): () => void {
  if (typeof requestAnimationFrame === 'function') {
    const id = requestAnimationFrame(cb);
    return () => {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(id);
      }
    };
  }
  const timer = setTimeout(cb, 0);
  return () => clearTimeout(timer);
}

/**
 * Registers a modal on the LIFO accessibility stack and returns an idempotent cleanup function.
 */
export function activateModalA11yGuard(
  modalKey: string,
  onEscape: () => void,
  options: ModalA11yGuardOptions = {}
): () => void {
  const doc: DocumentLike | undefined =
    options.doc ?? (typeof document !== 'undefined' ? (document as unknown as DocumentLike) : undefined);

  if (!doc) {
    return () => {};
  }

  ensureKeydownListener(doc);

  const entry: A11yModalEntry = {
    key: modalKey,
    onEscape,
    previouslyFocused: doc.activeElement ?? null,
    dialogEl: options.container ?? null,
    doc,
  };

  const stack = getStack(doc);
  stack.push(entry);

  const schedule = options.schedule ?? defaultSchedule;
  const cancelInitialFocus = schedule(() => {
    const currentStack = getStack(doc);
    if (currentStack[currentStack.length - 1] === entry) {
      moveInitialFocusIntoDialog(entry);
    }
  });

  let cleanedUp = false;
  return () => {
    if (cleanedUp) return;
    cleanedUp = true;
    cancelInitialFocus();

    const currentStack = getStack(doc);
    const idx = currentStack.findIndex((item) => item.key === modalKey);
    const wasTop = idx === currentStack.length - 1;
    if (idx !== -1) {
      currentStack.splice(idx, 1);
    }

    detachListenerIfEmpty(doc);

    if (wasTop) {
      if (currentStack.length > 0) {
        const parentEntry = currentStack[currentStack.length - 1];
        if (entry.previouslyFocused && entry.previouslyFocused.isConnected !== false) {
          focusSafely(entry.previouslyFocused);
        } else if (parentEntry) {
          moveInitialFocusIntoDialog(parentEntry);
        }
      } else if (entry.previouslyFocused && entry.previouslyFocused.isConnected !== false) {
        focusSafely(entry.previouslyFocused);
      }
    }
  };
}
