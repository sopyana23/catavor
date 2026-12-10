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

function isNonModalBanner(el: FocusableElementLike): boolean {
  const cookieAttr = el.getAttribute?.('data-cookie-anchor');
  if (cookieAttr !== null && cookieAttr !== undefined) return true;
  if (el.hasAttribute?.('data-cookie-anchor')) return true;
  if (el.getAttribute?.('data-non-modal-banner') === 'true') return true;
  if (el.getAttribute?.('id') === 'catavor-stale-build-banner') return true;
  const role = el.getAttribute?.('role');
  if (role === 'status' || role === 'alert') return true;
  return false;
}

function getEffectiveZIndex(el: FocusableElementLike): number {
  if (typeof window === 'undefined' || typeof HTMLElement === 'undefined' || !(el instanceof HTMLElement)) {
    return 0;
  }
  let cur: HTMLElement | null = el;
  let best = 0;
  while (cur && cur !== document.body) {
    const style = window.getComputedStyle(cur);
    const z = parseInt(style.zIndex, 10);
    if (Number.isFinite(z) && z > best) {
      best = z;
    }
    if (style.position === 'fixed') break;
    cur = cur.parentElement;
  }
  return best;
}

function pickHighestLayerElement(elements: FocusableElementLike[]): FocusableElementLike | null {
  if (elements.length === 0) return null;
  let best = elements[0];
  let bestZ = getEffectiveZIndex(best);
  for (let i = 1; i < elements.length; i++) {
    const candidate = elements[i];
    const z = getEffectiveZIndex(candidate);
    if (z >= bestZ) {
      best = candidate;
      bestZ = z;
    }
  }
  return best;
}

function findTopmostVisibleDialog(
  doc: DocumentLike,
  exclude?: ReadonlySet<FocusableElementLike>
): FocusableElementLike | null {
  const allDialogs = toArray(doc.querySelectorAll('[role="dialog"], [aria-modal="true"], dialog[open]')).filter(
    (el) => isElementVisible(el) && !isNonModalBanner(el) && !(exclude && exclude.has(el))
  );
  if (allDialogs.length > 0) {
    const modalDialogs = allDialogs.filter(
      (el) =>
        el.getAttribute?.('aria-modal') === 'true' ||
        el.tagName?.toUpperCase() === 'DIALOG'
    );
    const pool = modalDialogs.length > 0 ? modalDialogs : allDialogs;
    return pickHighestLayerElement(pool);
  }

  // Fallback for custom fixed full-viewport modal backdrops lacking explicit role="dialog".
  if (typeof window !== 'undefined' && typeof HTMLElement !== 'undefined') {
    const candidates: Array<{ el: HTMLElement; z: number }> = [];
    const bodyChildren = doc.body && 'querySelectorAll' in doc.body
      ? toArray((doc.body as unknown as HTMLElement).querySelectorAll('div, section, aside'))
      : [];
    for (const node of bodyChildren) {
      if (!(node instanceof HTMLElement)) continue;
      if (isNonModalBanner(node)) continue;
      if (
        exclude &&
        Array.from(exclude).some(
          (owned) =>
            node === (owned as unknown) ||
            (owned instanceof Node && node.contains(owned))
        )
      ) {
        continue;
      }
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

function getOwnedContainers(entry: A11yModalEntry): Set<FocusableElementLike> {
  const owned = new Set<FocusableElementLike>();
  for (const item of getStack(entry.doc)) {
    if (item !== entry && item.dialogEl) {
      owned.add(item.dialogEl);
    }
  }
  return owned;
}

function resolveDialogContainer(
  entry: A11yModalEntry,
  preferUnowned = false
): FocusableElementLike | null {
  if (entry.dialogEl && entry.dialogEl.isConnected !== false) {
    return entry.dialogEl;
  }
  const owned = getOwnedContainers(entry);
  let found = owned.size > 0 ? findTopmostVisibleDialog(entry.doc, owned) : findTopmostVisibleDialog(entry.doc);
  if (!found && !preferUnowned && owned.size > 0) {
    found = findTopmostVisibleDialog(entry.doc);
  }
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

function moveInitialFocusIntoDialog(entry: A11yModalEntry, preferUnowned = false): boolean {
  const container = resolveDialogContainer(entry, preferUnowned);
  if (!container) return false;

  const isNativeDialog = container.tagName?.toUpperCase() === 'DIALOG';
  if (isNativeDialog) {
    // Native <dialog> opened via showModal() already provides built-in modal semantics,
    // top-layer inertness, focus trapping, and initial focus placement.
    return true;
  }

  if (container.getAttribute && !container.getAttribute('role')) {
    container.setAttribute?.('role', 'dialog');
  }
  if (container.getAttribute && !container.getAttribute('aria-modal')) {
    container.setAttribute?.('aria-modal', 'true');
  }

  const active = entry.doc.activeElement;
  if (active && container.contains?.(active as never)) {
    return true;
  }

  const autofocusEl = container.querySelector?.('[autofocus]');
  if (autofocusEl && isElementVisible(autofocusEl)) {
    focusSafely(autofocusEl);
    return true;
  }

  const focusables = getFocusableElements(container);
  if (focusables.length > 0) {
    focusSafely(focusables[0]);
    return true;
  }

  if (container.getAttribute?.('tabindex') === null || container.getAttribute?.('tabindex') === undefined) {
    container.setAttribute?.('tabindex', '-1');
  }
  focusSafely(container);
  return true;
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
      // Native <dialog open> handles its own Escape/cancel/close flow natively.
      const nativeDialog = doc.querySelector('dialog[open]');
      if (nativeDialog) {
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
      if (container.tagName?.toUpperCase() === 'DIALOG') {
        return;
      }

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

  let mountObserver: MutationObserver | null = null;
  let mountObserverTimer: ReturnType<typeof setTimeout> | null = null;

  const stopMountObserver = () => {
    if (mountObserver) {
      mountObserver.disconnect();
      mountObserver = null;
    }
    if (mountObserverTimer !== null) {
      clearTimeout(mountObserverTimer);
      mountObserverTimer = null;
    }
  };

  const schedule = options.schedule ?? defaultSchedule;
  const cancelInitialFocus = schedule(() => {
    const currentStack = getStack(doc);
    if (currentStack[currentStack.length - 1] !== entry) return;
    if (moveInitialFocusIntoDialog(entry, true)) return;

    // Handle React.lazy / Suspense dialogs that mount one or more frames after activation.
    if (
      typeof MutationObserver !== 'undefined' &&
      typeof Node !== 'undefined' &&
      doc.body &&
      (doc.body as unknown) instanceof Node
    ) {
      mountObserver = new MutationObserver(() => {
        const liveStack = getStack(doc);
        if (liveStack[liveStack.length - 1] !== entry) {
          stopMountObserver();
          return;
        }
        if (moveInitialFocusIntoDialog(entry, true)) {
          stopMountObserver();
        }
      });
      mountObserver.observe(doc.body as unknown as Node, { childList: true, subtree: true });
      mountObserverTimer = setTimeout(() => {
        stopMountObserver();
        const liveStack = getStack(doc);
        if (liveStack[liveStack.length - 1] === entry && !entry.dialogEl) {
          moveInitialFocusIntoDialog(entry, false);
        }
      }, 2500);
    } else {
      moveInitialFocusIntoDialog(entry, false);
    }
  });

  let cleanedUp = false;
  return () => {
    if (cleanedUp) return;
    cleanedUp = true;
    cancelInitialFocus();
    stopMountObserver();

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
