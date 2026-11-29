// File: shared/kinvault-abi.ts
// Human-readable KinVault ABI (viem parseAbi). Single source for the keeper, scripts and the web app.
// Pure module: depends only on viem's ABI parser, no chain access.
import { parseAbi } from "viem";

export const kinVaultAbi = parseAbi([
  "function pledgeQUSDC(address borrower, uint256 amount)",
  "function pledgeQIE(address borrower) payable",
  "function activate(address borrower)",
  "function refund(address borrower)",
  "function declinePending()",
  "function rescue(address borrower) returns (uint256 repaid, uint256 tip)",
  "function release(address borrower)",
  "function health(address borrower) view returns (uint256 hf, uint256 debt)",
  "function previewRescue(address borrower) view returns (uint256 hf, uint256 debt, uint256 repaid, uint256 tip, bool allowed)",
  "function guardedPrice() view returns (uint256 price, uint256 feedPrice, uint256 poolPrice, uint256 feedAge, bool disagree)",
  "function pledgeCap(address borrower) view returns (uint256)",
  "function pledges(address borrower) view returns (address backer, uint128 amount, uint40 expiry, uint40 lastRescue, bool active)",
  "function records(address borrower) view returns (uint32 rescued, uint32 released, uint128 repaid)",
  "function tipBps() view returns (uint256)",
  "function triggerHf() view returns (uint256)",
  "function targetHf() view returns (uint256)",
  "function cooldown() view returns (uint256)",
  "function maxFeedAge() view returns (uint256)",
  "function bandBps() view returns (uint256)",
  "function slippageBps() view returns (uint256)",
  "function baseCap() view returns (uint256)",
  "function capStep() view returns (uint256)",
  "function minPledge() view returns (uint256)",
  "function PENDING_TTL() view returns (uint256)",
  "function ACTIVE_TTL() view returns (uint256)",
  "event Pledged(address indexed borrower, address indexed backer, uint256 amount, uint256 qieIn)",
  "event Activated(address indexed borrower, uint256 debt)",
  "event Rescued(address indexed borrower, address indexed caller, uint256 repaid, uint256 tip, uint256 debtAfter)",
  "event Released(address indexed borrower, address indexed backer, uint256 amount, string why)",
  "event PriceDisagree(uint256 feedPrice, uint256 poolPrice, uint256 feedAge)",
  "error NoDebt()",
  "error NotPending()",
  "error NotActive()",
  "error OverCap(uint256 cap)",
  "error BelowMin()",
  "error WrongBacker()",
  "error Healthy(uint256 hf)",
  "error Cooldown()",
  "error RepayFailed(uint256 code)",
  "error NotReleasable()",
  "error NotExpired()",
  "error Reentrant()",
  "error TransferFailed()",
  "error NoCollateral()",
  "error ZeroAmount()",
  "error TipTooHigh()",
  "error BadParams()",
  "error PoolDisagrees()",
  "error FeedStaleUncorroborated(uint256 age, uint256 feedPrice, uint256 poolPrice)",
  "error BadFeed()",
  "error BadPool()",
]);

export const qTokenAbi = parseAbi([
  "function borrowBalanceStored(address account) view returns (uint256)",
  "function getCash() view returns (uint256)",
  "function underlying() view returns (address)",
  "event Borrow(address borrower, uint256 borrowAmount, uint256 accountBorrows, uint256 totalBorrows)",
  "event RepayBorrow(address payer, address borrower, uint256 repayAmount, uint256 accountBorrows, uint256 totalBorrows)",
  "event LiquidateBorrow(address liquidator, address borrower, uint256 repayAmount, address qTokenCollateral, uint256 seizeTokens)",
]);

export const comptrollerAbi = parseAbi([
  "function markets(address qToken) view returns (bool isListed, uint256 collateralFactorMantissa)",
]);

export const feedAbi = parseAbi([
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
  "function decimals() view returns (uint8)",
]);

export const pairAbi = parseAbi([
  "function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)",
  "function token0() view returns (address)",
  "function token1() view returns (address)",
]);
