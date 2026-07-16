export function ResignationRouteError() {
  return (
    <div className="p-8 mx-auto max-w-3xl text-center rounded-2xl border border-border bg-card shadow-sm">
      <h1 className="text-xl font-semibold text-foreground">Unable to open resignation page</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        There was a problem loading this page. Please refresh or return to the resignation home
        tab.
      </p>
    </div>
  );
}
