// Fecha fija para el test: hoy es martes 2026-12-08 en zona del despacho.
// Re-exporta todo del módulo real excepto hoyDespacho, que se fija para que el
// test sea determinista. Las otras funciones las usa productividad y senales.
import * as realFecha from "../src/lib/fecha.ts";

export const TZ_DESPACHO = realFecha.TZ_DESPACHO;
export const OFFSET_DESPACHO = realFecha.OFFSET_DESPACHO;
export const reloj = { hoy: "2026-12-08" };
export function hoyDespacho() {
  return reloj.hoy;
}
export const rangoDelDiaDespacho = realFecha.rangoDelDiaDespacho;
export const parseFecha = realFecha.parseFecha;
export const sumarDias = realFecha.sumarDias;
export const diaSemanaDe = realFecha.diaSemanaDe;
export const DIAS_LLAMADA = realFecha.DIAS_LLAMADA;
export const proximoDiaLlamada = realFecha.proximoDiaLlamada;
export const diligenciasHabilitadoHoy = realFecha.diligenciasHabilitadoHoy;
export const diligenciaEditablePorAbogado = realFecha.diligenciaEditablePorAbogado;
