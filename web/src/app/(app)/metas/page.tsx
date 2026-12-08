import { anioDeMes } from "@/lib/fecha";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/guard";
import { mesActualMX } from "@/lib/services/prospectos";
import { resumenMetasMes } from "@/lib/services/metas-reporte";
import MetasClient from "./client";

export default async function MetasPage({ searchParams }: { searchParams: { mes?: string } }) {
  try {
    await requireAdmin();
  } catch {
    redirect("/inicio");
  }

  const mes = searchParams.mes ? parseInt(searchParams.mes) : mesActualMX();
  const metas = await resumenMetasMes(mes, anioDeMes(mes));
  return <MetasClient metas={metas} filtroMes={mes} />;
}
