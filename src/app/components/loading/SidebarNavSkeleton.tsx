type SidebarNavSkeletonProps = {
  count?: number;
  collapsed?: boolean;
};

/** Dark-sidebar nav placeholder — no global shimmer override. */
export function SidebarNavSkeleton({ count = 6, collapsed = false }: SidebarNavSkeletonProps) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={`nav-skel-${i}`}
          className={`sidebar-nav-skeleton rounded-md ${collapsed ? "h-8 mx-0" : "h-8"}`}
          style={{ animationDelay: `${i * 70}ms` }}
          aria-hidden
        />
      ))}
    </>
  );
}
