// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title RoleGuard (v2 - Hardened)
 * @notice Kontrak dasar access control dengan validasi zero-address dan transfer admin 2 tahap.
 */
abstract contract RoleGuard {
    address public admin;
    address public pendingAdmin;
    mapping(address => bool) public issuers;

    error NotAdmin(address caller);
    error NotIssuer(address caller);
    error ZeroAddress();
    error IssuerAlreadyExists(address account);
    error IssuerNotFound(address account);
    error CannotRemoveAdmin();
    error NotPendingAdmin(address caller);

    event IssuerAdded(address indexed account, address indexed addedBy);
    event IssuerRemoved(address indexed account, address indexed removedBy);
    event AdminTransferProposed(address indexed currentAdmin, address indexed pendingAdmin);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);

    modifier onlyAdmin() {
        if (msg.sender != admin) {
            revert NotAdmin(msg.sender);
        }
        _;
    }

    modifier onlyIssuer() {
        if (!issuers[msg.sender]) {
            revert NotIssuer(msg.sender);
        }
        _;
    }

    constructor() {
        admin = msg.sender;
        issuers[msg.sender] = true;
        emit IssuerAdded(msg.sender, msg.sender);
    }

    function addIssuer(address account) external onlyAdmin {
        if (account == address(0)) {
            revert ZeroAddress();
        }
        if (issuers[account]) {
            revert IssuerAlreadyExists(account);
        }
        issuers[account] = true;
        emit IssuerAdded(account, msg.sender);
    }

    function removeIssuer(address account) external onlyAdmin {
        if (account == admin) {
            revert CannotRemoveAdmin();
        }
        if (!issuers[account]) {
            revert IssuerNotFound(account);
        }
        issuers[account] = false;
        emit IssuerRemoved(account, msg.sender);
    }

    function proposeAdmin(address newAdmin) external onlyAdmin {
        if (newAdmin == address(0)) {
            revert ZeroAddress();
        }
        pendingAdmin = newAdmin;
        emit AdminTransferProposed(admin, newAdmin);
    }

    function acceptAdmin() external {
        if (msg.sender != pendingAdmin) {
            revert NotPendingAdmin(msg.sender);
        }
        address previous = admin;
        admin = pendingAdmin;
        pendingAdmin = address(0);
        if (!issuers[admin]) {
            issuers[admin] = true;
            emit IssuerAdded(admin, admin);
        }
        emit AdminTransferred(previous, admin);
    }
}
