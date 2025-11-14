import { expect } from "chai";
import { ethers } from "hardhat";
import { YourContract } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("NGO Donation Contract", function () {
  let ngoContract: YourContract;
  let owner: HardhatEthersSigner;
  let donor1: HardhatEthersSigner;
  let donor2: HardhatEthersSigner;
  let withdrawer1: HardhatEthersSigner;
  let withdrawer2: HardhatEthersSigner;

  beforeEach(async () => {
    [owner, donor1, donor2, withdrawer1, withdrawer2] = await ethers.getSigners();
    const contractFactory = await ethers.getContractFactory("YourContract");
    ngoContract = (await contractFactory.deploy(owner.address)) as YourContract;
    await ngoContract.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the correct owner", async function () {
      expect(await ngoContract.owner()).to.equal(owner.address);
    });

    it("Should initialize with zero funds", async function () {
      expect(await ngoContract.fundCounter()).to.equal(0);
      expect(await ngoContract.totalDonations()).to.equal(0);
    });

    it("Should revert when receiving ETH without using donate function", async function () {
      await expect(
        owner.sendTransaction({
          to: await ngoContract.getAddress(),
          value: ethers.parseEther("1"),
        })
      ).to.be.revertedWith("Please use the donate() function to specify which fund to donate to");
    });
  });

  describe("Fund Management", function () {
    it("Should allow owner to create a fund", async function () {
      const tx = await ngoContract.createFund("Medical Fund", "For medical supplies");
      await tx.wait();

      const fund = await ngoContract.getFund(0);
      expect(fund.name).to.equal("Medical Fund");
      expect(fund.description).to.equal("For medical supplies");
      expect(fund.balance).to.equal(0);
      expect(fund.isActive).to.equal(true);
      expect(await ngoContract.fundCounter()).to.equal(1);
    });

    it("Should emit FundCreated event", async function () {
      await expect(ngoContract.createFund("Education Fund", "For school supplies"))
        .to.emit(ngoContract, "FundCreated")
        .withArgs(0, "Education Fund", "For school supplies", await getLatestBlockTimestamp());
    });

    it("Should not allow non-owner to create a fund", async function () {
      await expect(
        ngoContract.connect(donor1).createFund("Invalid Fund", "Should fail")
      ).to.be.revertedWithCustomError(ngoContract, "OwnableUnauthorizedAccount");
    });

    it("Should not allow creating fund with empty name", async function () {
      await expect(ngoContract.createFund("", "No name fund")).to.be.revertedWith(
        "Fund name cannot be empty"
      );
    });

    it("Should allow owner to deactivate a fund", async function () {
      await ngoContract.createFund("Test Fund", "Test");
      await ngoContract.setFundStatus(0, false);

      const fund = await ngoContract.getFund(0);
      expect(fund.isActive).to.equal(false);
    });
  });

  describe("Donations", function () {
    beforeEach(async () => {
      await ngoContract.createFund("Medical Fund", "For medical supplies");
    });

    it("Should allow anyone to donate to an active fund", async function () {
      const donationAmount = ethers.parseEther("1");
      await ngoContract.connect(donor1).donate(0, { value: donationAmount });

      const fund = await ngoContract.getFund(0);
      expect(fund.balance).to.equal(donationAmount);
      expect(fund.totalReceived).to.equal(donationAmount);
      expect(await ngoContract.totalDonations()).to.equal(donationAmount);
    });

    it("Should emit DonationReceived event", async function () {
      const donationAmount = ethers.parseEther("0.5");
      await expect(ngoContract.connect(donor1).donate(0, { value: donationAmount }))
        .to.emit(ngoContract, "DonationReceived")
        .withArgs(0, donor1.address, donationAmount, 0, await getLatestBlockTimestamp());
    });

    it("Should track donation details correctly", async function () {
      const donationAmount = ethers.parseEther("2");
      await ngoContract.connect(donor1).donate(0, { value: donationAmount });

      const donation = await ngoContract.getDonation(0);
      expect(donation.donor).to.equal(donor1.address);
      expect(donation.amount).to.equal(donationAmount);
      expect(donation.fundId).to.equal(0);
    });

    it("Should track multiple donations from same donor", async function () {
      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("1") });
      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("2") });

      const donorDonations = await ngoContract.getDonorDonations(donor1.address);
      expect(donorDonations.length).to.equal(2);

      const stats = await ngoContract.getDonorStats(donor1.address);
      expect(stats.donationCount).to.equal(2);
      expect(stats.totalDonated).to.equal(ethers.parseEther("3"));
    });

    it("Should track donations per fund", async function () {
      await ngoContract.createFund("Education Fund", "For schools");

      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("1") });
      await ngoContract.connect(donor2).donate(0, { value: ethers.parseEther("2") });
      await ngoContract.connect(donor1).donate(1, { value: ethers.parseEther("0.5") });

      const fund0Donations = await ngoContract.getFundDonations(0);
      const fund1Donations = await ngoContract.getFundDonations(1);

      expect(fund0Donations.length).to.equal(2);
      expect(fund1Donations.length).to.equal(1);
    });

    it("Should not allow donation to non-existent fund", async function () {
      await expect(
        ngoContract.connect(donor1).donate(99, { value: ethers.parseEther("1") })
      ).to.be.revertedWith("Fund does not exist");
    });

    it("Should not allow donation to inactive fund", async function () {
      await ngoContract.setFundStatus(0, false);

      await expect(
        ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("1") })
      ).to.be.revertedWith("Fund is not active");
    });

    it("Should not allow zero value donations", async function () {
      await expect(ngoContract.connect(donor1).donate(0, { value: 0 })).to.be.revertedWith(
        "Donation amount must be greater than 0"
      );
    });
  });

  describe("Withdrawer Management", function () {
    beforeEach(async () => {
      await ngoContract.createFund("Medical Fund", "For medical supplies");
    });

    it("Should allow owner to add withdrawer", async function () {
      await ngoContract.addWithdrawer(0, withdrawer1.address);

      const isWithdrawer = await ngoContract.fundWithdrawers(0, withdrawer1.address);
      expect(isWithdrawer).to.equal(true);

      const withdrawers = await ngoContract.getFundWithdrawers(0);
      expect(withdrawers.length).to.equal(1);
      expect(withdrawers[0]).to.equal(withdrawer1.address);
    });

    it("Should emit WithdrawerAdded event", async function () {
      await expect(ngoContract.addWithdrawer(0, withdrawer1.address))
        .to.emit(ngoContract, "WithdrawerAdded")
        .withArgs(0, withdrawer1.address);
    });

    it("Should allow owner to remove withdrawer", async function () {
      await ngoContract.addWithdrawer(0, withdrawer1.address);
      await ngoContract.removeWithdrawer(0, withdrawer1.address);

      const isWithdrawer = await ngoContract.fundWithdrawers(0, withdrawer1.address);
      expect(isWithdrawer).to.equal(false);

      const withdrawers = await ngoContract.getFundWithdrawers(0);
      expect(withdrawers.length).to.equal(0);
    });

    it("Should emit WithdrawerRemoved event", async function () {
      await ngoContract.addWithdrawer(0, withdrawer1.address);

      await expect(ngoContract.removeWithdrawer(0, withdrawer1.address))
        .to.emit(ngoContract, "WithdrawerRemoved")
        .withArgs(0, withdrawer1.address);
    });

    it("Should not allow non-owner to add withdrawer", async function () {
      await expect(
        ngoContract.connect(donor1).addWithdrawer(0, withdrawer1.address)
      ).to.be.revertedWithCustomError(ngoContract, "OwnableUnauthorizedAccount");
    });

    it("Should not allow adding zero address as withdrawer", async function () {
      await expect(
        ngoContract.addWithdrawer(0, ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid withdrawer address");
    });

    it("Should not allow adding same withdrawer twice", async function () {
      await ngoContract.addWithdrawer(0, withdrawer1.address);

      await expect(ngoContract.addWithdrawer(0, withdrawer1.address)).to.be.revertedWith(
        "Address is already a withdrawer"
      );
    });

    it("Should handle multiple withdrawers correctly", async function () {
      await ngoContract.addWithdrawer(0, withdrawer1.address);
      await ngoContract.addWithdrawer(0, withdrawer2.address);

      const withdrawers = await ngoContract.getFundWithdrawers(0);
      expect(withdrawers.length).to.equal(2);
      expect(withdrawers).to.include(withdrawer1.address);
      expect(withdrawers).to.include(withdrawer2.address);
    });
  });

  describe("Withdrawals", function () {
    beforeEach(async () => {
      await ngoContract.createFund("Medical Fund", "For medical supplies");
      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("5") });
      await ngoContract.addWithdrawer(0, withdrawer1.address);
    });

    it("Should allow authorized withdrawer to withdraw", async function () {
      const withdrawAmount = ethers.parseEther("1");
      const balanceBefore = await ethers.provider.getBalance(withdrawer1.address);

      const tx = await ngoContract.connect(withdrawer1).withdraw(0, withdrawAmount);
      const receipt = await tx.wait();
      const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

      const balanceAfter = await ethers.provider.getBalance(withdrawer1.address);
      expect(balanceAfter).to.equal(balanceBefore + withdrawAmount - gasUsed);

      const fund = await ngoContract.getFund(0);
      expect(fund.balance).to.equal(ethers.parseEther("4"));
    });

    it("Should allow owner to withdraw from any fund", async function () {
      const withdrawAmount = ethers.parseEther("1");
      await ngoContract.connect(owner).withdraw(0, withdrawAmount);

      const fund = await ngoContract.getFund(0);
      expect(fund.balance).to.equal(ethers.parseEther("4"));
    });

    it("Should emit Withdrawal event", async function () {
      const withdrawAmount = ethers.parseEther("1");
      await expect(ngoContract.connect(withdrawer1).withdraw(0, withdrawAmount))
        .to.emit(ngoContract, "Withdrawal")
        .withArgs(0, withdrawer1.address, withdrawAmount, await getLatestBlockTimestamp());
    });

    it("Should not allow unauthorized address to withdraw", async function () {
      await expect(
        ngoContract.connect(donor1).withdraw(0, ethers.parseEther("1"))
      ).to.be.revertedWith("Not authorized to withdraw from this fund");
    });

    it("Should not allow withdrawal exceeding fund balance", async function () {
      await expect(
        ngoContract.connect(withdrawer1).withdraw(0, ethers.parseEther("10"))
      ).to.be.revertedWith("Insufficient fund balance");
    });

    it("Should not allow zero withdrawal", async function () {
      await expect(ngoContract.connect(withdrawer1).withdraw(0, 0)).to.be.revertedWith(
        "Withdrawal amount must be greater than 0"
      );
    });

    it("Should handle multiple partial withdrawals", async function () {
      await ngoContract.connect(withdrawer1).withdraw(0, ethers.parseEther("1"));
      await ngoContract.connect(withdrawer1).withdraw(0, ethers.parseEther("2"));

      const fund = await ngoContract.getFund(0);
      expect(fund.balance).to.equal(ethers.parseEther("2"));
    });
  });

  describe("Reporting Functions", function () {
    beforeEach(async () => {
      await ngoContract.createFund("Medical Fund", "For medical supplies");
      await ngoContract.createFund("Education Fund", "For schools");
    });

    it("Should get total donations count", async function () {
      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("1") });
      await ngoContract.connect(donor2).donate(1, { value: ethers.parseEther("2") });

      expect(await ngoContract.getTotalDonationsCount()).to.equal(2);
    });

    it("Should get contract balance", async function () {
      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("1") });
      await ngoContract.connect(donor2).donate(1, { value: ethers.parseEther("2") });

      expect(await ngoContract.getContractBalance()).to.equal(ethers.parseEther("3"));
    });

    it("Should track fund received vs current balance after withdrawal", async function () {
      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("5") });
      await ngoContract.addWithdrawer(0, withdrawer1.address);
      await ngoContract.connect(withdrawer1).withdraw(0, ethers.parseEther("2"));

      const fund = await ngoContract.getFund(0);
      expect(fund.totalReceived).to.equal(ethers.parseEther("5"));
      expect(fund.balance).to.equal(ethers.parseEther("3"));
    });

    it("Should get donor statistics correctly", async function () {
      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("1") });
      await ngoContract.connect(donor1).donate(1, { value: ethers.parseEther("2") });
      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("0.5") });

      const stats = await ngoContract.getDonorStats(donor1.address);
      expect(stats.donationCount).to.equal(3);
      expect(stats.totalDonated).to.equal(ethers.parseEther("3.5"));
    });
  });

  describe("Complex Scenarios", function () {
    it("Should handle multiple funds with different withdrawers", async function () {
      // Create funds
      await ngoContract.createFund("Medical Fund", "For medical supplies");
      await ngoContract.createFund("Education Fund", "For schools");

      // Add different withdrawers
      await ngoContract.addWithdrawer(0, withdrawer1.address);
      await ngoContract.addWithdrawer(1, withdrawer2.address);

      // Donate to both funds
      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("3") });
      await ngoContract.connect(donor2).donate(1, { value: ethers.parseEther("2") });

      // Verify withdrawer1 can only withdraw from fund 0
      await ngoContract.connect(withdrawer1).withdraw(0, ethers.parseEther("1"));
      await expect(
        ngoContract.connect(withdrawer1).withdraw(1, ethers.parseEther("1"))
      ).to.be.revertedWith("Not authorized to withdraw from this fund");

      // Verify withdrawer2 can only withdraw from fund 1
      await ngoContract.connect(withdrawer2).withdraw(1, ethers.parseEther("1"));
      await expect(
        ngoContract.connect(withdrawer2).withdraw(0, ethers.parseEther("1"))
      ).to.be.revertedWith("Not authorized to withdraw from this fund");

      // Check balances
      const fund0 = await ngoContract.getFund(0);
      const fund1 = await ngoContract.getFund(1);
      expect(fund0.balance).to.equal(ethers.parseEther("2"));
      expect(fund1.balance).to.equal(ethers.parseEther("1"));
    });

    it("Should track all donations across multiple funds and donors", async function () {
      await ngoContract.createFund("Fund A", "Description A");
      await ngoContract.createFund("Fund B", "Description B");

      await ngoContract.connect(donor1).donate(0, { value: ethers.parseEther("1") });
      await ngoContract.connect(donor1).donate(1, { value: ethers.parseEther("2") });
      await ngoContract.connect(donor2).donate(0, { value: ethers.parseEther("3") });

      expect(await ngoContract.getTotalDonationsCount()).to.equal(3);
      expect(await ngoContract.totalDonations()).to.equal(ethers.parseEther("6"));

      const fund0Donations = await ngoContract.getFundDonations(0);
      const fund1Donations = await ngoContract.getFundDonations(1);
      expect(fund0Donations.length).to.equal(2);
      expect(fund1Donations.length).to.equal(1);
    });
  });

  // Helper function to get latest block timestamp
  async function getLatestBlockTimestamp(): Promise<number> {
    const block = await ethers.provider.getBlock("latest");
    return block!.timestamp + 1; // Add 1 because the next transaction will be in the next block
  }
});
