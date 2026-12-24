# Lit Component Lifecycle

Lit components follow both the **standard Web Components lifecycle** and the **Lit reactive update cycle**.

---

## 1. Standard Custom Element Lifecycle

(Inherited from Web Components; framework-agnostic)

| Phase | Method | When it runs | Notes |
|-------|--------|--------------|--------|
| **Creation** | `constructor()` | When the element is created or when an existing DOM node is upgraded | One-time setup only; Lit calls `requestUpdate()` so the first update runs |
| **Mount** | `connectedCallback()` | When the element is added to the document DOM | Lit creates the `renderRoot` and starts the first update |
| **Unmount** | `disconnectedCallback()` | When the element is removed from the document DOM | Lit pauses the reactive update cycle; it resumes when reconnected |
| **Attributes** | `attributeChangedCallback(name, oldVal, newVal)` | When an observed attribute changes | Lit uses it to sync attributes to the corresponding properties |
| **Document** | `adoptedCallback()` | When the element is moved to a new document | Lit has no default behavior; implement if needed |

**Note:** When overriding any of these methods, call `super.xxx()` to preserve Lit's default behavior.

---

## 2. Reactive Update Cycle

Triggered when **a reactive property changes** or **`requestUpdate()`** is called. Updates run **asynchronously** (microtask timing, typically before the next paint).

### 2.1 Triggering an update

- **Property change:** The `@property` setter is invoked and `hasChanged(newVal, oldVal)` returns `true`
- **Explicit request:** `this.requestUpdate()` or `this.requestUpdate(propertyName, oldValue)`

### 2.2 Full update flow (in order)

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. Update is scheduled (scheduleUpdate)                         │
│    - Multiple property changes are batched into one update      │
└─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 2. Update runs (performUpdate)                                  │
└─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 3. shouldUpdate(changedProperties)                              │
│    - Return false to skip update/render/firstUpdated/updated    │
│    - Return true (default) to continue                          │
└─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 4. willUpdate(changedProperties)                                │
│    - Runs before update(); use it to compute derived values    │
│    - Changing properties here does NOT schedule another update  │
│    - Prefer calling super.willUpdate(changedProperties)         │
└─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 5. update(changedProperties)                                    │
│    - Reflects properties to attributes and calls render()       │
│    - Override only if needed; must call super.update(...)       │
└─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 6. render()                                                     │
│    - Called from update(); returns TemplateResult, etc.         │
│    - Changing properties in render() does NOT schedule update   │
└─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 7. firstUpdated(changedProperties)  [First update only]         │
│    - After first DOM update, before updated()                   │
│    - Use for one-time DOM work (focus, ResizeObserver, etc.)    │
│    - Changing properties here DOES schedule another update     │
└─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 8. updated(changedProperties)                                   │
│    - After every update; DOM is rendered                       │
│    - Use for DOM-dependent work (measurement, animation, etc.) │
│    - Changing properties here DOES schedule another update     │
└─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 9. updateComplete Promise resolves                             │
│    - Marks this update as complete (another may be scheduled)   │
└─────────────────────────────────────────────────────────────────┘
```

### 2.3 changedProperties

`willUpdate`, `shouldUpdate`, `update`, `firstUpdated`, and `updated` receive the same `changedProperties: Map<PropertyKey, unknown>`:

- **key:** Name of the property that changed
- **value:** **Previous** value of that property (current value is `this[propertyName]`)

### 2.4 Rules for changing properties during an update

| Phase | Does changing a property schedule a new update? |
|-------|-------------------------------------------------|
| Inside `shouldUpdate` | No |
| Inside `willUpdate` | No |
| Inside `update()` / `render()` | No (changes are reflected in this cycle's changedProperties) |
| Inside `firstUpdated` | **Yes** |
| Inside `updated` | **Yes** |

---

## 3. Method quick reference

| Method | When it runs | Call super? |
|--------|--------------|-------------|
| `constructor()` | Creation / upgrade | Yes `super()` |
| `connectedCallback()` | Added to DOM | Prefer `super.connectedCallback()` |
| `disconnectedCallback()` | Removed from DOM | Prefer `super.disconnectedCallback()` |
| `attributeChangedCallback()` | Observed attribute changed | If overridden, call `super.attributeChangedCallback()` |
| `shouldUpdate()` | Decide whether to run this update | Optional |
| `willUpdate()` | Before update; compute derived state | Prefer `super.willUpdate()` |
| `update()` | Reflect attributes and call render | If overridden, must call `super.update()` |
| `render()` | Called from update | Optional |
| `firstUpdated()` | After first update completes | Optional |
| `updated()` | After every update completes | Optional |

---

## 4. Relation to the chart component

In `src/components/chart/chart.ts`:

- **constructor:** Binds resize handler, etc.
- **connectedCallback:** Registers events on the root/document (e.g. LegendItemSelect, ThemeChange).
- **disconnectedCallback:** Removes those listeners.
- **willUpdate:** Converts JSON strings passed via property binding (e.g. Angular `[data]="jsonString"`) into objects using `parseObjectOrString`.
- **render:** Renders the `<canvas>`.
- **updated:** Uses `changedProperties` to decide whether to call `initChart()`, `updateDataFromAPI()`, `changeLegends()`, etc.

So `willUpdate` runs only when at least one reactive property has changed and an update is scheduled. If the parent always passes the same reference or never changes the property, no update runs and `willUpdate` is not called.

---

## 5. References

- [Lit – Lifecycle](https://lit.dev/docs/components/lifecycle/)
- [MDN – Using the lifecycle callbacks](https://developer.mozilla.org/en-US/docs/Web/Web_Components/Using_custom_elements#using_the_lifecycle_callbacks)
