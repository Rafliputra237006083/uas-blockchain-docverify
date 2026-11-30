(function () {
  const STATUS_MAP = ["NONE (Tidak Terdaftar)", "VALID", "REVOKED (Dicabut)"];

  let provider = null;
  let signer = null;
  let contract = null;
  let mode = null; // "metamask" | "local"
  let issueFileHash = "";
  let verifyFileHash = "";

  const el = (id) => document.getElementById(id);

  function showBox(id, html, type) {
    const box = el(id);
    box.style.display = "block";
    box.className = "status-box" + (type === "ok" ? " badge-ok" : type === "err" ? " badge-err" : "");
    box.innerHTML = html;
  }

  async function sha256File(file) {
    const buffer = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const bytes = Array.from(new Uint8Array(digest));
    return "0x" + bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function ensureConnected() {
    if (!contract || !signer) {
      throw new Error("Hubungkan MetaMask atau Hardhat Local RPC terlebih dahulu.");
    }
    if (!window.DOC_REGISTRY_CONFIG || !window.DOC_REGISTRY_CONFIG.contractAddress) {
      throw new Error("Konfigurasi kontrak belum tersedia. Jalankan script deploy terlebih dahulu.");
    }
  }

  function parseContractError(err) {
    if (err && err.shortMessage) return err.shortMessage;
    if (err && err.reason) return err.reason;
    if (err && err.message) return err.message;
    return String(err);
  }

  async function updateConnectionBanner() {
    const addr = await signer.getAddress();
    const net = await provider.getNetwork();
    const isAdmin = (await contract.admin()).toLowerCase() === addr.toLowerCase();
    const isIssuer = await contract.issuers(addr);

    el("connectionInfo").innerHTML =
      `Terhubung (${mode === "metamask" ? "MetaMask" : "Hardhat Local RPC"})<br>` +
      `Alamat: <strong>${addr}</strong> | Role: ${isAdmin ? "ADMIN + " : ""}${isIssuer ? "ISSUER" : "VERIFIER/PUBLIK"}<br>` +
      `Chain ID: ${net.chainId} | Contract: ${window.DOC_REGISTRY_CONFIG.contractAddress}`;

    await loadDocuments();
  }

  async function ensureHardhatNetworkInMetaMask() {
    const targetChainIdHex = "0x" + Number(window.DOC_REGISTRY_CONFIG.chainId).toString(16); // 0x7a69 (31337)
    const currentChainId = await window.ethereum.request({ method: "eth_chainId" });
    if (currentChainId.toLowerCase() === targetChainIdHex.toLowerCase()) {
      return;
    }
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: targetChainIdHex }]
      });
    } catch (switchErr) {
      if (switchErr.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: targetChainIdHex,
              chainName: "Hardhat Localhost 8545",
              rpcUrls: ["http://127.0.0.1:8545"],
              nativeCurrency: { name: "Hardhat ETH", symbol: "ETH", decimals: 18 }
            }
          ]
        });
      } else {
        throw switchErr;
      }
    }
  }

  async function connectMetaMask() {
    try {
      if (!window.ethereum) {
        throw new Error("Extension MetaMask tidak terdeteksi di browser.");
      }
      mode = "metamask";
      el("localAccountSelect").style.display = "none";
      await window.ethereum.request({ method: "eth_requestAccounts" });
      await ensureHardhatNetworkInMetaMask();

      provider = new ethers.BrowserProvider(window.ethereum);
      signer = await provider.getSigner();

      const code = await provider.getCode(window.DOC_REGISTRY_CONFIG.contractAddress);
      if (code === "0x") {
        throw new Error(
          "Smart contract belum ter-deploy di jaringan aktif. Pastikan 'npx hardhat node' berjalan dan jalankan 'npm.cmd run deploy:local'."
        );
      }

      contract = new ethers.Contract(
        window.DOC_REGISTRY_CONFIG.contractAddress,
        window.DOC_REGISTRY_CONFIG.abi,
        signer
      );
      await updateConnectionBanner();
    } catch (err) {
      showBox("connectionInfo", "Gagal konek MetaMask: " + parseContractError(err), "err");
    }
  }

  async function connectLocalRpc() {
    try {
      mode = "local";
      el("localAccountSelect").style.display = "inline-block";
      const idx = Number(el("localAccountSelect").value || 0);
      provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
      signer = await provider.getSigner(idx);
      contract = new ethers.Contract(
        window.DOC_REGISTRY_CONFIG.contractAddress,
        window.DOC_REGISTRY_CONFIG.abi,
        signer
      );
      await updateConnectionBanner();
    } catch (err) {
      showBox(
        "connectionInfo",
        "Gagal konek ke Hardhat Node (http://127.0.0.1:8545). Pastikan 'npx hardhat node' dan 'npm run deploy:local' sudah dijalankan. Detail: " +
          parseContractError(err),
        "err"
      );
    }
  }

  async function loadDocuments() {
    if (!contract) return;
    try {
      const total = Number(await contract.totalDocuments());
      el("listSummary").textContent = `Total dokumen tercatat: ${total}`;
      const tbody = el("docTableBody");
      if (total === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="color:#64748b;">Belum ada dokumen yang diterbitkan.</td></tr>';
        return;
      }

      const ids = await contract.getDocIdsPaginated(0, Math.min(total, 20));
      const rows = [];
      for (const id of ids) {
        const doc = await contract.getDocument(id);
        const statusNum = Number(doc.status);
        rows.push(
          `<tr>
            <td class="mono">${id}</td>
            <td>${doc.title}</td>
            <td>${doc.holderName}</td>
            <td><strong>${STATUS_MAP[statusNum] || statusNum}</strong></td>
            <td class="mono">${doc.issuer.slice(0, 10)}...</td>
          </tr>`
        );
      }
      tbody.innerHTML = rows.join("");
    } catch (err) {
      el("listSummary").textContent = "Gagal memuat daftar: " + parseContractError(err);
    }
  }

  el("issueFile").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    issueFileHash = await sha256File(file);
    el("issueHashPreview").textContent = "Hash SHA-256: " + issueFileHash;
  });

  el("verifyFile").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    verifyFileHash = await sha256File(file);
    el("verifyHashPreview").textContent = "Hash SHA-256: " + verifyFileHash;
    el("verifyHashManual").value = verifyFileHash;
  });

  el("btnConnectMetaMask").addEventListener("click", connectMetaMask);
  el("btnConnectLocal").addEventListener("click", connectLocalRpc);
  el("localAccountSelect").addEventListener("change", () => {
    if (mode === "local") connectLocalRpc();
  });
  el("btnRefreshList").addEventListener("click", loadDocuments);

  el("btnIssue").addEventListener("click", async () => {
    try {
      ensureConnected();
      const docId = el("issueDocId").value.trim();
      const title = el("issueTitle").value.trim();
      const holder = el("issueHolder").value.trim();
      if (!issueFileHash) throw new Error("Pilih file dokumen terlebih dahulu untuk menghitung hash SHA-256.");

      showBox("issueResult", "Mengirim transaksi ke blockchain...", "");
      const tx = await contract.issueDocument(docId, issueFileHash, title, holder);
      const receipt = await tx.wait();
      showBox(
        "issueResult",
        `Berhasil diterbitkan!<br><span class="mono">Tx Hash: ${receipt.hash}<br>Block: ${receipt.blockNumber}</span>`,
        "ok"
      );
      await loadDocuments();
    } catch (err) {
      showBox("issueResult", "Gagal menerbitkan: " + parseContractError(err), "err");
    }
  });

  el("btnVerify").addEventListener("click", async () => {
    try {
      ensureConnected();
      const docId = el("verifyDocId").value.trim();
      const candidateHash = el("verifyHashManual").value.trim() || verifyFileHash;
      if (!docId || !candidateHash) {
        throw new Error("Isi ID Dokumen dan pilih file (atau isi hash SHA-256).");
      }

      const [isValid, status, issuer, issuedAt] = await contract.verifyDocument(docId, candidateHash);
      const statusNum = Number(status);
      const dateStr = Number(issuedAt) > 0 ? new Date(Number(issuedAt) * 1000).toLocaleString("id-ID") : "-";

      if (isValid) {
        showBox(
          "verifyResult",
          `<strong>DOKUMEN VALID & ASLI</strong><br>` +
            `Status: ${STATUS_MAP[statusNum]}<br>` +
            `Penerbit: <span class="mono">${issuer}</span><br>` +
            `Waktu Terbit: ${dateStr}`,
          "ok"
        );
      } else {
        let extra = "";
        if (statusNum === 2) {
          const doc = await contract.getDocument(docId);
          extra = `<br>Alasan Pencabutan: ${doc.revokeReason}`;
        }
        showBox(
          "verifyResult",
          `<strong>DOKUMEN TIDAK VALID</strong><br>` +
            `Status On-Chain: ${STATUS_MAP[statusNum] || statusNum}<br>` +
            `Kemungkinan hash file berbeda, dokumen belum terdaftar, atau sudah dicabut.${extra}`,
          "err"
        );
      }
    } catch (err) {
      showBox("verifyResult", "Error verifikasi: " + parseContractError(err), "err");
    }
  });

  el("btnRevoke").addEventListener("click", async () => {
    try {
      ensureConnected();
      const docId = el("revokeDocId").value.trim();
      const reason = el("revokeReason").value.trim();

      showBox("revokeResult", "Mengirim transaksi pencabutan...", "");
      const tx = await contract.revokeDocument(docId, reason);
      const receipt = await tx.wait();
      showBox(
        "revokeResult",
        `Dokumen berhasil dicabut!<br><span class="mono">Tx Hash: ${receipt.hash}</span>`,
        "ok"
      );
      await loadDocuments();
    } catch (err) {
      showBox("revokeResult", "Gagal mencabut: " + parseContractError(err), "err");
    }
  });

  el("btnAddIssuer").addEventListener("click", async () => {
    try {
      ensureConnected();
      const addr = el("newIssuerAddress").value.trim();
      showBox("adminResult", "Menambahkan issuer...", "");
      const tx = await contract.addIssuer(addr);
      const receipt = await tx.wait();
      showBox("adminResult", `Issuer ditambahkan! Tx: <span class="mono">${receipt.hash}</span>`, "ok");
    } catch (err) {
      showBox("adminResult", "Gagal tambah issuer: " + parseContractError(err), "err");
    }
  });
})();
