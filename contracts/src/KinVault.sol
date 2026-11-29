// SPDX-License-Identifier: MIT
// File: contracts/src/KinVault.sol
pragma solidity 0.8.24;

import {IERC20, IQToken, IComptroller, IFeed, IPair, IRouter} from "./interfaces/IQie.sol";
import {PriceGuard} from "./PriceGuard.sol";

/// KinVault: one contract, five layers. L1 price guard (library), L3 pledge, swap, activate, release, refund,
/// L4 narrow rescue executor (only external value call: qQUSDC.repayBorrowBehalf), L5 events plus the records
/// mapping that sets the next pledge cap. No owner, no admin, no upgrade path, no pause, no setter after the
/// constructor, and no function takes a destination for pledged funds.
contract KinVault {
    struct Pledge {
        address backer;
        uint128 amount; // QUSDC, 6 decimals
        uint40 expiry; // pending: creation + 7 days, active: activation + 30 days
        uint40 lastRescue;
        bool active;
    }

    struct Record {
        uint32 rescued;
        uint32 released;
        uint128 repaid;
    }

    struct Params {
        address qusdc;
        address qQusdc;
        address qWqie;
        address comptroller;
        address router;
        address feed;
        address pair;
        address wqie;
        uint256 tipBps; // paid to the rescue caller, from the pledge (max 1000)
        uint256 triggerHf; // rescue allowed below this guarded health (1e18)
        uint256 targetHf; // repay just enough to reach this (1e18)
        uint256 cooldown; // seconds between rescues of one borrower
        uint256 maxFeedAge; // seconds
        uint256 bandBps; // feed vs pool tolerance
        uint256 slippageBps; // swap tolerance under the guarded price
        uint256 baseCap; // QUSDC (6 dec) cap for an unknown borrower
        uint256 capStep; // extra cap per standing-record entry (max 10 entries)
        uint256 minPledge; // QUSDC (6 dec) smallest single pledge or top-up
    }

    IERC20 public immutable qusdc;
    IQToken public immutable qQusdc;
    IQToken public immutable qWqie;
    IComptroller public immutable comptroller;
    IRouter public immutable router;
    IFeed public immutable feed;
    IPair public immutable pair;
    address public immutable wqie;
    bool public immutable wqieIsToken0;

    uint256 public immutable tipBps;
    uint256 public immutable triggerHf;
    uint256 public immutable targetHf;
    uint256 public immutable cooldown;
    uint256 public immutable maxFeedAge;
    uint256 public immutable bandBps;
    uint256 public immutable slippageBps;
    uint256 public immutable baseCap;
    uint256 public immutable capStep;
    uint256 public immutable minPledge;
    uint256 public constant PENDING_TTL = 7 days;
    uint256 public constant ACTIVE_TTL = 30 days;

    mapping(address => Pledge) public pledges;
    mapping(address => Record) public records;
    uint256 private locked = 1;

    event Pledged(address indexed borrower, address indexed backer, uint256 amount, uint256 qieIn);
    event Activated(address indexed borrower, uint256 debt);
    event Rescued(address indexed borrower, address indexed caller, uint256 repaid, uint256 tip, uint256 debtAfter);
    event Released(address indexed borrower, address indexed backer, uint256 amount, string why);
    event PriceDisagree(uint256 feedPrice, uint256 poolPrice, uint256 feedAge);

    error NoDebt();
    error NotPending();
    error NotActive();
    error OverCap(uint256 cap);
    error BelowMin();
    error WrongBacker();
    error Healthy(uint256 hf);
    error Cooldown();
    error RepayFailed(uint256 code);
    error NotReleasable();
    error NotExpired();
    error Reentrant();
    error TransferFailed();
    error NoCollateral();
    error ZeroAmount();
    error TipTooHigh();
    error BadParams();
    error PoolDisagrees();

    modifier nonReentrant() {
        if (locked != 1) revert Reentrant();
        locked = 2;
        _;
        locked = 1;
    }

    constructor(Params memory p) {
        if (p.tipBps > 1000) revert TipTooHigh();
        if (p.triggerHf > p.targetHf || p.targetHf == 0 || p.bandBps > 10_000 || p.slippageBps > 10_000) {
            revert BadParams();
        }
        // every cap must fit the uint128 pledge amount
        if (p.baseCap + 10 * p.capStep > type(uint128).max) revert BadParams();
        address t0 = IPair(p.pair).token0();
        address t1 = IPair(p.pair).token1();
        bool forward = t0 == p.wqie && t1 == p.qusdc;
        if (!forward && !(t0 == p.qusdc && t1 == p.wqie)) revert BadParams();

        qusdc = IERC20(p.qusdc);
        qQusdc = IQToken(p.qQusdc);
        qWqie = IQToken(p.qWqie);
        comptroller = IComptroller(p.comptroller);
        router = IRouter(p.router);
        feed = IFeed(p.feed);
        pair = IPair(p.pair);
        wqie = p.wqie;
        wqieIsToken0 = forward;
        tipBps = p.tipBps;
        triggerHf = p.triggerHf;
        targetHf = p.targetHf;
        cooldown = p.cooldown;
        maxFeedAge = p.maxFeedAge;
        bandBps = p.bandBps;
        slippageBps = p.slippageBps;
        baseCap = p.baseCap;
        capStep = p.capStep;
        minPledge = p.minPledge;
    }

    // ---------------------------------------------------------------- pledge (L3)
    function pledgeQUSDC(address borrower, uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        _pull(msg.sender, amount);
        _addPledge(borrower, msg.sender, amount, 0);
    }

    /// Swap QIE to QUSDC through QIEDEX behind a minOut derived from the L1 worse-of price.
    function pledgeQIE(address borrower) external payable nonReentrant {
        if (msg.value == 0) revert ZeroAmount();
        PriceGuard.Reading memory r = _price();
        if (r.disagree) revert PoolDisagrees();
        uint256 minOut = msg.value * r.price / 1e30 * (10_000 - slippageBps) / 10_000;
        address[] memory path = new address[](2);
        path[0] = wqie;
        path[1] = address(qusdc);
        uint256 before = qusdc.balanceOf(address(this));
        router.swapExactETHForTokens{value: msg.value}(minOut, path, address(this), block.timestamp);
        uint256 got = qusdc.balanceOf(address(this)) - before;
        _addPledge(borrower, msg.sender, got, msg.value);
    }

    function _addPledge(address borrower, address backer, uint256 amount, uint256 qieIn) internal {
        if (amount < minPledge) revert BelowMin();
        Pledge storage p = pledges[borrower];
        if (p.amount != 0 && p.backer != backer) revert WrongBacker();
        uint256 total = uint256(p.amount) + amount;
        uint256 c = pledgeCap(borrower);
        if (total > c) revert OverCap(c);
        p.backer = backer;
        p.amount = uint128(total);
        p.expiry = uint40(block.timestamp + (p.active ? ACTIVE_TTL : PENDING_TTL));
        emit Pledged(borrower, backer, amount, qieIn);
    }

    /// L5 read: an unknown borrower gets baseCap, each Rescued or Released entry adds capStep (max 10 entries).
    function pledgeCap(address borrower) public view returns (uint256) {
        Record memory r = records[borrower];
        uint256 n = uint256(r.rescued) + r.released;
        return baseCap + capStep * (n > 10 ? 10 : n);
    }

    // ------------------------------------------------------------ activation
    /// Never trust a borrow receipt (a failed borrow returns code 3 without reverting): read the debt.
    function activate(address borrower) external {
        Pledge storage p = pledges[borrower];
        if (p.amount == 0 || p.active || block.timestamp >= p.expiry) revert NotPending();
        uint256 debt = qQusdc.borrowBalanceStored(borrower);
        if (debt == 0) revert NoDebt();
        p.active = true;
        p.expiry = uint40(block.timestamp + ACTIVE_TTL);
        emit Activated(borrower, debt);
    }

    /// After expiry (7 days pending, 30 days active) anyone may return the remainder to the backer.
    function refund(address borrower) external nonReentrant {
        Pledge memory p = pledges[borrower];
        if (p.amount == 0) revert NotPending();
        if (block.timestamp < p.expiry) revert NotExpired();
        delete pledges[borrower];
        _push(p.backer, p.amount);
        emit Released(borrower, p.backer, p.amount, "expired");
    }

    /// The borrower frees their slot, pending or active (a stranger can activate a squat); the stake returns to its backer.
    function declinePending() external nonReentrant {
        Pledge memory p = pledges[msg.sender];
        if (p.amount == 0) revert NotPending();
        delete pledges[msg.sender];
        _push(p.backer, p.amount);
        emit Released(msg.sender, p.backer, p.amount, "declined");
    }

    // ---------------------------------------------------------------- health (L1 reads)
    function guardedPrice()
        external
        view
        returns (uint256 price, uint256 feedPrice, uint256 poolPrice, uint256 feedAge, bool disagree)
    {
        PriceGuard.Reading memory r = PriceGuard.read(feed, pair, wqieIsToken0, maxFeedAge, bandBps);
        return (r.price, r.feedPrice, r.poolPrice, r.age, r.disagree);
    }

    /// Health factor (1e18) of a qWQIE-collateral / QUSDC-debt position on the guarded (worse) price.
    function health(address borrower) public view returns (uint256 hf, uint256 debt) {
        debt = qQusdc.borrowBalanceStored(borrower);
        if (debt == 0) return (type(uint256).max, 0);
        PriceGuard.Reading memory r = PriceGuard.read(feed, pair, wqieIsToken0, maxFeedAge, bandBps);
        hf = _limit(borrower, r.price) * 1e18 / debt;
    }

    /// Exactly what rescue(borrower) would do right now, without reverting on guard or collateral failures.
    /// allowed is true only when rescue would succeed up to QIELend's own return code.
    function previewRescue(address borrower)
        external
        view
        returns (uint256 hf, uint256 debt, uint256 repaid, uint256 tip, bool allowed)
    {
        debt = qQusdc.borrowBalanceStored(borrower);
        if (debt == 0) return (type(uint256).max, 0, 0, 0, false);
        uint256 price;
        try this.guardedPrice() returns (uint256 guarded, uint256, uint256, uint256, bool) {
            price = guarded;
        } catch {
            return (0, debt, 0, 0, false);
        }
        (uint256 limit, bool ok) = _borrowLimit(borrower, price);
        if (!ok) return (0, debt, 0, 0, false);
        hf = limit * 1e18 / debt;
        Pledge memory p = pledges[borrower];
        if (hf < triggerHf) (repaid, tip) = _plan(p.amount, debt, limit);
        allowed = p.active && block.timestamp >= uint256(p.lastRescue) + cooldown && repaid != 0;
    }

    function _borrowLimit(address borrower, uint256 price) internal view returns (uint256 limit, bool ok) {
        if (!comptroller.checkMembership(borrower, address(qWqie))) return (0, false);
        (, uint256 cf) = comptroller.markets(address(qWqie));
        uint256 qie = qWqie.balanceOf(borrower) * qWqie.exchangeRateStored() / 1e18;
        // qie (1e18) * price (1e18 USD per QIE) / 1e30 gives QUSDC units (6 dec)
        return (qie * price / 1e30 * cf / 1e18, true);
    }

    function _limit(address borrower, uint256 price) internal view returns (uint256 limit) {
        bool ok;
        (limit, ok) = _borrowLimit(borrower, price);
        if (!ok) revert NoCollateral();
    }

    /// Repay just enough to bring debt down to limit / targetHf, never more than the pledge net of tip.
    function _plan(uint256 pledged, uint256 debt, uint256 limit) internal view returns (uint256 repaid, uint256 tip) {
        uint256 floorDebt = limit * 1e18 / targetHf;
        uint256 need = debt > floorDebt ? debt - floorDebt : 0;
        uint256 maxRepay = pledged * 10_000 / (10_000 + tipBps);
        repaid = need > maxRepay ? maxRepay : need;
        tip = repaid * tipBps / 10_000;
    }

    // ---------------------------------------------------------------- rescue (L4)
    /// Callable by anyone. The only external call that moves funds is qQUSDC.repayBorrowBehalf for the bound borrower.
    function rescue(address borrower) external nonReentrant returns (uint256 repaid, uint256 tip) {
        Pledge storage p = pledges[borrower];
        if (!p.active) revert NotActive();
        if (block.timestamp < uint256(p.lastRescue) + cooldown) revert Cooldown();

        PriceGuard.Reading memory r = _price();
        uint256 debt = qQusdc.borrowBalanceStored(borrower);
        if (debt == 0) revert NoDebt();
        uint256 limit = _limit(borrower, r.price);
        uint256 hf = limit * 1e18 / debt;
        if (hf >= triggerHf) revert Healthy(hf);

        (repaid, tip) = _plan(p.amount, debt, limit);
        if (repaid == 0) revert ZeroAmount();

        uint256 spent = repaid + tip;
        if (spent == p.amount) {
            delete pledges[borrower];
        } else {
            p.amount -= uint128(spent);
            p.lastRescue = uint40(block.timestamp);
        }
        records[borrower].rescued += 1;
        records[borrower].repaid += uint128(repaid);

        uint256 bal = qusdc.balanceOf(address(this));
        qusdc.approve(address(qQusdc), repaid);
        uint256 code = qQusdc.repayBorrowBehalf(borrower, repaid);
        if (code != 0) revert RepayFailed(code);
        if (bal - qusdc.balanceOf(address(this)) != repaid) revert RepayFailed(type(uint256).max);

        if (tip != 0) _push(msg.sender, tip);
        emit Rescued(borrower, msg.sender, repaid, tip, qQusdc.borrowBalanceStored(borrower));
    }

    // --------------------------------------------------------------- release
    /// Early release to the backer once the loan is fully repaid. Anyone may trigger; funds go only to the backer.
    function release(address borrower) external nonReentrant {
        Pledge memory p = pledges[borrower];
        if (!p.active) revert NotActive();
        if (qQusdc.borrowBalanceStored(borrower) != 0) revert NotReleasable();
        delete pledges[borrower];
        records[borrower].released += 1;
        _push(p.backer, p.amount);
        emit Released(borrower, p.backer, p.amount, "repaid");
    }

    // -------------------------------------------------------------- internals
    function _price() internal returns (PriceGuard.Reading memory r) {
        r = PriceGuard.read(feed, pair, wqieIsToken0, maxFeedAge, bandBps);
        if (r.disagree) emit PriceDisagree(r.feedPrice, r.poolPrice, r.age);
    }

    function _pull(address from, uint256 amount) internal {
        (bool ok, bytes memory d) =
            address(qusdc).call(abi.encodeWithSelector(0x23b872dd, from, address(this), amount));
        if (!ok || (d.length != 0 && !abi.decode(d, (bool)))) revert TransferFailed();
    }

    function _push(address to, uint256 amount) internal {
        (bool ok, bytes memory d) = address(qusdc).call(abi.encodeWithSelector(0xa9059cbb, to, amount));
        if (!ok || (d.length != 0 && !abi.decode(d, (bool)))) revert TransferFailed();
    }
}
