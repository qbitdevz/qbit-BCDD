#!/usr/bin/env node
// BCDD cobertura: qué reglas acordadas tienen misión CVDD, desde el punto de vista del contrato. Solo lectura. Sin dependencias. Node 18+.
//   node cobertura.mjs <contrato.md> [--cvdd <carpeta>] [--hashes] [--json]
// Es un informe, no una puerta: sale con 0 (la puerta es el lint de CVDD); con 2 solo por un error de uso,
// una carpeta --cvdd que no existe o un cvdd.yaml cuya fuente.contrato es otro contrato. Sin carpeta cvdd/ no hace nada.
// --hashes imprime el sello de cada regla (y de su ejemplo) y no necesita cvdd/.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { readRules, splitSections, parseFrontmatter, isIndex, readEquivalences, ID_RULE, ID_REQ } from "./lint.mjs";

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); // sin quitar el punto final
export const sello = (texto) => "sha256:" + crypto.createHash("sha256").update(norm(texto), "utf8").digest("hex").slice(0, 12);

const ACTIVE = ["acordada", "vigente", "agreed", "in force"];
const noExample = (c) => !c || /^[—–-]+$/.test(c.trim());
const RN = /^([A-Z]{2,5}-)?RN-\d+$/;
const sealsOf = (r) => ({ regla: sello(r.texto), ...(noExample(r.ejemplo) ? {} : { ejemplo: sello(r.ejemplo) }) });

// ---------- Lectura de YAML: solo las formas que usa CVDD, línea por línea ----------
const indent = (l) => l.match(/^ */)[0].length;
const skip = (l) => /^\s*(#.*)?$/.test(l);
const unq = (s) => {
  const t = s.trim();
  const q = t.match(/^"((?:[^"\\]|\\.)*)"|^'([^']*)'/);
  return q ? (q[1] ?? q[2]).replace(/\\(["\\])/g, "$1") : t.replace(/\s+#.*$/, "").trim();
};
const lines = (text) => text.replace(/^﻿/, "").split(/\r?\n/);
// Líneas del bloque de una clave de primer nivel: { rest: lo que sigue a "clave:", body: líneas con más sangría }.
function block(ls, key) {
  const i = ls.findIndex((l) => new RegExp(`^${key}:`).test(l));
  if (i < 0) return null;
  const body = [];
  for (const l of ls.slice(i + 1)) {
    if (!skip(l) && indent(l) === 0) break;
    body.push(l);
  }
  return { rest: ls[i].slice(key.length + 1).replace(/\s+#.*$/, "").trim(), body: body.filter((l) => !skip(l)) };
}
function rnList(inner) {
  const ids = inner.split(",").map(unq).filter(Boolean);
  if (ids.some((x) => !RN.test(x))) throw new Error(`ID de regla inválido en "${inner.trim()}"`);
  return ids;
}
function readRn(ls) {
  const c = block(ls, "contrato");
  if (!c) throw new Error("falta `contrato:`");
  const inline = c.rest.match(/\brn:\s*\[([^\]]*)\]/);
  if (inline) return rnList(inline[1]);
  for (const [i, l] of c.body.entries()) {
    const m = l.match(/^(\s+)rn:\s*(.*)$/);
    if (!m) continue;
    const rest = m[2].replace(/\s+#.*$/, "").trim();
    if (rest.startsWith("[")) {
      if (!rest.endsWith("]")) throw new Error("`rn:` tiene una lista sin cerrar");
      return rnList(rest.slice(1, -1));
    }
    if (rest) throw new Error("`rn:` tiene que ser una lista");
    const ids = [];
    for (const b of c.body.slice(i + 1)) {
      if (indent(b) <= m[1].length) break;
      const it = b.match(/^\s+-\s*(.+)$/);
      if (!it) throw new Error(`línea inesperada en \`rn:\`: "${b.trim()}"`);
      ids.push(...rnList(it[1]));
    }
    return ids;
  }
  throw new Error("falta `contrato.rn`");
}
function readSello(ls) {
  const s = block(ls, "sello");
  if (!s) return {};
  const out = {};
  if (s.rest && s.rest !== "{}") throw new Error("`sello:` tiene una forma que no se entiende");
  for (let i = 0; i < s.body.length; i++) {
    const m = s.body[i].match(/^(\s+)([A-Za-z0-9-]+):\s*(.*)$/);
    if (!m || !RN.test(m[2])) throw new Error(`línea inesperada en \`sello:\`: "${s.body[i].trim()}"`);
    const rest = m[3].replace(/\s+#.*$/, "").trim();
    const seal = {};
    if (rest) {
      const inner = rest.match(/^\{(.*)\}$/)?.[1];
      if (inner === undefined) throw new Error(`el sello de ${m[2]} tiene que ser { regla: …, ejemplo: … }`);
      const left = inner.replace(/\b(regla|ejemplo)\s*:\s*("[^"]*"|'[^']*'|[^\s,}]+)/g, (_, k, v) => ((seal[k] = unq(v)), ""));
      if (left.replace(/[\s,]/g, "")) throw new Error(`el sello de ${m[2]} tiene claves que no se entienden`);
    } else {
      while (i + 1 < s.body.length && indent(s.body[i + 1]) > m[1].length) {
        const k = s.body[++i].match(/^\s+(regla|ejemplo):\s*(.+)$/);
        if (!k) throw new Error(`línea inesperada en el sello de ${m[2]}: "${s.body[i].trim()}"`);
        seal[k[1]] = unq(k[2]);
      }
    }
    if (!seal.regla) throw new Error(`el sello de ${m[2]} no tiene \`regla\``);
    out[m[2]] = seal;
  }
  return out;
}
function readJourney(text) {
  const ls = lines(text);
  if (!ls.some((l) => /^cvdd:\s*1\s*(#.*)?$/.test(l))) throw new Error("no es un journey (falta `cvdd: 1`)");
  const id = ls.map((l) => l.match(/^id:\s*["']?(J-\d+)["']?\s*(#.*)?$/)?.[1]).find(Boolean);
  if (!id) throw new Error("falta `id: J-NN`");
  const sellos = readSello(ls);
  return { id, rn: [...new Set([...readRn(ls), ...Object.keys(sellos)])], sellos };
}
function readSinMision(text) {
  const b = block(lines(text), "sin_mision");
  const out = {};
  for (const l of b?.body ?? []) {
    const m = l.match(/^\s+([A-Za-z0-9-]+):\s*(.+)$/);
    if (!m || !RN.test(m[1])) throw new Error(`línea inesperada en \`sin_mision:\`: "${l.trim()}"`);
    out[m[1]] = unq(m[2]);
  }
  return out;
}

// CVDD aislada: `fuente: { tipo: propia, ... }` en cvdd.yaml. Sus journeys no se rigen por el contrato BCDD.
export function fuentePropia(cvddDir) {
  const cfg = path.join(cvddDir, "cvdd.yaml");
  if (!fs.existsSync(cfg)) return false;
  const b = block(lines(fs.readFileSync(cfg, "utf8")), "fuente");
  const propia = (t) => /(^|[\s{,])tipo:\s*["']?propia["']?\s*($|[,}])/.test(t);
  return !!b && (propia(b.rest) || b.body.some((l) => propia(l.replace(/\s+#.*$/, ""))));
}
// Contrato que declara `fuente: { tipo: bcdd, contrato: … }` (en línea o en bloque), tal como está escrito; null si no lo declara.
export function fuenteContrato(cvddDir) {
  const cfg = path.join(cvddDir, "cvdd.yaml");
  if (!fs.existsSync(cfg)) return null;
  const b = block(lines(fs.readFileSync(cfg, "utf8")), "fuente");
  if (!b) return null;
  const inline = b.rest.match(/(?:^|[\s{,])contrato:\s*("[^"]*"|'[^']*'|[^\s,}]+)/);
  if (inline) return unq(inline[1]) || null;
  const line = b.body.map((l) => l.match(/^\s+contrato:\s*(.+)$/)).find(Boolean);
  return line ? unq(line[1]) || null : null;
}
const samePath = (a, b) => {
  const real = (p) => (fs.existsSync(p) ? fs.realpathSync(p) : path.resolve(p));
  return real(a) === real(b);
};

function yamlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? yamlFiles(p) : /\.ya?ml$/i.test(e.name) ? [p] : [];
  });
}
// cvdd/ más cercana hacia arriba; se detiene después del primer directorio con .git.
function findCvdd(from) {
  for (let d = path.resolve(from); ; d = path.dirname(d)) {
    const c = path.join(d, "cvdd");
    if (fs.existsSync(c) && fs.statSync(c).isDirectory()) return c;
    if (fs.existsSync(path.join(d, ".git")) || path.dirname(d) === d) return null;
  }
}

// ---------- Reglas del contrato (de un solo archivo, o de los módulos que enlaza un índice) ----------
// Módulos de un índice: enlaces `](ruta.md)` relativos a su carpeta, sin esquema, sin "/" inicial y sin "..", sin repetir y en orden.
function linkedModules(text) {
  const out = [];
  for (const m of text.replace(/```[\s\S]*?```/g, "").matchAll(/\]\(([^)\s#]+\.md)(?:#[^)]*)?\)/g)) {
    const ruta = m[1].replace(/^\.\//, "");
    if (/^[a-z][a-z0-9+.-]*:/i.test(ruta) || ruta.startsWith("/") || ruta.split("/").includes("..")) continue;
    if (!out.includes(ruta)) out.push(ruta);
  }
  return out;
}
// { rules, modulos: leídos | null (si no es un índice), noLeidos }. Un .md enlazado sin `bcdd: 1` se ignora; si no se puede leer, va a noLeidos.
function rulesOf(contractText, dir = ".") {
  if (!isIndex(contractText)) return { rules: readRules(splitSections(contractText)["3"]), modulos: null, noLeidos: [] };
  const rules = [], modulos = [], noLeidos = [];
  for (const ruta of linkedModules(contractText)) {
    let text;
    try { text = fs.readFileSync(path.join(dir, ruta), "utf8"); } catch { noLeidos.push({ archivo: ruta, motivo: "no se pudo leer el módulo" }); continue; }
    if (parseFrontmatter(text)?.bcdd !== "1") continue;
    modulos.push(ruta);
    rules.push(...readRules(splitSections(text)["3"]));
  }
  return { rules, modulos, noLeidos };
}
// ID anterior → ID nuevo, de la tabla de equivalencias del contrato (la primera fila gana; las filas inválidas las marca el lint).
function equivalences(contractText) {
  const map = new Map();
  const eq = readEquivalences(contractText);
  for (const { from, to } of eq?.ok ? eq.rows : [])
    if (from !== to && !map.has(from) && (ID_RULE.test(from) ? ID_RULE.test(to) : ID_REQ.test(from) && ID_REQ.test(to))) map.set(from, to);
  return map;
}

// ---------- Cobertura ----------
// `dir` es la carpeta del contrato: de ahí se resuelven los módulos de un índice.
export function cobertura(contractText, cvddDir, { dir } = {}) {
  const { rules, modulos, noLeidos: modulosNoLeidos } = rulesOf(contractText, dir);
  const byId = new Map(rules.map((r) => [r.id, r]));
  const equiv = equivalences(contractText);
  const active = rules.filter((r) => ACTIVE.includes(norm(r.est)));
  const unreadable = [...modulosNoLeidos];
  const rel = (f) => path.relative(cvddDir, f).split(path.sep).join("/");
  const journeys = [];
  for (const f of yamlFiles(path.join(cvddDir, "journeys"))) {
    try { journeys.push(readJourney(fs.readFileSync(f, "utf8"))); } catch (e) { unreadable.push({ archivo: rel(f), motivo: e.message }); }
  }
  let sinMision = {};
  const cfg = path.join(cvddDir, "cvdd.yaml");
  if (fs.existsSync(cfg)) {
    try { sinMision = readSinMision(fs.readFileSync(cfg, "utf8")); } catch (e) { unreadable.push({ archivo: "cvdd.yaml", motivo: e.message }); }
  }
  // Un ID anterior cuyo nuevo existe se resuelve al nuevo.
  const resolve = (id) => (!byId.has(id) && byId.has(equiv.get(id)) ? equiv.get(id) : id);
  for (const [id, motivo] of Object.entries(sinMision)) if (resolve(id) !== id && !(resolve(id) in sinMision)) sinMision[resolve(id)] = motivo;

  const covered = new Map(), cited = new Set(), vencidos = [], noCorresponden = [], idAnterior = [];
  for (const j of [...journeys].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    for (const id of j.rn) {
      const ahora = resolve(id), r = byId.get(ahora);
      if (ahora !== id) idAnterior.push({ journey: j.id, cita: id, ahora });
      if (!r || !ACTIVE.includes(norm(r.est))) { noCorresponden.push({ journey: j.id, rn: id, estado: r ? r.est : "no existe en el contrato" }); continue; }
      cited.add(ahora);
      const now = sealsOf(r), had = j.sellos[id];
      const cambio = !had ? ["sello"] : [...(had.regla !== now.regla ? ["regla"] : []), ...(had.ejemplo && had.ejemplo !== now.ejemplo ? ["ejemplo"] : [])];
      if (cambio.length) vencidos.push({ journey: j.id, rn: ahora, cambio });
      else covered.set(ahora, [...new Set([...(covered.get(ahora) ?? []), j.id])]);
    }
  }
  const rep = {
    conJourney: active.filter((r) => covered.has(r.id)).map((r) => ({ rn: r.id, journeys: covered.get(r.id) })),
    vencidos,
    sinJourney: active.filter((r) => !cited.has(r.id) && !(r.id in sinMision)).map((r) => r.id),
    sinMision: active.filter((r) => r.id in sinMision).map((r) => ({ rn: r.id, motivo: sinMision[r.id] })),
    noCorresponden,
    idAnterior,
    noLeidos: unreadable,
    ...(modulos ? { modulos } : {}),
  };
  const n = (k) => rep[k].length;
  return { ...rep, resumen: { activas: active.length, conJourney: n("conJourney"), vencidos: n("vencidos"), sinJourney: n("sinJourney"), sinMision: n("sinMision"), noCorresponden: n("noCorresponden"), noLeidos: n("noLeidos"), idAnterior: n("idAnterior") } };
}

export function hashes(contractText, { dir } = {}) {
  return rulesOf(contractText, dir).rules.map((r) => ({ id: r.id, estado: r.est, ...sealsOf(r) }));
}

function printReport(file, cvddDir, r) {
  const s = r.resumen;
  console.log(`BCDD cobertura → ${file} · ${cvddDir}`);
  if (r.modulos) console.log(`  módulos: ${r.modulos.join(", ")}`);
  console.log(`  ${s.activas} reglas acordadas o vigentes · ${s.conJourney} con journey · ${s.vencidos} vencidos · ${s.sinJourney} sin journey · ${s.sinMision} sin misión · ${s.noCorresponden} citas que no corresponden · ${s.noLeidos} archivos ilegibles · ${s.idAnterior} citan un ID anterior`);
  const sec = (titulo, items) => { console.log(`\n${titulo}`); if (items.length) items.forEach((i) => console.log(`  ${i}`)); else console.log("  Nada para señalar"); };
  sec("Con journey", r.conJourney.map((c) => `${c.rn} → ${c.journeys.join(", ")}`));
  sec("Vencidos (hay que revisar el journey y repetir la misión)", r.vencidos.map((v) => `${v.journey} · ${v.rn}: ${v.cambio.map((c) => (c === "sello" ? "el journey no trae sello de esta regla" : `cambió ${c === "regla" ? "la regla" : "el ejemplo"}`)).join(" y ")}`));
  sec("Sin journey", r.sinJourney);
  sec("Sin misión (con motivo)", r.sinMision.map((m) => `${m.rn}: ${m.motivo}`));
  sec("Citan reglas que no corresponden", r.noCorresponden.map((c) => `${c.journey} cita ${c.rn} (${c.estado})`));
  sec("Citan un ID anterior (actualizá el journey al ID nuevo)", r.idAnterior.map((a) => `${a.journey} cita ${a.cita}, que ahora es ${a.ahora}`));
  sec("No se pudieron leer", r.noLeidos.map((u) => `${u.archivo}: ${u.motivo}`));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const argv = process.argv.slice(2);
  const ci = argv.indexOf("--cvdd");
  const dirArg = ci >= 0 ? argv[ci + 1] : undefined;
  const file = argv.find((a, i) => !a.startsWith("--") && !(ci >= 0 && i === ci + 1));
  const json = argv.includes("--json");
  if (!file || (ci >= 0 && (!dirArg || dirArg.startsWith("--")))) { console.error("Uso: node cobertura.mjs <contrato.md> [--cvdd <carpeta>] [--hashes] [--json]"); process.exit(2); }
  if (!fs.existsSync(file)) { console.error(`No existe ${file}`); process.exit(2); }
  const text = fs.readFileSync(file, "utf8");
  if (argv.includes("--hashes")) {
    const hs = hashes(text, { dir: path.dirname(path.resolve(file)) });
    if (json) console.log(JSON.stringify(hs, null, 2));
    else hs.forEach((h) => console.log(`${h.id} regla ${h.regla}${h.ejemplo ? ` ejemplo ${h.ejemplo}` : ""}`));
    process.exit(0);
  }
  if (dirArg && !(fs.existsSync(dirArg) && fs.statSync(dirArg).isDirectory())) { console.error(`No existe la carpeta ${dirArg}.`); process.exit(2); }
  const dir = dirArg ?? findCvdd(path.dirname(file));
  if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    console.log(json ? JSON.stringify({ cvdd: null }) : "No hay carpeta cvdd/: nada para revisar.");
    process.exit(0);
  }
  if (fuentePropia(dir)) {
    console.log(json ? JSON.stringify({ cvdd: dir, fuente: "propia" }) : "cvdd/ usa su propia fuente de reglas: este contrato no rige sus journeys. La cobertura la da cvdd lint.");
    process.exit(0);
  }
  // La ruta de fuente.contrato es relativa a la raíz del proyecto, la carpeta que contiene cvdd/.
  const declarado = fuenteContrato(dir);
  if (declarado && !samePath(path.resolve(path.dirname(path.resolve(dir)), declarado), file)) {
    console.error(`${path.join(dir, "cvdd.yaml")} rige otro contrato (fuente.contrato: ${declarado}), no ${file}. Pasale ese contrato o corregí fuente.contrato.`);
    process.exit(2);
  }
  const rep = cobertura(text, dir, { dir: path.dirname(path.resolve(file)) });
  if (json) console.log(JSON.stringify({ contrato: file, cvdd: dir, ...rep }, null, 2));
  else printReport(file, dir, rep);
  process.exit(0);
}
