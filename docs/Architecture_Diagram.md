# Diagram Arsitektur & Alur Transaksi (Project 1)

## 1. Diagram Arsitektur DApp (Komponen On-Chain & Off-Chain)

```mermaid
flowchart LR
    U["Pengguna (Admin / Issuer / Verifier)"] -->|Pilih File & Input Form| FE["Frontend Web (index.html + app.js)"]
    FE -->|Hitung Hash SHA-256 Lokal| OFF["Off-Chain Browser Engine (File PDF tidak diunggah)"]
    FE -->|Ethers.js v6| WP["Wallet / Provider (MetaMask atau Local JSON-RPC :8545)"]
    WP -->|Transaksi Bertanda Tangan / Call| SC["Smart Contract DocRegistry.sol"]
    SC -->|Inheritance & Validasi| MOD["RoleGuard.sol + DocValidation.sol + IDocRegistry.sol"]
    SC -->|Simpan Hash, Status, & Emit Event| BC["Hardhat Local Blockchain (Chain ID 31337)"]
```

---

## 2. Alur Transaksi End-to-End

```mermaid
sequenceDiagram
    actor Admin
    actor Issuer
    actor Verifier
    participant FE as Frontend (Browser SHA-256)
    participant SC as DocRegistry.sol

    Admin->>SC: addIssuer(issuerAddress)
    SC-->>Admin: Event IssuerAdded

    Note over Issuer,FE: File PDF asli tetap di perangkat (Off-Chain)
    Issuer->>FE: Pilih file sertifikat -> hitung SHA-256
    FE->>SC: issueDocument(docId, docHash, title, holderName)
    SC-->>FE: Event DocumentIssued (status = VALID)

    Verifier->>FE: Pilih file yang ingin dicek
    FE->>SC: verifyDocument(docId, candidateHash) [view]
    SC-->>FE: isValid = true, status = VALID, issuer, issuedAt

    opt Jika dokumen dibatalkan
        Issuer->>SC: revokeDocument(docId, reason)
        SC-->>Issuer: Event DocumentRevoked (status = REVOKED)
    end
```
