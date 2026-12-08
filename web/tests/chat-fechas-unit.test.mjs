import test from "node:test";
import assert from "node:assert/strict";
import { esRangoFecha, rangoFechaChat } from "../src/lib/chat/fechas.ts";

const limites = (rango) => [rango.desde.toISOString(), rango.hasta.toISOString()];

test("valida las opciones de rango de fecha", () => {
  for (const opcion of ["todas", "hoy", "ayer", "semana_pasada", "mes_pasado"]) {
    assert.equal(esRangoFecha(opcion), true);
  }
  assert.equal(esRangoFecha(""), false);
  assert.equal(esRangoFecha("2026-12-07"), false);
  assert.equal(rangoFechaChat("todas"), null);
});

test("Hoy y Ayer usan el calendario de México aunque en UTC ya sea el día siguiente", () => {
  // 23:00 del 7 de diciembre en México = 05:00 del 8 en UTC.
  const ahora = new Date("2026-12-08T05:00:00.000Z");
  assert.deepEqual(limites(rangoFechaChat("hoy", ahora)), ["2026-12-07T06:00:00.000Z", "2026-12-08T06:00:00.000Z"]);
  assert.deepEqual(limites(rangoFechaChat("ayer", ahora)), ["2026-12-06T06:00:00.000Z", "2026-12-07T06:00:00.000Z"]);
});

test("Semana pasada va de lunes a domingo de la semana calendario anterior", () => {
  // Lunes 7 de diciembre de 2026, mediodía en México.
  const lunes = new Date("2026-12-07T18:00:00.000Z");
  const esperado = ["2026-11-30T06:00:00.000Z", "2026-12-07T06:00:00.000Z"];
  assert.deepEqual(limites(rangoFechaChat("semana_pasada", lunes)), esperado);
  // El domingo 13 la semana en curso sigue siendo la del 7: el rango no se mueve.
  const domingo = new Date("2026-12-13T18:00:00.000Z");
  assert.deepEqual(limites(rangoFechaChat("semana_pasada", domingo)), esperado);
});

test("Mes pasado y Ayer cruzan el año nuevo sin corrimientos", () => {
  // 1 de enero de 2026, 00:30 en México (06:30 UTC).
  const enero = new Date("2026-01-01T06:30:00.000Z");
  assert.deepEqual(limites(rangoFechaChat("mes_pasado", enero)), ["2025-12-01T06:00:00.000Z", "2026-01-01T06:00:00.000Z"]);
  assert.deepEqual(limites(rangoFechaChat("ayer", enero)), ["2025-12-31T06:00:00.000Z", "2026-01-01T06:00:00.000Z"]);

  // 31 de diciembre de 2025 a las 23:00 en México: en UTC ya es 1 de enero.
  const finDeAnio = new Date("2026-01-01T05:00:00.000Z");
  assert.deepEqual(limites(rangoFechaChat("hoy", finDeAnio)), ["2025-12-31T06:00:00.000Z", "2026-01-01T06:00:00.000Z"]);
});
