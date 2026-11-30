# Kerangka Slide Presentasi Final Showcase (Maksimal 10 Slide — Project 5)

Gunakan materi berikut untuk membuat file `Slide_Presentasi.pptx` atau `.pdf` (tepat **10 slide** agar sesuai aturan maksimal 10 slide pada soal UAS).

---

### Slide 1 — Judul Proyek
- **Judul:** DocVerify: Sistem Pencatatan & Verifikasi Dokumen Lintas Pihak Berbasis Blockchain
- **Mata Kuliah:** Blockchain (KP70067008) — Teknik Informatika, Universitas Siliwangi
- **Tim / Anggota:** *(Isi nama & NPM anggota kelompok)*
- **Stack:** Solidity `0.8.24`, Hardhat, Ethers.js v6, HTML/JS Statis

### Slide 2 — Masalah, Stakeholder & Alasan Pakai Blockchain
- **Masalah:** Dokumen (sertifikat/surat) mudah dipalsukan dan verifikasi manual lintas pihak lambat.
- **Stakeholder:** `Admin` (kelola role), `Issuer` (terbit/cabut), `Verifier/Publik` (cek keaslian).
- **Alasan Blockchain:** *Immutable audit trail*, verifikasi independen tanpa server tunggal, dan *access control* transparan.
- **Kriteria Sukses:** End-to-end berjalan di local network, 17 unit test lulus, celah audit v1 diperbaiki di v2.

### Slide 3 — Arsitektur DApp & Keputusan On-Chain vs Off-Chain
- *(Sematkan gambar `docs/architecture-diagram.svg`)*
- **Off-Chain:** File PDF asli (menjaga privasi isi dokumen & menghemat biaya gas).
- **On-Chain:** Hanya `bytes32 docHash` (SHA-256), `docId`, judul, pemilik, penerbit, timestamp, dan status (`VALID`/`REVOKED`).

### Slide 4 — Desain Smart Contract (Modular Solidity)
- `IDocRegistry.sol` (Interface, Enum, Struct, Events)
- `RoleGuard.sol` (Inheritance, `onlyAdmin`, `onlyIssuer`, 2-step admin handover)
- `DocValidation.sol` (Library validasi input & custom errors)
- `DocRegistry.sol` (Logika terbit, cabut, verifikasi gratis, pagination anti-DoS)

### Slide 5 — Hasil Unit Testing, Debugging & Deployment (Project 2)
- **Unit Test:** **17 passing** (skenario positif, negatif, batas pagination, dan kontrol akses).
- **Contoh Debugging:** Menangkap duplikasi `docId` & hash nol lewat custom error `DocumentAlreadyExists` & `ZeroDocHash`.
- **Deployment Lokal (`chainId: 31337`):**
  - Contract: `0x5FbDB2315678afecb367f032d93F642f64180aa3`
  - Deploy Tx: `0x6717...6913`

### Slide 6 — Security Audit: Threat Model & Temuan v1 → v2 (Project 3)
- **Threat Model:** Melindungi integritas hash, otoritas `Admin`/`Issuer`, dan ketersediaan query.
- **Temuan Utama v1 yang Diperbaiki di v2:**
  1. `AUD-01` (High): Pencegahan overwrite `docId` duplikat.
  2. `AUD-02` (Medium): Pencabutan dibatasi ke penerbit asli/Admin + tolak revoke ganda.
  3. `AUD-03` & `AUD-04` (Medium): Guard hash nol, input kosong, zero-address, 2-step admin.
  4. `AUD-05` (Low-Med): Pagination (`limit <= 100`) cegah gas-limit DoS.

### Slide 7 — Demo End-to-End (Alur Live / Video Cadangan)
1. Konek wallet / Hardhat Local RPC (`127.0.0.1:8545`).
2. `Issuer` pilih file → browser hitung SHA-256 → terbitkan (`DocumentIssued`).
3. `Verifier` cek file asli (**VALID**) vs file diubah (**TIDAK VALID**).
4. `Issuer` cabut dokumen (`DocumentRevoked`) → cek ulang status menjadi **REVOKED**.

### Slide 8 — Evaluasi Enterprise: Public vs Permissioned vs DB (Project 4)
- *(Ringkasan tabel perbandingan)*
- **Public/L2 EVM:** Cocok jika verifikasi terbuka untuk publik global tanpa login konsorsium.
- **Hyperledger Fabric:** Lebih tepat untuk konsorsium tertutup dengan identitas MSP & privasi channel ketat.
- **Database Tradisional:** Cukup untuk sistem internal 1 instansi yang butuh *update/delete* cepat.

### Slide 9 — Privasi, Etika, Regulasi & Keterbatasan
- **Privasi & UU PDP:** Tidak menaruh file/NIK/data sensitif on-chain karena blockchain bersifat permanen.
- **Tata Kelola:** Akun Admin tunggal pada prototipe perlu ditingkatkan menjadi Multisig pada produksi.
- **Keterbatasan:** Baru berjalan di local network; belum ada batch Merkle issuance.

### Slide 10 — Roadmap Pengembangan & Kontribusi Tim
- **Roadmap:** Multisig Admin → Batch Merkle Root (hemat gas) → QR Code Verifier & pseudonim pemilik.
- **Riwayat Kontribusi (Git):**
  - Commit 1 (`0a776dc`): Inisialisasi Hardhat & struktur proyek.
  - Commit 2 (`fb4a05d`): Prototipe awal `DocRegistry` v1.
  - Commit 3+: Audit hardening v2, unit test, frontend, & dokumentasi final.
