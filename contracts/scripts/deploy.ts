import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with account:", deployer.address);
  console.log(
    "Account balance:",
    ethers.formatEther(await ethers.provider.getBalance(deployer.address)),
    "ETH"
  );

  // Deploy PrivacyMixer with 0.1 ETH denomination
  const denomination = ethers.parseEther("0.1");

  console.log("\nDeploying PrivacyMixer...");
  console.log("Denomination:", ethers.formatEther(denomination), "ETH");

  const PrivacyMixer = await ethers.getContractFactory("PrivacyMixer");
  const mixer = await PrivacyMixer.deploy(denomination);

  await mixer.waitForDeployment();
  const mixerAddress = await mixer.getAddress();

  console.log("\nPrivacyMixer deployed to:", mixerAddress);
  console.log("Denomination:", ethers.formatEther(denomination), "ETH");
  console.log("Tree depth:", await mixer.TREE_DEPTH());

  console.log("\n--- Deployment Summary ---");
  console.log(`PrivacyMixer: ${mixerAddress}`);
  console.log(`Network: ${(await ethers.provider.getNetwork()).name}`);
  console.log(`Chain ID: ${(await ethers.provider.getNetwork()).chainId}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
