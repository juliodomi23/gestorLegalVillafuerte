const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// Días calendario del navegador; UTC evita diferencias de 23/25 horas por horario de verano.
export function claveDia(fecha: Date): string {
  return `${fecha.getFullYear()}-${fecha.getMonth() + 1}-${fecha.getDate()}`;
}

const diaAbsoluto = (fecha: Date) => Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / 86_400_000;

export function etiquetaDia(fecha: Date, ahora: Date = new Date()): string {
  const diferencia = diaAbsoluto(ahora) - diaAbsoluto(fecha);
  if (diferencia === 0) return "Hoy";
  if (diferencia === 1) return "Ayer";
  if (diferencia > 1 && diferencia < 7) return DIAS[fecha.getDay()];
  const base = `${fecha.getDate()} de ${MESES[fecha.getMonth()]}`;
  return fecha.getFullYear() === ahora.getFullYear() ? base : `${base} de ${fecha.getFullYear()}`;
}

export function horaMensaje(fecha: string): string {
  return new Date(fecha).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
}

export function fechaConversacion(fecha: string | null, ahora: Date = new Date()): string {
  if (!fecha) return "";
  const dia = new Date(fecha);
  const diferencia = diaAbsoluto(ahora) - diaAbsoluto(dia);
  if (diferencia === 0) return horaMensaje(fecha);
  if (diferencia === 1) return "Ayer";
  return dia.toLocaleDateString("es-MX", {
    day: "numeric", month: "short", ...(dia.getFullYear() !== ahora.getFullYear() ? { year: "numeric" } : {}),
  });
}

// Filtro de fecha del chat. Los rangos se calculan en la hora de la Ciudad de México
// aunque el servidor corra en UTC; Intl basta para saber el desfase de la zona.
export const ZONA_CHAT = "America/Mexico_City";
export const RANGOS_FECHA = ["todas", "hoy", "ayer", "semana_pasada", "mes_pasado"] as const;
export type RangoFecha = (typeof RANGOS_FECHA)[number];

export type Rango = { desde: Date; hasta: Date };

export function esRangoFecha(valor: string): valor is RangoFecha {
  return (RANGOS_FECHA as readonly string[]).includes(valor);
}

const formatoZona = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_CHAT,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function partesZona(fecha: Date) {
  const partes = formatoZona.formatToParts(fecha);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.find((parte) => parte.type === tipo)?.value);
  return { anio: valor("year"), mes: valor("month"), dia: valor("day"), hora: valor("hour"), minuto: valor("minute"), segundo: valor("second") };
}

// Instante UTC en que empieza ese día en la zona del chat. Se corrige el desfase
// a partir de la hora que Intl observa, sin tablas propias de horario de verano.
function inicioDia(anio: number, mes: number, dia: number): Date {
  const objetivo = Date.UTC(anio, mes - 1, dia);
  let instante = objetivo;
  for (let intento = 0; intento < 3; intento++) {
    const zona = partesZona(new Date(instante));
    const observado = Date.UTC(zona.anio, zona.mes - 1, zona.dia, zona.hora, zona.minuto, zona.segundo);
    const diferencia = observado - objetivo;
    if (diferencia === 0) break;
    instante -= diferencia;
  }
  return new Date(instante);
}

function sumarDias(anio: number, mes: number, dia: number, dias: number) {
  const fecha = new Date(Date.UTC(anio, mes - 1, dia + dias));
  return { anio: fecha.getUTCFullYear(), mes: fecha.getUTCMonth() + 1, dia: fecha.getUTCDate() };
}

// `hasta` es exclusivo: un mensaje a las 00:00 del día siguiente ya no entra.
export function rangoFechaChat(opcion: RangoFecha, ahora: Date = new Date()): Rango | null {
  if (opcion === "todas") return null;
  const hoy = partesZona(ahora);

  if (opcion === "hoy" || opcion === "ayer") {
    const dia = opcion === "hoy" ? hoy : sumarDias(hoy.anio, hoy.mes, hoy.dia, -1);
    const siguiente = sumarDias(dia.anio, dia.mes, dia.dia, 1);
    return {
      desde: inicioDia(dia.anio, dia.mes, dia.dia),
      hasta: inicioDia(siguiente.anio, siguiente.mes, siguiente.dia),
    };
  }

  if (opcion === "semana_pasada") {
    // Lunes de esta semana (getUTCDay: 0 = domingo) y la semana anterior completa.
    const diasDesdeLunes = (new Date(Date.UTC(hoy.anio, hoy.mes - 1, hoy.dia)).getUTCDay() + 6) % 7;
    const lunes = sumarDias(hoy.anio, hoy.mes, hoy.dia, -diasDesdeLunes);
    const lunesAnterior = sumarDias(lunes.anio, lunes.mes, lunes.dia, -7);
    return {
      desde: inicioDia(lunesAnterior.anio, lunesAnterior.mes, lunesAnterior.dia),
      hasta: inicioDia(lunes.anio, lunes.mes, lunes.dia),
    };
  }

  // mes_pasado: del día 1 del mes anterior al día 1 de este mes.
  const anio = hoy.mes === 1 ? hoy.anio - 1 : hoy.anio;
  const mes = hoy.mes === 1 ? 12 : hoy.mes - 1;
  return {
    desde: inicioDia(anio, mes, 1),
    hasta: inicioDia(hoy.anio, hoy.mes, 1),
  };
}
