// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title RoleGuard
 * @notice Kontrak dasar untuk pengelolaan peran Admin dan Issuer (Penerbit Dokumen).
 */
abstract contract RoleGuard {
    address public admin;
    mapping(address => bool) public issuers;

    event IssuerAdded(address indexed account, address indexed addedBy);
    event IssuerRemoved(address indexed account, address indexed removedBy);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);

    modifier onlyAdmin() {
        require(msg.sender == admin, "RoleGuard: caller is not admin");
        _;
    }

    modifier onlyIssuer() {
        require(issuers[msg.sender], "RoleGuard: caller is not issuer");
        _;
    }

    constructor() {
        admin = msg.sender;
        issuers[msg.sender] = true;
        emit IssuerAdded(msg.sender, msg.sender);
    }

    function addIssuer(address account) external onlyAdmin {
        issuers[account] = true;
        emit IssuerAdded(account, msg.sender);
    }

    function removeIssuer(address account) external onlyAdmin {
        issuers[account] = false;
        emit IssuerRemoved(account, msg.sender);
    }

    function transferAdmin(address newAdmin) external onlyAdmin {
        address previous = admin;
        admin = newAdmin;
        emit AdminTransferred(previous, newAdmin);
    }
}
