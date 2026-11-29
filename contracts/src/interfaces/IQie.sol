// SPDX-License-Identifier: MIT
// File: contracts/src/interfaces/IQie.sol
pragma solidity 0.8.24;

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
    function transfer(address, uint256) external returns (bool);
    function approve(address, uint256) external returns (bool);
}

/// QIELend market token (Compound V2 fork). State-changing calls return a code and do NOT revert on failure.
interface IQToken {
    function borrowBalanceStored(address) external view returns (uint256);
    function repayBorrowBehalf(address borrower, uint256 amount) external returns (uint256);
    function balanceOf(address) external view returns (uint256);
    function exchangeRateStored() external view returns (uint256);
}

interface IComptroller {
    function markets(address) external view returns (bool isListed, uint256 collateralFactorMantissa);
    function checkMembership(address account, address qToken) external view returns (bool);
}

interface IFeed {
    function latestRoundData() external view returns (uint80, int256 answer, uint256, uint256 updatedAt, uint80);
}

interface IPair {
    function token0() external view returns (address);
    function token1() external view returns (address);
    function getReserves() external view returns (uint112, uint112, uint32);
}

interface IRouter {
    function swapExactETHForTokens(uint256 minOut, address[] calldata path, address to, uint256 deadline)
        external
        payable
        returns (uint256[] memory amounts);
}
