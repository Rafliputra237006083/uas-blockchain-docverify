const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DocRegistry v2 - Unit Test & Security Audit Verification", function () {
  let registry;
  let admin, issuer1, issuer2, outsider, newAdmin;

  const sampleHash1 = ethers.keccak256(ethers.toUtf8Bytes("CERT-2026-001-PDF-CONTENT"));
  const sampleHash2 = ethers.keccak256(ethers.toUtf8Bytes("CERT-2026-002-PDF-CONTENT"));
  const wrongHash = ethers.keccak256(ethers.toUtf8Bytes("TAMPERED-PDF-CONTENT"));

  beforeEach(async function () {
    [admin, issuer1, issuer2, outsider, newAdmin] = await ethers.getSigners();
    const DocRegistry = await ethers.getContractFactory("DocRegistry");
    registry = await DocRegistry.deploy();
    await registry.waitForDeployment();
  });

  describe("1. Deployment & Role Management (Positive)", function () {
    it("menetapkan deployer sebagai admin dan issuer awal", async function () {
      expect(await registry.admin()).to.equal(admin.address);
      expect(await registry.issuers(admin.address)).to.equal(true);
      expect(await registry.totalDocuments()).to.equal(0);
    });

    it("admin dapat menambah dan menghapus issuer", async function () {
      await expect(registry.addIssuer(issuer1.address))
        .to.emit(registry, "IssuerAdded")
        .withArgs(issuer1.address, admin.address);

      expect(await registry.issuers(issuer1.address)).to.equal(true);

      await expect(registry.removeIssuer(issuer1.address))
        .to.emit(registry, "IssuerRemoved")
        .withArgs(issuer1.address, admin.address);

      expect(await registry.issuers(issuer1.address)).to.equal(false);
    });

    it("mendukung transfer admin 2 tahap (proposeAdmin -> acceptAdmin)", async function () {
      await expect(registry.proposeAdmin(newAdmin.address))
        .to.emit(registry, "AdminTransferProposed")
        .withArgs(admin.address, newAdmin.address);

      await expect(registry.connect(newAdmin).acceptAdmin())
        .to.emit(registry, "AdminTransferred")
        .withArgs(admin.address, newAdmin.address);

      expect(await registry.admin()).to.equal(newAdmin.address);
      expect(await registry.issuers(newAdmin.address)).to.equal(true);
    });
  });

  describe("2. Document Issuance, Verification & Revocation (Positive)", function () {
    beforeEach(async function () {
      await registry.addIssuer(issuer1.address);
    });

    it("issuer dapat menerbitkan dokumen dan memancarkan event DocumentIssued", async function () {
      await expect(
        registry.connect(issuer1).issueDocument(
          "CERT-2026-001",
          sampleHash1,
          "Sertifikat Kelulusan",
          "Budi Santoso"
        )
      ).to.emit(registry, "DocumentIssued");

      expect(await registry.totalDocuments()).to.equal(1);

      const doc = await registry.getDocument("CERT-2026-001");
      expect(doc.docHash).to.equal(sampleHash1);
      expect(doc.issuer).to.equal(issuer1.address);
      expect(doc.status).to.equal(1); // DocStatus.VALID
    });

    it("verifier dapat memverifikasi dokumen valid dengan hash yang cocok", async function () {
      await registry.connect(issuer1).issueDocument(
        "CERT-2026-001",
        sampleHash1,
        "Sertifikat Kelulusan",
        "Budi Santoso"
      );

      const [isValid, status, issuer, issuedAt] = await registry
        .connect(outsider)
        .verifyDocument("CERT-2026-001", sampleHash1);

      expect(isValid).to.equal(true);
      expect(status).to.equal(1); // VALID
      expect(issuer).to.equal(issuer1.address);
      expect(issuedAt).to.be.gt(0);
    });

    it("penerbit asli dapat mencabut dokumen dan status berubah menjadi REVOKED", async function () {
      await registry.connect(issuer1).issueDocument(
        "CERT-2026-001",
        sampleHash1,
        "Sertifikat Kelulusan",
        "Budi Santoso"
      );

      await expect(
        registry.connect(issuer1).revokeDocument("CERT-2026-001", "Kesalahan penulisan nama")
      ).to.emit(registry, "DocumentRevoked");

      const [isValid, status] = await registry.verifyDocument("CERT-2026-001", sampleHash1);
      expect(isValid).to.equal(false);
      expect(status).to.equal(2); // REVOKED
    });

    it("admin dapat mencabut dokumen milik issuer lain sebagai mekanisme governance", async function () {
      await registry.connect(issuer1).issueDocument(
        "CERT-2026-001",
        sampleHash1,
        "Sertifikat",
        "Siti"
      );

      await expect(
        registry.connect(admin).revokeDocument("CERT-2026-001", "Pelanggaran prosedur")
      ).to.emit(registry, "DocumentRevoked");
    });
  });

  describe("3. Negative & Validation Cases", function () {
    it("menolak verifikasi jika hash dokumen tidak cocok atau dokumen tidak ada", async function () {
      await registry.issueDocument("CERT-2026-001", sampleHash1, "Ijazah", "Andi");

      const [validWrongHash, statusWrong] = await registry.verifyDocument("CERT-2026-001", wrongHash);
      expect(validWrongHash).to.equal(false);
      expect(statusWrong).to.equal(1);

      const [validUnknown, statusUnknown] = await registry.verifyDocument("CERT-404", sampleHash1);
      expect(validUnknown).to.equal(false);
      expect(statusUnknown).to.equal(0); // NONE
    });

    it("revert dengan DocumentNotFound saat getDocument untuk ID yang tidak ada", async function () {
      await expect(registry.getDocument("CERT-404"))
        .to.be.revertedWithCustomError(registry, "DocumentNotFound")
        .withArgs("CERT-404");
    });

    it("menolak input kosong dan hash nol (Audit Fix: Input Validation)", async function () {
      await expect(
        registry.issueDocument("", sampleHash1, "Judul", "Pemilik")
      ).to.be.revertedWithCustomError(registry, "EmptyDocId");

      await expect(
        registry.issueDocument("CERT-1", ethers.ZeroHash, "Judul", "Pemilik")
      ).to.be.revertedWithCustomError(registry, "ZeroDocHash");

      await expect(
        registry.issueDocument("CERT-1", sampleHash1, "", "Pemilik")
      ).to.be.revertedWithCustomError(registry, "EmptyTitle");

      await expect(
        registry.issueDocument("CERT-1", sampleHash1, "Judul", "")
      ).to.be.revertedWithCustomError(registry, "EmptyHolderName");
    });

    it("menolak alasan pencabutan kosong", async function () {
      await registry.issueDocument("CERT-1", sampleHash1, "Judul", "Pemilik");
      await expect(
        registry.revokeDocument("CERT-1", "")
      ).to.be.revertedWithCustomError(registry, "EmptyRevokeReason");
    });
  });

  describe("4. Access Control & Security Audit Remediation Tests", function () {
    beforeEach(async function () {
      await registry.addIssuer(issuer1.address);
      await registry.addIssuer(issuer2.address);
    });

    it("menolak non-issuer menerbitkan atau mencabut dokumen", async function () {
      await expect(
        registry.connect(outsider).issueDocument("CERT-1", sampleHash1, "Judul", "Pemilik")
      ).to.be.revertedWithCustomError(registry, "NotIssuer");

      await registry.connect(issuer1).issueDocument("CERT-1", sampleHash1, "Judul", "Pemilik");

      await expect(
        registry.connect(outsider).revokeDocument("CERT-1", "Paksa cabut")
      ).to.be.revertedWithCustomError(registry, "NotIssuer");
    });

    it("menolak non-admin mengelola role issuer atau transfer admin", async function () {
      await expect(
        registry.connect(outsider).addIssuer(outsider.address)
      ).to.be.revertedWithCustomError(registry, "NotAdmin");

      await expect(
        registry.connect(outsider).proposeAdmin(outsider.address)
      ).to.be.revertedWithCustomError(registry, "NotAdmin");

      await registry.proposeAdmin(newAdmin.address);
      await expect(
        registry.connect(outsider).acceptAdmin()
      ).to.be.revertedWithCustomError(registry, "NotPendingAdmin");
    });

    it("Audit Fix 1: menolak overwrite dokumen dengan docId yang sudah terdaftar", async function () {
      await registry.connect(issuer1).issueDocument("CERT-DUP", sampleHash1, "Surat Resmi", "Rina");

      await expect(
        registry.connect(issuer1).issueDocument("CERT-DUP", sampleHash2, "Surat Palsu", "Rina")
      ).to.be.revertedWithCustomError(registry, "DocumentAlreadyExists");
    });

    it("Audit Fix 2: issuer lain tidak dapat mencabut dokumen milik issuer1 dan mencegah revoke ganda", async function () {
      await registry.connect(issuer1).issueDocument("CERT-OWNED", sampleHash1, "Piagam", "Dian");

      await expect(
        registry.connect(issuer2).revokeDocument("CERT-OWNED", "Coba cabut silang")
      ).to.be.revertedWithCustomError(registry, "NotOriginalIssuerOrAdmin");

      await registry.connect(issuer1).revokeDocument("CERT-OWNED", "Revisi data");

      await expect(
        registry.connect(issuer1).revokeDocument("CERT-OWNED", "Cabut ulang")
      ).to.be.revertedWithCustomError(registry, "DocumentAlreadyRevoked");
    });

    it("Audit Fix 3: menolak zero address pada addIssuer dan proposeAdmin serta mencegah hapus admin", async function () {
      await expect(
        registry.addIssuer(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(registry, "ZeroAddress");

      await expect(
        registry.proposeAdmin(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(registry, "ZeroAddress");

      await expect(
        registry.removeIssuer(admin.address)
      ).to.be.revertedWithCustomError(registry, "CannotRemoveAdmin");
    });
  });

  describe("5. Boundary & Anti-DoS Pagination Tests", function () {
    it("menangani batas pagination (offset >= total, limit 0, limit > 100, limit = 100)", async function () {
      await registry.issueDocument("DOC-1", sampleHash1, "Doc 1", "User A");
      await registry.issueDocument("DOC-2", sampleHash2, "Doc 2", "User B");

      // Boundary: limit = 0 atau limit = 101 harus revert
      await expect(
        registry.getDocIdsPaginated(0, 0)
      ).to.be.revertedWithCustomError(registry, "InvalidPaginationLimit");

      await expect(
        registry.getDocIdsPaginated(0, 101)
      ).to.be.revertedWithCustomError(registry, "InvalidPaginationLimit");

      // Boundary: limit = 100 valid dan slice otomatis berhenti di total
      const page1 = await registry.getDocIdsPaginated(0, 100);
      expect(page1).to.deep.equal(["DOC-1", "DOC-2"]);

      // Boundary: offset >= total mengembalikan array kosong
      const emptyPage = await registry.getDocIdsPaginated(5, 10);
      expect(emptyPage).to.deep.equal([]);

      // Boundary: slicing tengah
      const pageSlice = await registry.getDocIdsPaginated(1, 1);
      expect(pageSlice).to.deep.equal(["DOC-2"]);
    });
  });
});
