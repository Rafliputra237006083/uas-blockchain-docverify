// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./base/RoleGuard.sol";
import "./interfaces/IDocRegistry.sol";
import "./libraries/DocValidation.sol";

/**
 * @title DocRegistry (v2 - Audited & Hardened)
 * @notice Pencatatan hash dokumen off-chain dengan kontrol akses, pencegahan overwrite,
 *         validasi input, custom error, dan pagination anti-DoS.
 */
contract DocRegistry is RoleGuard, IDocRegistry {
    mapping(string => DocumentRecord) private documents;
    string[] private allDocIds;

    error DocumentAlreadyExists(string docId);
    error DocumentNotFound(string docId);
    error DocumentAlreadyRevoked(string docId);
    error NotOriginalIssuerOrAdmin(address caller, address originalIssuer);

    /**
     * @notice Menerbitkan catatan dokumen baru secara on-chain.
     * @param docId Identifier unik dokumen (misal: "CERT-2026-001").
     * @param docHash Hash SHA-256 dari file dokumen asli (off-chain).
     * @param title Judul/jenis dokumen.
     * @param holderName Nama atau inisial pemilik dokumen (non-sensitif).
     */
    function issueDocument(
        string calldata docId,
        bytes32 docHash,
        string calldata title,
        string calldata holderName
    ) external override onlyIssuer {
        DocValidation.validateIssueInputs(docId, docHash, title, holderName);

        if (documents[docId].status != DocStatus.NONE) {
            revert DocumentAlreadyExists(docId);
        }

        documents[docId] = DocumentRecord({
            docHash: docHash,
            title: title,
            holderName: holderName,
            issuer: msg.sender,
            issuedAt: block.timestamp,
            revokedAt: 0,
            revokeReason: "",
            status: DocStatus.VALID
        });

        allDocIds.push(docId);

        emit DocumentIssued(docId, docId, docHash, msg.sender, title, block.timestamp);
    }

    /**
     * @notice Mencabut dokumen yang sudah terbit. Hanya bisa dilakukan penerbit asli atau Admin.
     */
    function revokeDocument(
        string calldata docId,
        string calldata reason
    ) external override onlyIssuer {
        DocValidation.validateDocId(docId);
        DocValidation.validateRevokeReason(reason);

        DocumentRecord storage doc = documents[docId];
        if (doc.status == DocStatus.NONE) {
            revert DocumentNotFound(docId);
        }
        if (doc.status == DocStatus.REVOKED) {
            revert DocumentAlreadyRevoked(docId);
        }
        if (msg.sender != doc.issuer && msg.sender != admin) {
            revert NotOriginalIssuerOrAdmin(msg.sender, doc.issuer);
        }

        doc.status = DocStatus.REVOKED;
        doc.revokedAt = block.timestamp;
        doc.revokeReason = reason;

        emit DocumentRevoked(docId, docId, msg.sender, reason, block.timestamp);
    }

    /**
     * @notice Memverifikasi keaslian hash kandidat terhadap catatan on-chain.
     */
    function verifyDocument(
        string calldata docId,
        bytes32 candidateHash
    )
        external
        view
        override
        returns (bool isValid, DocStatus status, address issuer, uint256 issuedAt)
    {
        DocumentRecord storage doc = documents[docId];
        bool hashMatches = (doc.docHash == candidateHash && candidateHash != bytes32(0));
        isValid = (doc.status == DocStatus.VALID && hashMatches);
        return (isValid, doc.status, doc.issuer, doc.issuedAt);
    }

    /**
     * @notice Mengambil detail lengkap dokumen. Revert jika dokumen tidak ditemukan.
     */
    function getDocument(
        string calldata docId
    ) external view override returns (DocumentRecord memory) {
        DocValidation.validateDocId(docId);
        DocumentRecord storage doc = documents[docId];
        if (doc.status == DocStatus.NONE) {
            revert DocumentNotFound(docId);
        }
        return doc;
    }

    /**
     * @notice Jumlah total dokumen tercatat.
     */
    function totalDocuments() external view override returns (uint256) {
        return allDocIds.length;
    }

    /**
     * @notice Mengambil daftar docId secara bertahap (pagination) untuk mencegah gas-limit DoS.
     */
    function getDocIdsPaginated(
        uint256 offset,
        uint256 limit
    ) external view override returns (string[] memory) {
        DocValidation.validateLimit(limit);

        uint256 total = allDocIds.length;
        if (offset >= total) {
            return new string[](0);
        }

        uint256 end = offset + limit;
        if (end > total) {
            end = total;
        }

        uint256 size = end - offset;
        string[] memory result = new string[](size);
        for (uint256 i = 0; i < size; i++) {
            result[i] = allDocIds[offset + i];
        }
        return result;
    }
}
