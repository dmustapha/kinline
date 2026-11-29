// File: web/lib/abis.ts
// ABI fragments used only by the web app for the user-side QIELend calls and the QUSDC token. Human-readable, viem parseAbi.
import { parseAbi } from "viem";

export const erc20Abi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
]);

export const wqieAbi = parseAbi(["function deposit() payable", "function balanceOf(address account) view returns (uint256)"]);

/** The user-side QIELend calls. Each returns a Compound error code (0 = success) instead of reverting. */
export const qTokenUserAbi = parseAbi([
  "function mint(uint256 mintAmount) returns (uint256)",
  "function borrow(uint256 borrowAmount) returns (uint256)",
  "function repayBorrow(uint256 repayAmount) returns (uint256)",
  "function borrowBalanceStored(address account) view returns (uint256)",
  "function balanceOf(address owner) view returns (uint256)",
  "function exchangeRateStored() view returns (uint256)",
]);

export const comptrollerUserAbi = parseAbi([
  "function enterMarkets(address[] qTokens) returns (uint256[])",
  "function checkMembership(address account, address qToken) view returns (bool)",
  "function getAccountLiquidity(address account) view returns (uint256 code, uint256 liquidity, uint256 shortfall)",
]);

export const failureAbi = parseAbi(["event Failure(uint256 code, uint256 info, uint256 detail)"]);
