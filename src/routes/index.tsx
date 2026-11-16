import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Inicio,
});

function Inicio() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">Estoca</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Controle de estoque simples</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          A base do projeto está pronta. As telas de produtos, movimentações, funcionários e
          relatórios chegam nas próximas entregas.
        </p>
      </div>
    </main>
  );
}
