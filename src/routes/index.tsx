import { createFileRoute, redirect } from "@tanstack/react-router";

// Sistema interno: a raiz vai direto para o painel.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/painel" });
  },
});
