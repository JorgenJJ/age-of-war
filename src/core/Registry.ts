/**
 * A tiny id -> definition store used for all game content (units, turrets,
 * eras, ...) and for the art that draws it.
 *
 * Why not plain objects? A registry gives us one place for the two checks that
 * matter when content grows: duplicate ids fail loudly at start-up, and a
 * missing id produces an error that names the registry and lists what exists.
 */
export class Registry<T> {
  private readonly items = new Map<string, T>();

  /** @param kind - human readable name used in error messages, e.g. "unit". */
  constructor(private readonly kind: string) {}

  register(id: string, item: T): void {
    if (this.items.has(id)) {
      throw new Error(`Duplicate ${this.kind} id "${id}".`);
    }
    this.items.set(id, item);
  }

  registerAll(items: Readonly<Record<string, T>>): void {
    for (const [id, item] of Object.entries(items)) this.register(id, item);
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  /** Returns the item, or `undefined` when it is not registered. */
  find(id: string): T | undefined {
    return this.items.get(id);
  }

  /** Returns the item, or throws a descriptive error when it is not registered. */
  get(id: string): T {
    const item = this.items.get(id);
    if (item === undefined) {
      const known = [...this.items.keys()].join(', ') || '(none)';
      throw new Error(`Unknown ${this.kind} id "${id}". Registered: ${known}`);
    }
    return item;
  }

  ids(): string[] {
    return [...this.items.keys()];
  }

  values(): T[] {
    return [...this.items.values()];
  }
}
