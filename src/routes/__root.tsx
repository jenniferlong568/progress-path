import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { AddDataDialog } from "@/components/AddDataDialog";
import { Tour } from "@/components/Tour";
import { UnavailableDialog } from "@/components/Unavailable";
import { upgradeSavedData, useStore } from "@/lib/store";
import { toast } from "sonner";
import { ROLE_LABELS } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ChevronDown, Goal as GoalIcon, Plus } from "lucide-react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Progress Path — IEP progress tracking for special educators" },
      { name: "description", content: "Free, accessible IEP goal tracking, progress graphs and report drafts for special education teachers." },
      { property: "og:title", content: "Progress Path — IEP progress tracking" },
      { property: "og:description", content: "Free, accessible IEP goal tracking, progress graphs and report drafts for special education teachers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Lexend:wght@500;600;700&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const openData = useStore((st) => st.openData);
  const startTour = useStore((st) => st.startTour);
  const role = useStore((st) => st.role);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const upgraded = upgradeSavedData();
    Promise.resolve(useStore.persist.rehydrate()).then(() => {
      if (upgraded) toast.info(upgraded, { duration: 12000 });
      setHydrated(true);
      const st = useStore.getState();
      // A tour interrupted by a reload restores the teacher's own data first.
      if (st.tourSnapshot) st.restoreTourSnapshot();
      if (!st.tourDone) startTour();
    });
  }, [startTour]);

  const navCls = "rounded-md px-3 py-2 text-base font-medium text-muted-foreground hover:bg-secondary hover:text-foreground";
  const active = { className: "rounded-md px-3 py-2 text-base font-medium bg-accent text-accent-foreground" };

  return (
    <QueryClientProvider client={queryClient}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:p-3">
        Skip to main content
      </a>
      <header className="no-print sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
          <Link to="/" className="mr-3 flex items-center gap-2 font-display text-xl font-bold text-foreground">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GoalIcon className="size-5" aria-hidden="true" />
            </span>
            Progress Path
          </Link>
          <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
            <Link to="/" className={navCls} activeProps={active} activeOptions={{ exact: true }}>Caseload</Link>
            {role === "case_manager" && (
              <Link to="/import" className={navCls} activeProps={active}>Import</Link>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger className={navCls + " inline-flex items-center gap-1"}>
                Help <ChevronDown className="size-4" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem asChild><Link to="/help">Help guide</Link></DropdownMenuItem>
                <DropdownMenuItem onSelect={startTour}>Restart tour</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Link to="/settings" className={navCls} activeProps={active}>Settings</Link>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {role !== "case_manager" && (
              <span className="rounded-full bg-warning-soft px-3 py-1 text-sm font-medium text-warning">
                Viewing as: {ROLE_LABELS[role]} (read-only)
              </span>
            )}
            {role === "case_manager" && (
              <Button onClick={() => openData()} size="lg">
                <Plus className="size-5" aria-hidden="true" /> Add evidence
              </Button>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-8" data-hydrated={hydrated}>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        {/* All data lives in the browser, so pages wait for it instead of flashing server-side sample data. */}
        {hydrated ? <Outlet /> : <p className="py-20 text-center text-muted-foreground">Loading…</p>}
      </main>
      <footer className="no-print mx-auto max-w-6xl px-4 pb-10 pt-4 text-sm text-muted-foreground">
        All student data is fictional. Progress Path is a free prototype — data is saved only in this browser.
      </footer>
      <AddDataDialog />
      <Tour />
      <UnavailableDialog />
      <Toaster position="bottom-left" />
    </QueryClientProvider>
  );
}
