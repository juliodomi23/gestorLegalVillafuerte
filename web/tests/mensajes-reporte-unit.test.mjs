import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { estado } from "./mensajes-reporte-mocks.mjs";

register("./mensajes-reporte-loader.mjs", import.meta.url);
const { resumenMensajesPorDia } = await import("../src/lib/services/mensajes-reporte.ts");

function ponerMensajes(lista) {
  estado.mensajes = lista.map((m) => ({
    conversacionId: m.chat,
    direccion: m.direccion ?? "entrante",
    conversacion: { telefono: m.telefono ?? "" },
    timestamp: new Date(m.timestamp),
  }));
  estado.consultas = [];
}

function diaYYMMDD(iso) {
  return iso.slice(0, 10);
}

test("cuenta mensajes entrantes y chats distintos por día, en zona México", async () => {
  // Hoy 2026-12-08 (martes). chat-A escribe dos veces hoy (una ya en UTC del día siguiente),
  // chat-B escribe ayer, chat-C el domingo 06 (fuera de la semana que empieza el lunes 07).
  // Un mensaje saliente no debe contar.
  ponerMensajes([
    { chat: "chat-A", timestamp: "2026-12-08T16:00:00.000Z" }, // 10:00 MX hoy
    { chat: "chat-A", timestamp: "2026-12-09T04:00:00.000Z" }, // 22:00 MX hoy (día siguiente en UTC)
    { chat: "chat-B", timestamp: "2026-12-07T21:00:00.000Z" }, // 15:00 MX ayer
    { chat: "chat-C", timestamp: "2026-12-06T15:00:00.000Z" }, // 09:00 MX domingo 06/12
    { chat: "chat-D", timestamp: "2026-12-08T20:00:00.000Z", direccion: "saliente" }, // no cuenta
  ]);

  const r = await resumenMensajesPorDia();

  assert.equal(r.esMesActual, true);
  assert.equal(r.mesLabel, "Diciembre");
  assert.equal(r.hoy.fecha, "2026-12-08");
  assert.equal(r.hoy.mensajes, 2, "hoy: 2 mensajes de chat-A");
  assert.equal(r.hoy.chats, 1, "hoy: 1 chat distinto");
  assert.equal(r.ayer.fecha, "2026-12-07");
  assert.equal(r.ayer.mensajes, 1, "ayer: 1 mensaje de chat-B");
  assert.equal(r.ayer.chats, 1);

  const porDiaSemana = Object.fromEntries(r.semana.map((d) => [d.fecha, d]));
  assert.equal(porDiaSemana["2026-12-07"].mensajes, 1);
  assert.equal(porDiaSemana["2026-12-07"].chats, 1);
  assert.equal(porDiaSemana["2026-12-08"].mensajes, 2);
  assert.equal(porDiaSemana["2026-12-08"].chats, 1);
  for (const d of ["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]) {
    assert.equal(porDiaSemana[d].mensajes, 0, `${d} sin mensajes en la semana`);
    assert.equal(porDiaSemana[d].chats, 0, `${d} sin chats en la semana`);
  }

  const porDiaMes = Object.fromEntries(r.mes.map((d) => [d.fecha, d]));
  for (const d of ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]) {
    assert.equal(porDiaMes[d].mensajes, 0, `${d} inicio de mes en 0`);
    assert.equal(porDiaMes[d].chats, 0);
  }
  assert.equal(porDiaMes["2026-12-06"].mensajes, 1);
  assert.equal(porDiaMes["2026-12-06"].chats, 1);
  assert.equal(porDiaMes["2026-12-07"].mensajes, 1);
  assert.equal(porDiaMes["2026-12-07"].chats, 1);
  assert.equal(porDiaMes["2026-12-08"].mensajes, 2);
  assert.equal(porDiaMes["2026-12-08"].chats, 1);
  assert.equal(r.mes.length, 31, "todos los días del mes en la tabla");
});

test("sin mensajes todo sale en cero", async () => {
  ponerMensajes([]);
  const r = await resumenMensajesPorDia();
  assert.equal(r.hoy.mensajes, 0);
  assert.equal(r.hoy.chats, 0);
  assert.equal(r.ayer.mensajes, 0);
  assert.equal(r.ayer.chats, 0);
  assert(r.semana.every((d) => d.mensajes === 0 && d.chats === 0));
  assert(r.mes.every((d) => d.mensajes === 0 && d.chats === 0));
});

test("filtra solo mensajes entrantes dentro del rango del periodo", async () => {
  ponerMensajes([
    { chat: "chat-A", timestamp: "2026-12-08T16:00:00.000Z", direccion: "entrante" },
    { chat: "chat-A", timestamp: "2026-12-08T17:00:00.000Z", direccion: "saliente" },
  ]);
  const r = await resumenMensajesPorDia();
  assert.equal(r.hoy.mensajes, 1);
  assert.equal(r.hoy.chats, 1);

  const consulta = estado.consultas[0];
  assert.equal(consulta.where.direccion, "entrante");
  assert.ok(consulta.where.timestamp.gte, "tiene fecha desde");
  assert.ok(consulta.where.timestamp.lte, "tiene fecha hasta");
  assert.equal(consulta.select.contenido, undefined, "no trae el texto de los mensajes");
});

test("ayer cuenta aunque hoy sea lunes y día 1 del mes", async () => {
  const { reloj } = await import("./mensajes-reporte-fecha-mock.mjs");
  reloj.hoy = "2027-02-01";
  ponerMensajes([{ chat: "chat-A", timestamp: "2027-01-31T18:00:00.000Z" }]);
  const r = await resumenMensajesPorDia();
  assert.equal(r.ayer.fecha, "2027-01-31");
  assert.equal(r.ayer.mensajes, 1);
});

test("no cuenta los chats del personal del despacho", async () => {
  const { reloj } = await import("./mensajes-reporte-fecha-mock.mjs");
  reloj.hoy = "2026-12-08";
  estado.usuarios = [{ telefonoWhatsapp: "961 000 0001" }];
  ponerMensajes([
    { chat: "personal", telefono: "5219610000001", timestamp: "2026-12-08T16:00:00.000Z" },
    { chat: "cliente", telefono: "5219610000002", timestamp: "2026-12-08T16:00:00.000Z" },
  ]);
  const r = await resumenMensajesPorDia();
  assert.equal(r.hoy.mensajes, 1);
  assert.equal(r.hoy.chats, 1);
  estado.usuarios = [];
});

test("el botón de mes apunta a la última vez que ocurrió ese mes", async () => {
  const { anioDeMes } = await import("../src/lib/fecha.ts");
  assert.equal(anioDeMes(12, "2026-12-08"), 2026);
  assert.equal(anioDeMes(1, "2027-01-15"), 2027);
  assert.equal(anioDeMes(12, "2027-01-15"), 2026);
  assert.equal(anioDeMes(11, "2026-10-01"), 2026);
});
