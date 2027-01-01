import type { Destination, Surface, Zone } from "@sincpro/web-composer/domain/enums";
import type { ResourceRef } from "@sincpro/web-composer/domain/resource";
import type { Size } from "@sincpro/web-composer/domain/workspace";
import type { ComponentType } from "react";

export { Surface } from "@sincpro/web-composer/domain/enums";

/**
 * Each domain declares itself. A `switch (ref.domain)` would force the host to import every
 * domain, and one bundle would drag the others in.
 */

export type OpenOptions = {
  /** Where it opens. Without it, the workspace's default: the page. */
  to?: Destination;
  /** A modal only: blur what it covers. Off by default — the surface underneath is blocked,
   *  not hidden. */
  blur?: boolean;
  /** A window or a modal: the size it opens at, in pixels (a window: 480×360 without it). What
   *  does not fit is shrunk to what there is. On a phone there are no windows: it is ignored. */
  size?: Size;
};

export type PickOptions = {
  /** Where the chooser opens. A window unless said otherwise. */
  to?:
    | typeof Destination.Peek
    | typeof Destination.Window
    | typeof Destination.Side
    | typeof Destination.Modal;
  /** A modal only: blur what it covers. */
  blur?: boolean;
  /** A window or a modal: the size the chooser opens at, in pixels. */
  size?: Size;
  /**
   * What the chooser is asked, beyond what it shows: the ids already chosen, the amount to
   * suggest. Any value, in memory — it lives exactly as long as the wait for the answer, like the
   * answer itself. What must survive a reload or a link (a filter, a company) goes in `params`.
   */
  question?: unknown;
};

/** Why a view was opened when it was opened to answer: what `pick` asked it. */
export type Choosing = { question: unknown };

/** One step of a breadcrumb, ready for `List.Crumbs` or `Record.Crumbs`. */
export type Crumb = { label: string; onClick?: () => void };

/**
 * What the workspace lends a view. It can open things and navigate; it cannot read the
 * workspace — if it could, two domains would couple through it instead of through a reference.
 */
export type WorkspaceApi = {
  self: ResourceRef;
  surface: Surface;
  /**
   * In a modal, what it was opened over — the record of the window, panel or page underneath:
   * its context. `null` on any other surface. Anything else the two share travels in the
   * modal's reference (`params`) and comes back with `answer`.
   */
  over: ResourceRef | null;

  /**
   * The one way to open a resource: `open(ref)` goes where the workspace opens by default (the
   * page), `open(ref, { to })` where the caller says. Opening the page from a window leaves the
   * window where it is; from the peek it closes the drawer — it sat over a page that is no longer
   * there. Inside the peek a plain `open(ref)` drills IN the drawer, and ← comes back: reading
   * does not throw the reader out. `{ to: "modal" }` opens it over THIS surface, blocking only
   * it; from inside a modal, it replaces that modal.
   */
  open: (ref: ResourceRef, options?: OpenOptions) => void;
  /** Show `ref` HERE, remembering where it was: a crumb on the page, a step back in the peek. A
   *  panel or a modal has no way back: it just changes. */
  navigate: (ref: ResourceRef) => void;
  /** Show `ref` HERE without a step to come back to: the record a form just created, a filter. */
  replace: (ref: ResourceRef) => void;
  /** This resource with `params` merged (`""` removes one), in place: filters live in the
   *  reference — they survive a reload, a link and a move to another surface. */
  setParams: (params: Record<string, string>) => void;
  /** One step back: the page's breadcrumb or the peek's own trail. Nothing in a panel or a
   *  modal. */
  back: () => void;
  /** A window, a side panel or the peek grows into the page. Nothing on the page itself, nor in
   *  a modal: it is a moment over something, not a place. */
  expand: () => void;
  /** Leave what this view is in: its panel, the peek or the modal closes; the page goes one
   *  step back. «Cancel» on a form is this one call wherever the form was opened. */
  close: () => void;
  /** Request workspace focus so shortcuts talk to this view. */
  focus: () => void;

  /**
   * The way here, ready for `List.Crumbs` / `Record.Crumbs`: the pages before, each a link, and
   * this one. In the peek the page's crumbs leave the drawer and its own steps stay in it. Empty
   * in a panel or a modal: its frame already says what it shows.
   *
   * What it is NOW, and the same array until it changes. A view draws it with `useCrumbs(api)`,
   * which follows it: read during render, a name given later (`setTitle`) would not show.
   */
  crumbs: () => readonly Crumb[];
  /** The name this resource goes by once loaded — the crumbs, the frame and the peek show it
   *  instead of the `ViewSpec` title. `null` gives the title back. Ignored once this surface
   *  shows something else, so a late answer cannot rename the wrong record. */
  setTitle: (title: string | null) => void;
  /** Something typed here would be lost. While it is, anything that would throw this view away
   *  — a crumb, a close, a reset, the browser's back or a reload — asks first. Set it back to
   *  `false` after saving, BEFORE leaving. */
  setDirty: (dirty: boolean) => void;

  /** Publish what THIS surface has selected, so a detail panel or an assistant can follow it.
   *  An empty list clears it. */
  select: (refs: readonly ResourceRef[]) => void;
  /** What the user is working on — references only. Read-only on purpose. */
  context: {
    focused: () => ResourceRef | null;
    selection: () => readonly ResourceRef[];
    subscribe: (listener: () => void) => () => void;
  };
  /**
   * How the workspace is laid out now, read at call time — a view follows it with
   * `usePhone(api)`. It decides what a view OFFERS: on a phone a window or a side panel opens as
   * the page, so «open beside» is not worth a button. How a view is DRAWN at a width is the CSS's
   * (`@container sc-view (width < 640px)`): a side panel is narrow on a desktop too.
   */
  layout: {
    /** One screen: the workspace is narrower than `<Composer phoneBelow>`. */
    phone: () => boolean;
    subscribe: (listener: () => void) => () => void;
  };

  /**
   * Open `ref` as a chooser: when its view calls `answer`, `onPick` receives the value and the
   * chooser closes. The value is a reference by default — a many2one — but it can be anything
   * the chooser's view answers: `true` for a confirmation, a date range, an amount. Closed
   * without an answer, `onPick` is never called. `question` reaches the chooser as
   * `api.choosing.question`.
   *
   *     api.pick<boolean>(confirmRef, (ok) => ok && post(), { to: Destination.Modal });
   *     api.pick(chooserRef, fill, { to: Destination.Modal, question: { chosen: ids } });
   */
  pick: <T = ResourceRef>(
    ref: ResourceRef,
    onPick: (value: T) => void,
    options?: PickOptions,
  ) => void;
  /**
   * Opened by `pick`, waiting for an answer: what it was asked. `null` when it was opened to be
   * looked at — `open`, a link, a reload: the wait does not survive one, so neither does this.
   * The same view can draw itself to choose (a «Choose» per row) or to read (rows that open).
   * It stays while the chooser filters or drills (`setParams`, `navigate`) and goes when it
   * answers or closes.
   */
  choosing: Choosing | null;
  /** From a chooser: deliver the value to whoever asked, and close this surface. Nobody asked
   *  (`choosing` is `null`): nothing happens. */
  answer: (value: unknown) => void;
};

/** Named `resource` rather than `ref` because `ref` is a reserved React prop. */
export type ViewProps = {
  resource: ResourceRef;
  api: WorkspaceApi;
};

type Icon = ComponentType<{ className?: string; strokeWidth?: number }>;

/** Something a domain lets the user do with one of its resources: «Audit», «Reconcile».
 *  ⌘K offers the actions of the resource the user is on. */
export type Action = {
  id: string;
  label: string;
  icon?: Icon;
  /** Drawn, not bound: the palette is where the shortcut gets learned. «⌘E» or «Mod+E», drawn
   *  as the keyboard in use names it (`platformKeys`). */
  shortcut?: string;
  keywords?: readonly string[];
  /** Receives the API of the surface the resource is on. */
  run: (api: WorkspaceApi) => void;
};

/** A record a domain found for a ⌘K query. */
export type SearchHit = {
  ref: ResourceRef;
  label: string;
  /** What tells two hits with the same label apart: the customer, the date. */
  detail?: string;
};

export type ViewSpec = {
  domain: string;
  kind: string;
  title: (ref: ResourceRef) => string;
  /** What one of these is called: «Entry», «Member». ⌘K names each record it found with it, so
   *  three hits with the same name say which is which. `title` names a record, not its kind. */
  noun?: string;
  icon?: Icon;
  /** Where to open when asked beside the page with no zone. */
  preferredZone?: Zone;
  /** Listed under «Go to» in ⌘K, opened as `domain:kind` with no id. */
  goto?: boolean;
  actions?: (ref: ResourceRef) => readonly Action[];
  /** ⌘K asks every domain that declares it; one that fails does not take the others'
   *  results with it. */
  search?: (query: string) => Promise<readonly SearchHit[]>;
  /** Lazy: the point where a remote module enters without changing anything else. */
  load: () => Promise<ComponentType<ViewProps>>;
};

export type Registry = {
  resolve: (ref: ResourceRef) => ViewSpec | null;
  domains: () => readonly string[];
  all: () => readonly ViewSpec[];
};

const specKey = (spec: Pick<ViewSpec, "domain" | "kind">) => `${spec.domain}:${spec.kind}`;

/** A function, not a singleton, so two workspaces with different domains can
 *  mount on the same page. */
export function createRegistry(specs: readonly ViewSpec[]): Registry {
  const byKey = new Map<string, ViewSpec>();

  for (const spec of specs) {
    const key = specKey(spec);
    if (byKey.has(key)) {
      console.warn(`[composer] ${key} is already registered; ignoring the duplicate`);
      continue;
    }
    byKey.set(key, spec);
  }

  return {
    resolve: (ref) => byKey.get(specKey(ref)) ?? null,
    domains: () => [...new Set(specs.map((s) => s.domain))],
    all: () => [...byKey.values()],
  };
}

/** Milliseconds before a view that did not come is asked for again, each time. */
const ASKED_AGAIN_AFTER = [1_000, 3_000, 6_000];

/** What a browser —Chrome, Firefox, Safari— and a bundler say of a file that did not COME. One that
 *  came and broke says something else, and asking again does not mend it. */
const DID_NOT_COME = /dynamically imported module|module script failed|load(?:ing)? chunk/i;

/** The view's code, asked for again while the signal is gone: a blink of a second was a notice
 *  that the view could not be drawn. */
async function brought(spec: ViewSpec): Promise<ComponentType<ViewProps>> {
  for (const wait of ASKED_AGAIN_AFTER) {
    try {
      return await spec.load();
    } catch (error) {
      if (!DID_NOT_COME.test(String(error))) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
  return spec.load();
}

/**
 * Cache against the `ViewSpec` object, not `domain:kind`. With a string key,
 * two registries declaring the same pair — which `createRegistry` promises to
 * allow — shared an entry and the second received the first's component.
 *
 * A failing module is not cached, so retry can work.
 */
const modules = new WeakMap<ViewSpec, Promise<ComponentType<ViewProps>>>();

export function loadView(spec: ViewSpec): Promise<ComponentType<ViewProps>> {
  const cached = modules.get(spec);
  if (cached !== undefined) return cached;

  const loading = brought(spec);
  modules.set(spec, loading);
  loading.catch(() => modules.delete(spec));
  return loading;
}
