import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activateModalA11yGuard,
  type DocumentLike,
  type FocusableElementLike,
  type KeyboardEventLike,
} from './modalFocusGuard.ts';

class FakeElement implements FocusableElementLike {
  tagName: string;
  attrs = new Map<string, string>();
  children: FakeElement[] = [];
  isConnected = true;
  disabled = false;
  hidden = false;
  focusCount = 0;
  private doc: FakeDocument;

  constructor(doc: FakeDocument, tagName: string, attrs: Record<string, string> = {}) {
    this.doc = doc;
    this.tagName = tagName.toUpperCase();
    for (const [k, v] of Object.entries(attrs)) {
      this.attrs.set(k, v);
    }
  }

  append(child: FakeElement): FakeElement {
    this.children.push(child);
    return child;
  }

  focus(): void {
    this.focusCount += 1;
    this.doc.activeElement = this;
  }

  getAttribute(name: string): string | null {
    return this.attrs.has(name) ? this.attrs.get(name)! : null;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }

  contains(node: unknown): boolean {
    if (node === this) return true;
    return this.children.some((child) => child.contains(node));
  }

  private descendants(): FakeElement[] {
    const out: FakeElement[] = [];
    for (const child of this.children) {
      out.push(child, ...child.descendants());
    }
    return out;
  }

  querySelector(selector: string): FakeElement | null {
    if (selector === '[autofocus]') {
      return this.descendants().find((el) => el.attrs.has('autofocus')) ?? null;
    }
    return null;
  }

  querySelectorAll(): FakeElement[] {
    return this.descendants().filter(
      (el) => el.tagName === 'BUTTON' || el.tagName === 'INPUT' || el.attrs.has('tabindex')
    );
  }
}

class FakeDocument implements DocumentLike {
  activeElement: FocusableElementLike | null = null;
  dialogs: FakeElement[] = [];
  nativeOpenDialog: FakeElement | null = null;
  private listeners = new Map<string, Set<(event: KeyboardEventLike) => void>>();

  querySelector(selector: string): FocusableElementLike | null {
    if (selector === 'dialog[open]') return this.nativeOpenDialog;
    return this.dialogs[0] ?? null;
  }

  querySelectorAll(selector: string): FocusableElementLike[] {
    if (selector.includes('role="dialog"')) return [...this.dialogs];
    return [];
  }

  addEventListener(type: string, listener: (event: KeyboardEventLike) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  removeEventListener(type: string, listener: (event: KeyboardEventLike) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  dispatchKey(key: string, shiftKey = false): { prevented: boolean } {
    let prevented = false;
    const event: KeyboardEventLike = {
      key,
      shiftKey,
      defaultPrevented: false,
      preventDefault: () => {
        prevented = true;
        event.defaultPrevented = true;
      },
    };
    for (const listener of this.listeners.get('keydown') ?? []) {
      listener(event);
    }
    return { prevented };
  }
}

const syncSchedule = (cb: () => void) => {
  cb();
  return () => {};
};

test('activateModalA11yGuard moves focus into modal, traps Tab/Shift+Tab, and restores focus on close', () => {
  const doc = new FakeDocument();
  const triggerBtn = new FakeElement(doc, 'button');
  triggerBtn.focus();
  assert.equal(doc.activeElement, triggerBtn);

  const dialog = new FakeElement(doc, 'div');
  const firstBtn = dialog.append(new FakeElement(doc, 'button'));
  const secondInput = dialog.append(new FakeElement(doc, 'input'));
  doc.dialogs.push(dialog);

  let closed = false;
  const cleanup = activateModalA11yGuard('modal-a', () => { closed = true; }, {
    container: dialog,
    doc,
    schedule: syncSchedule,
  });

  // Auto-upgrades missing dialog ARIA and focuses first control
  assert.equal(dialog.getAttribute('role'), 'dialog');
  assert.equal(dialog.getAttribute('aria-modal'), 'true');
  assert.equal(doc.activeElement, firstBtn);

  // Shift+Tab from first control wraps to last
  const wrapBack = doc.dispatchKey('Tab', true);
  assert.equal(wrapBack.prevented, true);
  assert.equal(doc.activeElement, secondInput);

  // Tab from last control wraps back to first
  const wrapForward = doc.dispatchKey('Tab', false);
  assert.equal(wrapForward.prevented, true);
  assert.equal(doc.activeElement, firstBtn);

  // Escape triggers close callback
  const esc = doc.dispatchKey('Escape');
  assert.equal(esc.prevented, true);
  assert.equal(closed, true);

  // Cleanup restores focus to original trigger button
  cleanup();
  assert.equal(doc.activeElement, triggerBtn);
});

test('activateModalA11yGuard closes nested modals in strict LIFO order on Escape', () => {
  const doc = new FakeDocument();
  const opener = new FakeElement(doc, 'button');
  opener.focus();

  const dialogA = new FakeElement(doc, 'div', { role: 'dialog', 'aria-modal': 'true' });
  const btnA = dialogA.append(new FakeElement(doc, 'button'));
  const dialogB = new FakeElement(doc, 'div', { role: 'dialog', 'aria-modal': 'true' });
  const btnB = dialogB.append(new FakeElement(doc, 'button'));
  doc.dialogs.push(dialogA, dialogB);

  const closedOrder: string[] = [];
  const cleanupA = activateModalA11yGuard('modal-a', () => closedOrder.push('A'), {
    container: dialogA,
    doc,
    schedule: syncSchedule,
  });
  assert.equal(doc.activeElement, btnA);

  const cleanupB = activateModalA11yGuard('modal-b', () => closedOrder.push('B'), {
    container: dialogB,
    doc,
    schedule: syncSchedule,
  });
  assert.equal(doc.activeElement, btnB);

  // 1st Escape hits topmost modal B only
  doc.dispatchKey('Escape');
  assert.deepEqual(closedOrder, ['B']);
  cleanupB();
  assert.equal(doc.activeElement, btnA);

  // 2nd Escape hits modal A
  doc.dispatchKey('Escape');
  assert.deepEqual(closedOrder, ['B', 'A']);
  cleanupA();
  assert.equal(doc.activeElement, opener);
});

test('activateModalA11yGuard defers Escape when an unmanaged native <dialog open> is active', () => {
  const doc = new FakeDocument();
  const customModal = new FakeElement(doc, 'div', { role: 'dialog', 'aria-modal': 'true' });
  customModal.append(new FakeElement(doc, 'button'));
  doc.nativeOpenDialog = new FakeElement(doc, 'dialog');

  let called = false;
  const cleanup = activateModalA11yGuard('modal-custom', () => { called = true; }, {
    container: customModal,
    doc,
    schedule: syncSchedule,
  });

  const esc = doc.dispatchKey('Escape');
  assert.equal(esc.prevented, false);
  assert.equal(called, false);
  cleanup();
});

test('activateModalA11yGuard ignores non-modal cookie banner even when rendered last in DOM', () => {
  const doc = new FakeDocument();
  const triggerBtn = new FakeElement(doc, 'button');
  triggerBtn.focus();

  const modalDialog = new FakeElement(doc, 'div', { role: 'dialog', 'aria-modal': 'true' });
  const modalBtn = modalDialog.append(new FakeElement(doc, 'button'));

  const cookieBanner = new FakeElement(doc, 'div', {
    role: 'dialog',
    'data-cookie-anchor': 'bottom-center',
  });
  const cookieBtn = cookieBanner.append(new FakeElement(doc, 'button'));

  // Cookie banner appears AFTER modal in DOM order (matching DesktopPublicStorefrontApp & TabletPublicStorefrontApp)
  doc.dialogs.push(modalDialog, cookieBanner);

  const cleanup = activateModalA11yGuard('public-modal', () => {}, {
    doc,
    schedule: syncSchedule,
  });

  assert.equal(doc.activeElement, modalBtn);
  assert.notEqual(doc.activeElement, cookieBtn);

  // Tab stays trapped inside the real modal, never jumping to cookieBanner
  doc.dispatchKey('Tab', false);
  assert.equal(doc.activeElement, modalBtn);
  cleanup();
});

test('activateModalA11yGuard prefers aria-modal="true" dialog over non-modal role="dialog"', () => {
  const doc = new FakeDocument();
  const realModal = new FakeElement(doc, 'div', { role: 'dialog', 'aria-modal': 'true' });
  const realBtn = realModal.append(new FakeElement(doc, 'button'));
  const nonModalPopover = new FakeElement(doc, 'div', { role: 'dialog' });
  nonModalPopover.append(new FakeElement(doc, 'button'));

  doc.dialogs.push(realModal, nonModalPopover);

  const cleanup = activateModalA11yGuard('real-modal', () => {}, {
    doc,
    schedule: syncSchedule,
  });

  assert.equal(doc.activeElement, realBtn);
  cleanup();
});

test('activateModalA11yGuard ignores stale build update banner and role="status" live banners', () => {
  const doc = new FakeDocument();
  const realModal = new FakeElement(doc, 'div', { role: 'dialog', 'aria-modal': 'true' });
  const realBtn = realModal.append(new FakeElement(doc, 'button'));
  const staleBanner = new FakeElement(doc, 'div', {
    id: 'catavor-stale-build-banner',
    role: 'status',
    'data-non-modal-banner': 'true',
  });
  const staleBtn = staleBanner.append(new FakeElement(doc, 'button'));

  doc.dialogs.push(realModal, staleBanner);

  const cleanup = activateModalA11yGuard('crud-modal', () => {}, {
    doc,
    schedule: syncSchedule,
  });

  assert.equal(doc.activeElement, realBtn);
  assert.notEqual(doc.activeElement, staleBtn);
  cleanup();
});

test('activateModalA11yGuard focuses newly-mounted child modal instead of re-binding to parent modal', () => {
  const doc = new FakeDocument();
  const parentDialog = new FakeElement(doc, 'div', { role: 'dialog', 'aria-modal': 'true' });
  const parentBtn = parentDialog.append(new FakeElement(doc, 'button'));
  doc.dialogs.push(parentDialog);

  const cleanupParent = activateModalA11yGuard('parent-crud', () => {}, {
    doc,
    schedule: syncSchedule,
  });
  assert.equal(doc.activeElement, parentBtn);

  // Child modal mounts synchronously alongside parent
  const childDialog = new FakeElement(doc, 'div', { role: 'dialog', 'aria-modal': 'true' });
  const childBtn = childDialog.append(new FakeElement(doc, 'button'));
  doc.dialogs.push(childDialog);

  const cleanupChild = activateModalA11yGuard('child-confirm', () => {}, {
    doc,
    schedule: syncSchedule,
  });
  assert.equal(doc.activeElement, childBtn);

  // Tab traps strictly inside child dialog, never falling back to parent
  doc.dispatchKey('Tab', false);
  assert.equal(doc.activeElement, childBtn);

  cleanupChild();
  assert.equal(doc.activeElement, parentBtn);
  cleanupParent();
});

test('activateModalA11yGuard preserves native <dialog> without adding role, aria-modal, or manual Tab trap', () => {
  const doc = new FakeDocument();
  const nativeDialog = new FakeElement(doc, 'dialog');
  nativeDialog.append(new FakeElement(doc, 'button'));
  doc.nativeOpenDialog = nativeDialog;
  doc.dialogs.push(nativeDialog);

  let escCalled = false;
  const cleanup = activateModalA11yGuard('native-modal', () => { escCalled = true; }, {
    container: nativeDialog,
    doc,
    schedule: syncSchedule,
  });

  assert.equal(nativeDialog.getAttribute('role'), null);
  assert.equal(nativeDialog.getAttribute('aria-modal'), null);

  const tab = doc.dispatchKey('Tab', false);
  assert.equal(tab.prevented, false);

  const esc = doc.dispatchKey('Escape');
  assert.equal(esc.prevented, false);
  assert.equal(escCalled, false);

  cleanup();
});
