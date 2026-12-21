// Membuat .github/CODEOWNERS dari ownership.json.
//   node scripts/generate-codeowners.mjs          tulis ulang CODEOWNERS
//   node scripts/generate-codeowners.mjs --check  gagal jika CODEOWNERS tidak sesuai ownership.json
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { loadOwnership, migrationPrefixOwners, isPlaceholder } from "./lib-ownership.mjs";

const TARGET = ".github/CODEOWNERS";
const o = loadOwnership();
const at = (k) => "@" + o.people[k].github;
const admin = o.admin;
const owners = (k) => (k === admin ? at(admin) : `${at(k)} ${at(admin)}`);

const lines = [
  "# Dibuat otomatis dari ownership.json dengan `node scripts/generate-codeowners.mjs`.",
  "# Jangan diubah langsung. Ubah ownership.json, lalu jalankan skripnya.",
  "# Baris yang lebih bawah menang. Rama ikut tercantum di setiap baris sebagai peninjau akhir.",
  "",
  `* ${at(o.pemilikBawaan)}`,
];

const rules = [...o.rules].sort((a, b) => a.path.length - b.path.length || a.path.localeCompare(b.path));
for (const r of rules) lines.push(`/${r.path} ${owners(r.owner)}`);

lines.push("", "# File migrasi, berdasarkan awalan tabel");
lines.push(`/${o.migrasi.folder} ${at(admin)}`);
for (const [awalan, pemilik] of Object.entries(migrationPrefixOwners(o))) {
  lines.push(`/${o.migrasi.folder}*_${awalan}_*.sql ${owners(pemilik)}`);
}
const text = lines.join("\n") + "\n";

const placeholders = Object.entries(o.people).filter(([, p]) => isPlaceholder(p.github));

if (process.argv.includes("--check")) {
  const current = existsSync(TARGET) ? readFileSync(TARGET, "utf8") : "";
  if (current !== text) {
    console.log("::error::.github/CODEOWNERS tidak sesuai ownership.json. Jalankan `node scripts/generate-codeowners.mjs` lalu commit hasilnya.");
    process.exit(1);
  }
  for (const [k] of placeholders) {
    console.log(`::warning::Username GitHub ${k} di ownership.json belum diisi.`);
  }
  console.log("CODEOWNERS sesuai ownership.json.");
} else {
  writeFileSync(TARGET, text);
  console.log(`${TARGET} ditulis (${lines.length} baris).`);
  if (placeholders.length) {
    console.log("Peringatan: username GitHub berikut belum diisi di ownership.json: " + placeholders.map(([k]) => k).join(", "));
  }
}
