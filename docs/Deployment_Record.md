# Deployment Record, Bukti Transaksi & Debugging (Project 2)

## 1. Informasi Deployment Lokal

| Parameter | Nilai |
| :--- | :--- |
| **Nama Kontrak** | `DocRegistry` (v2 - Audited & Hardened) |
| **Versi Solidity** | `0.8.24` (EVM target: `paris`, Optimizer: `enabled`, runs: `200`) |
| **Network** | `localhost` (Hardhat Local Network, RPC `http://127.0.0.1:8545`) |
| **Chain ID** | `31337` |
| **Deployer (Admin)** | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` |
| **Contract Address** | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| **Deployment Tx Hash** | `0x67174910760dfdeead909e7256564215f09590287523d5d2877c02355a776913` |
| **Block Number** | `1` |

*(Data tersimpan otomatis pada file `deployment-record.json` dan `frontend/contract-config.js` setiap kali `npm run deploy:local` dijalankan).*

---

## 2. Bukti Transaksi & Verifikasi Event/State (`scripts/demo-interact.js`)

Pengujian interaksi end-to-end melalui skrip `scripts/demo-interact.js` menghasilkan transaksi berikut:

1. **Penambahan Issuer (`IssuerAdded` event):**
   - Akun tujuan: `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`
   - Transaction Hash: `0x693894023c14ea07689d6b561e6108ab867666c12b7c7ead2eff2c7b6b050f95`
2. **Penerbitan Dokumen (`DocumentIssued` event):**
   - `docId`: `CERT-UNSIL-2026-001`
   - Transaction Hash: `0xd22f64ab1c6e09be1cce89f7afbb4334934719e1e7bb82717764323fc20aa6ac`
3. **Verifikasi State On-Chain (`verifyDocument`):**
   - Output: `isValid: true | status: 1 (VALID) | issuer: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 | issuedAt: 1796058823`

---

## 3. Bukti Compile & Debugging Kasus Kegagalan

### Kasus A: Kegagalan Input Tidak Valid & Duplikasi `docId` pada Smart Contract
- **Masalah yang diuji:** Saat pengujian kondisi tidak valid — misalnya mengirim `docHash = 0x00...00` (*zero hash*) atau mencoba menerbitkan `docId` yang sudah ada (`CERT-DUP`) — pada prototipe awal (v1), transaksi berhasil masuk blok tanpa error sehingga menimpa data lama.
- **Proses Debugging & Solusi:**
  1. Menambahkan *custom errors* (`ZeroDocHash`, `DocumentAlreadyExists`, `NotOriginalIssuerOrAdmin`) di `DocValidation.sol` dan `DocRegistry.sol`.
  2. Menjalankan `npx.cmd hardhat test` dan memeriksa error revert spesifik menggunakan matcher `.to.be.revertedWithCustomError(registry, "...")`.
  3. Memastikan transaksi gagal secara deterministik sebelum mengubah state (*gas refunded* untuk sisa eksekusi), dan frontend menangkap `err.shortMessage` untuk menampilkan pesan kesalahan yang jelas ke pengguna.

### Kasus B: Penanganan Lingkungan Windows PowerShell saat Setup
- **Gejala:** Saat menjalankan `npm` atau `npx` di PowerShell Windows default, muncul error `PSSecurityException: running scripts is disabled on this system` pada `npm.ps1`.
- **Perbaikan:** Menggunakan `npm.cmd` / `npx.cmd` atau `.\node_modules\.bin\hardhat.cmd` untuk memanggil binary secara aman tanpa mengubah kebijakan keamanan sistem (*ExecutionPolicy*) secara global.

---

## 4. Langkah Reproduksi Singkat

1. Jalankan `npm.cmd install`
2. Jalankan `npx.cmd hardhat test` (memastikan 17 unit test lulus)
3. Terminal 1: `npx.cmd hardhat node`
4. Terminal 2: `npm.cmd run deploy:local` lalu `npm.cmd run demo:tx`
5. Terminal 2: `npm.cmd run frontend` lalu buka `http://127.0.0.1:8080`
