# Laporan Security Audit & Remediasi Smart Contract (Project 3)

**Target Audit:** `DocRegistry` (`contracts/DocRegistry.sol`, `contracts/base/RoleGuard.sol`)  
**Jejak Kode Sebelum & Sesudah (Git):**
- **Versi Sebelum Audit (v1):** Commit `fb4a05d` (`feat: add initial DocRegistry v1 smart contract prototype`)
- **Versi Sesudah Perbaikan (v2):** Commit setelah audit *(menambahkan `DocValidation.sol`, hardening `RoleGuard.sol` & `DocRegistry.sol`, serta unit test verifikasi)*

---

## 1. Threat Model Ringkas

- **Aset yang Dilindungi:**
  1. Integritas catatan hash dokumen (`documents[docId].docHash` dan `status`).
  2. Hak otorisasi `admin` dan daftar `issuers`.
  3. Ketersediaan (*availability*) fungsi pembacaan indeks dokumen bagi frontend/verifier.
- **Aktor:** `Admin` (terpercaya), `Issuer` (semi-terpercaya, bisa mengalami kesalahan operasional/kompromi akun), `Verifier/Publik` (tidak terpercaya).
- **Trust Boundary:** Batas antara input luar (*untrusted off-chain calldata* dari client/wallet) dengan *state storage* on-chain di smart contract.
- **Skenario Penyalahgunaan Utama:**
  - *Issuer* atau akun terkompromi menimpa `docId` lama dengan hash dokumen palsu.
  - *Issuer B* mencabut dokumen resmi yang diterbitkan oleh *Issuer A*.
  - Penyerang mengirim input kosong/hash nol (`bytes32(0)`) atau memicu *out-of-gas* saat membaca seluruh array ID dokumen.

---

## 2. Pemeriksaan 7 Aspek Keamanan

| Aspek Keamanan | Hasil Pemeriksaan | Penjelasan |
| :--- | :--- | :--- |
| **1. Reentrancy** | **Aman (Low Risk)** | Kontrak tidak menyimpan ETH/token, tidak memiliki fungsi `payable`, dan tidak melakukan *external call* (`call`/`transfer`) ke alamat pihak luar. Perubahan state dilakukan langsung (*CEI pattern*). |
| **2. Access-Control Flaw** | **Ditemukan di v1 → Diperbaiki di v2** | Di v1: setiap `issuer` dapat mencabut dokumen milik `issuer` lain; `addIssuer` tidak menolak `address(0)`; `transferAdmin` dilakukan 1 langkah tanpa konfirmasi. Di v2: pencabutan dibatasi hanya untuk **penerbit asli atau Admin**, validasi `ZeroAddress`, serta transfer admin 2 tahap (`proposeAdmin` → `acceptAdmin`). |
| **3. Front-Running / Transaction-Ordering** | **Mitigasi Parsial** | Dua *issuer* yang mengirim `issueDocument` dengan `docId` sama secara bersamaan berpotensi saling mendahului di mempool. Di v2, transaksi kedua otomatis *revert* (`DocumentAlreadyExists`) sehingga state pertama tidak tertimpa. |
| **4. Oracle Risk** | **Tidak Relevan (N/A)** | Kontrak tidak mengonsumsi data harga atau API eksternal (*oracle*). Verifikasi sepenuhnya berbasis kecocokan deterministik SHA-256. |
| **5. DoS (Denial of Service)** | **Ditemukan di v1 → Diperbaiki di v2** | Di v1: fungsi `getAllDocIds()` mengembalikan seluruh array `allDocIds` tanpa batas, berisiko *out-of-gas* saat jumlah dokumen besar. Di v2: diganti `getDocIdsPaginated(offset, limit)` dengan batas `limit <= 100`. |
| **6. Validasi Input** | **Ditemukan di v1 → Diperbaiki di v2** | Di v1: `docId` kosong, `docHash == bytes32(0)`, `title`/`holderName` kosong, serta `docId` duplikat lolos tercatat. Di v2: ditambahkan `library DocValidation` untuk menolak seluruh input tidak valid. |
| **7. Error Handling** | **Ditingkatkan di v2** | Di v1: beberapa kondisi gagal tidak dicek (mis. revoke dokumen tidak ada / revoke berulang) dan memakai string `require`. Di v2: menggunakan Solidity **Custom Errors** yang eksplisit dan hemat gas. |

---

## 3. Tabel Audit Lengkap (Temuan, Bukti, Risiko, Mitigasi, Verifikasi)

| ID | Temuan | Bukti di v1 (`fb4a05d`) | Risiko (Dampak & Kemungkinan) | Mitigasi di v2 | Status Verifikasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-01** | **Overwrite `docId` yang sudah ada** | `issueDocument` langsung menimpa `documents[docId] = ...` tanpa cek status | **Tinggi** — Dampak: Tinggi (pemalsuan riwayat dokumen); Kemungkinan: Sedang | Tambah cek `if (documents[docId].status != DocStatus.NONE) revert DocumentAlreadyExists(docId);` | **Verified** (`test/DocRegistry.test.js`: *Audit Fix 1*) |
| **AUD-02** | **Pencabutan lintas Issuer & Revoke Ganda** | `revokeDocument` hanya pakai `onlyIssuer`, tidak cek `doc.issuer`, `NONE`, atau `REVOKED` | **Sedang** — Dampak: Tinggi (sabotase dokumen pihak lain); Kemungkinan: Sedang | Cek `DocumentNotFound`, `DocumentAlreadyRevoked`, dan `msg.sender != doc.issuer && msg.sender != admin` | **Verified** (`test/DocRegistry.test.js`: *Audit Fix 2*) |
| **AUD-03** | **Input kosong & Hash Nol (`bytes32(0)`)** | Tidak ada validasi panjang string atau `docHash != bytes32(0)` pada `issueDocument` & `revokeDocument` | **Sedang** — Dampak: Sedang (data sampah/korup on-chain); Kemungkinan: Tinggi | Tambah `library DocValidation` (`EmptyDocId`, `ZeroDocHash`, `EmptyTitle`, `EmptyHolderName`, `EmptyRevokeReason`) | **Verified** (`test/DocRegistry.test.js`: *Negative & Validation Cases*) |
| **AUD-04** | **Zero-address & Single-step Admin Transfer** | `addIssuer(address(0))` dan `transferAdmin(address(0))` diterima tanpa error | **Sedang** — Dampak: Kritis (kehilangan kendali Admin permanen); Kemungkinan: Rendah | Tambah `ZeroAddress()`, `CannotRemoveAdmin()`, dan 2-step `proposeAdmin` / `acceptAdmin` | **Verified** (`test/DocRegistry.test.js`: *Audit Fix 3*) |
| **AUD-05** | **Unbounded Array DoS pada `getAllDocIds()`** | `return allDocIds;` mengembalikan seluruh array sekaligus | **Rendah–Sedang** — Dampak: Sedang (RPC/gas limit gagal saat data ribuan); Kemungkinan: Sedang | Ganti dengan `getDocIdsPaginated(offset, limit)` dengan batas `1 <= limit <= 100` | **Verified** (`test/DocRegistry.test.js`: *Boundary & Anti-DoS Pagination*) |

---

## 4. Ringkasan Bukti Verifikasi (Unit Test v2)

Setelah perbaikan v2, seluruh **17 unit test** pada `test/DocRegistry.test.js` dijalankan ulang menggunakan Hardhat dan seluruhnya lulus (**17 passing**):
- **Deployment & Role Management:** 3 test lulus
- **Document Issuance, Verification & Revocation:** 4 test lulus
- **Negative & Validation Cases:** 4 test lulus
- **Access Control & Security Audit Remediation Tests:** 5 test lulus
- **Boundary & Anti-DoS Pagination Tests:** 1 test lulus
