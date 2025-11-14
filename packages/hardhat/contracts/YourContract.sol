//SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

// Useful for debugging. Remove when deploying to a live network.
import "hardhat/console.sol";

/**
 * @title NGO Donation Contract
 * @notice This contract manages multiple donation pools for NGO funding
 * @dev Allows owner to create pools, manage withdrawers, and track all donations
 */
contract YourContract is Ownable {
    
    // Structs
    struct Donation {
        address donor;
        uint256 amount;
        uint256 timestamp;
        uint256 fundId;
    }
    
    struct Fund {
        string name;
        string description;
        uint256 balance;
        uint256 totalReceived;
        bool isActive;
        uint256 createdAt;
    }
    
    // State variables
    mapping(uint256 => Fund) public funds;
    mapping(uint256 => mapping(address => bool)) public fundWithdrawers;
    mapping(uint256 => address[]) private withdrawersList;
    
    Donation[] public donations;
    mapping(address => uint256[]) public donorDonations; // donor address => donation indices
    mapping(uint256 => uint256[]) public fundDonations; // fund ID => donation indices
    
    uint256 public fundCounter;
    uint256 public totalDonations;
    
    // Events
    event FundCreated(uint256 indexed fundId, string name, string description, uint256 timestamp);
    event DonationReceived(uint256 indexed fundId, address indexed donor, uint256 amount, uint256 donationId, uint256 timestamp);
    event WithdrawerAdded(uint256 indexed fundId, address indexed withdrawer);
    event WithdrawerRemoved(uint256 indexed fundId, address indexed withdrawer);
    event Withdrawal(uint256 indexed fundId, address indexed withdrawer, uint256 amount, uint256 timestamp);
    event FundStatusChanged(uint256 indexed fundId, bool isActive);
    event SplitWithdrawal(uint256 indexed fundId, uint256 totalAmount, uint256 numberOfWithdrawers, uint256 amountPerWithdrawer, uint256 timestamp);
    
    // Modifiers
    modifier fundExists(uint256 _fundId) {
        require(_fundId < fundCounter, "Fund does not exist");
        _;
    }
    
    modifier fundIsActive(uint256 _fundId) {
        require(funds[_fundId].isActive, "Fund is not active");
        _;
    }
    
    modifier canWithdraw(uint256 _fundId) {
        require(fundWithdrawers[_fundId][msg.sender] || msg.sender == owner(), "Not authorized to withdraw from this fund");
        _;
    }

    constructor(address _owner) Ownable(_owner) {
        fundCounter;
        totalDonations;
    }

    /**
     * @notice Creates a new donation fund
     * @param _name Name of the fund
     * @param _description Description of what the fund is for
     */
    function createFund(string memory _name, string memory _description) public onlyOwner returns (uint256) {
        require(bytes(_name).length > 0, "Fund name cannot be empty");
        
        uint256 fundId = fundCounter;
        funds[fundId] = Fund({
            name: _name,
            description: _description,
            balance: 0,
            totalReceived: 0,
            isActive: true,
            createdAt: block.timestamp
        });
        
        fundCounter++;
        
        emit FundCreated(fundId, _name, _description, block.timestamp);
        return fundId;
    }
    
    /**
     * @notice Allows anyone to donate to a specific fund
     * @param _fundId The ID of the fund to donate to
     */
    function donate(uint256 _fundId) public payable fundExists(_fundId) fundIsActive(_fundId) {
        require(msg.value > 0, "Donation amount must be greater than 0");
        
        // Update fund balance
        funds[_fundId].balance += msg.value;
        funds[_fundId].totalReceived += msg.value;
        
        // Record donation
        uint256 donationId = donations.length;
        donations.push(Donation({
            donor: msg.sender,
            amount: msg.value,
            timestamp: block.timestamp,
            fundId: _fundId
        }));
        
        // Track donation indices
        donorDonations[msg.sender].push(donationId);
        fundDonations[_fundId].push(donationId);
        totalDonations += msg.value;
        
        emit DonationReceived(_fundId, msg.sender, msg.value, donationId, block.timestamp);
    }
    
    /**
     * @notice Adds an address that can withdraw from a specific fund
     * @param _fundId The ID of the fund
     * @param _withdrawer The address to authorize
     */
    function addWithdrawer(uint256 _fundId, address _withdrawer) public onlyOwner fundExists(_fundId) {
        require(_withdrawer != address(0), "Invalid withdrawer address");
        require(!fundWithdrawers[_fundId][_withdrawer], "Address is already a withdrawer");
        
        fundWithdrawers[_fundId][_withdrawer] = true;
        withdrawersList[_fundId].push(_withdrawer);
        
        emit WithdrawerAdded(_fundId, _withdrawer);
    }
    
    /**
     * @notice Removes withdrawal permission from an address for a specific fund
     * @param _fundId The ID of the fund
     * @param _withdrawer The address to remove
     */
    function removeWithdrawer(uint256 _fundId, address _withdrawer) public onlyOwner fundExists(_fundId) {
        require(fundWithdrawers[_fundId][_withdrawer], "Address is not a withdrawer");
        
        fundWithdrawers[_fundId][_withdrawer] = false;
        
        // Remove from withdrawers list
        address[] storage withdrawers = withdrawersList[_fundId];
        for (uint256 i = 0; i < withdrawers.length; i++) {
            if (withdrawers[i] == _withdrawer) {
                withdrawers[i] = withdrawers[withdrawers.length - 1];
                withdrawers.pop();
                break;
            }
        }
        
        emit WithdrawerRemoved(_fundId, _withdrawer);
    }
    
    /**
     * @notice Withdraws funds from a specific fund pool
     * @param _fundId The ID of the fund
     * @param _amount The amount to withdraw
     */
    function withdraw(uint256 _fundId, uint256 _amount) public fundExists(_fundId) canWithdraw(_fundId) {
        require(_amount > 0, "Withdrawal amount must be greater than 0");
        require(funds[_fundId].balance >= _amount, "Insufficient fund balance");
        
        funds[_fundId].balance -= _amount;
        
        (bool success, ) = msg.sender.call{ value: _amount }("");
        require(success, "Failed to send Ether");
        
        emit Withdrawal(_fundId, msg.sender, _amount, block.timestamp);
    }
    
    /**
     * @notice Splits and distributes funds equally among all authorized withdrawers
     * @param _fundId The ID of the fund
     * @param _totalAmount The total amount to split and withdraw
     */
    function splitWithdraw(uint256 _fundId, uint256 _totalAmount) public fundExists(_fundId) {
        require(_totalAmount > 0, "Amount must be greater than 0");
        require(funds[_fundId].balance >= _totalAmount, "Insufficient fund balance");
        
        address[] memory withdrawers = withdrawersList[_fundId];
        require(withdrawers.length > 0, "No withdrawers configured for this fund");
        
        uint256 amountPerWithdrawer = _totalAmount / withdrawers.length;
        require(amountPerWithdrawer > 0, "Amount per withdrawer must be greater than 0");
        
        funds[_fundId].balance -= _totalAmount;
        
        // Distribute to all withdrawers
        for (uint256 i = 0; i < withdrawers.length; i++) {
            (bool success, ) = withdrawers[i].call{ value: amountPerWithdrawer }("");
            require(success, "Failed to send Ether to withdrawer");
            emit Withdrawal(_fundId, withdrawers[i], amountPerWithdrawer, block.timestamp);
        }
        
        emit SplitWithdrawal(_fundId, _totalAmount, withdrawers.length, amountPerWithdrawer, block.timestamp);
    }
    
    /**
     * @notice Toggles the active status of a fund
     * @param _fundId The ID of the fund
     */
    function setFundStatus(uint256 _fundId, bool _isActive) public onlyOwner fundExists(_fundId) {
        funds[_fundId].isActive = _isActive;
        emit FundStatusChanged(_fundId, _isActive);
    }
    
    // View functions for reporting
    
    /**
     * @notice Gets all donation IDs for a specific donor
     * @param _donor The address of the donor
     */
    function getDonorDonations(address _donor) public view returns (uint256[] memory) {
        return donorDonations[_donor];
    }
    
    /**
     * @notice Gets all donation IDs for a specific fund
     * @param _fundId The ID of the fund
     */
    function getFundDonations(uint256 _fundId) public view fundExists(_fundId) returns (uint256[] memory) {
        return fundDonations[_fundId];
    }
    
    /**
     * @notice Gets details of a specific donation
     * @param _donationId The ID of the donation
     */
    function getDonation(uint256 _donationId) public view returns (Donation memory) {
        require(_donationId < donations.length, "Donation does not exist");
        return donations[_donationId];
    }
    
    /**
     * @notice Gets the total number of donations
     */
    function getTotalDonationsCount() public view returns (uint256) {
        return donations.length;
    }
    
    /**
     * @notice Gets all withdrawers for a specific fund
     * @param _fundId The ID of the fund
     */
    function getFundWithdrawers(uint256 _fundId) public view fundExists(_fundId) returns (address[] memory) {
        return withdrawersList[_fundId];
    }
    
    /**
     * @notice Gets fund details
     * @param _fundId The ID of the fund
     */
    function getFund(uint256 _fundId) public view fundExists(_fundId) returns (Fund memory) {
        return funds[_fundId];
    }
    
    /**
     * @notice Gets total contract balance across all funds
     */
    function getContractBalance() public view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @notice Gets statistics for a donor
     * @param _donor The address of the donor
     */
    function getDonorStats(address _donor) public view returns (uint256 donationCount, uint256 totalDonated) {
        uint256[] memory donationIds = donorDonations[_donor];
        donationCount = donationIds.length;
        totalDonated = 0;
        
        for (uint256 i = 0; i < donationIds.length; i++) {
            totalDonated += donations[donationIds[i]].amount;
        }
        
        return (donationCount, totalDonated);
    }
    
    /**
     * @notice Function that allows the contract to receive ETH
     */
    receive() external payable {
        revert("Please use the donate() function to specify which fund to donate to");
    }
}
