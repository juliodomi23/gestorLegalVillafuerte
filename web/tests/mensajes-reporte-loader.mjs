const EXTS = [".ts", ".mjs", ".js", ".json", ".tsx"];

function tieneExtension(s) {
  const base = s.split("?")[0].split("#")[0];
  return EXTS.some((e) => base.endsWith(e));
}

function conExtensionTs(s) {
  if (tieneExtension(s)) return s;
  return s + ".ts";
}

// Raíz del proyecto web (tests/ -> web/).
const raizWeb = new URL("../", import.meta.url).href;

const mockPrisma = new URL("./mensajes-reporte-mocks.mjs", import.meta.url).href;
const mockFecha = new URL("./mensajes-reporte-fecha-mock.mjs", import.meta.url).href;

export function resolve(specifier, contexto, siguiente) {
  if (specifier === "@/lib/prisma") return { url: mockPrisma, shortCircuit: true };
  if (specifier === "@/lib/fecha") return { url: mockFecha, shortCircuit: true };
  if (specifier.startsWith("@/")) {
    const relativo = conExtensionTs(specifier.replace(/^@\//, "src/"));
    return { url: new URL(relativo, raizWeb).href, shortCircuit: true };
  }
  const base = contexto.parentURL;
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && !tieneExtension(specifier)) {
    return { url: new URL(conExtensionTs(specifier), base).href, shortCircuit: true };
  }
  return siguiente(specifier, contexto);
}
