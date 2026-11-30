// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./base/RoleGuard.sol";
import "./interfaces/IDocRegistry.sol";

/**
 * @title DocRegistry (v1 - Initial Prototype)
 * @notice Implementasi awal pencatatan hash dokumen sebelum audit keamanan.
 */
contract DocRegistry is RoleGuard, IDocRegistry {
    mapping(string => DocumentRecord) private documents;
    string[] public allDocIds;

    function issueDocument(
        string calldata docId,
        bytes32 docHash,
        string calldata title,
        string calldata holderName
    ) external override onlyIssuer {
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

    function revokeDocument(
        string calldata docId,
        string calldata reason
    ) external override onlyIssuer {
        DocumentRecord storage doc = documents[docId];
        doc.status = DocStatus.REVOKED;
        doc.revokedAt = block.timestamp;
        doc.revokeReason = reason;

        emit DocumentRevoked(docId, docId, msg.sender, reason, block.timestamp);
    }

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

    function getDocument(
        string calldata docId
    ) external view override returns (DocumentRecord memory) {
        return documents[docId];
    }

    function totalDocuments() external view override returns (uint256) {
        return allDocIds.length;
    }

    function getAllDocIds() external view returns (string[] memory) {
        return allDocIds;
    }
}
