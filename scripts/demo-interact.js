const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const recordPath = path.join(__dirname, "..", "deployment-record.json");
  if (!fs.existsSync(recordPath)) {
    throw new Error("deployment-record.json tidak ditemukan. Jalankan deploy terlebih dahulu.");
  }

  const record = JSON.parse(fs.readFileSync(recordPath, "utf8"));
  const [admin, issuer1] = await hre.ethers.getSigners();
  const registry = await hre.ethers.getContractAt("DocRegistry", record.contractAddress);

  console.log("Terhubung ke DocRegistry di:", record.contractAddress);

  // 1. Tambah issuer1 jika belum terdaftar
  const isAlreadyIssuer = await registry.issuers(issuer1.address);
  if (!isAlreadyIssuer) {
    const txAdd = await registry.connect(admin).addIssuer(issuer1.address);
    const rcAdd = await txAdd.wait();
    console.log("[1] IssuerAdded tx:", rcAdd.hash);
  }

  // 2. Terbitkan dokumen contoh
  const docId = "CERT-UNSIL-2026-001";
  const docHash = hre.ethers.sha256(hre.ethers.toUtf8Bytes("Sertifikat-Demo-UAS-Blockchain"));
  const txIssue = await registry.connect(issuer1).issueDocument(
    docId,
    docHash,
    "Sertifikat Praktikum Blockchain",
    "Mahasiswa Informatika"
  );
  const rcIssue = await txIssue.wait();
  console.log("[2] DocumentIssued tx:", rcIssue.hash);

  // 3. Verifikasi dokumen
  const [isValid, status, issuer, issuedAt] = await registry.verifyDocument(docId, docHash);
  console.log("[3] Verify Result -> isValid:", isValid, "| status:", Number(status), "| issuer:", issuer, "| issuedAt:", Number(issuedAt));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
