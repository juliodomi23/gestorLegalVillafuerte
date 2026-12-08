// Mensajes de clientes recibidos por día (WhatsApp entrante).
//
// Se cuenta por la fecha de cada mensaje entrante (Mensaje.timestamp, zona
// horaria del despacho), NUNCA por Conversacion.ultimoMensajeAt: ese campo solo
// refleja el último mensaje de la conversación, sin importar quién lo envió ni
// cuándo llegaron los anteriores, así que no sirve para contar por día.
import { prisma } from "@/lib/prisma";
import { normalizarTelefono } from "@/lib/citas-reporte-regla";
import { hoyDespacho, OFFSET_DESPACHO, TZ_DESPACHO } from "@/lib/fecha";

export const DIRECCION_CLIENTE = "entrante";

export type DiaMensajes = {
  fecha: string; // "yyyy-MM-dd" en zona del despacho
  mensajes: number; // mensajes entrantes recibidos ese día
  chats: number; // conversaciones distintas que escribieron ese día
};

export type ResumenMensajes = {
  hoy: DiaMensajes;
  ayer: DiaMensajes;
  /** Lunes a domingo de la semana en curso (zona del despacho). */
  semana: DiaMensajes[];
  /** Todos los días del mes seleccionado; los sin mensajes salen en 0. */
  mes: DiaMensajes[];
  mesLabel: string;
  esMesActual: boolean;
};

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

function diaMX(fecha: Date): string {
  return fecha.toLocaleDateString("en-CA", { timeZone: TZ_DESPACHO });
}

function inicioDelDiaMX(fechaISO: string): Date {
  return new Date(`${fechaISO}T00:00:00${OFFSET_DESPACHO}`);
}

function finDelDiaMX(fechaISO: string): Date {
  return new Date(`${fechaISO}T23:59:59.999${OFFSET_DESPACHO}`);
}

// Día de la semana (1=lunes .. 7=domingo) sin depender de la zona del servidor.
function diaSemanaDe(fechaISO: string): number {
  const [y, m, d] = fechaISO.split("-").map(Number);
  const dom0 = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dom0 === 0 ? 7 : dom0;
}

// Lunes de la semana a la que pertenece esa fecha.
function lunesDe(fechaISO: string): string {
  const [y, m, d] = fechaISO.split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  base.setUTCDate(base.getUTCDate() - (diaSemanaDe(fechaISO) - 1));
  return base.toISOString().slice(0, 10);
}

function sumarDiasISO(fechaISO: string, dias: number): string {
  const [y, m, d] = fechaISO.split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

// Todos los días desde `inicio` hasta `fin` inclusive, en zona del despacho.
function diasDelRango(inicioISO: string, finISO: string): string[] {
  const dias: string[] = [];
  const [iy, im, id] = inicioISO.split("-").map(Number);
  let cursor = new Date(Date.UTC(iy, im - 1, id));
  const [fy, fm, fd] = finISO.split("-").map(Number);
  const fin = new Date(Date.UTC(fy, fm - 1, fd));
  while (cursor <= fin) {
    dias.push(cursor.toISOString().slice(0, 10));
    cursor = new Date(
      Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate() + 1),
    );
  }
  return dias;
}

export async function resumenMensajesPorDia(
  mesSel?: number,
  anioSel?: number,
): Promise<ResumenMensajes> {
  const hoy = hoyDespacho(); // "yyyy-MM-dd", zona del despacho
  const [anioHoy, mesHoy] = hoy.slice(0, 7).split("-").map(Number);
  const anio = anioSel ?? anioHoy;
  const mes = mesSel ?? mesHoy;
  const esMesActual = anio === anioHoy && mes === mesHoy;

  const ayerISO = sumarDiasISO(hoy, -1);
  const lunesISO = lunesDe(hoy);
  const domingoISO = sumarDiasISO(lunesISO, 6);
  const mesInicial = `${anio}-${String(mes).padStart(2, "0")}-01`;
  const mesFinal = mes === 12 ? `${anio + 1}-01-01` : `${anio}-${String(mes + 1).padStart(2, "0")}-01`;
  const ultimoDiaMes = new Date(anio, mes, 0).getDate();

  // Un rango que cubre hoy, la semana en curso y el mes consultado. Un solo
  // viaje a la BD; los días fuera de cada periodo se dejan en 0 al agrupar.
  const desde = new Date(Math.min(
    inicioDelDiaMX(mesInicial).getTime(),
    inicioDelDiaMX(lunesISO).getTime(),
    inicioDelDiaMX(ayerISO).getTime(),
  ));
  const hasta = finDelDiaMX(hoy);

  // El personal también escribe a WhatsApp (bot interno): sus chats no son de clientes.
  const usuarios = await prisma.usuario.findMany({
    where: { telefonoWhatsapp: { not: null } },
    select: { telefonoWhatsapp: true },
  });
  const delPersonal = new Set(usuarios.map((u) => normalizarTelefono(u.telefonoWhatsapp)).filter(Boolean));

  const recibidos = await prisma.mensaje.findMany({
    where: {
      direccion: DIRECCION_CLIENTE,
      timestamp: { gte: desde, lte: hasta },
    },
    select: { conversacionId: true, timestamp: true, conversacion: { select: { telefono: true } } },
  });

  const porDia = new Map<string, { mensajes: number; chats: Set<string> }>();
  for (const m of recibidos) {
    if (delPersonal.has(normalizarTelefono(m.conversacion.telefono))) continue;
    const dia = diaMX(m.timestamp); // fecha del mensaje en zona del despacho
    const entrada = porDia.get(dia) ?? { mensajes: 0, chats: new Set<string>() };
    entrada.mensajes++;
    entrada.chats.add(m.conversacionId);
    porDia.set(dia, entrada);
  }

  const resumenDia = (fechaISO: string): DiaMensajes => {
    const entrada = porDia.get(fechaISO);
    return {
      fecha: fechaISO,
      mensajes: entrada?.mensajes ?? 0,
      chats: entrada?.chats.size ?? 0,
    };
  };

  const mesLabel = MESES[mes - 1];

  return {
    hoy: resumenDia(hoy),
    ayer: resumenDia(ayerISO),
    semana: diasDelRango(lunesISO, domingoISO).map(resumenDia),
    mes: diasDelRango(mesInicial, `${anio}-${String(mes).padStart(2, "0")}-${String(ultimoDiaMes).padStart(2, "0")}`).map(resumenDia),
    mesLabel,
    esMesActual,
  };
}
