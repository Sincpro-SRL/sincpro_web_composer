# AGENTS.md — working on @sincpro/web-composer

The **Manifesto** in the README is the yardstick: a change that does not answer «where does it
open, how do I get back, what is remembered, what does the other one see» — for any domain —
does not go in. This file is how to keep it.

## Where things go

| Folder        | What                                                       | May import                 |
| ------------- | ---------------------------------------------------------- | -------------------------- |
| `src/domain/` | the model and its rules: page, trail, peek, panels, layout | `domain/` only             |
| `src/state/`  | the store, the API views receive, keyboard, history, drag  | `domain/`, React           |
| `src/shell/`  | the React shell and its minimal skin                       | `domain/`, `state/`, React |
| `stories/`    | one use case per story, with `play` — the app is web-ui    | anything (devDependencies) |
| `tests/`      | the model's rules, vitest in Node                          | the package                |

## Hard rules (`make doctor` enforces them)

- **Standalone.** Nothing in `src/` imports `@sincpro/web-ui` or an icon library. A new visual
  piece goes through the `skin` contract (`src/shell/skin.tsx`) with a default of our own.
- **Layers do not climb:** `domain/` imports no store and no shell; `state/` no shell.
- **Self-imports, no extensions:** `@sincpro/web-composer/<path>`, never relative, never `.ts`.
- **Styling** is the `sc-*` classes and `--sc-*` variables in `src/shell/styles.tsx`. Nothing
  inline but geometry.
- **Words** come from the copy table (`src/shell/copy.ts`), English and Spanish together.
- **Escape is claimed:** whatever consumes it calls `preventDefault`; the workspace ignores a
  claimed one.
- **Client boundary.** A module with hooks, context or event handlers starts with
  `"use client";`; pure logic (`domain/`, the store, the API, the copy) stays without it
  (`tests/clientBoundary.test.ts`).

## Testing

`make test` is one vitest run: `model` (Node, under a second) and `storybook` (every story, its
`play` and a11y, in the installed Chrome) — the same tests as «Run tests» in Storybook. A new
behaviour arrives with its story; a rule of the model, also with a test in `tests/`.

## Props

- **An `undefined` prop is an absent prop.** Write `detail={item.detail}`, never
  `{...(item.detail === undefined ? {} : { detail: item.detail })}`: no repository here turns
  on `exactOptionalPropertyTypes`, destructuring defaults apply on `undefined`, and React Aria's
  `mergeProps` keeps the other value when one is `undefined`. A spread also hides a prop the
  component does not take — two were found that way (a `title` on React Aria's `Tag`, and a
  `loadModel` the criteria builder dropped). A conditional spread is right only after a
  `{...rest}` that can carry the same key, and in a DATA object read with `in`.

## Known traps

- A view is keyed by its reference **without** `params`: a filter does not remount it, so
  state derived from `resource.params` must be read, not copied into `useState`.
- A view is drawn through ONE `lazy` per `ViewSpec` (`lazyViewOf`), never one made while drawing:
  a new `lazy` suspends even with its module in memory, and React holds what follows a fallback
  for 300 ms. It was in front of every record opened (story 19). The first time, the arrival is
  told by a store (`useSettled`), not left to the retry of the `Suspense`: that is what is held.
- The API object is rebuilt when a surface's resource changes; a late call from the old one
  (`setTitle`, `setDirty`) is ignored on purpose.
- `setDirty(false)` BEFORE leaving after a save, or the workspace asks.
- A view draws its breadcrumb with `useCrumbs(api)`, not `api.crumbs()` in render: nothing
  redraws a view when a title changes, so a name given later (`setTitle`) would not show.
- Lengths are fraction + pixels (`Length`); resolve them against the host size, never assume %.
- A view is drawn for ITS width (`@container sc-view`), not for `usePhone(api)`: a side panel is
  narrow on a desktop too. `usePhone` decides what a view offers, not how it lays out.
- A view is drawn inside `.sc-view` (`ViewHost`): a column that fills its surface and is the
  `sc-view` container. Its direct children are flex items — they stack, do not shrink, and their
  vertical margins do not collapse. A surface's look (a skin's drawer) never has to provide it.
- A modal is a SURFACE (`modal:<host>`), not a component a view draws: one per host, gone with
  what its host shows (`settleModals` runs after every change). Never portal a view's own dialog
  to the body to block one panel: that blocks the whole workspace.
- Use the current React (19) and its features (`<style href precedence>`, `useSyncExternalStore`).
- A server draws the composer too, and the browser's first render must be the server's: what is
  drawn before mount never reads the browser (the URL, the width) — it is read after mount, as
  `useMeasuredPhone` does. A store with `hash` reads the URL at once unless `serverRendered`
  (`tests/ssr.test.ts`, story 16).
- Drag and drop is reached only through `withDragAdapter` in an effect, never imported
  statically: the adapter resolves only through a bundler, and a server must import the package.
- Never `git commit`: changes are prepared and staged; the commit is the user's.
