// SPDX-License-Identifier: AGPL-3.0-or-later
// Contenu ajusté à sa case (`v-fit`, ticket #372) : les enfants qui dépassent
// le bas du conteneur sont masqués, avec tous ceux qui les suivent ; le
// premier ne l'est jamais. Positions simulées (jsdom ne fait pas de mise en
// page).

import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, withDirectives, type DirectiveArguments } from 'vue';
import { FIT_HIDDEN, fitChildren, vFit } from '../src/app/fit';

/** Padding bas simulé de chaque conteneur (jsdom ne calcule pas les styles). */
const paddings = new WeakMap<Element, number>();

/** Conteneur de 100 px de haut (padding `paddingBottom` en bas) et enfants de `heights` px. */
function container(heights: number[], paddingBottom = 0): HTMLElement {
  const el = document.createElement('div');
  paddings.set(el, paddingBottom);
  resize(el, 100);
  let top = 0;
  for (const height of heights) {
    const child = document.createElement('div');
    const rect = new DOMRect(0, top, 200, height);
    vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(rect);
    vi.spyOn(child, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList);
    el.append(child);
    top += height;
  }
  return el;
}
function resize(el: HTMLElement, height: number): void {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, height));
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
}
/** Liste de `count` lignes portant la directive. */
function mountList(count: number, binding: DirectiveArguments[number]) {
  const List = defineComponent({
    setup: () => () =>
      withDirectives(
        h(
          'ul',
          Array.from({ length: count }, (_, i) => h('li', String(i))),
        ),
        [binding],
      ),
  });
  return mount(List);
}
const hiddenFlags = (el: HTMLElement) =>
  [...el.children].map((child) => child.hasAttribute(FIT_HIDDEN));

beforeEach(() => {
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el) =>
    paddings.has(el)
      ? ({ paddingBottom: `${String(paddings.get(el))}px` } as CSSStyleDeclaration)
      : computed(el),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('v-fit : contenu ajusté à sa case', () => {
  it('masque les enfants qui dépassent, et tous ceux qui suivent', () => {
    const el = container([40, 40, 40, 10]);
    expect(fitChildren(el)).toBe(2);
    expect(hiddenFlags(el)).toEqual([false, false, true, true]);
    expect((el.children[2] as HTMLElement).inert).toBe(true);
  });

  it('tient compte du padding bas du conteneur', () => {
    const el = container([45, 45], 20);
    fitChildren(el);
    expect(hiddenFlags(el)).toEqual([false, true]);
  });

  it('ne masque jamais le premier enfant, même trop grand', () => {
    const el = container([150, 20]);
    expect(fitChildren(el)).toBe(1);
    expect(hiddenFlags(el)).toEqual([false, true]);
  });

  it('réaffiche les enfants quand la place revient', () => {
    const el = container([60, 60]);
    fitChildren(el);
    expect(hiddenFlags(el)).toEqual([false, true]);
    resize(el, 200);
    expect(fitChildren(el)).toBe(0);
    expect(hiddenFlags(el)).toEqual([false, false]);
    expect((el.children[1] as HTMLElement).inert).toBe(false);
  });

  it('`floor` : hauteur plancher de la première ligne', () => {
    const el = container([30, 90], 8);
    fitChildren(el, true);
    expect(el.style.minHeight).toBe('38px');
    const free = container([30, 90]);
    fitChildren(free);
    expect(free.style.minHeight).toBe('');
  });

  it('directive : borne le conteneur et transmet le nombre d’enfants masqués', async () => {
    const observed: Element[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(target: Element) {
          observed.push(target);
        }
        disconnect = vi.fn();
      },
    );
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      queueMicrotask(() => {
        callback(0);
      });
      return 1;
    });
    const onFit = vi.fn();
    const wrapper = mountList(2, [vFit, onFit, '', { floor: true }]);
    const el = wrapper.element as HTMLElement;
    expect(el.style.overflow).toBe('hidden');
    // Mise en page simulée : la seconde ligne dépasse ; une mutation relance la mesure.
    resize(el, 50);
    [...el.children].forEach((child, index) => {
      const rect = new DOMRect(0, index * 40, 200, 40);
      vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(rect);
      vi.spyOn(child, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList);
    });
    el.append(document.createTextNode(''));
    await vi.waitFor(() => {
      expect(onFit).toHaveBeenLastCalledWith(1);
    });
    expect(hiddenFlags(el)).toEqual([false, true]);
    expect(el.style.minHeight).toBe('40px');
    expect(observed).toContain(el);
    wrapper.unmount();
  });

  it('sans ResizeObserver (rendu hors navigateur) : rien n’est masqué', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const wrapper = mountList(1, [vFit]);
    expect(hiddenFlags(wrapper.element as HTMLElement)).toEqual([false]);
    wrapper.unmount();
  });
});
