const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("CreditMarket", function () {
  let veritasToken, serviceRegistry, trustID, creditMarket;
  let owner, borrower;

  beforeEach(async function () {
    [owner, borrower] = await ethers.getSigners();

    // Deploy Stack
    const VeritasToken = await ethers.getContractFactory("VeritasToken");
    veritasToken = await upgrades.deployProxy(VeritasToken, [], { initializer: "initialize" });

    const ServiceRegistry = await ethers.getContractFactory("ServiceRegistry");
    serviceRegistry = await upgrades.deployProxy(ServiceRegistry, [await veritasToken.getAddress()], { initializer: "initialize" });

    const TrustID = await ethers.getContractFactory("TrustID");
    trustID = await upgrades.deployProxy(TrustID, [await serviceRegistry.getAddress()], { initializer: "initialize" });

    const CreditMarket = await ethers.getContractFactory("CreditMarket");
    creditMarket = await upgrades.deployProxy(CreditMarket, [await veritasToken.getAddress(), await trustID.getAddress()], { initializer: "initialize" });

    // Fund Credit Market
    const MINTER_ROLE = await veritasToken.MINTER_ROLE();
    await veritasToken.grantRole(MINTER_ROLE, owner.address);
    await veritasToken.mint(await creditMarket.getAddress(), ethers.parseEther("100000"));

    // Register owner as service to update reputation
    const GOVERNANCE_ROLE = await serviceRegistry.GOVERNANCE_ROLE();
    await serviceRegistry.registerService(owner.address, "Admin");
  });

  it("Should allow deposit and borrow based on score", async function () {
    // Borrower: Score 0 -> 50% LTV
    // Deposit 1 ETH -> Worth 1000 VERITAS -> Max Borrow 500 VERITAS
    await creditMarket.connect(borrower).depositETH({ value: ethers.parseEther("1") });
    
    // Try borrow 600 (Should fail)
    await expect(creditMarket.connect(borrower).borrow(ethers.parseEther("600")))
        .to.be.revertedWith("Exceeds LTV limit");
        
    // Borrow 500
    await creditMarket.connect(borrower).borrow(ethers.parseEther("500"));
    expect(await veritasToken.balanceOf(borrower.address)).to.equal(ethers.parseEther("500"));
  });

  it("Should give higher LTV for high score", async function () {
    // Set score to 90 -> 90% LTV
    await trustID.modifyScore(borrower.address, 90);
    
    // Deposit 1 ETH -> Worth 1000 -> Max 900
    await creditMarket.connect(borrower).depositETH({ value: ethers.parseEther("1") });
    
    await creditMarket.connect(borrower).borrow(ethers.parseEther("900"));
    expect(await veritasToken.balanceOf(borrower.address)).to.equal(ethers.parseEther("900"));
  });

  it("Should allow repay and withdraw", async function () {
    await creditMarket.connect(borrower).depositETH({ value: ethers.parseEther("1") });
    await creditMarket.connect(borrower).borrow(ethers.parseEther("500"));
    
    // Repay
    await veritasToken.connect(borrower).approve(await creditMarket.getAddress(), ethers.parseEther("500"));
    await creditMarket.connect(borrower).repay(ethers.parseEther("500"));
    
    // Withdraw
    await creditMarket.connect(borrower).withdrawETH(ethers.parseEther("1"));
  });
});
