const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();

  console.log("Deploying DocRegistry...");
  console.log("Network  :", hre.network.name, `(chainId: ${network.chainId})`);
  console.log("Deployer :", deployer.address);

  const DocRegistry = await hre.ethers.getContractFactory("DocRegistry");
  const registry = await DocRegistry.deploy();
  const deployTx = registry.deploymentTransaction();
  await registry.waitForDeployment();

  const contractAddress = await registry.getAddress();
  const receipt = await deployTx.wait();

  console.log("Contract Address :", contractAddress);
  console.log("Tx Hash          :", deployTx.hash);
  console.log("Block Number     :", receipt.blockNumber);

  // Simpan deployment record JSON untuk bukti dokumentasi
  const deploymentRecord = {
    contractName: "DocRegistry",
    network: hre.network.name,
    chainId: Number(network.chainId),
    contractAddress,
    deployer: deployer.address,
    txHash: deployTx.hash,
    blockNumber: receipt.blockNumber,
    deployedAt: new Date().toISOString()
  };

  fs.writeFileSync(
    path.join(__dirname, "..", "deployment-record.json"),
    JSON.stringify(deploymentRecord, null, 2)
  );

  // Tulis konfigurasi otomatis untuk frontend statis
  const artifact = await hre.artifacts.readArtifact("DocRegistry");
  const frontendDir = path.join(__dirname, "..", "frontend");
  fs.mkdirSync(frontendDir, { recursive: true });

  const frontendConfig = `// File ini di-generate otomatis oleh scripts/deploy.js
window.DOC_REGISTRY_CONFIG = {
  contractAddress: "${contractAddress}",
  chainId: ${Number(network.chainId)},
  networkName: "${hre.network.name}",
  abi: ${JSON.stringify(artifact.abi, null, 2)}
};
`;

  fs.writeFileSync(path.join(frontendDir, "contract-config.js"), frontendConfig);
  console.log("Frontend config updated: frontend/contract-config.js");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
