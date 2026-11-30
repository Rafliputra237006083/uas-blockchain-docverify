# DocVerify DApp — Sistem Pencatatan & Verifikasi Dokumen Berbasis Blockchain

Prototipe **Decentralized Application (DApp)** untuk pencatatan, verifikasi keaslian, dan pencabutan dokumen lintas pihak menggunakan **Smart Contract Solidity (`v0.8.24`)**, **Hardhat**, dan **Frontend HTML/JavaScript (Ethers.js v6)**.

> **Catatan Keamanan:** Proyek ini hanya dijalankan pada jaringan lokal (`Hardhat Local Network`, Chain ID `31337`). Tidak ada aset kripto nyata, private key utama, ataupun seed phrase pribadi yang disimpan di repositori.

---

## Struktur Folder Proyek

```text
uas-blockchain-docverify/
├── contracts/
│   ├── DocRegistry.sol             # Smart contract utama (v2 setelah audit keamanan)
│   ├── base/RoleGuard.sol          # Kontrol akses Admin & Issuer (2-step admin handover)
│   ├── interfaces/IDocRegistry.sol # Interface, struct, enum, dan event standar
│   └── libraries/DocValidation.sol # Library validasi input & custom errors
├── test/
│   └── DocRegistry.test.js         # 17 unit test (positif, negatif, batas, akses, audit fix)
├── scripts/
│   ├── deploy.js                   # Script deploy + generator frontend/contract-config.js
│   ├── demo-interact.js            # Script simulasi transaksi (addIssuer, issue, verify)
│   └── serve-frontend.js           # Web server statis lokal untuk membuka frontend
├── frontend/
│   ├── index.html                  # Antarmuka web DApp sederhana
│   ├── app.js                      # Logika koneksi MetaMask/RPC & hashing SHA-256 di browser
│   └── contract-config.js          # Alamat kontrak & ABI (auto-generated saat deploy)
├── docs/
│   ├── Laporan_UAS_Blockchain.md   # Laporan Desain (Project 1), Evaluasi Enterprise (Project 4) & Dampak (Project 5)
│   ├── Security_Audit.md           # Threat model, temuan v1 -> v2, tabel audit (Project 3)
│   ├── Deployment_Record.md        # Catatan deploy, tx hash, & debugging (Project 2)
│   ├── Architecture_Diagram.md     # Diagram arsitektur & alur transaksi (Mermaid)
│   ├── architecture-diagram.svg    # Diagram arsitektur visual (siap buka/export PNG/PDF)
│   └── Slide_Presentasi.md         # Materi presentasi maksimal 10 slide (Project 5)
├── hardhat.config.js
├── package.json
└── deployment-record.json
```

---

## Prasyarat / Dependensi

- **Node.js** versi LTS (diuji pada `v26.13.1`)
- **Git** (`2.56.1`)
- **Hardhat** (`^2.22.17`) & `@nomicfoundation/hardhat-toolbox` (`^5.0.0`)
- Browser modern (Chrome/Edge) + ekstensi **MetaMask** *(opsional, bisa juga langsung pakai mode Hardhat Local RPC)*

---

## Langkah Instalasi & Reproduksi

> **Tips PowerShell Windows:** Jika PowerShell memblokir script `npm`/`npx` karena *ExecutionPolicy*, gunakan `npm.cmd` dan `npx.cmd` (atau jalankan lewat Command Prompt `cmd`).

### 1. Install Dependensi
```powershell
npm.cmd install
```

### 2. Compile Smart Contract & Jalankan Unit Test
```powershell
npx.cmd hardhat compile
npx.cmd hardhat test
```
Output yang diharapkan: **17 passing**.

### 3. Jalankan Blockchain Lokal (Terminal 1)
```powershell
npx.cmd hardhat node
```
Biarkan terminal ini tetap terbuka (node berjalan di `http://127.0.0.1:8545`, Chain ID `31337`).

### 4. Deploy Smart Contract & Uji Transaksi CLI (Terminal 2)
```powershell
npm.cmd run deploy:local
npm.cmd run demo:tx
```
Script `deploy:local` otomatis memperbarui `deployment-record.json` dan `frontend/contract-config.js`.

### 5. Jalankan Frontend Web (Terminal 2)
```powershell
npm.cmd run frontend
```
Buka browser ke: **http://127.0.0.1:8080**

- Klik **Pakai Hardhat Local RPC (Demo Cepat)** untuk demo instan tanpa konfigurasi wallet, **atau**
- Klik **Hubungkan MetaMask** *(arahkan jaringan MetaMask ke RPC `http://127.0.0.1:8545`, Chain ID `31337`, dan impor salah satu akun uji dari terminal `hardhat node`)*.
