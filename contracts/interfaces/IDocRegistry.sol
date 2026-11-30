// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IDocRegistry
 * @notice Interface standar untuk sistem pencatatan dan verifikasi dokumen lintas pihak.
 */
interface IDocRegistry {
    enum DocStatus {
        NONE,
        VALID,
        REVOKED
    }

    struct DocumentRecord {
        bytes32 docHash;
        string title;
        string holderName;
        address issuer;
        uint256 issuedAt;
        uint256 revokedAt;
        string revokeReason;
        DocStatus status;
    }

    event DocumentIssued(
        string indexed docIdIndexed,
        string docId,
        bytes32 indexed docHash,
        address indexed issuer,
        string title,
        uint256 issuedAt
    );

    event DocumentRevoked(
        string indexed docIdIndexed,
        string docId,
        address indexed revokedBy,
        string reason,
        uint256 revokedAt
    );

    function issueDocument(
        string calldata docId,
        bytes32 docHash,
        string calldata title,
        string calldata holderName
    ) external;

    function revokeDocument(string calldata docId, string calldata reason) external;

    function verifyDocument(
        string calldata docId,
        bytes32 candidateHash
    )
        external
        view
        returns (bool isValid, DocStatus status, address issuer, uint256 issuedAt);

    function getDocument(string calldata docId) external view returns (DocumentRecord memory);

    function totalDocuments() external view returns (uint256);

    function getDocIdsPaginated(
        uint256 offset,
        uint256 limit
    ) external view returns (string[] memory);
}
