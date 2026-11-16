import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Boxes, LayoutDashboard, ArrowLeftRight, FileBarChart, Users } from "lucide-react";
import { Logo } from "@/components/Logo";

export const Route = createFileRoute("/_authenticated")({
  component: AppShell,
});

const nav = [
  { to: "/painel", label: "Painel", icon: LayoutDashboard },
  { to: "/produtos", label: "Produtos", icon: Boxes },
  { to: "/movimentacoes", label: "Movimentações", icon: ArrowLeftRight },
  { to: "/funcionarios", label: "Funcionários", icon: Users },
  { to: "/relatorios", label: "Relatórios", icon: FileBarChart },
] as const;

function AppShell() {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-screen md:w-60">
        <div className="flex items-center justify-between px-5 py-5">
          <Logo className="text-lg text-sidebar-accent-foreground" />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0">
          {nav.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-3 whitespace-nowrap rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/60"
              activeProps={{ className: "bg-sidebar-accent !text-sidebar-primary font-medium" }}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-sidebar-border px-5 py-4 md:block">
          <p className="text-xs text-sidebar-foreground/60">Login e dados na próxima entrega</p>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
