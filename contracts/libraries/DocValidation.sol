// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title DocValidation
 * @notice Library validasi input untuk mencegah data kosong, hash nol, dan query pagination tidak valid.
 */
library DocValidation {
    error EmptyDocId();
    error ZeroDocHash();
    error EmptyTitle();
    error EmptyHolderName();
    error EmptyRevokeReason();
    error InvalidPaginationLimit();

    function validateDocId(string calldata docId) internal pure {
        if (bytes(docId).length == 0) {
            revert EmptyDocId();
        }
    }

    function validateIssueInputs(
        string calldata docId,
        bytes32 docHash,
        string calldata title,
        string calldata holderName
    ) internal pure {
        if (bytes(docId).length == 0) {
            revert EmptyDocId();
        }
        if (docHash == bytes32(0)) {
            revert ZeroDocHash();
        }
        if (bytes(title).length == 0) {
            revert EmptyTitle();
        }
        if (bytes(holderName).length == 0) {
            revert EmptyHolderName();
        }
    }

    function validateRevokeReason(string calldata reason) internal pure {
        if (bytes(reason).length == 0) {
            revert EmptyRevokeReason();
        }
    }

    function validateLimit(uint256 limit) internal pure {
        if (limit == 0 || limit > 100) {
            revert InvalidPaginationLimit();
        }
    }
}
