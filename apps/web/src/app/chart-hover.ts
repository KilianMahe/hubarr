// SPDX-License-Identifier: AGPL-3.0-or-later
// Graphiques en barres (SVG maison) : barre active pour l'infobulle et
// échelle graduée. La barre suit la souris au survol ; un clic ou un appui
// (écran tactile) l'épingle, un second appui sur la même barre, un appui
// ailleurs ou Échap la ferment ; au clavier, les flèches passent d'une barre à
// l'autre. Partagé par le graphique des téléchargements du tableau de bord et
// les graphiques des statistiques (Tautulli, Tracearr).

import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue';

/** Échelle « ronde » : plafond, pas (1, 2, 2,5 ou 5 × 10ⁿ, au moins 1) et graduations depuis 0. */
export function niceScale(max: number, target = 4): { max: number; step: number; ticks: number[] } {
  if (!(max > 0)) return { max: 1, step: 1, ticks: [0, 1] };
  const raw = max / target;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / magnitude;
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = Math.max(1, nice * magnitude);
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let value = 0; value <= top + step / 2; value += step) ticks.push(value);
  return { max: top, step, ticks };
}

/** Index de la barre sous l'abscisse `clientX` d'un élément couvrant `count` barres égales. */
export function barIndexAt(clientX: number, rect: { left: number; width: number }, count: number) {
  if (count <= 0 || rect.width <= 0) return null;
  const index = Math.floor(((clientX - rect.left) / rect.width) * count);
  return Math.min(count - 1, Math.max(0, index));
}

/** Alignement de l'infobulle : centrée sur la barre, calée au bord près des extrémités. */
export function tipAlign(index: number, count: number): { left: string; transform: string } {
  const ratio = count <= 0 ? 0.5 : (index + 0.5) / count;
  const transform =
    ratio < 0.2
      ? 'translateX(-12px)'
      : ratio > 0.8
        ? 'translateX(calc(-100% + 12px))'
        : 'translateX(-50%)';
  return { left: `${ratio * 100}%`, transform };
}

export function useBarHover(root: Ref<HTMLElement | null>, count: () => number) {
  const active = ref<number | null>(null);
  const pinned = ref(false);

  const indexOf = (event: MouseEvent): number | null => {
    const target = event.currentTarget;
    if (!(target instanceof Element)) return null;
    return barIndexAt(event.clientX, target.getBoundingClientRect(), count());
  };
  function close(): void {
    active.value = null;
    pinned.value = false;
  }
  function onPointermove(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || pinned.value) return;
    active.value = indexOf(event);
  }
  function onPointerleave(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && !pinned.value) active.value = null;
  }
  function onClick(event: MouseEvent): void {
    const index = indexOf(event);
    if (index === null) return;
    if (pinned.value && active.value === index) close();
    else {
      active.value = index;
      pinned.value = true;
    }
  }
  function onKeydown(event: KeyboardEvent): void {
    const total = count();
    if (total === 0) return;
    if (event.key === 'Escape') {
      close();
      return;
    }
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (delta === 0) return;
    event.preventDefault();
    const current = active.value ?? (delta > 0 ? -1 : total);
    active.value = Math.min(total - 1, Math.max(0, current + delta));
    pinned.value = true;
  }

  // Un appui hors du graphique ferme l'infobulle épinglée.
  const outside = (event: PointerEvent): void => {
    const target = event.target;
    if (pinned.value && root.value && target instanceof Node && !root.value.contains(target))
      close();
  };
  onMounted(() => {
    document.addEventListener('pointerdown', outside);
  });
  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', outside);
  });

  return {
    active,
    pinned,
    close,
    listeners: {
      pointermove: onPointermove,
      pointerleave: onPointerleave,
      click: onClick,
      keydown: onKeydown,
      blur: close,
    },
  };
}
