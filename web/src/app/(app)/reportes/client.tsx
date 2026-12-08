"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageTitle, Card } from "@/components/ui";
import type { ResumenAbogado } from "@/lib/services/prospectos";
import type { ResumenCitasMes } from "@/lib/services/citas-reporte";
import type { ResumenMensajes, DiaMensajes } from "@/lib/services/mensajes-reporte";
import { tasaAsistencia, type ConteoCitas } from "@/lib/citas-reporte-regla";

const PERIODOS = [
  { value: "hoy", label: "Hoy" },
  { value: "semana", label: "Semana en curso" },
  { value: "mes", label: "Mes seleccionado" },
] as const;

type Periodo = (typeof PERIODOS)[number]["value"];

const CAMPOS: Record<Periodo, { llamadas: keyof ResumenAbogado; agendaron: keyof ResumenAbogado; llegaron: keyof ResumenAbogado }> = {
  hoy: { llamadas: "llamadasHoy", agendaron: "agendadasHoy", llegaron: "citasHoy" },
  semana: { llamadas: "llamadasSemana", agendaron: "agendadasSemana", llegaron: "citasSemana" },
  mes: { llamadas: "llamadasMes", agendaron: "agendadasMes", llegaron: "citasMes" },
};

const MESES = [
  { num: 1, label: "Enero" },
  { num: 2, label: "Febrero" },
  { num: 3, label: "Marzo" },
  { num: 4, label: "Abril" },
  { num: 5, label: "Mayo" },
  { num: 6, label: "Junio" },
  { num: 7, label: "Julio" },
  { num: 8, label: "Agosto" },
  { num: 9, label: "Septiembre" },
  { num: 10, label: "Octubre" },
  { num: 11, label: "Noviembre" },
  { num: 12, label: "Diciembre" },
];

function Indicador({ etiqueta, valor, clase = "text-ink" }: { etiqueta: string; valor: string | number; clase?: string }) {
  return (
    <Card className="p-4">
      <p className="eyebrow text-muted">{etiqueta}</p>
      <p className={`num text-[30px] font-semibold leading-none mt-2 ${clase}`}>{valor}</p>
    </Card>
  );
}

function pct(c: ConteoCitas) {
  const t = tasaAsistencia(c);
  return t === null ? "—" : `${t}%`;
}

const labelDia = (fechaISO: string) =>
  new Date(`${fechaISO}T00:00:00.000Z`).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

function TarjetaDia({
  etiqueta,
  fechaISO,
  mensajes,
  chats,
}: {
  etiqueta: string;
  fechaISO: string;
  mensajes: number;
  chats: number;
}) {
  return (
    <Card className="p-4">
      <p className="eyebrow text-muted">{etiqueta}</p>
      <p className="text-muted text-[12px]">{labelDia(fechaISO)}</p>
      <div className="flex gap-4 mt-2">
        <div className="flex-1">
          <p className="eyebrow text-muted">Mensajes</p>
          <p className="num text-[30px] font-semibold leading-none">{mensajes}</p>
        </div>
        <div className="flex-1">
          <p className="eyebrow text-muted">Chats</p>
          <p className="num text-[30px] font-semibold leading-none">{chats}</p>
        </div>
      </div>
    </Card>
  );
}

export default function ReportesClient({
  resumen,
  citas,
  mensajes,
  hoyLabel,
  filtroMes,
  esMesActual,
}: {
  resumen: ResumenAbogado[];
  citas: ResumenCitasMes;
  mensajes: ResumenMensajes;
  hoyLabel: string;
  filtroMes: number;
  esMesActual: boolean;
}) {
  const router = useRouter();
  const [periodo, setPeriodo] = useState<Periodo>("hoy");
  const [periodoMensajes, setPeriodoMensajes] = useState<Periodo>("hoy");

  // Hoy/Semana solo tienen sentido para el mes en curso; un mes viejo (ej. agosto)
  // solo tiene "Mes seleccionado". Se aplica igual a llamadas y a mensajes.
  useEffect(() => {
    if (!esMesActual) {
      setPeriodo("mes");
      setPeriodoMensajes("mes");
    }
  }, [esMesActual]);

  const campos = CAMPOS[periodo];
  const mesLabel = MESES.find((m) => m.num === filtroMes)?.label ?? "—";

  const filasMensajes: DiaMensajes[] =
    periodoMensajes === "hoy"
      ? [mensajes.hoy]
      : periodoMensajes === "semana"
        ? mensajes.semana
        : mensajes.mes;

  return (
    <>
      <PageTitle
        eyebrow="Administración"
        title="Reportes"
        subtitle={`Citas, llamadas y mensajes — hoy es ${hoyLabel}`}
      />

      <div className="flex flex-wrap items-center gap-1.5 mb-4">
        {MESES.map((m) => (
          <button
            key={m.num}
            onClick={() => router.push(`/reportes?mes=${m.num}`)}
            className={`px-3 py-1.5 rounded-full text-[12px] font-bold transition-colors border ${
              filtroMes === m.num ? "bg-navy text-white border-navy" : "border-line text-muted hover:bg-paper"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <h2 className="eyebrow text-muted mb-2">Citas de {mesLabel}</h2>
      <div className="grid grid-cols-2 md:grid-cols-7 gap-3 mb-4">
        <Indicador etiqueta="Agendadas" valor={citas.total.agendadas} />
        <Indicador etiqueta="Asistieron" valor={citas.total.asistieron} clase="text-success" />
        <Indicador etiqueta="No llegaron" valor={citas.total.noLlegaron} clase="text-danger" />
        <Indicador etiqueta="Canceladas" valor={citas.total.canceladas} />
        <Indicador etiqueta="✓✓ Reagendadas" valor={citas.total.reagendadas} />
        <Indicador etiqueta="Por venir" valor={citas.total.porVenir} />
        <Indicador etiqueta="% asistencia" valor={pct(citas.total)} />
      </div>

      <Card className="overflow-x-auto mb-8">
        <table className="w-full min-w-[620px] text-[13.5px]">
          <thead>
            <tr className="border-b border-line text-left bg-paper/50">
              <th className="eyebrow text-muted px-4 py-3">Sucursal</th>
              <th className="eyebrow text-muted px-2 py-3 text-right">Agendadas</th>
              <th className="eyebrow text-muted px-2 py-3 text-right">Asistieron</th>
              <th className="eyebrow text-muted px-2 py-3 text-right">No llegaron</th>
              <th className="eyebrow text-muted px-2 py-3 text-right">Canceladas</th>
              <th className="eyebrow text-muted px-2 py-3 text-right">✓✓ Reagendadas</th>
              <th className="eyebrow text-muted px-2 py-3 text-right">Por venir</th>
              <th className="eyebrow text-muted px-4 py-3 text-right">% asistencia</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {citas.porSucursal.map((r) => (
              <tr key={r.sucursal}>
                <td className="px-4 py-2.5 font-bold text-ink">{r.sucursal}</td>
                <td className="px-2 py-2.5 num text-right">{r.agendadas}</td>
                <td className="px-2 py-2.5 num text-right">{r.asistieron}</td>
                <td className="px-2 py-2.5 num text-right">{r.noLlegaron}</td>
                <td className="px-2 py-2.5 num text-right">{r.canceladas}</td>
                <td className="px-2 py-2.5 num text-right">{r.reagendadas}</td>
                <td className="px-2 py-2.5 num text-right">{r.porVenir}</td>
                <td className="px-4 py-2.5 num text-right font-bold">{pct(r)}</td>
              </tr>
            ))}
            {citas.porSucursal.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-muted">
                  No hay citas en este mes.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="text-[11.5px] text-muted px-4 py-3 border-t border-line/70">
          "Asistieron" son las citas con una asesoría registrada ese día (por teléfono o nombre); "No llegaron", las que no.
          Las de hoy y días futuros cuentan como "Por venir".
        </p>
      </Card>

      <h2 className="eyebrow text-muted mb-2">Llamadas por abogado</h2>
      <div className="flex flex-wrap gap-2 mb-4">
        {PERIODOS.map((p) => {
          const deshabilitado = p.value !== "mes" && !esMesActual;
          return (
            <button
              key={p.value}
              onClick={() => !deshabilitado && setPeriodo(p.value)}
              disabled={deshabilitado}
              title={deshabilitado ? `Solo disponible para ${mesLabel} si es el mes en curso` : undefined}
              className={`px-3 py-1.5 rounded-full text-[12px] font-bold transition-colors border ${
                periodo === p.value
                  ? "bg-navy text-white border-navy"
                  : deshabilitado
                    ? "border-line text-muted/40 cursor-not-allowed"
                    : "border-line text-muted hover:bg-paper"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-[13.5px]">
          <thead>
            <tr className="border-b border-line text-left bg-paper/50">
              <th className="eyebrow text-muted px-4 py-3">Abogado</th>
              <th className="eyebrow text-muted px-2 py-3 text-right">Agendaron</th>
              <th className="eyebrow text-muted px-2 py-3 text-right">Llamadas</th>
              <th className="eyebrow text-muted px-4 py-3 text-right">Llegaron</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {resumen.map((r) => (
              <tr key={r.abogadoId}>
                <td className="px-4 py-2.5 font-bold text-ink">{r.nombre}</td>
                <td className="px-2 py-2.5 num text-right">{r[campos.agendaron]}</td>
                <td className="px-2 py-2.5 num text-right">{r[campos.llamadas]}</td>
                <td className="px-4 py-2.5 num text-right">{r[campos.llegaron]}</td>
              </tr>
            ))}
            {resumen.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-muted">
                  No hay abogados activos.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <h2 className="eyebrow text-muted mb-2 mt-8">Mensajes de clientes por día</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <TarjetaDia etiqueta="Hoy" fechaISO={mensajes.hoy.fecha} mensajes={mensajes.hoy.mensajes} chats={mensajes.hoy.chats} />
        <TarjetaDia etiqueta="Ayer" fechaISO={mensajes.ayer.fecha} mensajes={mensajes.ayer.mensajes} chats={mensajes.ayer.chats} />
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {PERIODOS.map((p) => {
          const deshabilitado = p.value !== "mes" && !esMesActual;
          return (
            <button
              key={p.value}
              onClick={() => !deshabilitado && setPeriodoMensajes(p.value)}
              disabled={deshabilitado}
              title={deshabilitado ? `Solo disponible para ${mesLabel} si es el mes en curso` : undefined}
              className={`px-3 py-1.5 rounded-full text-[12px] font-bold transition-colors border ${
                periodoMensajes === p.value
                  ? "bg-navy text-white border-navy"
                  : deshabilitado
                    ? "border-line text-muted/40 cursor-not-allowed"
                    : "border-line text-muted hover:bg-paper"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-[13.5px]">
          <thead>
            <tr className="border-b border-line text-left bg-paper/50">
              <th className="eyebrow text-muted px-4 py-3">Día</th>
              <th className="eyebrow text-muted px-2 py-3 text-right">Mensajes</th>
              <th className="eyebrow text-muted px-2 py-3 text-right">Chats</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {filasMensajes.map((f) => (
              <tr key={f.fecha}>
                <td className="px-4 py-2.5 font-bold text-ink">{labelDia(f.fecha)}</td>
                <td className="px-2 py-2.5 num text-right">{f.mensajes}</td>
                <td className="px-2 py-2.5 num text-right">{f.chats}</td>
              </tr>
            ))}
            {filasMensajes.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-10 text-center text-muted">
                  Sin mensajes en este periodo.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="text-[11.5px] text-muted px-4 py-3 border-t border-line/70">
          Se cuenta por la fecha de cada mensaje entrante del cliente, en zona
          horaria del despacho (México), no por el último mensaje de la
          conversación. Los días sin mensajes aparecen en 0.
        </p>
      </Card>
    </>
  );
}
