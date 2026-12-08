export const estado = { consultas: [], mensajes: [], usuarios: [] };

// Filtra como lo haría Prisma: por direccion y rango de timestamp, para que el
// servicio reciba exactamente los mensajes que califiquen (y no tenga que
// re-filtrarlos en JavaScript).
function coincide(m, where) {
  if (where.direccion !== undefined && m.direccion !== where.direccion) return false;
  if (where.timestamp) {
    const t = m.timestamp.getTime();
    if (where.timestamp.gte !== undefined && t < where.timestamp.gte.getTime()) return false;
    if (where.timestamp.lt !== undefined && t >= where.timestamp.lt.getTime()) return false;
    if (where.timestamp.lte !== undefined && t > where.timestamp.lte.getTime()) return false;
  }
  return true;
}

export const prisma = {
  usuario: {
    async findMany() {
      return estado.usuarios;
    },
  },
  mensaje: {
    async findMany(consulta) {
      estado.consultas.push(consulta);
      const where = consulta.where ?? {};
      return estado.mensajes.filter((m) => coincide(m, where));
    },
  },
};
