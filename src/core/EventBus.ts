/**
 * Minimal, fully typed publish/subscribe bus.
 *
 * The simulation publishes facts ("a unit died", "gold changed hands") and knows
 * nothing about who listens. Rendering effects, the HUD and (later) audio or
 * achievements subscribe from the outside. This is the main decoupling seam of
 * the project: new presentation features should rarely need changes in `src/sim`.
 *
 * @typeParam Events - map of event name to payload type.
 */
export class EventBus<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<(payload: never) => void>>();

  /** Subscribes to an event. Returns a function that removes the subscription. */
  on<K extends keyof Events>(type: K, listener: (payload: Events[K]) => void): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener as (payload: never) => void);
    return () => this.off(type, listener);
  }

  off<K extends keyof Events>(type: K, listener: (payload: Events[K]) => void): void {
    this.listeners.get(type)?.delete(listener as (payload: never) => void);
  }

  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    const set = this.listeners.get(type);
    if (!set) return;
    for (const listener of set) (listener as (payload: Events[K]) => void)(payload);
  }

  /** Removes every listener. Call when a game session is torn down. */
  clear(): void {
    this.listeners.clear();
  }
}
