# Laporan UAS Blockchain — DocVerify DApp

**Mata Kuliah:** Blockchain (`KP70067008`)  
**Topik Use Case:** Sistem Pencatatan dan Verifikasi Keaslian Dokumen Lintas Pihak (*DocVerify*)

---

## BAB 1 — Desain Solusi, Smart Contract, dan Arsitektur DApp (Project 1)

### 1.1 Masalah, Aktor, Aset, Alur Transaksi, dan Kebutuhan Trust

Organisasi (seperti perguruan tinggi, lembaga sertifikasi, atau instansi mitra) sering menghadapi masalah pemalsuan dokumen (sertifikat, surat tugas, surat keterangan) dan lambatnya proses verifikasi lintas pihak karena pihak penerima harus menghubungi penerbit secara manual.

- **Aktor / Stakeholder:**
  1. **Admin (`admin`)**: Pengelola tata kelola kontrak; berwenang menunjuk/mencabut hak `Issuer` dan melakukan *2-step admin transfer*.
  2. **Penerbit (`Issuer`)**: Pihak terotorisasi (misal bagian akademik/panitia) yang menerbitkan catatan hash dokumen dan mencabut dokumen jika terjadi kesalahan/pelanggaran.
  3. **Verifier / Publik**: Siapa saja (perusahaan perekrut, instansi mitra, pemilik dokumen) yang mengecek keaslian file dokumen tanpa perlu izin khusus.
- **Aset / Data Utama:**
  - Berkas dokumen asli (*off-chain*, misal `.pdf`).
  - Sidik jari kriptografis **SHA-256 (`bytes32 docHash`)**, `docId`, judul, nama/inisial pemilik, alamat penerbit, timestamp terbit/cabut, dan status (`NONE`, `VALID`, `REVOKED`).
- **Alur Transaksi Utama:**
  1. **Otorisasi:** `Admin` mendaftarkan alamat wallet `Issuer` (`addIssuer`).
  2. **Penerbitan:** `Issuer` menghitung hash SHA-256 dokumen di browser (*off-chain*), lalu memanggil `issueDocument(...)` untuk mencatat hash & metadata ke blockchain (`DocumentIssued`).
  3. **Verifikasi:** `Verifier` memilih file yang diterima, frontend menghitung SHA-256 secara lokal, lalu memanggil `verifyDocument(docId, candidateHash)` (*read-only*, tanpa biaya gas).
  4. **Pencabutan:** Jika dokumen dibatalkan, `Issuer` asli atau `Admin` memanggil `revokeDocument(docId, reason)` (`DocumentRevoked`).
- **Kebutuhan Trust:**
  - *Immutability*: Hash dokumen dan waktu terbit tidak dapat diubah secara diam-diam setelah tercatat.
  - *Auditability*: Setiap penerbitan dan pencabutan meninggalkan jejak transaksi dan *event* publik.
  - *Decentralized Verification*: Verifikasi tidak bergantung pada server penerbit yang bisa mati atau dimanipulasi.

### 1.2 Keputusan Data On-Chain vs Off-Chain

| Data | Lokasi | Alasan Teknis |
| :--- | :--- | :--- |
| File dokumen asli (PDF/gambar) | **Off-Chain** | Ukuran file besar sangat mahal bila disimpan di EVM storage, sekaligus menjaga kerahasiaan isi dokumen agar tidak terbaca publik di ledger. |
| Hash SHA-256 (`bytes32`) | **On-Chain** | Ukuran tetap 32 byte (hemat gas), bersifat satu arah (*one-way*), cukup untuk membuktikan integritas file asli secara deterministik. |
| `docId`, `title`, `holderName`, `issuer`, `timestamps`, `status` | **On-Chain** | Diperlukan smart contract untuk kontrol akses pencabutan, status valid/revoked, dan audit trail lintas pihak. |

### 1.3 Kontrol Akses & Fitur Solidity yang Diimplementasikan

Smart contract dibagi menjadi beberapa modul agar mudah diaudit:
- `contracts/interfaces/IDocRegistry.sol`: Mendefinisikan `enum DocStatus`, `struct DocumentRecord`, `event DocumentIssued` & `DocumentRevoked`, serta signature fungsi standar.
- `contracts/base/RoleGuard.sol`: *Abstract contract* untuk pewarisan (*inheritance*), `mapping(address => bool) public issuers`, `modifier onlyAdmin` & `onlyIssuer`, serta mekanisme transfer admin 2 tahap (`proposeAdmin` / `acceptAdmin`).
- `contracts/libraries/DocValidation.sol`: *Library* validasi input dan *custom errors* (`EmptyDocId`, `ZeroDocHash`, `EmptyTitle`, `EmptyHolderName`, `EmptyRevokeReason`, `InvalidPaginationLimit`).
- `contracts/DocRegistry.sol`: Menggabungkan `RoleGuard` + `IDocRegistry` + `DocValidation`, menyimpan `mapping(string => DocumentRecord)` (visibility `private`), daftar indeks terpaginasi `getDocIdsPaginated(offset, limit)`, serta pencegahan overwrite (`DocumentAlreadyExists`) dan pembatasan pencabutan (`NotOriginalIssuerOrAdmin`).

### 1.4 Keputusan Desain & Trade-Off

1. **Hash SHA-256 di Browser vs Upload IPFS:** Dipilih perhitungan SHA-256 langsung di browser (`crypto.subtle`) agar sistem tetap ringan tanpa ketergantungan node IPFS eksternal. *Trade-off:* pengguna harus tetap menyimpan file PDF aslinya secara lokal/server organisasi.
2. **Menghindari Penyimpanan/Transfer ETH di Kontrak:** Kontrak tidak memiliki fungsi `payable` sehingga permukaan serangan finansial (seperti *reentrancy drain*) hilang. *Trade-off:* tidak ada mekanisme pembayaran/biaya layanan otomatis on-chain.
3. **Pagination (`getDocIdsPaginated`) dibanding mengembalikan seluruh array:** Menghindari *out-of-gas DoS* saat jumlah dokumen membesar. *Trade-off:* frontend harus melakukan query per halaman (maks. 100 ID/panggilan).

---

## BAB 2 — Evaluasi Enterprise Blockchain, Privasi, dan Nonfungsional (Project 4)

### 2.1 Matriks Perbandingan Arsitektur

| Aspek | Ethereum / Public Blockchain (Prototipe Saat Ini) | Hyperledger Fabric (Permissioned / Enterprise) | Database Tradisional (SQL Terpusat) |
| :--- | :--- | :--- | :--- |
| **Identitas** | Pseudo-anonim berbasis alamat wallet (`0x...`) | Teridentitas jelas via X.509 Certificate & MSP (Membership Service Provider) | Akun username/password atau SSO internal |
| **Permissioning** | Node & pembacaan ledger terbuka untuk publik; tulis dibatasi di level smart contract (`RoleGuard`) | Tertutup (*permissioned*); hanya organisasi berizin yang bisa masuk jaringan & channel | Sepenuhnya dikontrol admin basis data |
| **Konsensus** | Proof-of-Stake (mainnet) / Automine (Hardhat lokal) | Pluggable ordering (Raft) dengan alur *Execute–Order–Validate* | Tidak perlu konsensus antar pihak (single authority / replikasi internal) |
| **Privasi Data** | Semua data & parameter transaksi terbaca publik selamanya | Tinggi; mendukung *Channels* dan *Private Data Collections (PDC)* antar konsorsium | Sangat tinggi; bisa diatur dengan ACL kolom/baris |
| **Throughput** | ~15–30 TPS (L1 Ethereum); latensi blok ~12 detik | Ratusan hingga ribuan TPS; finalitas cepat (<1–2 detik) | Sangat tinggi (ribuan–puluhan ribu TPS, milidetik) |
| **Governance** | Terdesentralisasi pada level jaringan; upgrade kontrak diatur oleh deployer/multisig | Dikelola konsorsium antar organisasi melalui kebijakan channel (*endorsement policy*) | Sepenuhnya di tangan satu pemilik sistem |
| **Biaya Operasional** | Memerlukan biaya gas (ETH) per transaksi tulis pada jaringan publik | Tidak ada gas fee; biaya berupa infrastruktur server/node tiap organisasi | Biaya server/cloud standar, paling murah |

### 2.2 Evaluasi Skalabilitas, Interoperabilitas & Bottleneck

- **Skalabilitas:** Menyimpan metadata teks (`title`, `holderName`) untuk ratusan ribu dokumen di L1 Ethereum publik akan mahal secara gas dan terbatas oleh throughput blok. Solusi jangka panjang bila tetap memakai ekosistem EVM adalah bermigrasi ke **Ethereum Layer-2 (Rollup)** atau hanya menyimpan *Merkle Root* per batch dokumen.
- **Bottleneck Utama:** Operasi penulisan (*write*) transaksi `issueDocument` satu per satu memerlukan konfirmasi blok dan tanda tangan wallet. Untuk penerbitan massal (misal 1.000 ijazah sekaligus), dibutuhkan pola *batch issuance* atau *Merkle tree*.
- **Interoperabilitas:** Penggunaan standar interface (`IDocRegistry`) dan hash standar **SHA-256** memudahkan sistem lain (portal HRD, sistem akademik, atau aplikasi verifikasi QR Code) terintegrasi cukup dengan ABI kontrak dan endpoint RPC.

### 2.3 Evaluasi Privasi Data

- **Data yang DILARANG diletakkan terbuka di blockchain publik:** NIK/KTP, alamat rumah, nomor telepon, nilai transkrip lengkap, file PDF mentah, dan kunci privat. Data di blockchain bersifat permanen (*immutable*), sehingga melanggar prinsip *right to be forgotten* (penghapusan data pribadi) pada regulasi perlindungan data seperti **UU PDP No. 27 Tahun 2022**.
- **Mitigasi pada DocVerify:** File asli tidak pernah menyentuh blockchain; hanya hash SHA-256 yang tidak bisa dikembalikan menjadi isi file (*pre-image resistance*). Pada implementasi produksi yang lebih ketat, `holderName` sebaiknya juga diganti menjadi ID pseudonim atau di-hash bersama *salt*.

### 2.4 Isu Tata Kelola (Governance)

1. **Perubahan & Upgrade Kontrak:** Prototipe saat ini tidak menggunakan *upgradeable proxy* demi kesederhanaan dan keamanan dari celah *storage collision*. Jika ada pembaruan logika, Admin harus men-deploy kontrak versi baru dan melakukan migrasi pointer di frontend.
2. **Pengelolaan Role & Kunci Admin:** Jika akun `admin` tunggal hilang, tidak ada yang bisa menambah `Issuer`. Oleh karena itu v2 menerapkan `proposeAdmin` + `acceptAdmin` (2 tahap), dan di lingkungan nyata akun `admin` wajib berupa **Multi-Signature Wallet (misal Gnosis Safe)**.
3. **Node & Penyelesaian Sengketa:** Pada jaringan publik, node dijalankan komunitas global; sengketa kesalahan terbit dokumen diselesaikan secara prosedural lewat mekanisme `revokeDocument` dengan pencatatan alasan (`revokeReason`) yang transparan.

### 2.5 Kesimpulan & Rekomendasi Arsitektur

- **Gunakan Database Tradisional** jika sistem hanya dipakai **internal satu organisasi** yang tidak membutuhkan verifikasi independen oleh pihak luar dan menuntut kecepatan tinggi serta penghapusan data penuh.
- **Gunakan Public Blockchain / L2 EVM** *(seperti prototipe ini)* jika verifikasi harus **terbuka untuk publik global** (siapa saja bisa mengecek sertifikat tanpa login ke server konsorsium) dengan biaya rendah di L2 dan data sensitif tetap *off-chain*.
- **Gunakan Permissioned Blockchain (Hyperledger Fabric)** jika sistem digunakan oleh **konsorsium organisasi tertutup** (misal antar bank atau antar instansi pemerintah) yang mewajibkan identitas legal tiap node, privasi transaksi antar-mitra, dan bebas biaya gas kripto.

---

## BAB 3 — Etika, Regulasi, Keterbatasan, dan Roadmap (Project 5)

- **Etika & Keberlanjutan:** Transparansi audit trail mencegah pemalsuan dokumen tanpa mengorbankan privasi isi dokumen karena hanya hash yang dicatat. Penggunaan Proof-of-Stake (atau node konsorsium ringan) menjaga konsumsi energi tetap efisien.
- **Keterbatasan Prototipe Saat Ini:**
  1. Baru diuji pada jaringan lokal (`Hardhat Node`) dengan akun tunggal sebagai `admin`.
  2. Belum mendukung penerbitan massal (*batch Merkle root*) dan belum memakai `holderName` terenkripsi/pseudonim.
- **Roadmap Perbaikan Realistis:**
  1. **Fase 1 (Keamanan Tata Kelola):** Ganti `admin` EOA tunggal menjadi Multisig Wallet (2-of-3).
  2. **Fase 2 (Efisiensi Gas):** Tambah fitur `issueBatchMerkle` untuk ratusan dokumen dalam 1 transaksi.
  3. **Fase 3 (Privasi & UX):** Hapus `holderName` teks polos dari parameter on-chain (ganti dengan hash ter-salt) dan tambahkan generator **QR Code** pada frontend untuk verifikasi cepat lewat ponsel.
