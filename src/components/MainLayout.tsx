import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import FloatingNav from "./FloatingNav";

const RouteFallback = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-10 h-10 rounded-full border-2 border-white/15 border-t-primary animate-spin" />
  </div>
);

const MainLayout = () => {
  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      {/* Reserve space for the fixed top header (all viewports) and bottom nav (mobile) */}
      <div className="pt-16 pb-24 lg:pb-6">
        {/* Only the route content suspends; the header/nav stays mounted. */}
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </div>
      <FloatingNav />
    </div>
  );
};

export default MainLayout;
