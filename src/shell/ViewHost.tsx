"use client";

import {
  formatRef,
  loadView,
  type Registry,
  type ResourceRef,
  rootRef,
  type ViewProps,
  type WorkspaceApi,
} from "@sincpro/web-composer/domain/index";
import { composerCopy } from "@sincpro/web-composer/shell/copy";
import { type NoticeProps, useSkin } from "@sincpro/web-composer/shell/skin";
import {
  Component,
  type ComponentType,
  createContext,
  type ErrorInfo,
  lazy,
  memo,
  type ReactNode,
  Suspense,
  useContext,
  useMemo,
} from "react";

/**
 * The only thing that turns a reference into pixels. Resolves against the
 * registry, isolates failure, and lends the navigation API — the view never
 * receives workspace state, or two domains would couple through it.
 *
 * Three distinct states because each one is someone else's job: unregistered
 * is wiring, loading is normal, broken is a domain bug.
 *
 * The view is keyed by the resource WITHOUT its params: another record is another view, but
 * another face of the same one — a filter, a tab, `api.setParams` — is the same view receiving
 * a new `resource`. Remounting there threw away the search typed, the scroll and the selection.
 */

/** What stands where a view could not be drawn. Plain text: it must work even when nothing
 *  else does. */
function DefaultNotice({ heading, detail, bad = false }: NoticeProps) {
  return (
    <div role="status" className="sc-notice" data-tone={bad ? "bad" : undefined}>
      <strong>{heading}</strong>
      <code>{detail}</code>
    </div>
  );
}

/** Where a view failed: the reference it was opened with, and React's stack of components. */
export type ViewErrorAbout = { resource: ResourceRef; componentStack: string | undefined };

/**
 * Told when a view breaks while drawing — once per failure, after the panel shows its notice.
 *
 * Context: the boundary keeps the rest of the workspace alive, but a console line is nobody's
 * report: the application hands this to its error reporter (GlitchTip, Sentry), the same place
 * its use cases report to. Whatever it does, it never breaks the workspace — a handler that
 * throws is ignored.
 */
export type OnViewError = (error: Error, about: ViewErrorAbout) => void;

const ViewErrorContext = createContext<OnViewError | undefined>(undefined);

/** `Composer onViewError` sets it for every view it hosts; a host of its own sets it here. */
export const ViewErrorProvider = ViewErrorContext.Provider;

const ViewContext = createContext<ViewProps | null>(null);

/**
 * The view being drawn: the reference it was opened with and the workspace's API, the same two
 * props its root received. Any component inside it reads them here instead of having them handed
 * down through every layer: a block that opens a related record, a figure that needs the surface.
 *
 *     function VerPago({ id }: { id: string }) {
 *       const { api } = useView();
 *       return <Button onClick={() => api.open(pagos.ref(id))}>Ver pago</Button>;
 *     }
 *
 * Throws outside a view: a component that may live outside one reads `useViewOrNull()`.
 */
export function useView(): ViewProps {
  const view = useContext(ViewContext);
  if (view === null)
    throw new Error(
      "useView() is read inside a view the composer draws (ViewHost); outside one, use useViewOrNull()",
    );
  return view;
}

/** The view being drawn, or `null` outside one — for a component that also works alone, and
 *  for a library that takes `api` / `resource` as props and falls back to the view's. */
export function useViewOrNull(): ViewProps | null {
  return useContext(ViewContext);
}

class ErrorBoundary extends Component<
  {
    children: ReactNode;
    name: string;
    resource: ResourceRef;
    Notice: ComponentType<NoticeProps>;
    onError: OnViewError | undefined;
  },
  { error: Error | null }
> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[view ${this.props.name}] failed to render`, error, info.componentStack);
    try {
      this.props.onError?.(error, {
        resource: this.props.resource,
        componentStack: info.componentStack ?? undefined,
      });
    } catch {
      // Telling someone about a failure never becomes a second one.
    }
  }

  override componentDidUpdate(prev: { name: string }) {
    if (prev.name !== this.props.name && this.state.error !== null) {
      this.setState({ error: null });
    }
  }

  override render() {
    if (this.state.error === null) return this.props.children;
    const { Notice } = this.props;
    return (
      <Notice
        bad
        heading={composerCopy().view.failed}
        detail={`${this.props.name} — ${this.state.error.message}`}
      />
    );
  }
}

export type ViewHostProps = {
  resource: ResourceRef;
  registry: Registry;
  api: WorkspaceApi;
  fallback?: ReactNode;
};

/**
 * Every view is drawn inside one `.sc-view`, whatever surface holds it — the page, a panel, the
 * peek, a modal, or a drawer a skin brings: a column that fills its surface and is the
 * `sc-view` container. So a view's last child can stand at the foot of a short record
 * (`margin-top: auto`) and stick to it while a long one scrolls (`position: sticky; bottom: 0`),
 * and `@container sc-view` answers the same in all of them. One element the composer owns, not
 * a rule per surface: a skin's own drawer gets it too.
 */
function Host(props: ViewHostProps) {
  return (
    <div className="sc-view">
      <Body {...props} />
    </div>
  );
}

function Body({ resource, registry, api, fallback }: ViewHostProps) {
  const key = formatRef(resource);
  const spec = registry.resolve(resource);
  const Notice = useSkin().Notice ?? DefaultNotice;
  const onError = useContext(ViewErrorContext);
  // One object while the view keeps its reference and API: what reads it does not draw again.
  const view = useMemo<ViewProps>(() => ({ resource, api }), [resource, api]);

  const View = useMemo(
    () => (spec === null ? null : lazy(async () => ({ default: await loadView(spec) }))),
    [spec],
  );

  if (spec === null || View === null) {
    return (
      <Notice
        heading={composerCopy().view.unresolved}
        detail={`${key} — is the «${resource.domain}» domain missing from the registry?`}
      />
    );
  }

  return (
    <ErrorBoundary name={key} resource={resource} Notice={Notice} onError={onError}>
      <Suspense
        fallback={
          fallback ?? <p className="sc-loading">{composerCopy().view.loading(spec.domain)}</p>
        }
      >
        <ViewContext.Provider value={view}>
          <View key={formatRef(rootRef(resource))} resource={resource} api={api} />
        </ViewContext.Provider>
      </Suspense>
    </ErrorBoundary>
  );
}

export const ViewHost = memo(Host);
