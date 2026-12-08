import { redirect } from "next/navigation";
import { requireReportes } from "@/lib/guard";
import { resumenLlamadasPorAbogado, mesActualMX } from "@/lib/services/prospectos";
import { resumenCitasMes } from "@/lib/services/citas-reporte";
import { resumenMensajesPorDia } from "@/lib/services/mensajes-reporte";
import { hoyDespacho, anioDeMes } from "@/lib/fecha";
import ReportesClient from "./client";

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: { mes?: string };
}) {
  try {
    await requireReportes();
  } catch {
    redirect("/inicio");
  }

  const mesActual = mesActualMX();
  const mes = searchParams.mes ? parseInt(searchParams.mes) : mesActual;

  const anio = anioDeMes(mes);

  const [resumen, citas, mensajes] = await Promise.all([
    resumenLlamadasPorAbogado(mes, anio),
    resumenCitasMes(mes, anio),
    resumenMensajesPorDia(mes, anio),
  ]);
  const hoyLabel = new Date(`${hoyDespacho()}T00:00:00.000Z`).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  return (
    <ReportesClient
      resumen={resumen}
      citas={citas}
      mensajes={mensajes}
      hoyLabel={hoyLabel}
      filtroMes={mes}
      esMesActual={mes === mesActual}
    />
  );
}
