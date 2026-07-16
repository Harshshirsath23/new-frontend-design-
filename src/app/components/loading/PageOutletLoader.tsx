import { Suspense, type ReactNode } from "react";
import { Outlet, useLocation } from "react-router";

function PageContentSkeleton() {
  return (
    <div className="page-content-skeleton p-6 md:p-8" aria-hidden>
      <div className="page-content-skeleton__header" />
      <div className="page-content-skeleton__grid">
        <div className="page-content-skeleton__card" />
        <div className="page-content-skeleton__card page-content-skeleton__card--wide" />
      </div>
      <div className="page-content-skeleton__table" />
    </div>
  );
}

type PageOutletLoaderProps = {
  children?: ReactNode;
};

/** Suspense boundary + subtle route enter animation for portal main content. */
export function PageOutletLoader({ children }: PageOutletLoaderProps) {
  const location = useLocation();

  return (
    <Suspense fallback={<PageContentSkeleton />}>
      <div key={location.pathname} className="page-route-enter flex h-full min-h-0 flex-1 flex-col">
        {children ?? <Outlet />}
      </div>
    </Suspense>
  );
}
