// Fungsi bersama untuk membaca ownership.json dan menentukan pemilik sebuah path.
import { readFileSync } from "node:fs";

export function loadOwnership(file = "ownership.json") {
  return JSON.parse(readFileSync(file, "utf8"));
}

const MIGRATION_RE = /^supabase\/migrations\/(\d{14})_([a-z0-9]+)_([a-z0-9_-]+)\.sql$/;

export function migrationPrefixOwners(o) {
  const map = {};
  for (const s of o.simulators) map[s.awalanTabel.replace(/_$/, "")] = s.pemilik;
  for (const [awalan, pemilik] of Object.entries(o.migrasi.awalanBersama)) {
    map[awalan.replace(/_$/, "")] = pemilik;
  }
  return map;
}

export function parseMigration(path) {
  const m = MIGRATION_RE.exec(path);
  return m ? { waktu: m[1], awalan: m[2], keterangan: m[3] } : null;
}

export function isMigrationPath(o, path) {
  return path.startsWith(o.migrasi.folder) && path.endsWith(".sql");
}

// Pemilik sebuah path: aturan dengan path terpanjang yang cocok.
export function ownerOf(o, path) {
  if (isMigrationPath(o, path)) {
    const mig = parseMigration(path);
    if (!mig) return null; // nama tidak sesuai pola
    return migrationPrefixOwners(o)[mig.awalan] ?? null;
  }
  let best = null;
  for (const r of o.rules) {
    const cocok = r.path.endsWith("/") ? path.startsWith(r.path) : path === r.path;
    if (cocok && (!best || r.path.length > best.path.length)) best = r;
  }
  return best ? best.owner : o.pemilikBawaan;
}

export function personByLogin(o, login) {
  const l = String(login).toLowerCase();
  return Object.keys(o.people).find((k) => o.people[k].github.toLowerCase() === l) ?? null;
}

export function foldersOwnedBy(o, person) {
  return o.simulators.filter((s) => s.pemilik === person).map((s) => s.folder);
}

export function isPlaceholder(login) {
  return /^GANTI_/.test(login);
}

// Akun bot atau otomatisasi: boleh membuka pull request tanpa memiliki folder.
export function isAutomationAccount(o, login) {
  const l = String(login).toLowerCase().replace(/\[bot\]$/, "");
  return (o.akunOtomatisasi ?? []).some((a) => String(a).toLowerCase().replace(/\[bot\]$/, "") === l);
}
