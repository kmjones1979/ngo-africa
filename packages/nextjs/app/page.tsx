"use client";

import { useEffect, useState } from "react";
import { Address, AddressInput, EtherInput } from "@scaffold-ui/components";
import type { NextPage } from "next";
import { formatEther, parseEther } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldEventHistory, useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { notification } from "~~/utils/scaffold-eth";

const Home: NextPage = () => {
  const { address: connectedAddress } = useAccount();

  // State
  const [activeTab, setActiveTab] = useState<"donate" | "manage" | "report">("donate");
  const [newFundName, setNewFundName] = useState("");
  const [newFundDescription, setNewFundDescription] = useState("");
  const [selectedFundId, setSelectedFundId] = useState<number>(0);
  const [donationAmount, setDonationAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawerAddress, setWithdrawerAddress] = useState("");
  const [selectedFundForWithdrawer, setSelectedFundForWithdrawer] = useState<number>(0);

  // Read contract owner
  const { data: contractOwner } = useScaffoldReadContract({
    contractName: "YourContract",
    functionName: "owner",
  });

  // Read fund counter
  const { data: fundCounter } = useScaffoldReadContract({
    contractName: "YourContract",
    functionName: "fundCounter",
  });

  // Read total donations
  const { data: totalDonations } = useScaffoldReadContract({
    contractName: "YourContract",
    functionName: "totalDonations",
  });

  // Check if connected user is owner
  const isOwner = connectedAddress && contractOwner && connectedAddress.toLowerCase() === contractOwner.toLowerCase();

  // Read all funds
  const [funds, setFunds] = useState<any[]>([]);

  useEffect(() => {
    if (fundCounter !== undefined) {
      const count = Number(fundCounter);
      setFunds(Array.from({ length: count }, (_, i) => i));
    }
  }, [fundCounter]);

  // Contract write functions
  const { writeContractAsync: createFundAsync } = useScaffoldWriteContract("YourContract");
  const { writeContractAsync: donateAsync } = useScaffoldWriteContract("YourContract");
  const { writeContractAsync: addWithdrawerAsync } = useScaffoldWriteContract("YourContract");
  const { writeContractAsync: removeWithdrawerAsync } = useScaffoldWriteContract("YourContract");
  const { writeContractAsync: withdrawAsync } = useScaffoldWriteContract("YourContract");
  const { writeContractAsync: setFundStatusAsync } = useScaffoldWriteContract("YourContract");

  // Read events for donation history
  const { data: donationEvents } = useScaffoldEventHistory({
    contractName: "YourContract",
    eventName: "DonationReceived",
    fromBlock: 0n,
    watch: true,
  });

  const { data: withdrawalEvents } = useScaffoldEventHistory({
    contractName: "YourContract",
    eventName: "Withdrawal",
    fromBlock: 0n,
    watch: true,
  });

  // Handle create fund
  const handleCreateFund = async () => {
    if (!newFundName || !newFundDescription) {
      notification.error("Please fill in all fields");
      return;
    }

    try {
      await createFundAsync({
        functionName: "createFund",
        args: [newFundName, newFundDescription],
      });

      notification.success("Fund created successfully!");
      setNewFundName("");
      setNewFundDescription("");
    } catch (error) {
      console.error(error);
    }
  };

  // Handle donate
  const handleDonate = async () => {
    if (!donationAmount || parseFloat(donationAmount) <= 0) {
      notification.error("Please enter a valid donation amount");
      return;
    }

    try {
      await donateAsync({
        functionName: "donate",
        args: [BigInt(selectedFundId)],
        value: parseEther(donationAmount),
      });

      notification.success("Donation successful! Thank you for your generosity! 💚");
      setDonationAmount("");
    } catch (error) {
      console.error(error);
    }
  };

  // Handle add withdrawer
  const handleAddWithdrawer = async () => {
    if (!withdrawerAddress) {
      notification.error("Please enter a valid address");
      return;
    }

    try {
      await addWithdrawerAsync({
        functionName: "addWithdrawer",
        args: [BigInt(selectedFundForWithdrawer), withdrawerAddress],
      });

      notification.success("Withdrawer added successfully!");
      setWithdrawerAddress("");
    } catch (error) {
      console.error(error);
    }
  };

  // Handle withdraw
  const handleWithdraw = async () => {
    if (!withdrawAmount || parseFloat(withdrawAmount) <= 0) {
      notification.error("Please enter a valid withdrawal amount");
      return;
    }

    try {
      await withdrawAsync({
        functionName: "withdraw",
        args: [BigInt(selectedFundId), parseEther(withdrawAmount)],
      });

      notification.success("Withdrawal successful!");
      setWithdrawAmount("");
    } catch (error) {
      console.error(error);
    }
  };

  // Handle split withdraw
  const handleSplitWithdraw = async (fundId: number, fundBalance: bigint) => {
    if (fundBalance <= 0n) {
      notification.error("Fund has no balance to split");
      return;
    }

    try {
      await withdrawAsync({
        functionName: "splitWithdraw",
        args: [BigInt(fundId), fundBalance],
      });

      notification.success("Funds split and distributed successfully! 🎉");
    } catch (error) {
      console.error(error);
    }
  };

  // Handle toggle fund status
  const handleToggleFundStatus = async (fundId: number, currentStatus: boolean) => {
    try {
      await setFundStatusAsync({
        functionName: "setFundStatus",
        args: [BigInt(fundId), !currentStatus],
      });

      notification.success(`Fund ${!currentStatus ? "activated" : "deactivated"} successfully!`);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-yellow-50 to-green-50">
        {/* Header */}
        <div className="bg-gradient-to-r from-green-600 to-yellow-500 text-white py-12 px-4 shadow-lg">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-5xl font-bold text-center mb-4">🌍 NGO Africa Donations</h1>
            <p className="text-center text-xl opacity-90">
              Transparent blockchain-powered donations for African communities
            </p>
            <div className="flex justify-center items-center mt-6 space-x-4">
              <div className="bg-white rounded-lg px-6 py-3 shadow-lg">
                <p className="text-sm text-gray-600">Total Raised</p>
                <p className="text-2xl font-bold text-green-600">
                  {totalDonations ? formatEther(totalDonations) : "0"} ETH
                </p>
              </div>
              <div className="bg-white rounded-lg px-6 py-3 shadow-lg">
                <p className="text-sm text-gray-600">Active Funds</p>
                <p className="text-2xl font-bold text-yellow-600">{fundCounter ? fundCounter.toString() : "0"}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Connected Address */}
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="bg-white rounded-lg shadow-md p-4 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <span className="text-gray-700 font-medium">Connected Address:</span>
              <Address address={connectedAddress} />
            </div>
            {isOwner && (
              <span className="bg-gradient-to-r from-green-500 to-yellow-500 text-white px-4 py-2 rounded-full text-sm font-bold">
                👑 Owner
              </span>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex space-x-2 bg-white rounded-lg p-2 shadow-md">
            <button
              onClick={() => setActiveTab("donate")}
              className={`flex-1 py-3 px-6 rounded-lg font-semibold transition-all ${
                activeTab === "donate"
                  ? "bg-gradient-to-r from-green-500 to-yellow-500 text-white shadow-lg"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              💚 Donate
            </button>
            <button
              onClick={() => setActiveTab("manage")}
              className={`flex-1 py-3 px-6 rounded-lg font-semibold transition-all ${
                activeTab === "manage"
                  ? "bg-gradient-to-r from-green-500 to-yellow-500 text-white shadow-lg"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              ⚙️ Manage Funds
            </button>
            <button
              onClick={() => setActiveTab("report")}
              className={`flex-1 py-3 px-6 rounded-lg font-semibold transition-all ${
                activeTab === "report"
                  ? "bg-gradient-to-r from-green-500 to-yellow-500 text-white shadow-lg"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              📊 Reports
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="max-w-7xl mx-auto px-4 pb-12">
          {activeTab === "donate" && (
            <DonateTab
              funds={funds}
              selectedFundId={selectedFundId}
              setSelectedFundId={setSelectedFundId}
              donationAmount={donationAmount}
              setDonationAmount={setDonationAmount}
              handleDonate={handleDonate}
              withdrawAmount={withdrawAmount}
              setWithdrawAmount={setWithdrawAmount}
              handleWithdraw={handleWithdraw}
              handleSplitWithdraw={handleSplitWithdraw}
              connectedAddress={connectedAddress}
              isOwner={isOwner}
            />
          )}

          {activeTab === "manage" && (
            <ManageTab
              isOwner={isOwner}
              newFundName={newFundName}
              setNewFundName={setNewFundName}
              newFundDescription={newFundDescription}
              setNewFundDescription={setNewFundDescription}
              handleCreateFund={handleCreateFund}
              funds={funds}
              handleToggleFundStatus={handleToggleFundStatus}
              withdrawerAddress={withdrawerAddress}
              setWithdrawerAddress={setWithdrawerAddress}
              selectedFundForWithdrawer={selectedFundForWithdrawer}
              setSelectedFundForWithdrawer={setSelectedFundForWithdrawer}
              handleAddWithdrawer={handleAddWithdrawer}
              removeWithdrawerAsync={removeWithdrawerAsync}
            />
          )}

          {activeTab === "report" && (
            <ReportTab
              donationEvents={donationEvents}
              withdrawalEvents={withdrawalEvents}
              funds={funds}
              connectedAddress={connectedAddress}
            />
          )}
        </div>
      </div>
    </>
  );
};

// Donate Tab Component
const DonateTab = ({
  funds,
  selectedFundId,
  setSelectedFundId,
  donationAmount,
  setDonationAmount,
  handleDonate,
  withdrawAmount,
  setWithdrawAmount,
  handleWithdraw,
  handleSplitWithdraw,
  connectedAddress,
  isOwner,
}: any) => {
  return (
    <div className="space-y-6">
      {/* Split Withdraw Section - Anyone can use */}
      <div className="bg-gradient-to-br from-yellow-400 to-green-500 rounded-xl shadow-lg p-6 text-white">
        <h2 className="text-2xl font-bold mb-4 flex items-center">
          <span className="text-3xl mr-3">🎁</span>
          Split & Distribute Entire Fund (Anyone Can Use!)
        </h2>
        <p className="mb-6 opacity-90">
          Click the button to split the entire fund balance equally among all authorized withdrawers. One click, fair
          distribution!
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {funds.map((fundId: number) => (
            <SplitWithdrawCard key={fundId} fundId={fundId} handleSplitWithdraw={handleSplitWithdraw} />
          ))}
          {funds.length === 0 && <p className="col-span-full text-center py-4">No funds available yet.</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Available Funds */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
            <span className="text-3xl mr-3">🎯</span>
            Available Funds
          </h2>
          <div className="space-y-4 max-h-[600px] overflow-y-auto">
            {funds.map((fundId: number) => (
              <FundCard
                key={fundId}
                fundId={fundId}
                isSelected={selectedFundId === fundId}
                onSelect={() => setSelectedFundId(fundId)}
              />
            ))}
            {funds.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <p className="text-lg">No funds available yet.</p>
                <p className="text-sm mt-2">Contact the owner to create funds.</p>
              </div>
            )}
          </div>
        </div>

        {/* Donation & Withdrawal Forms */}
        <div className="space-y-6">
          {/* Make a Donation */}
          <div className="bg-gradient-to-br from-green-500 to-yellow-500 rounded-xl shadow-lg p-6 text-white">
            <h2 className="text-2xl font-bold mb-6 flex items-center">
              <span className="text-3xl mr-3">💝</span>
              Make a Donation
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2 opacity-90">Select Fund</label>
                <select
                  value={selectedFundId}
                  onChange={e => setSelectedFundId(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-lg bg-white text-gray-800 font-medium focus:ring-2 focus:ring-yellow-300 outline-none"
                  disabled={funds.length === 0}
                >
                  {funds.map((fundId: number) => (
                    <option key={fundId} value={fundId}>
                      Fund #{fundId}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2 opacity-90">Donation Amount (ETH)</label>
                <div className="[&_input]:!text-gray-800 [&_input]:!bg-white [&_input]:!placeholder-gray-400">
                  <EtherInput placeholder="0.1" onValueChange={({ valueInEth }) => setDonationAmount(valueInEth)} />
                </div>
              </div>
              <button
                onClick={handleDonate}
                disabled={funds.length === 0 || !connectedAddress}
                className="w-full bg-white text-green-600 font-bold py-4 px-6 rounded-lg hover:bg-yellow-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl transform hover:-translate-y-1"
              >
                {connectedAddress ? "🎁 Donate Now" : "Connect Wallet to Donate"}
              </button>
            </div>
          </div>

          {/* Withdraw Funds */}
          <div className="bg-white rounded-xl shadow-lg p-6 border-2 border-green-200">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
              <span className="text-3xl mr-3">💸</span>
              Withdraw Funds
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Select Fund</label>
                <select
                  value={selectedFundId}
                  onChange={e => setSelectedFundId(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-lg border-2 border-gray-300 focus:border-green-500 outline-none text-gray-800 bg-white"
                  disabled={funds.length === 0}
                >
                  {funds.map((fundId: number) => (
                    <option key={fundId} value={fundId}>
                      Fund #{fundId}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Withdrawal Amount (ETH)</label>
                <div className="[&_input]:!text-gray-800 [&_input]:!bg-white [&_input]:!placeholder-gray-400">
                  <EtherInput placeholder="1.0" onValueChange={({ valueInEth }) => setWithdrawAmount(valueInEth)} />
                </div>
              </div>
              <button
                onClick={handleWithdraw}
                disabled={funds.length === 0 || !connectedAddress}
                className="w-full bg-gradient-to-r from-green-500 to-yellow-500 text-white font-bold py-4 px-6 rounded-lg hover:from-green-600 hover:to-yellow-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
              >
                {connectedAddress ? "💸 Withdraw" : "Connect Wallet to Withdraw"}
              </button>
              <p className="text-sm text-gray-600 text-center">
                {isOwner ? "✓ You can withdraw as owner" : "⚠️ Only authorized withdrawers can access funds"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Split Withdraw Card Component
const SplitWithdrawCard = ({ fundId, handleSplitWithdraw }: any) => {
  const { data: fund } = useScaffoldReadContract({
    contractName: "YourContract",
    functionName: "getFund",
    args: [BigInt(fundId)],
  });

  const { data: withdrawers } = useScaffoldReadContract({
    contractName: "YourContract",
    functionName: "getFundWithdrawers",
    args: [BigInt(fundId)],
  });

  if (!fund) return null;

  const withdrawerCount = withdrawers?.length || 0;
  const balance = fund.balance;
  const hasBalance = balance > 0n;
  const amountPerWithdrawer = withdrawerCount > 0 && hasBalance ? Number(balance) / withdrawerCount / 1e18 : 0;

  return (
    <div className="bg-white rounded-lg p-4 text-gray-800 shadow-md">
      <h3 className="font-bold text-lg mb-2">{fund.name}</h3>
      <div className="space-y-2 text-sm mb-3">
        <div className="flex justify-between">
          <span className="text-gray-600">Total Balance:</span>
          <span className="font-bold text-green-600">{formatEther(balance)} ETH</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">Withdrawers:</span>
          <span className="font-bold text-yellow-600">{withdrawerCount}</span>
        </div>
        {withdrawerCount > 0 && hasBalance && (
          <div className="flex justify-between border-t pt-2 bg-blue-50 -mx-4 px-4 py-2">
            <span className="text-gray-700 font-medium">Each will get:</span>
            <span className="font-bold text-blue-600">{amountPerWithdrawer.toFixed(4)} ETH</span>
          </div>
        )}
      </div>
      <button
        onClick={() => handleSplitWithdraw(fundId, balance)}
        disabled={withdrawerCount === 0 || !hasBalance}
        className="w-full bg-gradient-to-r from-green-600 to-yellow-600 text-white font-bold py-3 px-4 rounded-lg hover:from-green-700 hover:to-yellow-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl transform hover:-translate-y-1"
      >
        {withdrawerCount === 0 ? "❌ No Withdrawers" : !hasBalance ? "❌ No Balance" : "🎁 Split Entire Fund"}
      </button>
    </div>
  );
};

// Fund Card Component
const FundCard = ({ fundId, isSelected, onSelect }: { fundId: number; isSelected: boolean; onSelect: () => void }) => {
  const { data: fund } = useScaffoldReadContract({
    contractName: "YourContract",
    functionName: "getFund",
    args: [BigInt(fundId)],
  });

  if (!fund) return null;

  return (
    <div
      onClick={onSelect}
      className={`p-5 rounded-lg border-2 cursor-pointer transition-all hover:shadow-lg ${
        isSelected ? "border-green-500 bg-green-50 shadow-md" : "border-gray-200 bg-white hover:border-green-300"
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-bold text-lg text-gray-800">{fund.name}</h3>
          <p className="text-sm text-gray-600 mt-1">{fund.description}</p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold ${
            fund.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"
          }`}
        >
          {fund.isActive ? "✓ Active" : "✗ Inactive"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-gray-200">
        <div>
          <p className="text-xs text-gray-500">Current Balance</p>
          <p className="text-lg font-bold text-green-600">{formatEther(fund.balance)} ETH</p>
        </div>
        <div>
          <p className="text-xs text-gray-500">Total Received</p>
          <p className="text-lg font-bold text-yellow-600">{formatEther(fund.totalReceived)} ETH</p>
        </div>
      </div>
    </div>
  );
};

// Manage Tab Component
const ManageTab = ({
  isOwner,
  newFundName,
  setNewFundName,
  newFundDescription,
  setNewFundDescription,
  handleCreateFund,
  funds,
  handleToggleFundStatus,
  withdrawerAddress,
  setWithdrawerAddress,
  selectedFundForWithdrawer,
  setSelectedFundForWithdrawer,
  handleAddWithdrawer,
  removeWithdrawerAsync,
}: any) => {
  if (!isOwner) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-12 text-center">
        <div className="text-6xl mb-4">🔒</div>
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Owner Access Only</h2>
        <p className="text-gray-600">Only the contract owner can manage funds and withdrawers.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Create New Fund */}
      <div className="bg-white rounded-xl shadow-lg p-6 border-2 border-green-200">
        <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
          <span className="text-3xl mr-3">➕</span>
          Create New Fund
        </h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Fund Name</label>
            <input
              type="text"
              value={newFundName}
              onChange={e => setNewFundName(e.target.value)}
              placeholder="e.g., Medical Supplies"
              className="w-full px-4 py-3 rounded-lg border-2 border-gray-300 focus:border-green-500 outline-none text-gray-800 bg-white placeholder:text-gray-400"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
            <textarea
              value={newFundDescription}
              onChange={e => setNewFundDescription(e.target.value)}
              placeholder="Describe what this fund is for..."
              rows={3}
              className="w-full px-4 py-3 rounded-lg border-2 border-gray-300 focus:border-green-500 outline-none resize-none text-gray-800 bg-white placeholder:text-gray-400"
            />
          </div>
          <button
            onClick={handleCreateFund}
            className="w-full bg-gradient-to-r from-green-500 to-yellow-500 text-white font-bold py-4 px-6 rounded-lg hover:from-green-600 hover:to-yellow-600 transition-all shadow-lg"
          >
            ✨ Create Fund
          </button>
        </div>
      </div>

      {/* Manage Withdrawers */}
      <div className="bg-white rounded-xl shadow-lg p-6 border-2 border-yellow-200">
        <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
          <span className="text-3xl mr-3">👥</span>
          Manage Withdrawers
        </h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Select Fund</label>
            <select
              value={selectedFundForWithdrawer}
              onChange={e => setSelectedFundForWithdrawer(Number(e.target.value))}
              className="w-full px-4 py-3 rounded-lg border-2 border-gray-300 focus:border-yellow-500 outline-none text-gray-800 bg-white"
              disabled={funds.length === 0}
            >
              {funds.map((fundId: number) => (
                <option key={fundId} value={fundId}>
                  Fund #{fundId}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Withdrawer Address</label>
            <div className="[&_input]:!text-gray-800 [&_input]:!bg-white [&_input]:!placeholder-gray-400">
              <AddressInput value={withdrawerAddress} onChange={setWithdrawerAddress} placeholder="0x..." />
            </div>
          </div>
          <button
            onClick={handleAddWithdrawer}
            disabled={funds.length === 0}
            className="w-full bg-gradient-to-r from-yellow-500 to-green-500 text-white font-bold py-4 px-6 rounded-lg hover:from-yellow-600 hover:to-green-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
          >
            ➕ Add Withdrawer
          </button>
        </div>

        {/* Current Withdrawers */}
        {funds.length > 0 && (
          <div className="mt-6">
            <h3 className="font-bold text-gray-800 mb-3">Current Withdrawers for Fund #{selectedFundForWithdrawer}</h3>
            <WithdrawersList fundId={selectedFundForWithdrawer} removeWithdrawerAsync={removeWithdrawerAsync} />
          </div>
        )}
      </div>

      {/* Existing Funds Management */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
          <span className="text-3xl mr-3">📋</span>
          Manage Existing Funds
        </h2>
        <div className="space-y-4">
          {funds.map((fundId: number) => (
            <ManageFundCard key={fundId} fundId={fundId} handleToggleFundStatus={handleToggleFundStatus} />
          ))}
          {funds.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <p>No funds created yet. Create your first fund above!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Manage Fund Card Component
const ManageFundCard = ({ fundId, handleToggleFundStatus }: any) => {
  const { data: fund } = useScaffoldReadContract({
    contractName: "YourContract",
    functionName: "getFund",
    args: [BigInt(fundId)],
  });

  if (!fund) return null;

  return (
    <div className="p-5 rounded-lg border-2 border-gray-200 bg-gray-50">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center space-x-3 mb-2">
            <h3 className="font-bold text-lg text-gray-800">{fund.name}</h3>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                fund.isActive ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-700"
              }`}
            >
              {fund.isActive ? "Active" : "Inactive"}
            </span>
          </div>
          <p className="text-sm text-gray-600">{fund.description}</p>
          <div className="flex items-center space-x-6 mt-3">
            <div>
              <span className="text-xs text-gray-500">Balance: </span>
              <span className="font-bold text-green-600">{formatEther(fund.balance)} ETH</span>
            </div>
            <div>
              <span className="text-xs text-gray-500">Total: </span>
              <span className="font-bold text-yellow-600">{formatEther(fund.totalReceived)} ETH</span>
            </div>
          </div>
        </div>
        <button
          onClick={() => handleToggleFundStatus(fundId, fund.isActive)}
          className={`ml-4 px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
            fund.isActive
              ? "bg-red-100 text-red-700 hover:bg-red-200"
              : "bg-green-100 text-green-700 hover:bg-green-200"
          }`}
        >
          {fund.isActive ? "Deactivate" : "Activate"}
        </button>
      </div>
    </div>
  );
};

// Withdrawers List Component
const WithdrawersList = ({ fundId, removeWithdrawerAsync }: any) => {
  const { data: withdrawers } = useScaffoldReadContract({
    contractName: "YourContract",
    functionName: "getFundWithdrawers",
    args: [BigInt(fundId)],
  });

  const handleRemoveWithdrawer = async (withdrawerAddress: string) => {
    try {
      await removeWithdrawerAsync({
        functionName: "removeWithdrawer",
        args: [BigInt(fundId), withdrawerAddress],
      });
      notification.success("Withdrawer removed successfully!");
    } catch (error) {
      console.error(error);
    }
  };

  if (!withdrawers || withdrawers.length === 0) {
    return <p className="text-sm text-gray-500 italic">No withdrawers added yet.</p>;
  }

  return (
    <div className="space-y-2">
      {withdrawers.map((withdrawer: string, index: number) => (
        <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
          <Address address={withdrawer} />
          <button
            onClick={() => handleRemoveWithdrawer(withdrawer)}
            className="ml-4 px-3 py-1 bg-red-100 text-red-700 rounded-lg text-sm font-semibold hover:bg-red-200 transition-all"
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  );
};

// Report Tab Component
const ReportTab = ({ donationEvents, withdrawalEvents, funds, connectedAddress }: any) => {
  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg p-6 text-white">
          <div className="text-4xl mb-2">💝</div>
          <p className="text-sm opacity-80">Total Donations</p>
          <p className="text-3xl font-bold">{donationEvents?.length || 0}</p>
        </div>
        <div className="bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-xl shadow-lg p-6 text-white">
          <div className="text-4xl mb-2">💸</div>
          <p className="text-sm opacity-80">Total Withdrawals</p>
          <p className="text-3xl font-bold">{withdrawalEvents?.length || 0}</p>
        </div>
        <div className="bg-gradient-to-br from-green-600 to-yellow-600 rounded-xl shadow-lg p-6 text-white">
          <div className="text-4xl mb-2">🎯</div>
          <p className="text-sm opacity-80">Active Funds</p>
          <p className="text-3xl font-bold">{funds.length}</p>
        </div>
      </div>

      {/* Recent Donations */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
          <span className="text-3xl mr-3">📊</span>
          Recent Donations
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-gray-200">
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Donor</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Fund ID</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Amount</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Time</th>
              </tr>
            </thead>
            <tbody>
              {donationEvents && donationEvents.length > 0 ? (
                donationEvents
                  .slice()
                  .reverse()
                  .slice(0, 20)
                  .map((event: any, index: number) => (
                    <tr key={index} className="border-b border-gray-100 hover:bg-green-50">
                      <td className="py-3 px-4">
                        <Address address={event.args.donor} />
                      </td>
                      <td className="py-3 px-4 font-medium">#{event.args.fundId?.toString()}</td>
                      <td className="py-3 px-4 font-bold text-green-600">{formatEther(event.args.amount || 0n)} ETH</td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {event.args.timestamp ? new Date(Number(event.args.timestamp) * 1000).toLocaleString() : "N/A"}
                      </td>
                    </tr>
                  ))
              ) : (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-500">
                    No donations yet. Be the first to donate!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Withdrawals */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
          <span className="text-3xl mr-3">💸</span>
          Recent Withdrawals
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-gray-200">
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Withdrawer</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Fund ID</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Amount</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Time</th>
              </tr>
            </thead>
            <tbody>
              {withdrawalEvents && withdrawalEvents.length > 0 ? (
                withdrawalEvents
                  .slice()
                  .reverse()
                  .slice(0, 20)
                  .map((event: any, index: number) => (
                    <tr key={index} className="border-b border-gray-100 hover:bg-yellow-50">
                      <td className="py-3 px-4">
                        <Address address={event.args.withdrawer} />
                      </td>
                      <td className="py-3 px-4 font-medium">#{event.args.fundId?.toString()}</td>
                      <td className="py-3 px-4 font-bold text-yellow-600">
                        {formatEther(event.args.amount || 0n)} ETH
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {event.args.timestamp ? new Date(Number(event.args.timestamp) * 1000).toLocaleString() : "N/A"}
                      </td>
                    </tr>
                  ))
              ) : (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-500">
                    No withdrawals yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* My Contribution */}
      {connectedAddress && (
        <div className="bg-gradient-to-br from-green-100 to-yellow-100 rounded-xl shadow-lg p-6 border-2 border-green-300">
          <h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center">
            <span className="text-3xl mr-3">🙏</span>
            Your Contributions
          </h2>
          <MyContributions connectedAddress={connectedAddress} donationEvents={donationEvents} />
        </div>
      )}
    </div>
  );
};

// My Contributions Component
const MyContributions = ({ connectedAddress, donationEvents }: any) => {
  const myDonations =
    donationEvents?.filter((event: any) => event.args.donor?.toLowerCase() === connectedAddress?.toLowerCase()) || [];

  const totalDonated = myDonations.reduce((sum: bigint, event: any) => sum + (event.args.amount || 0n), 0n);

  return (
    <div>
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="bg-white rounded-lg p-4 shadow">
          <p className="text-sm text-gray-600">Total Donated</p>
          <p className="text-2xl font-bold text-green-600">{formatEther(totalDonated)} ETH</p>
        </div>
        <div className="bg-white rounded-lg p-4 shadow">
          <p className="text-sm text-gray-600">Number of Donations</p>
          <p className="text-2xl font-bold text-yellow-600">{myDonations.length}</p>
        </div>
      </div>
      {myDonations.length > 0 ? (
        <div className="bg-white rounded-lg p-4 shadow max-h-64 overflow-y-auto">
          <h3 className="font-bold text-gray-800 mb-3">Your Donation History</h3>
          <div className="space-y-2">
            {myDonations.map((event: any, index: number) => (
              <div key={index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                <span className="text-sm">Fund #{event.args.fundId?.toString()}</span>
                <span className="font-bold text-green-600">{formatEther(event.args.amount || 0n)} ETH</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-center py-6 text-gray-600">You haven't made any donations yet. Start giving today! 💚</p>
      )}
    </div>
  );
};

export default Home;
