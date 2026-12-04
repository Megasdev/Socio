import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import { SocioConsole } from "@/components/SocioConsole";

export const dynamic = "force-dynamic";

export default async function HomePage(props: {
  searchParams: Promise<{ aba?: string }>;
}) {
  const sp = await props.searchParams;
  const estado = obterEstadoCompletoWorkspace();

  const abasValidas = ["hub", "caixa", "projetos", "cofre", "canais"] as const;
  const abaInicial = abasValidas.includes(sp.aba as (typeof abasValidas)[number])
    ? (sp.aba as (typeof abasValidas)[number])
    : "hub";

  return <SocioConsole estadoInicial={estado} abaInicial={abaInicial} />;
}
