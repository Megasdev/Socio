import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import { cfg } from "@/lib/config";
import { SocioConsole } from "@/components/SocioConsole";

export const dynamic = "force-dynamic";

export default async function HomePage(props: {
  searchParams: Promise<{ aba?: string }>;
}) {
  const sp = await props.searchParams;
  const estado = obterEstadoCompletoWorkspace();

  const abasValidas = ["hub", "caixa", "projetos", "cofre", "canais", "setup"] as const;
  const abaInicial = abasValidas.includes(sp.aba as (typeof abasValidas)[number])
    ? (sp.aba as (typeof abasValidas)[number])
    : cfg("SETUP_CONCLUIDO") === "1"
      ? "hub"
      : "setup";

  return <SocioConsole estadoInicial={estado} abaInicial={abaInicial} />;
}
