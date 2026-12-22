#!/usr/bin/env node
// BCDD lint: valida un contrato de negocio. Sin dependencias. Node 18+.
//   node lint.mjs <contrato.md> [--json] [--hoy AAAA-MM-DD]
// Sale con 1 si hay errores. Las advertencias y las notas ("i ") no cortan.
// --hoy fija la fecha de referencia del aviso de "Vigente" sin confirmar (por defecto, hoy en UTC).
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const RULE_STATES = ["a confirmar", "vigente", "acordada", "descartada", "to confirm", "in force", "agreed", "discarded"];
const REQ_STATES = ["a confirmar", "vigente", "acordado", "entregado", "descartado", "to confirm", "in force", "agreed", "delivered", "discarded"];
// Vigente: ya funciona así y una persona del equipo lo declaró; sin registro de reunión.
const IN_FORCE = ["vigente", "in force"];
const undeclared = (est, fuente) => IN_FORCE.includes(norm(est)) && /^(codigo|code)\b/.test(norm(fuente)) && !/\b(equipo|team)\b/.test(norm(fuente));
const UNDECLARED = '"Vigente" necesita quién lo declaró en la fuente (equipo · nombre · fecha), no solo `código`.';
const CHANGES = ["nuevo", "modificado", "sin cambios", "eliminado", "new", "modified", "unchanged", "removed"];
const DEAD = ["descartado", "descartada", "discarded"];
const JARGON =
  /\b(api|apis|endpoint|endpoints|sql|backend|frontend|framework|json|deploy|query|queries|webhook|microservicio|microservicios|cache|commit|repo|repositorio|middleware|crud|orm|docker|token jwt|jwt)\b/gi;

export function parseFrontmatter(text) {
  const m = text.match(/^﻿?---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i < 1 || /^\s/.test(line)) continue;
    fm[line.slice(0, i).trim()] = line
      .slice(i + 1)
      .replace(/\s+#.*$/, "")
      .trim()
      .replace(/^["']|["']$/g, "");
  }
  return fm;
}

export function splitSections(text) {
  const body = text.replace(/^﻿?---\r?\n[\s\S]*?\r?\n---/, "");
  const out = {};
  const re = /^## (\d+)\.[^\n]*$/gm;
  const hits = [...body.matchAll(re)];
  hits.forEach((h, i) => {
    out[h[1]] = body.slice(h.index + h[0].length, i + 1 < hits.length ? hits[i + 1].index : body.length);
  });
  return out;
}

export function parseTableHead(section) {
  const rows = [];
  for (const line of (section ?? "").split(/\r?\n/)) {
    if (!/^\s*\|/.test(line)) continue;
    const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
    rows.push(cells);
  }
  return { head: rows[0] ?? [], rows: rows.slice(1) };
}
export const parseTable = (section) => parseTableHead(section).rows; // sin encabezado

// Las columnas se leen por nombre de encabezado; si falta alguna obligatoria, por posición según la cantidad.
const COLS = {
  rules: { id: ["id"], texto: ["regla", "rule"], ejemplo: ["ejemplo", "example"], est: ["estado", "status", "state"], fuente: ["fuente", "source"] },
  reqs: { id: ["id"], texto: ["requisito", "requirement"], est: ["estado", "status", "state"], cambio: ["cambio", "change"], listo: ["listo cuando", "done when", "ready when"], reglas: ["reglas", "rules"], fuente: ["fuente", "source"] },
};
const REQUIRED = { rules: ["id", "texto", "est", "fuente"], reqs: ["id", "texto", "est", "cambio", "listo", "reglas", "fuente"] };
const LAYOUT = {
  rules: { 4: ["id", "texto", "est", "fuente"], 5: ["id", "texto", "ejemplo", "est", "fuente"] },
  reqs: { 7: ["id", "texto", "est", "cambio", "listo", "reglas", "fuente"] },
};
function readTable(section, kind) {
  const { head, rows } = parseTableHead(section);
  const names = head.map((h) => norm(h).replace(/\s+/g, " "));
  let idx = Object.fromEntries(Object.entries(COLS[kind]).map(([k, al]) => [k, names.findIndex((n) => al.includes(n))]));
  if (REQUIRED[kind].some((k) => idx[k] < 0)) {
    const lay = LAYOUT[kind][head.length] ?? Object.values(LAYOUT[kind])[0];
    idx = Object.fromEntries(Object.keys(COLS[kind]).map((k) => [k, lay.indexOf(k)]));
  }
  return rows.map((cells) => ({ ...Object.fromEntries(Object.entries(idx).map(([k, i]) => [k, i >= 0 ? cells[i] : undefined])), cells, ncols: head.length }));
}
export const readRules = (section) => readTable(section, "rules"); // {id, texto, ejemplo?, est, fuente}
export const readReqs = (section) => readTable(section, "reqs"); // {id, texto, est, cambio, listo, reglas, fuente}

const stripCode = (s) => (s ?? "").replace(/```[\s\S]*?```/g, "").replace(/<!--[\s\S]*?-->/g, "");

// Contrato índice de un proyecto dividido: sin secciones 3 y 4 y con enlaces a .md.
export const isIndex = (text) => { const sec = splitSections(text); return !sec["3"] && !sec["4"] && /\]\([^)]+\.md\)/.test(text); };

// Tabla de equivalencias de ID (proyectos divididos): primera tabla bajo `## Equivalencias de ID` / `## ID equivalences`.
// Devuelve null si el contrato no tiene la sección; si la tiene, { head, rows } con las celdas sin comillas invertidas.
const EQ_TITLES = ["equivalencias de id", "id equivalences"];
export function readEquivalences(text) {
  const ls = stripCode(text.replace(/^﻿?---\r?\n[\s\S]*?\r?\n---/, "")).split(/\r?\n/);
  const level = (l) => l.match(/^(#{1,6})\s+\S/)?.[1].length ?? 0;
  const at = ls.findIndex((l) => level(l) && EQ_TITLES.includes(norm(l.replace(/^#+\s+/, "").replace(/^\d+\.\s*/, ""))));
  if (at < 0) return null;
  let end = ls.length;
  for (let i = at + 1; i < ls.length; i++) if (level(ls[i]) && level(ls[i]) <= level(ls[at])) { end = i; break; }
  const body = ls.slice(at + 1, end);
  const first = body.findIndex((l) => /^\s*\|/.test(l));
  let last = first;
  while (first >= 0 && last < body.length && /^\s*\|/.test(body[last])) last++;
  const table = first < 0 ? [] : body.slice(first, last);
  const { head, rows } = parseTableHead(table.join("\n"));
  const names = head.map((h) => norm(h).replace(/\s+/g, " "));
  const col = (al) => names.findIndex((n) => al.includes(n));
  const from = col(["id anterior", "previous id"]), to = col(["id nuevo", "new id"]);
  const clean = (c) => (c ?? "").replace(/`/g, "").trim();
  return { ok: from >= 0 && to >= 0 && from !== to, rows: from >= 0 && to >= 0 ? rows.map((r) => ({ from: clean(r[from]), to: clean(r[to]) })) : [] };
}
export const ID_RULE = /^([A-Z]{2,5}-)?RN-\d+$/, ID_REQ = /^([A-Z]{2,5}-)?REQ-\d+$/;
const empty = (c) => !c || /^[—–-]+$/.test(c.trim());
const DELIVERED = ["entregado", "delivered"];
const BUILDABLE = ["acordado", "agreed", "vigente", "in force"]; // lo que se construye aunque dependa de algo pendiente
const DAY = 86400000;
const isoDay = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) ? Date.parse(`${s}T00:00:00Z`) : null);

export function lintContract(text, { hoy } = {}) {
  const errors = [];
  const warnings = [];
  const notes = [];
  const E = (m) => errors.push(m);
  const W = (m) => warnings.push(m);
  const N = (m) => notes.push(m);
  const today = isoDay(hoy) ?? isoDay(new Date().toISOString().slice(0, 10));
  // "Vigente" que nadie del cliente confirmó: avisa a los 30 días; el silencio nunca cuenta como aprobación.
  const stale = (id, est, fuente) => {
    const f = norm(fuente);
    if (!IN_FORCE.includes(norm(est)) || !/\b(equipo|team)\b/.test(f)) return;
    const date = f.slice(f.search(/\b(equipo|team)\b/)).match(/\d{4}-\d{2}-\d{2}/)?.[0];
    if (!date || isoDay(date) === null) return W(`${id}: "Vigente" sin fecha de declaración (equipo · nombre · AAAA-MM-DD).`);
    const days = Math.floor((today - isoDay(date)) / DAY);
    if (days > 30) W(`${id}: "Vigente" desde ${date} (${days} días) sin confirmación del cliente: compartilo para que lo confirme; el silencio no cuenta como aprobación.`);
  };

  const fm = parseFrontmatter(text);
  if (!fm) return { errors: ["No tiene frontmatter (bloque --- al inicio)."], warnings, notes, summary: {} };
  if (fm.bcdd !== "1") E('Frontmatter: falta `bcdd: 1`.');
  for (const k of ["proyecto", "version", "estado", "actualizado"]) if (!fm[k]) E(`Frontmatter: falta \`${k}\`.`);
  if (fm.version && !/^\d+$/.test(fm.version)) E("Frontmatter: `version` tiene que ser un número entero.");
  const estado = norm(fm.estado);
  if (fm.estado && !["borrador", "aprobado", "draft", "approved"].includes(estado)) E("Frontmatter: `estado` tiene que ser `borrador` o `aprobado`.");
  if (fm.actualizado && !/^\d{4}-\d{2}-\d{2}$/.test(fm.actualizado)) E("Frontmatter: `actualizado` tiene que tener formato AAAA-MM-DD.");
  if (["aprobado", "approved"].includes(estado) && !fm.aprobado_equipo) E("Estado `aprobado` sin `aprobado_equipo` (quién y cuándo).");
  for (const k of ["aprobado_equipo", "aprobado_cliente"]) {
    if (!fm[k]) continue;
    const v = fm[k].match(/\bv(\d+)\b/i)?.[1];
    if (v === undefined) W(`\`${k}\` no dice qué versión aprobó (agregá · v${fm.version}).`);
    else if (["aprobado", "approved"].includes(estado) && v !== fm.version) W(`\`${k}\` aprobó la v${v}, pero el contrato está en la v${fm.version}.`);
    else if (["borrador", "draft"].includes(estado) && v === fm.version) W(`\`${k}\` ya aprobó la v${v}, pero el contrato sigue en \`borrador\`: pasá el estado a \`aprobado\` o vaciá la aprobación.`);
  }

  const sec = splitSections(text);
  const index = isIndex(text); // contrato índice de módulos
  for (const n of index ? ["1"] : ["1", "2", "3", "4", "5", "6", "7"]) if (!sec[n]) E(`Falta la sección ${n} (encabezado "## ${n}. …").`);

  if (sec["1"]) {
    const words = stripCode(sec["1"]).split(/\s+/).filter(Boolean).length;
    if (words > 320) W(`La sección 1 tiene ${words} palabras; tiene que leerse en dos minutos (hasta unas 300).`);
    if (!/fuera de alcance|out of scope/i.test(sec["1"])) W('La sección 1 no tiene "Fuera de alcance".');
  }
  if (sec["2"] && !/```mermaid/.test(sec["2"])) E("La sección 2 no tiene un diagrama Mermaid.");

  const rules = readRules(sec["3"]);
  const reqs = readReqs(sec["4"]);
  const ruleIds = new Set();
  const usedRules = new Set();

  if (sec["3"] && rules.length === 0) E("La sección 3 no tiene ninguna regla de negocio.");
  for (const r of rules) {
    const { id, texto, ejemplo, est, fuente } = r;
    if (!/^([A-Z]{2,5}-)?RN-\d+$/.test(id ?? "")) { E(`Regla con ID inválido: "${id}".`); continue; }
    if (ruleIds.has(id)) E(`ID de regla repetido: ${id}.`);
    ruleIds.add(id);
    if (r.cells.length !== r.ncols) { E(`${id}: la fila tiene ${r.cells.length} columnas y el encabezado ${r.ncols}.`); continue; }
    if (empty(texto)) E(`${id}: la regla está vacía.`);
    if (!RULE_STATES.includes(norm(est))) E(`${id}: estado "${est}" inválido (A confirmar · Vigente · Acordada · Descartada).`);
    if (empty(fuente)) E(`${id}: falta la fuente.`);
    if (undeclared(est, fuente)) W(`${id}: ${UNDECLARED}`);
    stale(id, est, fuente);
    if (!empty(ejemplo) && !/→|->/.test(ejemplo)) W(`${id}: el ejemplo tiene que tener la forma "situación → resultado".`);
    if (/a definir|to be defined|tbd/i.test(texto ?? "") && !["a confirmar", "to confirm"].includes(norm(est))) W(`${id}: tiene un valor "a definir" pero no está "A confirmar".`);
  }
  if (rules.length > 12) W(`Hay ${rules.length} reglas; por encima de 12 conviene agrupar o dividir por módulo.`);

  const reqIds = new Set();
  let active = 0;
  if (sec["4"] && reqs.length === 0) E("La sección 4 no tiene ningún requisito.");
  for (const r of reqs) {
    const { id, texto, est, cambio, listo, reglas, fuente } = r;
    if (!/^([A-Z]{2,5}-)?REQ-\d+$/.test(id ?? "")) { E(`Requisito con ID inválido: "${id}".`); continue; }
    if (reqIds.has(id)) E(`ID de requisito repetido: ${id}.`);
    reqIds.add(id);
    if (r.cells.length !== r.ncols) { E(`${id}: la fila tiene ${r.cells.length} columnas y el encabezado ${r.ncols}.`); continue; }
    if (empty(texto)) E(`${id}: el requisito está vacío.`);
    const e = norm(est);
    if (!REQ_STATES.includes(e)) E(`${id}: estado "${est}" inválido (A confirmar · Vigente · Acordado · Entregado · Descartado).`);
    if (!CHANGES.includes(norm(cambio))) E(`${id}: cambio "${cambio}" inválido (Nuevo · Modificado · Sin cambios · Eliminado).`);
    const dead = DEAD.includes(e);
    if (!dead) active++;
    if (!dead && !IN_FORCE.includes(e) && empty(listo)) E(`${id}: falta "Listo cuando".`);
    if (!dead && /funciona bien|validado en demo|works (fine|well)|ok en demo/i.test(listo ?? "")) W(`${id}: "Listo cuando" no es comprobable ("${listo}").`);
    if (empty(fuente)) E(`${id}: falta la fuente.`);
    if (undeclared(est, fuente)) W(`${id}: ${UNDECLARED}`);
    stale(id, est, fuente);
    if (DELIVERED.includes(e) && !/\b(entregado|delivered)\s*:/i.test(fuente ?? "")) W(`${id}: "Entregado" sin evidencia: sumá a la fuente "entregado: nombre · fecha · medio".`);
    for (const ref of (reglas ?? "").match(/([A-Z]{2,5}-)?RN-\d+/g) ?? []) {
      usedRules.add(ref);
      if (!ruleIds.has(ref)) E(`${id}: referencia a ${ref}, que no existe en la sección 3.`);
    }
  }
  for (const r of rules) {
    if (["acordada", "agreed"].includes(norm(r.est)) && !usedRules.has(r.id)) W(`${r.id}: regla Acordada que ningún requisito aplica.`);
  }
  // Dependencias pendientes: se construye sin esa parte (nota, no advertencia).
  const pending = new Set(rules.filter((r) => ["a confirmar", "to confirm"].includes(norm(r.est))).map((r) => r.id));
  const buildable = new Set(reqs.filter((r) => BUILDABLE.includes(norm(r.est))).map((r) => r.id));
  for (const r of reqs) {
    if (!buildable.has(r.id)) continue;
    for (const ref of new Set((r.reglas ?? "").match(/([A-Z]{2,5}-)?RN-\d+/g) ?? []))
      if (pending.has(ref)) N(`${r.id} aplica ${ref}, que está "A confirmar": se construye sin esa regla hasta que se confirme.`);
  }
  for (const line of stripCode(sec["1"]).split(/\r?\n/)) {
    const p = line.match(/\*\*(P-\d+):?\*\*/)?.[1];
    const frena = line.match(/\b(?:frena|blocks)\s*:(.*)$/i)?.[1];
    if (!p || !frena) continue;
    for (const ref of new Set(frena.match(/([A-Z]{2,5}-)?REQ-\d+/g) ?? []))
      if (buildable.has(ref)) N(`${p} frena ${ref}: se construye sin la parte que depende de esa respuesta.`);
  }
  if (active > 20) W(`Hay ${active} requisitos activos; por encima de 20 conviene dividir por módulo.`);

  const versions = (sec["5"] ?? "").match(/^### v\d+/gm) ?? [];
  if (sec["5"] && fm.version && !new RegExp(`^### v${fm.version}\\b`, "m").test(sec["5"])) E(`La sección 5 no tiene la entrada de la versión ${fm.version}.`);
  if (versions.length > 5) W(`Cambios tiene ${versions.length} versiones; por encima de 5 mové las más viejas a historial.md.`);

  const questions = (stripCode(sec["1"]).match(/\*\*P-\d+:?\*\*/g) ?? []).length;
  const prose = [sec["1"], sec["2"], sec["3"]].map(stripCode).join("\n").replace(/\|[^|\n]*$/gm, "");
  const jargon = [...new Set((prose.match(JARGON) ?? []).map((w) => w.toLowerCase()))];
  if (jargon.length) W(`Posible jerga técnica en las secciones 1 a 3: ${jargon.join(", ")}.`);
  const placeholders = stripCode(text).match(/\[[A-ZÁÉÍÓÚ¿][^\]\n]{2,70}\](?!\()/g) ?? [];
  if (placeholders.length) W(`Quedan ${placeholders.length} textos de plantilla sin completar (por ejemplo ${placeholders[0]}).`);
  if (/[a-z]{3,}[?]{2,}|Ã[¡©­³º±]/.test(text)) W("Hay caracteres rotos: revisá la codificación (tiene que ser UTF-8).");

  const eqs = readEquivalences(text);
  if (eqs) {
    const PFX = "Equivalencias de ID: ";
    if (!eqs.ok) E(`${PFX}la tabla tiene que tener las columnas "ID anterior" e "ID nuevo".`);
    const seen = new Set(), dup = new Set();
    for (const { from, to } of eqs.rows) {
      const bad = [from, to].filter((c) => !ID_RULE.test(c) && !ID_REQ.test(c));
      for (const c of bad) E(`${PFX}"${c}" no es un ID de regla o de requisito.`);
      if (bad.length) continue;
      if (ID_RULE.test(from) !== ID_RULE.test(to)) E(`${PFX}${from} → ${to} pasa de regla a requisito o al revés.`);
      else if (from === to) E(`${PFX}${from} → ${to} no cambia el ID.`);
      if (seen.has(from) && !dup.has(from)) { dup.add(from); E(`${PFX}${from} aparece más de una vez.`); }
      seen.add(from);
    }
  }

  return {
    errors,
    warnings,
    notes,
    summary: { proyecto: fm.proyecto, version: fm.version, estado: fm.estado, reglas: rules.length, requisitos: reqs.length, activos: active, preguntas: questions },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const hi = process.argv.indexOf("--hoy");
  const hoy = hi >= 0 ? process.argv[hi + 1] : undefined;
  const file = process.argv.slice(2).find((a, i) => !a.startsWith("--") && (hi < 0 || i + 2 !== hi + 1));
  const json = process.argv.includes("--json");
  if (!file) { console.error("Uso: node lint.mjs <contrato.md> [--json] [--hoy AAAA-MM-DD]"); process.exit(2); }
  if (hi >= 0 && isoDay(hoy) === null) { console.error("--hoy tiene que tener formato AAAA-MM-DD."); process.exit(2); }
  if (!fs.existsSync(file)) { console.error(`No existe ${file}`); process.exit(2); }
  const res = lintContract(fs.readFileSync(file, "utf8"), { hoy });
  if (json) console.log(JSON.stringify(res, null, 2));
  else {
    const s = res.summary;
    console.log(`BCDD lint → ${file}`);
    if (s.proyecto) console.log(`  ${s.proyecto} · v${s.version} · ${s.estado} · ${s.reglas} reglas · ${s.requisitos} requisitos (${s.activos} activos) · ${s.preguntas} preguntas abiertas\n`);
    res.errors.forEach((e) => console.log(`✖ ${e}`));
    res.warnings.forEach((w) => console.log(`! ${w}`));
    res.notes.forEach((n) => console.log(`i ${n}`));
    if (!res.errors.length && !res.warnings.length) console.log("✔ Sin observaciones.");
    else console.log(`\n${res.errors.length} errores, ${res.warnings.length} advertencias.`);
  }
  process.exit(res.errors.length ? 1 : 0);
}
