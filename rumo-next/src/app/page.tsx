import { AppShell } from "@/components/AppShell";

/**
 * Página única do app (SPA-like dentro do App Router).
 * O server component fica mínimo de propósito: todo o estado do aluno
 * vive no client (localStorage), então a interatividade mora no AppShell.
 */
export default function Page() {
  return <AppShell />;
}
