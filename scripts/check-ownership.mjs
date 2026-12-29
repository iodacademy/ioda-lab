// Pemeriksaan CI: menolak pull request yang mengubah file di luar folder milik pembuatnya.
//
// Di GitHub Actions, data diambil dari variabel lingkungan:
//   GITHUB_TOKEN, REPO, PR_NUMBER, PR_AUTHOR, PR_BRANCH
// Uji lokal tanpa GitHub:
//   node scripts/check-ownership.mjs --lokal <username-github> <branch> <files.json> [--label-dari <username>]
//   files.json berisi [{ "filename": "...", "status": "added|modified|removed|renamed", "previous_filename": "..." }]
import { readFileSync } from "node:fs";
import {
  loadOwnership, ownerOf, personByLogin, foldersOwnedBy, isMigrationPath, parseMigration, isPlaceholder,
  isAutomationAccount,
} from "./lib-ownership.mjs";

const o = loadOwnership();
const args = process.argv.slice(2);
const lokal = args[0] === "--lokal";

async function gh(path) {
  const res = await fetch(`https://api.github.com/repos/${process.env.REPO}${path}`, {
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) throw new Error(`GitHub API ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

async function ghAll(path) {
  const out = [];
  for (let page = 1; ; page++) {
    const sep = path.includes("?") ? "&" : "?";
    const batch = await gh(`${path}${sep}per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) return out;
  }
}

async function ambilData() {
  if (lokal) {
    const [, author, branch, filesPath] = args;
    const i = args.indexOf("--label-dari");
    return {
      author, branch,
      files: JSON.parse(readFileSync(filesPath, "utf8")),
      labelDari: i > -1 ? args[i + 1] : null,
    };
  }
  const n = process.env.PR_NUMBER;
  const files = await ghAll(`/pulls/${n}/files`);
  const labels = (await gh(`/issues/${n}/labels`)).map((l) => l.name);
  let labelDari = null;
  if (labels.includes(o.labelIzin)) {
    const events = await ghAll(`/issues/${n}/events`);
    const terakhir = events.filter((e) => e.event === "labeled" && e.label?.name === o.labelIzin).pop();
    labelDari = terakhir?.actor?.login ?? null;
  }
  return { author: process.env.PR_AUTHOR, branch: process.env.PR_BRANCH, files, labelDari };
}

// Mengembalikan pesan pelanggaran aturan file migrasi, atau null jika aman.
function masalahMigrasi(f, p) {
  if (!isMigrationPath(o, p)) return null;
  if (f.status !== "added" || p !== f.filename) {
    return `${p}: file migrasi yang sudah ada tidak boleh diubah, dihapus, atau diganti nama. Tulis file migrasi baru.`;
  }
  if (!parseMigration(p)) {
    return `${p}: nama file migrasi harus <14 digit waktu>_<awalan>_<keterangan>.sql, huruf kecil.`;
  }
  return null;
}

function periksa({ author, branch, files }) {
  const pelanggaran = [];
  const otomatisasi = isAutomationAccount(o, author);
  const person = otomatisasi ? null : personByLogin(o, author);
  if (!otomatisasi && !person) {
    return { person, otomatisasi, pelanggaran: [`Akun @${author} belum terdaftar di ownership.json. Minta Rama menambahkannya.`] };
  }
  if (person === o.admin) return { person, otomatisasi, pelanggaran };

  if (!otomatisasi) {
    const folders = foldersOwnedBy(o, person);
    const prefixBranch = branch.split("/")[0];
    const branchSah = branch.includes("/") &&
      (folders.includes(prefixBranch) || (person === "ilma" && prefixBranch === "shared"));
    if (!branchSah) {
      const contoh = folders.length ? `${folders[0]}/<fitur>` : "shared/<fitur>";
      pelanggaran.push(`Nama branch "${branch}" tidak sesuai format. Pakai <folder-simulator-milikmu>/<fitur>, misalnya ${contoh}.`);
    }
  }

  for (const f of files) {
    const paths = [f.filename];
    if (f.previous_filename && f.previous_filename !== f.filename) paths.push(f.previous_filename);
    for (const p of paths) {
      const migrasi = masalahMigrasi(f, p);
      if (migrasi) {
        pelanggaran.push(migrasi);
        continue;
      }
      // Akun otomatisasi tidak terikat kepemilikan folder, tetapi tetap lewat aturan migrasi di atas.
      if (otomatisasi) continue;
      const pemilik = ownerOf(o, p);
      if (pemilik === null) {
        pelanggaran.push(`${p}: awalan tabel di nama file migrasi tidak terdaftar.`);
      } else if (pemilik !== person) {
        pelanggaran.push(`${p}: milik ${o.people[pemilik].nama}, bukan milikmu.`);
      }
    }
  }
  return { person, otomatisasi, pelanggaran };
}

const data = await ambilData();
const { person, otomatisasi, pelanggaran } = periksa(data);
const adminLogin = o.people[o.admin].github;
const izinSah = data.labelDari && !isPlaceholder(adminLogin) &&
  data.labelDari.toLowerCase() === adminLogin.toLowerCase();

const keterangan = person ? ` (${person})` : otomatisasi ? " (akun otomatisasi)" : "";
console.log(`Pembuat: @${data.author}${keterangan}`);
console.log(`Branch: ${data.branch}`);
console.log(`File berubah: ${data.files.length}`);

if (!pelanggaran.length) {
  console.log(otomatisasi
    ? "Lolos: akun otomatisasi, pemeriksaan kepemilikan folder dilewati."
    : "Lolos: semua perubahan ada di folder milik pembuat pull request.");
  process.exit(0);
}
if (izinSah) {
  for (const p of pelanggaran) console.log(`::notice::${p}`);
  console.log(`Lolos dengan label ${o.labelIzin} dari @${data.labelDari}.`);
  process.exit(0);
}
for (const p of pelanggaran) console.log(`::error::${p}`);
if (data.labelDari) {
  console.log(`::error::Label ${o.labelIzin} dipasang oleh @${data.labelDari}, bukan oleh Rama, jadi tidak berlaku.`);
}
console.log("Gagal. Hapus perubahan di luar folder sendiri dari branch ini. Jika memang butuh perubahan di folder lain atau di shared/, buat issue untuk pemilik folder.");
process.exit(1);
