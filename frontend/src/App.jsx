import { QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";

import { AuthProvider } from "@/auth/AuthContext";
import { ProtectedRoute, PublicOnlyRoute, RoleGuard } from "@/auth/guards";
import { AppShell } from "@/components/layout/AppShell";
import { FullPageSpinner, Spinner } from "@/components/ui/Spinner";
import { ROLES } from "@/lib/constants";
import { queryClient } from "@/lib/queryClient";
import LoginPage from "@/pages/LoginPage";
import NotFoundPage from "@/pages/NotFoundPage";
import SignupPage from "@/pages/SignupPage";

// App pages are code-split; auth pages load eagerly so the first paint is instant.
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const ApplicationsPage = lazy(() => import("@/pages/ApplicationsPage"));
const ResumesPage = lazy(() => import("@/pages/ResumesPage"));
const ResumeBuilderPage = lazy(() => import("@/pages/ResumeBuilderPage"));
const ResumePreviewPage = lazy(() => import("@/pages/ResumePreviewPage"));
const ReviewQueuePage = lazy(() => import("@/pages/ReviewQueuePage"));
const AdminUsersPage = lazy(() => import("@/pages/AdminUsersPage"));
const StyleguidePage = lazy(() => import("@/pages/StyleguidePage"));

const PageFallback = () => (
  <div className="grid place-items-center py-24 text-ink-faint">
    <Spinner />
  </div>
);
const page = (Component) => (
  <Suspense fallback={<PageFallback />}>
    <Component />
  </Suspense>
);

const router = createBrowserRouter([
  {
    element: <PublicOnlyRoute />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/signup", element: <SignupPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: page(DashboardPage) },
          { path: "applications", element: page(ApplicationsPage) },
          { path: "resumes", element: page(ResumesPage) },
          { path: "resumes/:id", element: page(ResumeBuilderPage), handle: { wide: true } },
          { path: "resumes/:id/preview", element: page(ResumePreviewPage) },
          {
            element: <RoleGuard roles={[ROLES.REVIEWER, ROLES.ADMIN]} />,
            children: [{ path: "reviews", element: page(ReviewQueuePage) }],
          },
          {
            element: <RoleGuard roles={[ROLES.ADMIN]} />,
            children: [{ path: "manage/users", element: page(AdminUsersPage) }],
          },
          ...(import.meta.env.DEV ? [{ path: "styleguide", element: page(StyleguidePage) }] : []),
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} fallbackElement={<FullPageSpinner />} />
      </AuthProvider>
    </QueryClientProvider>
  );
}
