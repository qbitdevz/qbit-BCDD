#!/usr/bin/env node
// Pruebas automáticas del paquete BCDD. Sin dependencias: node tests/run.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INSTALL = path.join(ROOT, "install.mjs");
const SKILL = path.join(ROOT, "skills", "bcdd");
// realpath: en macOS la carpeta temporal es un enlace (/var -> /private/var).
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "bcdd-test-")));
const HOME = path.join(TMP, "home");
fs.mkdirSync(HOME);
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log(`✔ ${name}`); }
  catch (e) { fail++; console.log(`✖ ${name}\n    ${String(e.message).split("\n").join("\n    ")}`); }
};
const eq = (a, b, m = "") => { if (a !== b) throw new Error(`${m} esperado ${JSON.stringify(b)}, obtuve ${JSON.stringify(a)}`); };
const yes = (c, m) => { if (!c) throw new Error(m); };
const baseEnv = () => {
  // En Windows la variable puede llamarse "Path": se deja una sola, "PATH".
  const e = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== "PATH"));
  return { ...e, PATH: process.env.PATH };
};
const run = (args, env = {}) => {
  const r = spawnSync(process.execPath, [INSTALL, ...args], { encoding: "utf8", env: { ...baseEnv(), HOME, USERPROFILE: HOME, BCDD_REPO: "", BCDD_UPDATE_URL: "", ...env } });
  return { code: r.status, out: (r.stdout ?? "") + (r.stderr ?? "") };
};
const proj = (name, files = {}) => {
  const d = path.join(TMP, name);
  fs.mkdirSync(d, { recursive: true });
  for (const [f, c] of Object.entries(files)) fs.writeFileSync(path.join(d, f), c);
  return d;
};
const read = (p) => fs.readFileSync(p, "utf8");
const count = (s, sub) => s.split(sub).length - 1;

// ---------- Skill ----------
t("SKILL.md: frontmatter válido según Agent Skills y la guía de gentle-shell", () => {
  const s = read(path.join(SKILL, "SKILL.md"));
  const fm = s.split("---")[1];
  eq((fm.match(/^name:\s*(.+)$/m) ?? [])[1], "bcdd", "name");
  const desc = (fm.match(/^description:\s*"(.*)"\s*$/m) ?? [])[1];
  yes(desc, "description tiene que estar en una sola línea y entre comillas");
  yes(desc.length <= 1024, `description de ${desc.length} caracteres`);
  yes(desc.startsWith("Trigger:"), 'description tiene que empezar con "Trigger:"');
  yes(/^license:\s*\S+/m.test(fm), "falta license");
  yes(/author:\s*\S+/.test(fm) && /version:\s*"[\d.]+"/.test(fm), "falta metadata.author o metadata.version");
  eq((fm.match(/version:\s*"([\d.]+)"/) ?? [])[1], VERSION, "versión de SKILL.md vs package.json");
  for (const h of ["Activation Contract", "Hard Rules", "Decision Gates", "Execution Steps", "Output Contract", "References"]) yes(s.includes(`## ${h}`), `falta la sección ${h}`);
  yes(s.split("\n").length < 500, "más de 500 líneas");
});
t("SKILL.md: todas las rutas que menciona existen", () => {
  const s = read(path.join(SKILL, "SKILL.md"));
  for (const m of s.matchAll(/`((?:references|assets|scripts)\/[\w.-]+)`/g)) yes(fs.existsSync(path.join(SKILL, m[1])), `no existe ${m[1]}`);
});
t("install.sh: ninguna variable va pegada a un carácter no ASCII (el sh de macOS lo lee como parte del nombre)", () => {
  const bad = fs.readFileSync(path.join(ROOT, "scripts", "install.sh"), "utf8").split("\n")
    .map((l, i) => [i + 1, l]).filter(([, l]) => /\$[A-Za-z_][A-Za-z0-9_]*[^\x00-\x7F]/.test(l));
  yes(bad.length === 0, bad.map(([n, l]) => `línea ${n}: ${l}`).join("\n"));
});

t("Textos en español con tildes (UTF-8)", () => {
  for (const f of ["SKILL.md", "references/modos.md", "references/redaccion.md", "assets/plantilla-contrato.md", "assets/ejemplo-contrato.md", "assets/mensaje-cliente.md", "assets/recorrido.md"]) {
    const s = read(path.join(SKILL, f));
    yes((s.match(/[áéíóúñ]/g) ?? []).length > 5, `${f} parece no tener tildes`);
    yes(!/Ã[¡©­³º±]/.test(s), `${f} tiene caracteres rotos`);
  }
});

// ---------- Lint ----------
const { lintContract } = await import(pathToFileURL(path.join(SKILL, "scripts", "lint.mjs")).href);
const example = read(path.join(SKILL, "assets", "ejemplo-contrato.md"));
t("lint: el contrato de ejemplo pasa sin errores ni advertencias", () => {
  const r = lintContract(example);
  eq(r.errors.length, 0, r.errors.join(" | "));
  eq(r.warnings.length, 0, r.warnings.join(" | "));
});
t("lint: los contratos esperados de las pruebas pasan sin errores", () => {
  for (const f of ["esperado-v1.md", "esperado-v2.md"]) {
    const r = lintContract(read(path.join(ROOT, "tests", "fixtures", f)));
    eq(r.errors.length, 0, `${f}: ${r.errors.join(" | ")}`);
  }
});
const breaks = [
  ["regla referenciada que no existe", (s) => s.replace("| RN-04 | docs", "| RN-99 | docs"), /RN-99/],
  ["estado de requisito inválido", (s) => s.replace("| Acordado | Sin cambios | Un vendedor", "| En curso | Sin cambios | Un vendedor"), /estado "En curso"/],
  ["falta Listo cuando", (s) => s.replace("Al elegir un producto se ve la cantidad disponible en ese momento", "—"), /REQ-02: falta "Listo cuando"/],
  ["ID repetido", (s) => s.replace("| RN-03 | Si el encargado", "| RN-02 | Si el encargado"), /repetido: RN-02/],
  ["regla sin fuente", (s) => s.replace("| A confirmar | equipo |\n| RN-07", "| A confirmar | — |\n| RN-07"), /RN-06: falta la fuente/],
  ["aprobado sin responsable", (s) => s.replace("estado: borrador", "estado: aprobado"), /aprobado_equipo/],
  ["sin diagrama", (s) => s.replace("```mermaid", "```text"), /Mermaid/],
  ["falta la sección 7", (s) => s.replace("## 7. Para quien construye", "## Para quien construye"), /sección 7/],
  ["versión sin entrada en Cambios", (s) => s.replace("version: 2", "version: 3"), /versión 3/],
];
for (const [name, mut, re] of breaks)
  t(`lint detecta: ${name}`, () => {
    const mutated = mut(example);
    yes(mutated !== example, "la mutación de prueba no cambió nada");
    yes(lintContract(mutated).errors.some((e) => re.test(e)), "no lo detectó");
  });
t("lint advierte jerga técnica y criterios no comprobables", () => {
  const r = lintContract(example.replace("llega directo al depósito.", "llega directo al depósito por la API del backend.").replace("Un vendedor arma y envía un pedido completo sin llamar al depósito", "Funciona bien"));
  yes(r.warnings.some((w) => /jerga/.test(w) && /api/.test(w)), "no advirtió jerga");
  yes(r.warnings.some((w) => /no es comprobable/.test(w)), "no advirtió el criterio vago");
});

t('lint: acepta "Vigente" en reglas y requisitos, sin exigir "Listo cuando"', () => {
  const s = example
    .replace("| A confirmar | equipo |\n| RN-07", "| Vigente | equipo · Ana · 2026-04-01 |\n| RN-07")
    .replace(/(\| REQ-02 \|[^|]+\|) [^|]+ (\|[^|]+\|)[^|]+\|/, "$1 Vigente $2 — |");
  yes(/\| REQ-02 \|[^|]+\| Vigente \|[^|]+\| — \|/.test(s), "la mutación de prueba no cambió nada");
  const r = lintContract(s, { hoy: "2026-04-15" });
  eq(r.errors.join(" | "), "", "Vigente no tiene que dar errores:");
  eq(r.warnings.join(" | "), "", "Vigente declarado por una persona no tiene que advertir:");
  eq(r.summary.activos, lintContract(example).summary.activos, "un requisito Vigente sigue contando como activo:");
});
t('lint advierte "Vigente" con fuente solo `código`, sin quién lo declaró', () => {
  const mut = (fuente) => example.replace("| A confirmar | equipo |\n| RN-07", `| Vigente | ${fuente} |\n| RN-07`);
  const warned = (fuente) => lintContract(mut(fuente)).warnings.some((w) => /RN-06: "Vigente" necesita quién lo declaró/.test(w));
  yes(warned("código · src/pedidos.js"), "no advirtió la fuente solo código");
  yes(!warned("equipo · Ana · 2026-04-01 · código · src/pedidos.js"), "advirtió aunque hay una persona que lo declaró");
  eq(lintContract(mut("código · src/pedidos.js")).errors.join(" | "), "", "es advertencia, no error:");
});
t("lint: los avisos de tamaño saltan justo por encima de 12 reglas, 20 requisitos activos y 5 versiones", () => {
  // El ejemplo tiene 7 reglas, 4 requisitos activos y 2 versiones.
  const rows = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("\n");
  const withRules = (n) => example.replace(/^(\| RN-07 .*)$/m, (l) => `${l}\n${rows(n - 7, (i) => `| RN-${20 + i} | Regla extra ${i}. | — | A confirmar | equipo |`)}`);
  const withReqs = (n) => example.replace(/^(\| REQ-05 .*)$/m, (l) => `${l}\n${rows(n - 4, (i) => `| REQ-${20 + i} | Pedido extra ${i} | A confirmar | Nuevo | Se ve el dato extra ${i} | — | equipo |`)}`);
  const withVersions = (n) => example.replace(/^### v1 /m, (l) => `${rows(n - 2, (i) => `### v${50 + i} — extra\n\n- cambio ${i}\n`)}\n${l}`);
  const warns = (s, re) => lintContract(s).warnings.some((w) => re.test(w));
  const R = /reglas; por encima de 12/, Q = /requisitos activos; por encima de 20/, V = /Cambios tiene \d+ versiones/;
  yes(!warns(withRules(12), R) && warns(withRules(13), R), "reglas: 12 no avisa, 13 avisa");
  yes(!warns(withReqs(20), Q) && warns(withReqs(21), Q), "requisitos: 20 no avisa, 21 avisa");
  yes(!warns(withVersions(5), V) && warns(withVersions(6), V), "versiones: 5 no avisa, 6 avisa");
  eq(lintContract(withVersions(6)).errors.join(" | "), "", "las mutaciones no tienen que generar errores");
  eq(lintContract(withRules(13)).errors.join(" | "), "", "las reglas agregadas no tienen que generar errores");
});

// Ejemplo por regla (0.5): columna opcional en la sección 3, leída por encabezado.
const rulesHead = "| ID | Regla | Ejemplo | Estado | Fuente |";
t("lint: el ejemplo trae la columna Ejemplo y los contratos de 4 columnas siguen siendo válidos", () => {
  yes(example.includes(rulesHead), "el contrato de ejemplo no tiene la columna Ejemplo");
  const old = read(path.join(ROOT, "tests", "fixtures", "esperado-v1.md"));
  yes(old.includes("| ID | Regla | Estado | Fuente |"), "la prueba necesita un contrato de 4 columnas");
  eq(lintContract(old).errors.join(" | "), "", "4 columnas:");
});
t("lint: las columnas se leen por encabezado, no por posición", () => {
  // Mueve Ejemplo al final en el encabezado y en cada fila de la sección 3.
  const moved = example.replace(/^\| (RN-\d+|ID) \|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|$/gm, "| $1 |$2|$4|$5|$3|");
  yes(moved.includes("| ID | Regla | Estado | Fuente | Ejemplo |"), "la mutación de prueba no cambió nada");
  eq(lintContract(moved).errors.join(" | "), "", "con Ejemplo al final:");
  eq(lintContract(moved).warnings.join(" | "), lintContract(example).warnings.join(" | "), "mismas advertencias:");
});
t("lint: una fila con distinta cantidad de columnas que el encabezado es error", () => {
  const s = example.replace(/^(\| RN-05 \|[^|]*\|)[^|]*\|/m, "$1");
  yes(s !== example, "la mutación de prueba no cambió nada");
  yes(lintContract(s).errors.some((e) => /RN-05: la fila tiene 4 columnas y el encabezado 5/.test(e)), lintContract(s).errors.join(" | "));
});
t('lint advierte un ejemplo sin la forma "situación → resultado", y acepta "—" o vacío', () => {
  const s = example.replace("pide $80.000 → el pedido", "pide $80.000 y el pedido");
  yes(s !== example, "la mutación de prueba no cambió nada");
  yes(lintContract(s).warnings.some((w) => /RN-02: el ejemplo tiene que tener la forma "situación → resultado"/.test(w)), "no advirtió");
  eq(lintContract(s).errors.join(" | "), "", "es advertencia, no error:");
});

// Evidencia de entrega, aprobación por versión, dependencias y Vigente sin confirmar (0.5).
const reqRow = (s, id, est, fuente) => s.replace(new RegExp(`^(\\| ${id} \\|[^|]+\\|)[^|]+(\\|[^|]+\\|[^|]+\\|[^|]+\\|)[^|]+\\|$`, "m"), `$1 ${est} $2 ${fuente} |`);
t('lint advierte un requisito "Entregado" sin evidencia, y no cuando la trae', () => {
  const bare = reqRow(example, "REQ-02", "Entregado", "docs/reuniones/2026-03-03-inicio.md · min 20");
  const ok = reqRow(example, "REQ-02", "Entregado", "docs/reuniones/2026-03-03-inicio.md · min 20 · entregado: Ana Pérez · 2026-04-02 · misión CVDD J-07 · cvdd/aceptaciones/2026-04-02-J-07.json");
  yes(bare !== example && ok !== example, "la mutación de prueba no cambió nada");
  const W = /REQ-02: "Entregado" sin evidencia/;
  yes(lintContract(bare).warnings.some((w) => W.test(w)), "no advirtió");
  yes(!lintContract(ok).warnings.some((w) => W.test(w)), "advirtió aunque hay evidencia");
  eq(lintContract(ok).errors.join(" | "), "", "sin errores:");
});
t("lint: las aprobaciones dicen qué versión aprobaron", () => {
  const ap = (eqp, cli = "") => example.replace("estado: borrador", "estado: aprobado").replace("aprobado_equipo:\n", `aprobado_equipo: ${eqp}\n`).replace("aprobado_cliente:\n", `aprobado_cliente: ${cli}\n`);
  const warns = (s) => lintContract(s).warnings.filter((w) => /aprob/.test(w));
  eq(warns(ap("Leandro · 2026-03-18 · v2", "Marta · 2026-03-19 · WhatsApp · v2")).join(" | "), "", "versión correcta:");
  yes(warns(ap("Leandro · 2026-03-18")).some((w) => /`aprobado_equipo` no dice qué versión/.test(w)), "no advirtió la falta de versión");
  yes(warns(ap("Leandro · 2026-03-18 · v2", "Marta · 2026-03-10 · mail · v1")).some((w) => /`aprobado_cliente` aprobó la v1, pero el contrato está en la v2/.test(w)), "no advirtió la versión vieja");
  // En borrador, la aprobación de una versión anterior se conserva sin aviso.
  const draft = example.replace("aprobado_equipo:\n", "aprobado_equipo: Leandro · 2026-03-05 · v1\n");
  eq(warns(draft).join(" | "), "", "borrador con aprobación anterior:");
  yes(warns(draft.replace("· v1", "· v2")).some((w) => /borrador/.test(w)), "borrador con la versión actual aprobada tiene que avisar");
});
t("lint: las dependencias pendientes son notas, no advertencias", () => {
  const r = lintContract(example);
  yes(r.notes.some((n) => /REQ-03 aplica RN-07, que está "A confirmar": se construye sin esa regla/.test(n)), r.notes.join(" | "));
  yes(r.notes.some((n) => /P-01 frena REQ-03: se construye sin la parte que depende de esa respuesta/.test(n)), r.notes.join(" | "));
  yes(!r.notes.some((n) => /REQ-04/.test(n)), "REQ-04 está A confirmar: no se construye, no es una dependencia");
});
t('lint advierte lo "Vigente" sin confirmar después de 30 días, y sin fecha', () => {
  const s = example.replace("| A confirmar | equipo |\n| RN-07", "| Vigente | equipo · Ana · 2026-04-01 |\n| RN-07");
  const W = /RN-06: "Vigente" desde 2026-04-01/;
  yes(!lintContract(s, { hoy: "2026-05-01" }).warnings.some((w) => W.test(w)), "a los 30 días todavía no avisa");
  yes(lintContract(s, { hoy: "2026-05-02" }).warnings.some((w) => W.test(w) && /31 días/.test(w)), "a los 31 días tiene que avisar");
  const nodate = s.replace("equipo · Ana · 2026-04-01", "equipo · Ana");
  yes(lintContract(nodate, { hoy: "2026-04-02" }).warnings.some((w) => /RN-06: "Vigente" sin fecha/.test(w)), "no advirtió la falta de fecha");
});

t("lint CLI: --hoy funciona antes o después del contrato, y rechaza una fecha inválida", () => {
  const LINT = path.join(SKILL, "scripts", "lint.mjs"), ej = path.join(SKILL, "assets", "ejemplo-contrato.md");
  const cli = (args) => spawnSync(process.execPath, [LINT, ...args], { encoding: "utf8" });
  for (const args of [["--hoy", "2026-05-01", ej], [ej, "--hoy", "2026-05-01"]]) { const r = cli(args); eq(r.status, 0, `${args.join(" ")}: ${r.stderr}`); yes(r.stdout.includes("BCDD lint →"), r.stdout); }
  const bad = cli([ej, "--hoy", "2026-13-99"]);
  eq(bad.status, 2, "fecha inválida");
  yes(/--hoy tiene que tener formato AAAA-MM-DD/.test(bad.stderr), bad.stderr);
});
t("lint: la plantilla recién copiada no da advertencias de aprobación", () => {
  const w = lintContract(read(path.join(SKILL, "assets", "plantilla-contrato.md"))).warnings.filter((x) => /aprob/i.test(x));
  eq(w.join(" | "), "", "advertencias de aprobación en la plantilla:");
});

// Contratos divididos: tabla fija de equivalencias de ID (0.6).
const indexHead = (tabla, titulo = "Equivalencias de ID") => `---\nbcdd: 1\nproyecto: Pedidos\nversion: 1\nestado: borrador\nactualizado: 2026-12-22\n---\n\n# Contrato de negocio — Pedidos\n\n## 1. En dos minutos\n\n**Problema que resolvemos:** Pedidos por módulo.\n\n**Fuera de alcance:**\n- Nada por ahora.\n\n## Módulos\n\n| Módulo | Contrato |\n|---|---|\n| Ventas | [ventas.md](ventas.md) |\n\n## ${titulo}\n\n${tabla}\n`;
const lintCli = (text, name) => {
  const f = path.join(proj(name), "contrato.md");
  fs.writeFileSync(f, text);
  const r = spawnSync(process.execPath, [path.join(SKILL, "scripts", "lint.mjs"), f, "--json"], { encoding: "utf8" });
  return { code: r.status, res: JSON.parse(r.stdout), stdout: r.stdout, stderr: r.stderr, file: f };
};
const EQ = "Equivalencias de ID: ";
t("lint: una tabla de equivalencias bien escrita no da errores (en español y en inglés, normalizada)", () => {
  const ok = lintCli(indexHead("| ID anterior | ID nuevo |\n|---|---|\n| RN-02 | VEN-RN-02 |\n| REQ-01 | VEN-REQ-01 |\n| RN-03 | RN-30 |"), "eq-ok");
  eq(JSON.stringify(ok.res.errors), "[]");
  eq(ok.code, 0, ok.stdout);
  const en = lintCli(indexHead("| Previous ID | New ID |\n|---|---|\n| RN-02 | VEN-RN-02 |", "ID equivalences"), "eq-en");
  eq(JSON.stringify(en.res.errors), "[]");
  const nm = lintCli(indexHead("| ID Anterior | id nuevo |\n|---|---|\n| RN-02 | VEN-RN-02 |"), "eq-norm");
  eq(JSON.stringify(nm.res.errors), "[]");
  const ex = lintCli(example, "eq-sin-seccion");
  eq(JSON.stringify(ex.res), JSON.stringify(lintContract(example)), "un contrato sin la sección no cambia");
});
t("lint: la tabla de equivalencias sin las dos columnas es un error", () => {
  const msg = `${EQ}la tabla tiene que tener las columnas "ID anterior" e "ID nuevo".`;
  for (const [name, tabla] of [["eq-cols-a", "| Antes | Ahora |\n|---|---|\n| RN-02 | VEN-RN-02 |"], ["eq-cols-b", "| ID anterior | Nuevo |\n|---|---|\n| RN-02 | VEN-RN-02 |"], ["eq-cols-c", "| ID anterior |\n|---|\n| RN-02 |"]]) {
    const r = lintCli(indexHead(tabla), name);
    eq(JSON.stringify(r.res.errors), JSON.stringify([msg]), name);
    eq(r.code, 1, name);
  }
  const t2 = lintCli(indexHead("| ID anterior | ID nuevo |\n|---|---|\n| RN-02 | VEN-RN-02 |"), "eq-cols-texto"); // y el texto del CLI trae el mismo mensaje
  eq(t2.code, 0);
  const txt = spawnSync(process.execPath, [path.join(SKILL, "scripts", "lint.mjs"), lintCli(indexHead("| Antes | Ahora |\n|---|---|\n| RN-02 | VEN-RN-02 |"), "eq-cols-txt").file], { encoding: "utf8" });
  eq(txt.status, 1);
  yes(txt.stdout.split("\n").includes(`✖ ${msg}`), txt.stdout);
});
t("lint: una celda de equivalencias que no es un ID de regla o de requisito es un error", () => {
  const r = lintCli(indexHead("| ID anterior | ID nuevo |\n|---|---|\n| RN-02 | ventas-02 |\n| P-01 | VEN-RN-03 |\n| RN-04 | VEN-RN-04 |"), "eq-celda");
  eq(JSON.stringify(r.res.errors), JSON.stringify([`${EQ}"ventas-02" no es un ID de regla o de requisito.`, `${EQ}"P-01" no es un ID de regla o de requisito.`]));
  eq(r.code, 1);
});
t("lint: una equivalencia que pasa de regla a requisito (o al revés) es un error", () => {
  const r = lintCli(indexHead("| ID anterior | ID nuevo |\n|---|---|\n| RN-02 | VEN-REQ-02 |\n| REQ-03 | VEN-RN-03 |"), "eq-tipo");
  eq(JSON.stringify(r.res.errors), JSON.stringify([`${EQ}RN-02 → VEN-REQ-02 pasa de regla a requisito o al revés.`, `${EQ}REQ-03 → VEN-RN-03 pasa de regla a requisito o al revés.`]));
});
t("lint: un ID anterior repetido en la tabla de equivalencias es un error", () => {
  const r = lintCli(indexHead("| ID anterior | ID nuevo |\n|---|---|\n| RN-02 | VEN-RN-02 |\n| RN-02 | STK-RN-02 |"), "eq-repetido");
  eq(JSON.stringify(r.res.errors), JSON.stringify([`${EQ}RN-02 aparece más de una vez.`]));
});
t("lint: una equivalencia donde el ID no cambia es un error", () => {
  const r = lintCli(indexHead("| ID anterior | ID nuevo |\n|---|---|\n| VEN-RN-02 | VEN-RN-02 |"), "eq-igual");
  eq(JSON.stringify(r.res.errors), JSON.stringify([`${EQ}VEN-RN-02 → VEN-RN-02 no cambia el ID.`]));
});

// ---------- Exportar ----------
t("exportar: genera la versión para el cliente sin rutas internas", () => {
  const out = path.join(TMP, "cliente.html");
  const r = spawnSync(process.execPath, [path.join(SKILL, "scripts", "exportar.mjs"), path.join(SKILL, "assets", "ejemplo-contrato.md"), "--out", out], { encoding: "utf8" });
  eq(r.status, 0, r.stderr);
  const h = read(out);
  yes(h.includes("Pedidos Distribuidora Norte") && h.includes("RN-02") && h.includes("class=\"steps\""), "falta contenido");
  yes(h.includes("Almacén Sur tiene $50.000") && h.includes('class="ej"'), "falta el ejemplo de la regla");
  yes(/<td>Acordada<\/td>/.test(h), "la columna Estado tiene que seguir mostrando el estado");
  yes(!h.includes("docs/reuniones") && !h.includes("Para quien construye") && !h.includes("Descartado"), "filtró contenido interno");
});

// ---------- Cobertura ----------
const COB = path.join(SKILL, "scripts", "cobertura.mjs");
const cob = (args) => { const r = spawnSync(process.execPath, [COB, ...args], { encoding: "utf8" }); return { code: r.status, out: r.stdout ?? "", err: r.stderr ?? "" }; };
const cobLib = await import(pathToFileURL(COB).href).catch(() => ({})); // si falta, falla cada prueba y no todo el archivo
const sello = (s) => cobLib.sello(s);
const rn02 = "Cuando un pedido hace que el comprador supere su límite, queda frenado hasta que el encargado lo aprueba o lo rechaza.";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? [e.name + "/", ...walk(path.join(d, e.name)).map((f) => `${e.name}/${f}`)] : [e.name])).sort();
const cobProject = (name, files) => {
  const d = proj(name);
  fs.mkdirSync(path.join(d, ".git"), { recursive: true }); // acota la búsqueda hacia arriba
  for (const [f, c] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), c); }
  return d;
};
t("cobertura: el sello de RN-02 es sha256:0d21927f8dce y ignora espacios, mayúsculas y tildes", () => {
  eq(sello(rn02), "sha256:0d21927f8dce");
  eq(sello(rn02.replace("supere", "SUPERE").replace("límite,", "limite,").replace("Cuando un", "Cuando   un  ")), "sha256:0d21927f8dce");
  yes(sello(rn02.replace("supere", "alcance")) !== "sha256:0d21927f8dce", "cambiar una palabra tiene que cambiar el sello");
  yes(sello(rn02.replace(/\.$/, "")) !== "sha256:0d21927f8dce", "el punto final cuenta");
});
t("cobertura: sin carpeta cvdd/ dice solo eso y sale con 0", () => {
  const d = cobProject("cob-sin", { "bcdd/contrato.md": example });
  const r = cob([path.join(d, "bcdd", "contrato.md")]);
  eq(r.code, 0, r.err);
  eq(r.out, "No hay carpeta cvdd/: nada para revisar.\n");
  const j = cob([path.join(d, "bcdd", "contrato.md"), "--json"]);
  eq(j.code, 0, j.err);
  eq(j.out.trim(), '{"cvdd":null}');
});
const rn04 = example.match(/^\| RN-04 \| ([^|]+) \|/m)[1];
const cobFiles = (extra = {}) => ({
  "bcdd/contrato.md": example,
  "cvdd/journeys/vendedor/J-01.yaml": `cvdd: 1\nid: J-01\ntitulo: "Un pedido que supera el crédito espera"\ncontrato:\n  version: 2\n  req: REQ-03\n  rn: [RN-02]\nsello:\n  RN-02: { regla: "sha256:0d21927f8dce" }\npasos:\n  - ancla: x\n`,
  "cvdd/journeys/encargado/J-02.yaml": `cvdd: 1\nid: J-02\ncontrato:\n  req: REQ-02\n  rn:\n    - RN-04   # stock\nsello:\n  RN-04:\n    regla: sha256:000000000000\n`,
  "cvdd/journeys/encargado/J-03.yaml": `cvdd: 1\nid: J-03\ncontrato: { req: REQ-09, rn: [RN-06] }\nsello:\n  RN-06: { regla: "sha256:111111111111" }\n`,
  "cvdd/journeys/roto.yaml": "esto: [no cierra\n  - ???\n",
  "cvdd/cvdd.yaml": `cvdd: 1\ncontrato: bcdd/contrato.md\nsin_mision:\n  RN-05: "se ve solo en el proceso nocturno"\n`,
  ...extra,
});
t("cobertura: informa con journey, vencidos, sin journey, sin misión, citas que no corresponden y archivos ilegibles", () => {
  const d = cobProject("cob-full", cobFiles());
  const contrato = path.join(d, "bcdd", "contrato.md");
  const r = cob([contrato, "--json"]);
  eq(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  eq(j.cvdd, path.join(d, "cvdd"));
  eq(JSON.stringify(j.conJourney), JSON.stringify([{ rn: "RN-02", journeys: ["J-01"] }]));
  eq(JSON.stringify(j.vencidos), JSON.stringify([{ journey: "J-02", rn: "RN-04", cambio: ["regla"] }]));
  eq(JSON.stringify(j.sinJourney), JSON.stringify(["RN-01", "RN-03"]));
  eq(JSON.stringify(j.sinMision), JSON.stringify([{ rn: "RN-05", motivo: "se ve solo en el proceso nocturno" }]));
  eq(j.noCorresponden.length, 1);
  eq(JSON.stringify([j.noCorresponden[0].journey, j.noCorresponden[0].rn]), JSON.stringify(["J-03", "RN-06"]));
  yes(/a confirmar/i.test(j.noCorresponden[0].estado), `estado: ${j.noCorresponden[0].estado}`);
  eq(j.noLeidos.length, 1);
  eq(j.noLeidos[0].archivo, "journeys/roto.yaml");
  eq(JSON.stringify(j.resumen), JSON.stringify({ activas: 5, conJourney: 1, vencidos: 1, sinJourney: 2, sinMision: 1, noCorresponden: 1, noLeidos: 1, idAnterior: 0 }));
  const x = cob([contrato]); // texto
  eq(x.code, 0, x.err);
  eq(x.out.split("\n")[0], `BCDD cobertura → ${contrato} · ${path.join(d, "cvdd")}`);
  yes(/RN-02.*J-01/.test(x.out) && /J-02.*RN-04.*regla/.test(x.out) && /RN-05.*proceso nocturno/.test(x.out) && /J-03.*RN-06/.test(x.out) && x.out.includes("roto.yaml"), `texto incompleto:\n${x.out}`);
  const falta = path.join(d, "cvdd-vacia-no-existe");
  const vacio = cob([contrato, "--cvdd", falta]);
  eq(vacio.code, 2, "una ruta --cvdd explícita que no existe es un error");
  eq(vacio.out, "");
  eq(vacio.err, `No existe la carpeta ${falta}.\n`);
});
t("cobertura: el ejemplo cambiado o quitado vence el journey, y se indica cuál cambió", () => {
  const ej = example.match(/^\| RN-02 \|[^|]+\| ([^|]+) \|/m)[1];
  const jy = (extra) => `cvdd: 1\nid: J-01\ncontrato: { rn: [RN-02] }\nsello:\n  RN-02: { regla: "sha256:0d21927f8dce", ejemplo: "${extra}" }\n`;
  const pasa = (name, contrato, ejemploSello) => {
    const d = cobProject(name, { "bcdd/contrato.md": contrato, "cvdd/journeys/a/J-01.yaml": jy(ejemploSello) });
    return JSON.parse(cob([path.join(d, "bcdd", "contrato.md"), "--json"]).out);
  };
  {
    eq(pasa("cob-ej-ok", example, sello(ej)).vencidos.length, 0);
    eq(JSON.stringify(pasa("cob-ej-cambia", example.replace("$80.000", "$90.000"), sello(ej)).vencidos), JSON.stringify([{ journey: "J-01", rn: "RN-02", cambio: ["ejemplo"] }]));
    eq(JSON.stringify(pasa("cob-ej-quitado", example.replace(ej, "—"), sello(ej)).vencidos), JSON.stringify([{ journey: "J-01", rn: "RN-02", cambio: ["ejemplo"] }]));
    eq(JSON.stringify(pasa("cob-ej-regla", example.replace("supere", "alcance"), sello(ej)).vencidos), JSON.stringify([{ journey: "J-01", rn: "RN-02", cambio: ["regla"] }]));
  }
});
t("cobertura: si CVDD usa su propia fuente de reglas, no contrasta journeys contra este contrato", () => {
  const msg = "cvdd/ usa su propia fuente de reglas: este contrato no rige sus journeys. La cobertura la da cvdd lint.\n";
  for (const [name, fuente] of [["cob-propia-linea", 'fuente: { tipo: propia, reglas: cvdd/reglas.md }'], ["cob-propia-bloque", "fuente:\n  tipo: propia\n  reglas: cvdd/reglas.md"]]) {
    const d = cobProject(name, cobFiles({ "cvdd/cvdd.yaml": `cvdd: 1\n${fuente}\n` }));
    const contrato = path.join(d, "bcdd", "contrato.md");
    const r = cob([contrato]);
    eq(r.code, 0, r.err);
    eq(r.out, msg, name);
    eq(cob([contrato, "--json"]).out.trim(), JSON.stringify({ cvdd: path.join(d, "cvdd"), fuente: "propia" }), name);
  }
  // Con la fuente BCDD declarada, informa como siempre.
  const d = cobProject("cob-fuente-bcdd", cobFiles({ "cvdd/cvdd.yaml": "cvdd: 1\nfuente: { tipo: bcdd, contrato: bcdd/contrato.md }\nsin_mision:\n  RN-05: \"nocturno\"\n" }));
  const j = JSON.parse(cob([path.join(d, "bcdd", "contrato.md"), "--json"]).out);
  eq(JSON.stringify(j.sinMision), JSON.stringify([{ rn: "RN-05", motivo: "nocturno" }]));
  eq(j.noLeidos.length, 1, JSON.stringify(j.noLeidos));
});
t("cobertura: si cvdd.yaml declara otro contrato en fuente.contrato, es un error (código 2) y no informa", () => {
  for (const [name, fuente] of [["cob-otro-linea", "fuente: { tipo: bcdd, contrato: bcdd/otro.md }"], ["cob-otro-bloque", "fuente:\n  tipo: bcdd\n  contrato: \"docs/contrato.md\"   # el de verdad"]]) {
    const d = cobProject(name, cobFiles({ "cvdd/cvdd.yaml": `cvdd: 1\n${fuente}\n` }));
    const contrato = path.join(d, "bcdd", "contrato.md");
    const declarado = name === "cob-otro-linea" ? "bcdd/otro.md" : "docs/contrato.md";
    const msg = `${path.join(d, "cvdd", "cvdd.yaml")} rige otro contrato (fuente.contrato: ${declarado}), no ${contrato}. Pasale ese contrato o corregí fuente.contrato.\n`;
    for (const args of [[contrato], [contrato, "--json"], [contrato, "--cvdd", path.join(d, "cvdd")]]) {
      const r = cob(args);
      eq(r.code, 2, `${name} ${args.join(" ")}`);
      eq(r.out, "", name);
      eq(r.err, msg, name);
    }
    eq(cob([contrato, "--hashes"]).code, 0, "--hashes no necesita cvdd/");
  }
  // El mismo contrato escrito de otra forma (en bloque, con ./ o con ..) informa como siempre.
  for (const [name, fuente, arg] of [["cob-mismo-bloque", "fuente:\n  tipo: bcdd\n  contrato: ./bcdd/contrato.md", null], ["cob-mismo-puntos", "fuente: { tipo: bcdd, contrato: 'bcdd/contrato.md' }", "bcdd/../bcdd/contrato.md"]]) {
    const d = cobProject(name, cobFiles({ "cvdd/cvdd.yaml": `cvdd: 1\n${fuente}\n` }));
    const r = cob([arg ? `${d}/${arg}` : path.join(d, "bcdd", "contrato.md"), "--json"]);
    eq(r.code, 0, r.err);
    eq(JSON.parse(r.out).resumen.conJourney, 1, name);
  }
});
t("cobertura: busca cvdd/ hacia arriba y se detiene en la raíz del repositorio", () => {
  const d = cobProject("cob-up", { "cvdd/journeys/a/J-01.yaml": cobFiles()["cvdd/journeys/vendedor/J-01.yaml"], "docs/a/b/contrato.md": example });
  const r = cob([path.join(d, "docs", "a", "b", "contrato.md"), "--json"]);
  eq(JSON.parse(r.out).cvdd, path.join(d, "cvdd"));
  const afuera = proj("cob-up-fuera", { "contrato.md": example });
  fs.mkdirSync(path.join(afuera, "repo", ".git"), { recursive: true });
  fs.mkdirSync(path.join(afuera, "cvdd"));
  fs.mkdirSync(path.join(afuera, "repo", "bcdd"));
  fs.writeFileSync(path.join(afuera, "repo", "bcdd", "contrato.md"), example);
  eq(cob([path.join(afuera, "repo", "bcdd", "contrato.md")]).out, "No hay carpeta cvdd/: nada para revisar.\n");
  eq(cob([path.join(afuera, "repo", "bcdd", "contrato.md"), "--cvdd", path.join(afuera, "cvdd")]).code, 0);
});
t("cobertura --hashes: un sello por regla (con ejemplo cuando lo hay) y no necesita cvdd/", () => {
  const d = cobProject("cob-hash", { "bcdd/contrato.md": example });
  const r = cob([path.join(d, "bcdd", "contrato.md"), "--hashes"]);
  eq(r.code, 0, r.err);
  const lines = r.out.trim().split("\n");
  eq(lines.length, 7);
  yes(lines.every((l) => /^[A-Z-]*RN-\d+ regla sha256:[0-9a-f]{12}( ejemplo sha256:[0-9a-f]{12})?$/.test(l)), lines.join("\n"));
  yes(/^RN-02 regla sha256:0d21927f8dce ejemplo sha256:[0-9a-f]{12}$/.test(lines[1]), lines[1]);
  yes(/^RN-01 regla sha256:[0-9a-f]{12}$/.test(lines[0]), `RN-01 no tiene ejemplo: ${lines[0]}`);
  const j = JSON.parse(cob([path.join(d, "bcdd", "contrato.md"), "--hashes", "--json"]).out);
  eq(j.length, 7);
  eq(JSON.stringify(Object.keys(j[1])), JSON.stringify(["id", "estado", "regla", "ejemplo"]));
  eq(j[1].regla, "sha256:0d21927f8dce");
  eq(JSON.stringify(Object.keys(j[0])), JSON.stringify(["id", "estado", "regla"]));
});
t("cobertura: es de solo lectura (no crea ni cambia archivos)", () => {
  const d = cobProject("cob-ro", cobFiles());
  const snap = () => walk(d).map((f) => (f.endsWith("/") ? f : `${f}:${read(path.join(d, f))}`)).join("\n");
  const antes = snap();
  const contrato = path.join(d, "bcdd", "contrato.md");
  for (const a of [[], ["--json"], ["--hashes"], ["--hashes", "--json"]]) eq(cob([contrato, ...a]).code, 0);
  eq(snap(), antes);
});

// ---------- Cobertura de contratos divididos (0.6) ----------
const ventas = example.replace(/\b(RN|REQ)-(\d+)/g, "VEN-$1-$2");
const stock = example.replace(/\b(RN|REQ)-(\d+)/g, "STK-$1-$2");
const tablaEq = (filas) => `\n## Equivalencias de ID\n\n| ID anterior | ID nuevo |\n|---|---|\n${filas.map(([a, b]) => `| ${a} | ${b} |`).join("\n")}\n`;
const indice = (links, eq = []) => `---\nbcdd: 1\nproyecto: Pedidos\nversion: 1\nestado: borrador\nactualizado: 2026-12-22\n---\n\n# Contrato de negocio — Pedidos\n\n## 1. En dos minutos\n\n**Fuera de alcance:**\n- Nada.\n\n## Módulos\n\n${links.map((l) => `- ${l}`).join("\n")}\n${eq.length ? tablaEq(eq) : ""}`;
const jy = (id, rn, sellos = {}) => `cvdd: 1\nid: ${id}\ncontrato:\n  req: REQ-01\n  rn: [${rn.join(", ")}]\n${Object.keys(sellos).length ? "sello:\n" + Object.entries(sellos).map(([k, v]) => `  ${k}: { regla: "${v}" }\n`).join("") : ""}`;
t("cobertura: sobre un índice recorre los módulos enlazados, en orden, ignorando lo que no es un módulo", () => {
  const links = ["[Stock](stock.md)", "[Ventas](./ventas.md#reglas)", "[de nuevo](ventas.md)", "[historial](historial.md)", "[falta](falta.md)", "[web](https://ejemplo.com/a.md)", "[afuera](../afuera.md)", "[abs](/etc/b.md)", "[no md](notas.txt)"];
  const d = cobProject("cob-idx", {
    "bcdd/contrato.md": indice(links),
    "bcdd/ventas.md": ventas, "bcdd/stock.md": stock, "bcdd/historial.md": "# Historial\n\nsin frontmatter\n", "afuera.md": ventas,
    "cvdd/journeys/a/J-01.yaml": jy("J-01", ["VEN-RN-02"], { "VEN-RN-02": "sha256:0d21927f8dce" }),
  });
  const contrato = path.join(d, "bcdd", "contrato.md");
  const r = cob([contrato, "--json"]);
  eq(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  eq(JSON.stringify(j.modulos), JSON.stringify(["stock.md", "ventas.md"]));
  eq(JSON.stringify(j.noLeidos), JSON.stringify([{ archivo: "falta.md", motivo: "no se pudo leer el módulo" }]));
  eq(JSON.stringify(j.conJourney), JSON.stringify([{ rn: "VEN-RN-02", journeys: ["J-01"] }]));
  eq(JSON.stringify(j.sinJourney), JSON.stringify(["STK-RN-01", "STK-RN-02", "STK-RN-03", "STK-RN-04", "STK-RN-05", "VEN-RN-01", "VEN-RN-03", "VEN-RN-04", "VEN-RN-05"]));
  eq(j.resumen.activas, 10);
  const x = cob([contrato]);
  eq(x.code, 0, x.err);
  const ls = x.out.split("\n");
  eq(ls[0], `BCDD cobertura → ${contrato} · ${path.join(d, "cvdd")}`);
  eq(ls[1], "  módulos: stock.md, ventas.md");
  yes(x.out.includes("falta.md: no se pudo leer el módulo"), x.out);
});
t("cobertura: un contrato de un solo archivo no trae módulos, ni en JSON ni en texto", () => {
  const d = cobProject("cob-un-archivo", cobFiles());
  const contrato = path.join(d, "bcdd", "contrato.md");
  const j = JSON.parse(cob([contrato, "--json"]).out);
  yes(!("modulos" in j), "no tiene que traer modulos");
  yes(!cob([contrato]).out.includes("módulos:"), "no tiene que decir módulos");
  yes(Array.isArray(j.idAnterior) && j.idAnterior.length === 0, "idAnterior vacío");
});
t("cobertura: un ID anterior se resuelve a la regla nueva, con el sello viejo, y se lista", () => {
  const d = cobProject("cob-eq", {
    "bcdd/contrato.md": indice(["[Ventas](ventas.md)"], [["RN-02", "VEN-RN-02"], ["RN-04", "VEN-RN-04"], ["RN-05", "VEN-RN-05"], ["RN-06", "VEN-RN-99"]]),
    "bcdd/ventas.md": ventas,
    "cvdd/journeys/a/J-01.yaml": jy("J-01", [], { "RN-02": "sha256:0d21927f8dce" }),
    "cvdd/journeys/a/J-02.yaml": jy("J-02", ["RN-04"], { "RN-04": "sha256:000000000000" }),
    "cvdd/journeys/a/J-03.yaml": jy("J-03", ["RN-06"], { "RN-06": "sha256:111111111111" }),
    "cvdd/cvdd.yaml": `cvdd: 1\nsin_mision:\n  RN-05: "se ve solo en el proceso nocturno"\n`,
  });
  const contrato = path.join(d, "bcdd", "contrato.md");
  const r = cob([contrato, "--json"]);
  eq(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  eq(JSON.stringify(j.conJourney), JSON.stringify([{ rn: "VEN-RN-02", journeys: ["J-01"] }]), "el sello viejo sin cambios no vence");
  eq(JSON.stringify(j.vencidos), JSON.stringify([{ journey: "J-02", rn: "VEN-RN-04", cambio: ["regla"] }]));
  eq(JSON.stringify(j.idAnterior), JSON.stringify([{ journey: "J-01", cita: "RN-02", ahora: "VEN-RN-02" }, { journey: "J-02", cita: "RN-04", ahora: "VEN-RN-04" }]));
  eq(JSON.stringify(j.sinMision), JSON.stringify([{ rn: "VEN-RN-05", motivo: "se ve solo en el proceso nocturno" }]), "sin_mision con el ID anterior vale para el nuevo");
  eq(JSON.stringify(j.sinJourney), JSON.stringify(["VEN-RN-01", "VEN-RN-03"]));
  eq(JSON.stringify(j.noCorresponden), JSON.stringify([{ journey: "J-03", rn: "RN-06", estado: "no existe en el contrato" }]), "el nuevo no existe: sigue sin corresponder");
  eq(JSON.stringify(j.resumen), JSON.stringify({ activas: 5, conJourney: 1, vencidos: 1, sinJourney: 2, sinMision: 1, noCorresponden: 1, noLeidos: 0, idAnterior: 2 }));
  const x = cob([contrato]);
  eq(x.code, 0, x.err);
  const ls = x.out.split("\n");
  yes(ls[2].endsWith(" · 0 archivos ilegibles · 2 citan un ID anterior"), ls[2]);
  const i = ls.indexOf("Citan un ID anterior (actualizá el journey al ID nuevo)");
  yes(i > 0, `falta la sección:\n${x.out}`);
  eq(ls[i + 1], "  J-01 cita RN-02, que ahora es VEN-RN-02");
  eq(ls[i + 2], "  J-02 cita RN-04, que ahora es VEN-RN-04");
});
t("cobertura: un contrato de un solo archivo con tabla de equivalencias también resuelve el ID anterior", () => {
  const d = cobProject("cob-eq-unico", {
    "bcdd/contrato.md": example + tablaEq([["RN-90", "RN-02"]]),
    "cvdd/journeys/a/J-01.yaml": jy("J-01", ["RN-90"], { "RN-90": "sha256:0d21927f8dce" }),
  });
  const j = JSON.parse(cob([path.join(d, "bcdd", "contrato.md"), "--json"]).out);
  eq(JSON.stringify(j.conJourney), JSON.stringify([{ rn: "RN-02", journeys: ["J-01"] }]));
  eq(JSON.stringify(j.idAnterior), JSON.stringify([{ journey: "J-01", cita: "RN-90", ahora: "RN-02" }]));
  eq(j.noCorresponden.length, 0);
});
t("cobertura: sobre un índice, --hashes imprime las reglas de los módulos y no necesita cvdd/", () => {
  const d = cobProject("cob-idx-hash", { "bcdd/contrato.md": indice(["[Ventas](ventas.md)", "[falta](falta.md)"]), "bcdd/ventas.md": ventas });
  const contrato = path.join(d, "bcdd", "contrato.md");
  const r = cob([contrato, "--hashes"]);
  eq(r.code, 0, r.err);
  eq(r.out.split("\n")[1], "VEN-RN-02 regla sha256:0d21927f8dce ejemplo " + sello(example.match(/^\| RN-02 \|[^|]+\| ([^|]+) \|/m)[1]));
  eq(r.out.trim().split("\n").length, 7);
  const j = JSON.parse(cob([contrato, "--hashes", "--json"]).out);
  eq(j[0].id, "VEN-RN-01");
});
t("cobertura: sobre un índice, fuente.contrato se compara con el índice y los códigos de salida no cambian", () => {
  const files = (contrato) => ({ "bcdd/contrato.md": indice(["[Ventas](ventas.md)"]), "bcdd/ventas.md": ventas, "cvdd/cvdd.yaml": `cvdd: 1\nfuente: { tipo: bcdd, contrato: ${contrato} }\n` });
  const ok = cobProject("cob-idx-fuente-ok", files("bcdd/contrato.md"));
  eq(cob([path.join(ok, "bcdd", "contrato.md"), "--json"]).code, 0);
  const otro = cobProject("cob-idx-fuente-otro", files("bcdd/ventas.md"));
  const contrato = path.join(otro, "bcdd", "contrato.md");
  const r = cob([contrato]);
  eq(r.code, 2);
  eq(r.out, "");
  eq(r.err, `${path.join(otro, "cvdd", "cvdd.yaml")} rige otro contrato (fuente.contrato: bcdd/ventas.md), no ${contrato}. Pasale ese contrato o corregí fuente.contrato.\n`);
  const sin = cobProject("cob-idx-sin", { "bcdd/contrato.md": indice(["[Ventas](ventas.md)"]), "bcdd/ventas.md": ventas });
  const s = cob([path.join(sin, "bcdd", "contrato.md")]);
  eq(s.code, 0);
  eq(s.out, "No hay carpeta cvdd/: nada para revisar.\n");
});

// ---------- Instalador ----------
t("install: copia la skill a ambas carpetas con manifiesto y no toca AGENTS.md", () => {
  const d = proj("p1", { "AGENTS.md": "# A\n" });
  const r = run(["--dir", d]);
  eq(r.code, 0, r.out);
  for (const k of [".claude", ".agents"]) {
    yes(fs.existsSync(path.join(d, k, "skills", "bcdd", "SKILL.md")), `falta en ${k}`);
    eq(JSON.parse(read(path.join(d, k, "skills", "bcdd", ".bcdd-manifest.json"))).version, VERSION);
  }
  eq(read(path.join(d, "AGENTS.md")), "# A\n", "AGENTS.md");
});
const originals = { "sin salto final": "# A\n\nnotas", "con salto final": "# A\n\nnotas\n", "CRLF": "# A\r\n\r\nnotas\r\n", "CRLF sin salto final": "# A\r\nnotas", "líneas vacías al final": "# A\n\n\n" };
for (const [name, content] of Object.entries(originals))
  t(`regla: se agrega una sola vez y al desinstalar AGENTS.md queda idéntico (${name})`, () => {
    const d = proj(`rule-${name.replace(/\W+/g, "-")}`, { "AGENTS.md": content });
    run(["--dir", d, "--with-rule"]); run(["--dir", d, "--with-rule"]); run(["--dir", d]);
    eq(count(read(path.join(d, "AGENTS.md")), "<!-- bcdd:start"), 1, "bloques");
    eq(run(["--dir", d, "uninstall"]).code, 0);
    eq(read(path.join(d, "AGENTS.md")), content, "contenido");
    yes(!fs.existsSync(path.join(d, ".claude")) && !fs.existsSync(path.join(d, ".agents")), "quedaron carpetas vacías");
  });
t("regla: la reinstalación la conserva sin repetir --with-rule, y --no-rule la quita", () => {
  const d = proj("keep", { "AGENTS.md": "# A\n" });
  run(["--dir", d, "--with-rule"]); run(["--dir", d]);
  eq(count(read(path.join(d, "AGENTS.md")), "<!-- bcdd:start"), 1);
  run(["--dir", d, "--no-rule"]);
  eq(read(path.join(d, "AGENTS.md")), "# A\n");
});
t("regla: proyecto que solo usa CLAUDE.md no recibe un AGENTS.md", () => {
  const d = proj("claude-only", { "CLAUDE.md": "# C\n" });
  run(["--dir", d, "--with-rule"]);
  yes(!fs.existsSync(path.join(d, "AGENTS.md")), "creó AGENTS.md");
  yes(read(path.join(d, "CLAUDE.md")).includes("<!-- bcdd:start"), "no escribió en CLAUDE.md");
});
t("regla: si CLAUDE.md importa AGENTS.md, escribe solo en AGENTS.md", () => {
  const d = proj("import", { "CLAUDE.md": "@AGENTS.md\n", "AGENTS.md": "# A\n" });
  run(["--dir", d, "--with-rule"]);
  eq(read(path.join(d, "CLAUDE.md")), "@AGENTS.md\n");
  yes(read(path.join(d, "AGENTS.md")).includes("<!-- bcdd:start"), "no escribió en AGENTS.md");
});
t("regla: texto agregado por el usuario después del bloque se conserva", () => {
  const d = proj("after", { "AGENTS.md": "# A\n" });
  run(["--dir", d, "--with-rule"]);
  fs.appendFileSync(path.join(d, "AGENTS.md"), "\n## Mío\ntexto\n");
  run(["--dir", d, "uninstall"]);
  eq(read(path.join(d, "AGENTS.md")), "# A\n\n## Mío\ntexto\n");
});
t("regla: un bloque dañado no se duplica; se avisa y no se modifica el archivo", () => {
  const d = proj("broken", { "AGENTS.md": "# A\n" });
  run(["--dir", d, "--with-rule"]);
  const f = path.join(d, "AGENTS.md");
  fs.writeFileSync(f, read(f).replace("<!-- bcdd:end -->\n", ""));
  const before = read(f);
  const r = run(["--dir", d, "--with-rule"]);
  eq(r.code, 1); yes(/dañado/.test(r.out), r.out);
  eq(read(f), before);
  const doc = run(["--dir", d, "doctor", "--offline"]);
  eq(doc.code, 1); yes(/dañado/.test(doc.out), doc.out);
});
t("install: una skill modificada a mano no se pisa sin --force", () => {
  const d = proj("custom");
  run(["--dir", d]);
  const f = path.join(d, ".claude", "skills", "bcdd", "assets", "plantilla-contrato.md");
  fs.appendFileSync(f, "MI CAMBIO\n");
  const r = run(["--dir", d]);
  eq(r.code, 1); yes(/modificada a mano/.test(r.out), r.out);
  yes(read(f).includes("MI CAMBIO"), "pisó el cambio");
  const r2 = run(["--dir", d, "--force"]);
  eq(r2.code, 0, r2.out); yes(/copia de la versión anterior/.test(r2.out), "no avisó de la copia");
  yes(!read(f).includes("MI CAMBIO"), "no sobrescribió con --force");
});
t("install: opciones mal escritas se rechazan", () => {
  const d = proj("typo");
  const r = run(["--dir", d, "--with-rules"]);
  eq(r.code, 1); yes(/Opción desconocida: --with-rules/.test(r.out), r.out);
  yes(!fs.existsSync(path.join(d, ".claude")), "instaló igual");
  eq(run(["--dir", d, "--target", "todo"]).code, 1);
  eq(run(["instal"]).code, 1);
});
t("install --global: instala en el home y no en el proyecto", () => {
  const r = run(["--global"]);
  eq(r.code, 0, r.out);
  yes(fs.existsSync(path.join(HOME, ".claude", "skills", "bcdd", "SKILL.md")) && fs.existsSync(path.join(HOME, ".agents", "skills", "bcdd", "SKILL.md")), "no instaló en home");
  run(["--global", "uninstall"]);
  yes(!fs.existsSync(path.join(HOME, ".claude", "skills", "bcdd")), "no desinstaló");
});

// ---------- Registro de gentle-ai ----------
// gentle-ai falso: anota cada llamada en GA_LOG y lista "bcdd".
const gaBin = path.join(TMP, "ga-bin");
fs.mkdirSync(gaBin);
if (process.platform === "win32") fs.writeFileSync(path.join(gaBin, "gentle-ai.cmd"), '@echo %* >> "%GA_LOG%"\r\n@echo bcdd\r\n');
else fs.writeFileSync(path.join(gaBin, "gentle-ai"), '#!/bin/sh\necho "$@" >> "$GA_LOG"\necho bcdd\n', { mode: 0o755 });
const runGA = (args, log) => run(args, { PATH: gaBin + path.delimiter + process.env.PATH, GA_LOG: log });
const gaCalls = (log) => (fs.existsSync(log) ? read(log).trim().split(/\r?\n/).map((l) => l.trim()) : []);
t("registro: en un proyecto sin .atl/ no llama a gentle-ai ni crea archivos", () => {
  const d = proj("ga-none"), log = path.join(TMP, "ga-none.log");
  eq(runGA(["--dir", d], log).code, 0);
  eq(runGA(["--dir", d, "uninstall"], log).code, 0);
  eq(gaCalls(log).join(" | "), "", "llamadas a gentle-ai");
  eq(fs.readdirSync(d).join(", "), "", "archivos que quedaron en el proyecto");
  const doc = (runGA(["--dir", d], log), runGA(["--dir", d, "doctor", "--offline"], log));
  eq(doc.code, 0, doc.out); yes(!/registro/.test(doc.out), doc.out);
  eq(gaCalls(log).join(" | "), "", "llamadas del doctor");
});
t("registro: en un proyecto con .atl/ lo actualiza y el doctor lo revisa, sin avisos de Node", () => {
  const d = proj("ga-atl"), log = path.join(TMP, "ga-atl.log");
  fs.mkdirSync(path.join(d, ".atl"));
  const r = runGA(["--dir", d], log);
  eq(r.code, 0, r.out); yes(/registro de skills de gentle-ai actualizado/.test(r.out), r.out);
  const doc = runGA(["--dir", d, "doctor", "--offline"], log);
  eq(doc.code, 0, doc.out); yes(/bcdd figura en el registro/.test(doc.out), doc.out);
  eq(gaCalls(log).join(" | "), "skill-registry refresh | skill-registry list", "llamadas a gentle-ai");
  yes(!/DeprecationWarning|DEP0190/.test(r.out + doc.out), r.out + doc.out);
});

// ---------- Doctor ----------
t("doctor: instalación parcial (--target claude) no da falsa alarma", () => {
  const d = proj("one");
  run(["--dir", d, "--target", "claude"]);
  const r = run(["--dir", d, "doctor", "--offline"]);
  eq(r.code, 0, r.out); yes(/íntegra en .claude/.test(r.out) && !/\.agents/.test(r.out), r.out);
});
t("doctor: detecta archivos alterados, faltantes y regla desaparecida", () => {
  const d = proj("doc", { "AGENTS.md": "# A\n" });
  run(["--dir", d, "--with-rule"]);
  fs.appendFileSync(path.join(d, ".claude", "skills", "bcdd", "SKILL.md"), "x");
  fs.rmSync(path.join(d, ".agents", "skills", "bcdd", "scripts", "lint.mjs"));
  fs.writeFileSync(path.join(d, "AGENTS.md"), "# A regenerado por otra herramienta\n");
  const r = run(["--dir", d, "doctor", "--offline"]);
  eq(r.code, 1);
  yes(/modificada localmente \(SKILL\.md\)/.test(r.out), "no vio la modificación\n" + r.out);
  yes(/faltan archivos \(scripts\/lint\.mjs\)/.test(r.out), "no vio el faltante\n" + r.out);
  yes(/ya no está en AGENTS\.md/.test(r.out), "no vio la regla perdida\n" + r.out);
});
t("doctor: valida los contratos del proyecto e ignora el ejemplo de la skill", () => {
  const d = proj("contracts");
  fs.mkdirSync(path.join(d, "bcdd"));
  fs.writeFileSync(path.join(d, "bcdd", "contrato.md"), example);
  run(["--dir", d]);
  const r = run(["--dir", d, "doctor", "--offline"]);
  eq(r.code, 0, r.out);
  eq(count(r.out, "contrato "), 1, "cantidad de contratos detectados");
  fs.writeFileSync(path.join(d, "bcdd", "contrato.md"), example.replace("| RN-04 | docs", "| RN-99 | docs"));
  eq(run(["--dir", d, "doctor", "--offline"]).code, 1);
});
t("doctor: avisa cuando el repo tiene una versión más nueva, y cuando está al día", () => {
  // Copias del paquete sin .git y con .git, para no depender de cómo se obtuvo este repo.
  const pkgCopy = (name, git) => {
    const c = path.join(TMP, name);
    fs.cpSync(ROOT, c, { recursive: true, filter: (s) => !s.includes(`${path.sep}.git`) });
    if (git) fs.mkdirSync(path.join(c, ".git"));
    return path.join(c, "install.mjs");
  };
  const from = (inst, args, env = {}) => spawnSync(process.execPath, [inst, ...args], { encoding: "utf8", env: { ...baseEnv(), HOME, USERPROFILE: HOME, BCDD_REPO: "", ...env } });
  const newer = path.join(TMP, "remote-new.json"), same = path.join(TMP, "remote-same.json");
  fs.writeFileSync(newer, JSON.stringify({ version: "9.9.9" }));
  fs.writeFileSync(same, JSON.stringify({ version: VERSION }));
  const plain = pkgCopy("pkg-plain", false), clone = pkgCopy("pkg-clone", true);
  const dp = proj("remote-plain"), dc = proj("remote-clone");
  from(plain, ["--dir", dp]); from(clone, ["--dir", dc]);
  const p = from(plain, ["--dir", dp, "doctor"], { BCDD_UPDATE_URL: pathToFileURL(newer).href });
  const pOut = p.stdout + p.stderr;
  yes(/versión nueva: 9\.9\.9/.test(pOut) && /curl -fsSL/.test(pOut) && /irm /.test(pOut) && !/ update/.test(pOut), pOut);
  const g = from(clone, ["--dir", dc, "doctor"], { BCDD_UPDATE_URL: pathToFileURL(newer).href });
  const gOut = g.stdout + g.stderr;
  yes(/versión nueva: 9\.9\.9/.test(gOut) && gOut.includes(`node "${clone}" update`) && !/curl -fsSL/.test(gOut), gOut);
  const d = proj("remote");
  run(["--dir", d]);
  const b = run(["--dir", d, "doctor"], { BCDD_UPDATE_URL: pathToFileURL(same).href });
  yes(/al día con el repo/.test(b.out), b.out); eq(b.code, 0);
  const c = run(["--dir", d, "doctor", "--offline"]);
  yes(/Chequeo de versión omitido/.test(c.out), c.out); eq(c.code, 0);
});
t("doctor desde la carpeta del usuario: la instalación global figura como global", () => {
  eq(run(["--global"]).code, 0);
  const r = run(["--dir", HOME, "doctor", "--offline"]);
  run(["--global", "uninstall"]);
  eq(r.code, 0, r.out);
  eq(count(r.out, "(global)"), 2, "etiqueta global\n" + r.out);
  yes(!/\(proyecto\)/.test(r.out), "la marcó como proyecto\n" + r.out);
  yes(/~[\\/]\.claude[\\/]skills[\\/]bcdd/.test(r.out), "ruta con ~\n" + r.out);
  yes(!/Sin regla en AGENTS\.md/.test(r.out), "la regla es por proyecto: no aplica a la instalación global\n" + r.out);
});
t("doctor incluido en la skill funciona sin el paquete de instalación", () => {
  const d = proj("standalone");
  run(["--dir", d]);
  const r = spawnSync(process.execPath, [path.join(d, ".agents", "skills", "bcdd", "scripts", "doctor.mjs"), "--dir", d, "--offline"], { encoding: "utf8", env: { ...process.env, HOME, USERPROFILE: HOME } });
  eq(r.status, 0, r.stdout + r.stderr);
});

// ---------- Instalación en un comando (sh) ----------
const hasSh = process.platform !== "win32" && ["sh", "tar", "curl"].every((b) => spawnSync("sh", ["-c", `command -v ${b}`]).status === 0);
if (hasSh) {
  const tgz = path.join(TMP, "pkg.tar.gz");
  // Sin --transform (solo GNU tar): macOS trae bsdtar.
  fs.cpSync(ROOT, path.join(TMP, "bcdd-main"), { recursive: true, filter: (s) => !s.includes(`${path.sep}.git`) });
  const packed = spawnSync("tar", ["-czf", tgz, "-C", TMP, "bcdd-main"], { encoding: "utf8" });
  if (packed.status !== 0) throw new Error(`no pude armar ${tgz}: ${packed.stderr}`);
  const boot = (cwd, args = [], env = {}) => {
    const r = spawnSync("sh", ["-s", "--", ...args], { cwd, input: read(path.join(ROOT, "scripts", "install.sh")), encoding: "utf8", env: { ...process.env, HOME, BCDD_REPO: "", BCDD_UPDATE_URL: "", BCDD_TARBALL_URL: pathToFileURL(tgz).href, BCDD_HOME: path.join(TMP, "bhome"), ...env } });
    return { code: r.status, out: (r.stdout ?? "") + (r.stderr ?? "") };
  };
  t("curl | sh: descarga, instala y deja el paquete en BCDD_HOME", () => {
    const d = proj("boot");
    const r = boot(d, ["--with-rule"]);
    eq(r.code, 0, r.out);
    yes(fs.existsSync(path.join(d, ".agents", "skills", "bcdd", ".bcdd-manifest.json")) && fs.existsSync(path.join(TMP, "bhome", "pkg", "install.mjs")), "no instaló");
    yes(read(path.join(d, "AGENTS.md")).includes("<!-- bcdd:start"), "no pasó las opciones");
    eq(boot(d, ["doctor", "--offline"]).code, 0, "doctor por el mismo comando");
  });
  t("curl | sh: no deja archivos temporales al pasarle el control a Node", () => {
    const tmpdir = path.join(TMP, "sh-tmp"); fs.mkdirSync(tmpdir);
    const r = boot(proj("boot-tmp"), [], { TMPDIR: tmpdir });
    eq(r.code, 0, r.out);
    eq(fs.readdirSync(tmpdir).join(", "), "", "quedó en el temporal");
  });
  t("curl | sh: sin repo configurado o con descarga inválida, falla con mensaje claro", () => {
    const a = boot(proj("boot-norepo"), [], { BCDD_TARBALL_URL: "", BCDD_REPO: "__BCDD_REPO__" });
    eq(a.code, 1); yes(/no está configurado/.test(a.out), a.out);
    const bad = path.join(TMP, "bad.tar.gz"); fs.writeFileSync(bad, "basura");
    const b = boot(proj("boot-bad"), [], { BCDD_TARBALL_URL: pathToFileURL(bad).href });
    eq(b.code, 1); yes(/no es válido/.test(b.out), b.out);
  });
  t("curl | sh: sin Node instala la skill en modo básico y rechaza doctor", () => {
    const bin = path.join(TMP, "bin"); fs.mkdirSync(bin);
    for (const b of ["sh", "tar", "gzip", "curl", "mktemp", "rm", "mkdir", "mv", "cp", "pwd"]) {
      const w = spawnSync("sh", ["-c", `command -v ${b}`], { encoding: "utf8" }).stdout.trim();
      if (w) fs.symlinkSync(w, path.join(bin, b));
    }
    const d = proj("boot-nonode");
    const r = boot(d, [], { PATH: bin });
    eq(r.code, 0, r.out); yes(/instalación básica/.test(r.out), r.out);
    yes(fs.existsSync(path.join(d, ".claude", "skills", "bcdd", "SKILL.md")), "no copió la skill");
    const x = boot(d, ["doctor"], { PATH: bin });
    eq(x.code, 1); yes(/necesita Node/.test(x.out), x.out);
  });
}
t("set-repo: configura el repo en scripts, README y package.json, y se puede repetir", () => {
  const copy = path.join(TMP, "copy");
  fs.cpSync(ROOT, copy, { recursive: true, filter: (s) => !s.includes(`${path.sep}.git`) });
  const sr = (repo) => spawnSync(process.execPath, [path.join(copy, "install.mjs"), "set-repo", repo], { encoding: "utf8" });
  eq(sr("uno/bcdd").status, 0); eq(sr("dos/bcdd").status, 0);
  for (const f of ["scripts/install.sh", "scripts/install.ps1", "README.md", "package.json"]) {
    const s = read(path.join(copy, f));
    yes(s.includes("dos/bcdd") && !s.includes("uno/bcdd") && !s.includes("__BCDD_REPO__"), `${f} quedó mal`);
  }
  eq(sr("sin-barra").status, 1);
});

// ---------- Update ----------
t("update: reinstala solo donde ya estaba y con la regla que tenía", () => {
  const d = proj("upd", { "AGENTS.md": "# A\n" });
  run(["--dir", d, "--target", "agents", "--with-rule"]);
  const man = path.join(d, ".agents", "skills", "bcdd", ".bcdd-manifest.json");
  fs.writeFileSync(man, read(man).replace(`"version": "${VERSION}"`, '"version": "0.1.0"'));
  const r = run(["--dir", d, "update", "--no-pull"]);
  eq(r.code, 0, r.out);
  yes(/actualizada \(0\.1\.0 → /.test(r.out), r.out);
  yes(!fs.existsSync(path.join(d, ".claude")), "instaló en una carpeta donde no estaba");
  eq(count(read(path.join(d, "AGENTS.md")), "<!-- bcdd:start"), 1, "regla");
});
t("update sin instalación previa avisa en vez de instalar", () => {
  const r = run(["--dir", proj("empty"), "update", "--no-pull"]);
  eq(r.code, 1); yes(/no está instalada/.test(r.out), r.out);
});
t("migración desde 0.1 (sin manifiesto): actualiza y guarda copia", () => {
  const d = proj("legacy");
  fs.mkdirSync(path.join(d, ".claude", "skills", "bcdd"), { recursive: true });
  fs.writeFileSync(path.join(d, ".claude", "skills", "bcdd", "SKILL.md"), '---\nname: bcdd\ndescription: x\nmetadata:\n  version: "0.1.0"\n---\n');
  const r = run(["--dir", d]);
  eq(r.code, 0, r.out); yes(/copia de la versión anterior/.test(r.out), r.out);
  yes(fs.existsSync(path.join(d, ".claude", "skills", "bcdd", ".bcdd-manifest.json")), "sin manifiesto");
});

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${pass} pruebas correctas, ${fail} fallidas.`);
process.exit(fail ? 1 : 0);
