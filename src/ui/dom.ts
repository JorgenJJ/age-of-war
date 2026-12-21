/**
 * A tiny helper for building DOM trees without a framework.
 *
 * The UI of this game is small and changes rarely, so plain DOM keeps the
 * bundle minimal. Should the UI grow a lot, this is the seam where a UI
 * library could be introduced without touching simulation or rendering.
 */
export interface ElementProps {
  class?: string;
  text?: string;
  /** Trusted, static markup only (used for inline SVG icons). Never pass user input. */
  html?: string;
  attrs?: Record<string, string>;
  onClick?: (event: MouseEvent) => void;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: ElementProps = {},
  children: readonly (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (props.class) element.className = props.class;
  if (props.text !== undefined) element.textContent = props.text;
  if (props.html !== undefined) element.innerHTML = props.html;
  for (const [name, value] of Object.entries(props.attrs ?? {})) element.setAttribute(name, value);
  if (props.onClick) (element as HTMLElement).addEventListener('click', props.onClick);
  element.append(...children);
  return element;
}

/** Sets text only when it changed — cheap enough to call every frame. */
export function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

/** Toggles a class only when needed — cheap enough to call every frame. */
export function setClass(element: HTMLElement, name: string, on: boolean): void {
  if (element.classList.contains(name) !== on) element.classList.toggle(name, on);
}
