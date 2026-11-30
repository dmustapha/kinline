// SPDX-License-Identifier: MIT
// File: contracts/test/StressFork.t.sol
// hackathon-stress adversarial fork suite. Every test here drives the DEPLOYED KinVault bytecode at
// 0xedf560be4cd840f4cf1b31f980567e9ee9d67873 as-is (no `new KinVault`), on a mainnet fork pinned to block 12271465,
// so the immutables, the parameter set and the code a judge can call are the ones under attack. Fork-local only:
// nothing is broadcast. contracts/src is untouched; contract-bound findings are pinned here with their loss bound.
// TEST DEVICES (labelled where used): the debt READ of synthetic borrowers is mocked (they hold no real QIELend loan),
// the feed or pool is mocked only where a test needs a price the live chain does not show right now, and qQUSDC
// repayBorrowBehalf is mocked to return QIELend's no-revert failure codes. The real borrower, router, pool, market and
// token are used everywhere else.
// Run: forge test --fork-url https://rpc5mainnet.qie.digital --match-contract StressFork
pragma solidity 0.8.24;

import {Test, Vm} from "forge-std/Test.sol";
import {VmSafe} from "forge-std/Vm.sol";
import {KinVault} from "../src/KinVault.sol";
import {PriceGuard} from "../src/PriceGuard.sol";
import {IERC20, IQToken, IFeed, IPair} from "../src/interfaces/IQie.sol";

interface IRouterS {
    function swapExactETHForTokens(uint256, address[] calldata, address, uint256) external payable returns (uint256[] memory);
    function swapExactTokensForETH(uint256, uint256, address[] calldata, address, uint256) external returns (uint256[] memory);
}

/// A caller contract that presses rescue and keeps whatever tip arrives (tip routing to a contract caller).
contract TipCatcher {
    function press(KinVault v, address borrower) external returns (uint256 repaid, uint256 tip) {
        return v.rescue(borrower);
    }
}

/// Hostile stand-in etched over the QUSDC address (TEST DEVICE): a token that tries to re-enter the deployed vault on
/// every transfer and transferFrom, records what the re-entry answered, and then completes the transfer. Its balances
/// live in its own mapping (the real token's storage is not used), so the vault's balance-delta checks still apply.
contract HostileToken {
    mapping(address => uint256) public bal;
    mapping(address => mapping(address => uint256)) public allowance;
    address public vault;
    address public target;
    uint8 public mode; // 1 rescue, 2 refund, 3 release, 4 declinePending, 5 pledgeQUSDC, 6 activate
    uint256 public attempts;
    uint256 public reentered; // successful re-entries (must stay 0 for the locked functions)
    bytes4 public lastError;

    function setup(address v, address t, uint8 m) external {
        vault = v;
        target = t;
        mode = m;
        attempts = 0;
        reentered = 0;
        lastError = bytes4(0);
    }

    function mintTo(address to, uint256 amount) external {
        bal[to] += amount;
    }

    function balanceOf(address a) external view returns (uint256) {
        return bal[a];
    }

    function approve(address s, uint256 a) external returns (bool) {
        allowance[msg.sender][s] = a;
        return true;
    }

    function transfer(address to, uint256 a) external returns (bool) {
        _poke();
        require(bal[msg.sender] >= a, "bal");
        bal[msg.sender] -= a;
        bal[to] += a;
        return true;
    }

    function transferFrom(address from, address to, uint256 a) external returns (bool) {
        _poke();
        require(bal[from] >= a && allowance[from][msg.sender] >= a, "allow");
        allowance[from][msg.sender] -= a;
        bal[from] -= a;
        bal[to] += a;
        return true;
    }

    function _poke() internal {
        if (mode == 0 || msg.sender != vault) return;
        attempts++;
        bytes memory call;
        if (mode == 1) call = abi.encodeCall(KinVault.rescue, (target));
        else if (mode == 2) call = abi.encodeCall(KinVault.refund, (target));
        else if (mode == 3) call = abi.encodeCall(KinVault.release, (target));
        else if (mode == 4) call = abi.encodeCall(KinVault.declinePending, ());
        else if (mode == 5) call = abi.encodeCall(KinVault.pledgeQUSDC, (target, 1));
        else call = abi.encodeCall(KinVault.activate, (target));
        (bool ok, bytes memory err) = vault.call(call);
        if (ok) reentered++;
        else if (err.length >= 4) lastError = bytes4(err);
    }
}

contract StressForkTest is Test {
    address constant VAULT = 0xEDf560Be4Cd840f4Cf1b31f980567e9Ee9D67873;
    address constant QUSDC = 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5;
    address constant QQUSDC = 0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542;
    address constant QWQIE = 0x25A9bD97C90161A622a75A4Fd87ea0e7507324CA;
    address constant COMP = 0x69a31E3D361C69B37463aa67Ef93067dC760fBD4;
    address constant ROUTER = 0x08cd2e72e156D8563B4351eb4065C262A9f553Ef;
    address constant WQIE = 0x0087904D95BEe9E5F24dc8852804b547981A9139;
    address constant FEED = 0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17;
    address constant PAIR = 0x73a3cCF7da7e473ed2e9994aE764f0E30f4e4DFe;
    address constant BORROWER = 0x8CdA928514D6F03A2F3B6d0c592bd45C92218300; // live QIELend debt, guarded hf 1.128
    address constant TEAM_A = 0x85dc8944ED69055938B61a5b6478045Dffca47dF;
    uint256 constant PIN = 12271465;

    KinVault v = KinVault(VAULT);
    address backer = address(0xB0B);
    address stranger = address(0x5757);
    address presser = address(0xCAFE);

    function setUp() public {
        vm.createSelectFork("https://rpc5mainnet.qie.digital", PIN);
    }

    // ------------------------------------------------------------------ helpers
    function _fund(address who, uint256 amt) internal {
        deal(QUSDC, who, IERC20(QUSDC).balanceOf(who) + amt);
        vm.prank(who);
        IERC20(QUSDC).approve(VAULT, type(uint256).max);
    }

    function _pledge(address who, address borrower, uint256 amt) internal {
        _fund(who, amt);
        vm.prank(who);
        v.pledgeQUSDC(borrower, amt);
    }

    function _amount(address borrower) internal view returns (uint256 a) {
        (, a,,,) = v.pledges(borrower);
    }

    function _mockDebt(address borrower, uint256 debt) internal {
        vm.mockCall(QQUSDC, abi.encodeWithSelector(IQToken.borrowBalanceStored.selector, borrower), abi.encode(debt));
    }

    function _mockFeed(int256 answer, uint256 updatedAt) internal {
        vm.mockCall(FEED, abi.encodeWithSelector(IFeed.latestRoundData.selector), abi.encode(uint80(1), answer, uint256(0), updatedAt, uint80(1)));
    }

    /// TEST DEVICE: scale both price opinions so BORROWER sits at the given guarded health (the live chain shows 1.128).
    function _setHealth(uint256 targetHf) internal {
        (uint256 hf,) = v.health(BORROWER);
        (, int256 ans,,,) = IFeed(FEED).latestRoundData();
        (uint112 r0, uint112 r1,) = IPair(PAIR).getReserves();
        _mockFeed(int256(uint256(ans) * targetHf / hf), block.timestamp);
        vm.mockCall(PAIR, abi.encodeWithSelector(IPair.getReserves.selector), abi.encode(r0, uint112(uint256(r1) * targetHf / hf), uint32(0)));
    }

    function _dump(address who, uint256 qie) internal returns (uint256 got) {
        vm.deal(who, who.balance + qie);
        address[] memory path = new address[](2);
        path[0] = WQIE;
        path[1] = QUSDC;
        vm.prank(who);
        uint256[] memory out = IRouterS(ROUTER).swapExactETHForTokens{value: qie}(0, path, who, block.timestamp);
        got = out[out.length - 1];
    }

    function _sellUsdc(address who, uint256 usdc) internal returns (uint256 qieOut) {
        address[] memory path = new address[](2);
        path[0] = QUSDC;
        path[1] = WQIE;
        vm.startPrank(who);
        IERC20(QUSDC).approve(ROUTER, usdc);
        uint256[] memory out = IRouterS(ROUTER).swapExactTokensForETH(usdc, 0, path, who, block.timestamp);
        vm.stopPrank();
        qieOut = out[out.length - 1];
    }

    // ================================================================ S0 deployed bytecode as-is
    function test_S0_deployed_bytecode_parameters_and_no_hidden_entrypoints() public {
        assertGt(VAULT.code.length, 0, "the vault is deployed at the pinned block");
        assertEq(address(v.qusdc()), QUSDC);
        assertEq(address(v.qQusdc()), QQUSDC);
        assertEq(address(v.qWqie()), QWQIE);
        assertEq(address(v.comptroller()), COMP);
        assertEq(address(v.router()), ROUTER);
        assertEq(address(v.feed()), FEED);
        assertEq(address(v.pair()), PAIR);
        assertEq(v.wqie(), WQIE);
        assertEq(v.tipBps(), 500);
        assertEq(v.triggerHf(), 1.25e18);
        assertEq(v.targetHf(), 1.5e18);
        assertEq(v.cooldown(), 3600);
        assertEq(v.maxFeedAge(), 24 hours);
        assertEq(v.bandBps(), 500);
        assertEq(v.slippageBps(), 200);
        assertEq(v.baseCap(), 500_000);
        assertEq(v.capStep(), 500_000);
        assertEq(v.minPledge(), 50_000);
        // admin-class selectors a drainer would look for are absent: no fallback, no receive, every one reverts
        bytes4[8] memory probes = [
            bytes4(keccak256("owner()")), bytes4(keccak256("transferOwnership(address)")), bytes4(keccak256("withdraw(address,uint256)")),
            bytes4(keccak256("upgradeTo(address)")), bytes4(keccak256("pause()")), bytes4(keccak256("sweep(address)")),
            bytes4(keccak256("setParams(uint256)")), bytes4(keccak256("execute(address,bytes)"))
        ];
        for (uint256 i = 0; i < probes.length; i++) {
            (bool ok,) = VAULT.call(abi.encodeWithSelector(probes[i], address(this), uint256(1)));
            assertFalse(ok, "an admin-class selector answered");
        }
        vm.deal(address(this), 1 ether);
        (bool sent,) = VAULT.call{value: 1 ether}("");
        assertFalse(sent, "plain QIE sent to the vault is refused (no receive)");
        // the pinned live state: no pledge is open, the vault holds nothing, TEAM-A's record is the real rescue
        assertEq(IERC20(QUSDC).balanceOf(VAULT), 0, "vault balance equals the sum of live pledges (0)");
        (uint32 rescued, uint32 released, uint128 repaid) = v.records(TEAM_A);
        assertEq(rescued, 1);
        assertEq(released, 1);
        assertEq(repaid, 45640);
    }

    // ================================================================ S1 pool dump and pump around a rescue
    /// Sandwich: dump QIE into the thin pool, press rescue, buy back. The attacker's take is the tip only and the
    /// round trip loses money; past the 5 percent band the stale feed makes the guard refuse (fail closed).
    /// forge-config: default.fuzz.runs = 24
    function testFuzz_S1a_dump_sandwich_is_unprofitable_and_bounded(uint256 dumpQie) public {
        _sandwich(bound(dumpQie, 10e18, 3_000e18));
    }

    /// Fixed points so both branches are proven, not just reachable: inside the band the rescue proceeds, past it the
    /// stale feed refuses.
    function test_S1a_fixed_points_inside_and_outside_the_band() public {
        uint256 snap = vm.snapshotState();
        assertTrue(_sandwich(300e18), "a 300 QIE dump (about 2 percent price move) still lets the rescue run");
        vm.revertToState(snap);
        assertFalse(_sandwich(2_500e18), "a 2,500 QIE dump (about 16 percent) is refused by the guard");
    }

    function _sandwich(uint256 dumpQie) internal returns (bool proceeded) {
        _pledge(backer, BORROWER, 500_000);
        v.activate(BORROWER);
        address mev = address(0x3E7);
        uint256 debtBefore = IQToken(QQUSDC).borrowBalanceStored(BORROWER);
        uint256 usdcFromDump = _dump(mev, dumpQie);
        uint256 cashBefore = IERC20(QUSDC).balanceOf(QQUSDC);
        vm.prank(mev);
        try v.rescue(BORROWER) returns (uint256 repaid, uint256 tip) {
            assertLe(repaid + tip, 500_000, "never above the pledge");
            assertEq(tip, repaid * 500 / 10_000, "tip is exactly tipBps of the repay");
            assertEq(IERC20(QUSDC).balanceOf(QQUSDC) - cashBefore, repaid, "every repaid unit lands in the market for this borrower");
            // the stored debt falls by the repay minus the interest the market accrues first (stale borrowBalanceStored)
            assertLe(debtBefore - IQToken(QQUSDC).borrowBalanceStored(BORROWER), repaid, "never more than the repay leaves the debt");
            assertEq(IERC20(QUSDC).balanceOf(mev), usdcFromDump + tip, "the attacker receives the tip and nothing else");
            proceeded = true;
        } catch (bytes memory err) {
            assertEq(bytes4(err), PriceGuard.FeedStaleUncorroborated.selector, "only the stale-and-disagree guard refuses");
            assertEq(_amount(BORROWER), 500_000, "a refused rescue moves nothing");
        }
        uint256 qieBack = _sellUsdc(mev, IERC20(QUSDC).balanceOf(mev));
        assertLt(qieBack, dumpQie, "the sandwich round trip loses QIE: the 0.3 percent fees on both legs exceed a cents tip");
    }

    /// Pump the pool far above the stale feed: the guard refuses the rescue (liveness grief, no funds move) and the
    /// preview reports not allowed instead of reverting, so the page and keeper never press into a revert.
    function test_S1b_pump_past_the_band_blocks_rescue_without_moving_funds() public {
        _pledge(backer, BORROWER, 500_000);
        v.activate(BORROWER);
        address pumper = address(0xB00F);
        deal(QUSDC, pumper, 600e6);
        _sellUsdc(pumper, 600e6); // about 13 percent of the QUSDC side
        (,,,, bool disagree) = _guardedNoRevert();
        assertTrue(disagree, "the pool now disagrees with the feed");
        vm.prank(presser);
        vm.expectPartialRevert(PriceGuard.FeedStaleUncorroborated.selector);
        v.rescue(BORROWER);
        (,,,, bool allowed) = v.previewRescue(BORROWER);
        assertFalse(allowed, "preview says not allowed, it does not revert");
        assertEq(_amount(BORROWER), 500_000);
    }

    function _guardedNoRevert() internal view returns (uint256, uint256, uint256, uint256, bool) {
        (uint256 feedP, uint256 age) = (0, 0);
        (, int256 ans,, uint256 upd,) = IFeed(FEED).latestRoundData();
        feedP = uint256(ans) * 1e10;
        age = block.timestamp - upd;
        (uint112 r0, uint112 r1,) = IPair(PAIR).getReserves();
        uint256 poolP = uint256(r1) * 1e30 / uint256(r0);
        (uint256 hi, uint256 lo) = feedP > poolP ? (feedP, poolP) : (poolP, feedP);
        return (lo, feedP, poolP, age, (hi - lo) * 10_000 > hi * 500);
    }

    /// pledgeQIE sandwich: whatever the pre-dump, the backer either gets at least feed * 0.95 * 0.98 of value
    /// or the call reverts and keeps the QIE. Quantified loss bound: 6.9 percent of the swapped value against the feed.
    /// forge-config: default.fuzz.runs = 24
    function testFuzz_S1c_pledgeQIE_sandwich_loss_bound(uint256 dumpQie) public {
        dumpQie = bound(dumpQie, 0, 3_000e18);
        if (dumpQie >= 1e18) _dump(address(0x3E7), dumpQie); // below 1 QIE the pool pays out nothing to dump with
        (, int256 ans,,,) = IFeed(FEED).latestRoundData();
        uint256 value = 2e18;
        vm.deal(backer, value);
        vm.prank(backer);
        try v.pledgeQIE{value: value}(BORROWER) {
            uint256 got = _amount(BORROWER);
            uint256 floor = value * uint256(ans) * 1e10 / 1e30 * 9500 / 10_000 * 9800 / 10_000;
            assertGe(got, floor, "the backer never receives less than the feed-anchored floor");
        } catch (bytes memory err) {
            bytes4 s = bytes4(err);
            assertTrue(s == KinVault.PoolDisagrees.selector || s == PriceGuard.FeedStaleUncorroborated.selector || s == KinVault.BelowMin.selector || err.length == 0 || s == 0x08c379a0, "refusal reason");
            assertEq(backer.balance, value, "a refused QIE pledge returns the QIE");
        }
    }

    // ================================================================ S2 stale and broken feed
    function test_S2_feed_boundaries_fail_closed_and_preview_never_reverts() public {
        _pledge(backer, BORROWER, 500_000);
        v.activate(BORROWER);
        (, int256 ans,,,) = IFeed(FEED).latestRoundData();
        int256 far = ans * 3; // disagrees with the pool by far more than the band
        int256[4] memory answers = [far, far, int256(0), int256(-1)];
        uint256[4] memory ages = [uint256(24 hours), 24 hours + 1, 10, 10];
        for (uint256 i = 0; i < 4; i++) {
            _mockFeed(answers[i], block.timestamp - ages[i]);
            (,,,, bool allowed) = v.previewRescue(BORROWER); // never reverts
            uint256 snap = vm.snapshotState();
            vm.prank(presser);
            (bool ok,) = VAULT.call(abi.encodeCall(KinVault.rescue, (BORROWER)));
            if (i == 0) {
                assertTrue(ok, "age exactly 24 h is fresh: rescue proceeds on the worse (pool) price");
                assertTrue(allowed);
            } else {
                assertFalse(ok, "stale-and-disagree, zero and negative answers refuse");
                assertFalse(allowed);
                assertEq(_amount(BORROWER), 500_000);
            }
            vm.revertToState(snap);
        }
        _mockFeed(ans, block.timestamp + 1); // a feed time in the future
        vm.expectRevert(PriceGuard.BadFeed.selector);
        v.guardedPrice();
        vm.mockCall(PAIR, abi.encodeWithSelector(IPair.getReserves.selector), abi.encode(uint112(0), uint112(1), uint32(0)));
        _mockFeed(ans, block.timestamp);
        vm.expectRevert(PriceGuard.BadPool.selector);
        v.guardedPrice();
    }

    // ================================================================ S3 double rescue and cooldown bypass
    function test_S3a_cooldown_boundary_on_one_slot() public {
        _pledge(backer, BORROWER, 500_000);
        v.activate(BORROWER);
        vm.prank(presser);
        v.rescue(BORROWER);
        vm.prank(stranger);
        vm.expectRevert(KinVault.Cooldown.selector);
        v.rescue(BORROWER); // same block, other caller
        vm.warp(block.timestamp + 3599);
        _setHealth(1.1e18);
        vm.expectRevert(KinVault.Cooldown.selector);
        v.rescue(BORROWER);
        vm.warp(block.timestamp + 1);
        _setHealth(1.1e18);
        vm.prank(presser);
        (uint256 repaid,) = v.rescue(BORROWER);
        assertGt(repaid, 0, "exactly one cooldown later the slot can be rescued again");
    }

    /// Bypass variants beyond debug W5: decline then re-pledge, and refund then re-pledge. Each needs a NEW pledge from
    /// a backer plus a new activation, and the extra spend is bounded by that new pledge (repay + tip <= new pledge).
    function test_S3b_cooldown_resets_with_a_new_slot_bounded_by_the_new_pledge() public {
        _pledge(backer, BORROWER, 500_000);
        v.activate(BORROWER);
        vm.prank(presser);
        v.rescue(BORROWER);
        vm.prank(BORROWER);
        v.declinePending(); // the borrower frees the slot, remainder returns to the backer
        _setHealth(1.1e18);
        address second = address(0xB0C);
        _pledge(second, BORROWER, 200_000);
        v.activate(BORROWER);
        vm.prank(presser);
        (uint256 repaid, uint256 tip) = v.rescue(BORROWER); // same block: no Cooldown, by construction
        assertLe(repaid + tip, 200_000, "the bypass can spend only the new pledge");
        // refund path: let the remainder expire, refund, re-pledge, rescue in the same block
        vm.warp(block.timestamp + 30 days);
        v.refund(BORROWER);
        _setHealth(1.1e18);
        _pledge(second, BORROWER, 100_000);
        v.activate(BORROWER);
        vm.prank(presser);
        (repaid, tip) = v.rescue(BORROWER);
        assertLe(repaid + tip, 100_000);
    }

    // ================================================================ S4 slot squatting, front-runs of pledge / activate / decline
    function test_S4_squat_frontrun_activate_and_decline_lose_nobody_money() public {
        address relative = address(0xA11CE);
        _fund(relative, 400_000);
        _pledge(stranger, BORROWER, 50_000); // front-runs the relative with the minimum
        vm.prank(relative);
        vm.expectRevert(KinVault.WrongBacker.selector);
        v.pledgeQUSDC(BORROWER, 400_000);
        assertEq(IERC20(QUSDC).balanceOf(relative), 400_000, "the refused relative keeps everything");
        v.activate(BORROWER); // anyone activates the squat (7 days become 30)
        vm.prank(BORROWER);
        v.declinePending(); // PD-10: decline also frees an active squat
        assertEq(IERC20(QUSDC).balanceOf(stranger), 50_000, "the squatter's stake comes back, the only cost is gas");
        vm.prank(relative);
        v.pledgeQUSDC(BORROWER, 400_000);
        // a rescue front-running the borrower's decline: the pledge still only repays the debt, the rest goes home
        v.activate(BORROWER);
        vm.prank(presser);
        (uint256 repaid, uint256 tip) = v.rescue(BORROWER);
        vm.prank(BORROWER);
        v.declinePending();
        assertEq(IERC20(QUSDC).balanceOf(relative), 400_000 - repaid - tip, "repay + tip + returned = pledge, exactly");
        assertEq(IERC20(QUSDC).balanceOf(VAULT), 0);
    }

    // ================================================================ S5 tip routing and borrower-controlled caller
    function test_S5_tip_goes_only_to_msg_sender_including_a_contract_caller() public {
        _pledge(backer, BORROWER, 500_000);
        v.activate(BORROWER);
        TipCatcher c = new TipCatcher();
        uint256 backerBefore = IERC20(QUSDC).balanceOf(backer);
        uint256 qBefore = IERC20(QUSDC).balanceOf(QQUSDC);
        vm.prank(stranger, stranger); // tx.origin is the stranger, msg.sender is the contract
        (uint256 repaid, uint256 tip) = c.press(v, BORROWER);
        assertEq(IERC20(QUSDC).balanceOf(address(c)), tip, "tip to msg.sender");
        assertEq(IERC20(QUSDC).balanceOf(stranger), 0, "never to tx.origin");
        assertEq(IERC20(QUSDC).balanceOf(backer), backerBefore, "the backer receives nothing at rescue time");
        assertEq(IERC20(QUSDC).balanceOf(QQUSDC) - qBefore, repaid, "the market receives exactly the repay");
        assertEq(IERC20(QUSDC).allowance(VAULT, QQUSDC), 0, "no allowance is left behind");
    }

    // ================================================================ S6 record gaming loops
    function test_S6_record_gaming_cap_ceiling_is_5_5_qusdc_and_costs_the_gamer_only_gas() public {
        address puppet = address(0x5C0C);
        for (uint256 i = 0; i < 12; i++) {
            _pledge(stranger, puppet, 50_000);
            _mockDebt(puppet, 1);
            v.activate(puppet);
            _mockDebt(puppet, 0);
            v.release(puppet);
        }
        assertEq(v.pledgeCap(puppet), 5_500_000, "saturates at baseCap + 10 steps");
        assertEq(IERC20(QUSDC).balanceOf(stranger), 12 * 50_000, "every looped stake came back");
        assertEq(IERC20(QUSDC).balanceOf(VAULT), 0);
    }

    // ================================================================ S7 QIELend codes that return without reverting
    function test_S7_every_failure_code_reverts_the_whole_rescue() public {
        _pledge(backer, BORROWER, 500_000);
        v.activate(BORROWER);
        uint256[6] memory codes = [uint256(1), 3, 9, 12, 13, 14];
        for (uint256 i = 0; i < codes.length; i++) {
            uint256 snap = vm.snapshotState();
            vm.mockCall(QQUSDC, abi.encodeWithSelector(IQToken.repayBorrowBehalf.selector), abi.encode(codes[i]));
            vm.prank(presser);
            vm.expectRevert(abi.encodeWithSelector(KinVault.RepayFailed.selector, codes[i]));
            v.rescue(BORROWER);
            assertEq(_amount(BORROWER), 500_000, "pledge untouched");
            (uint32 rescued,,) = v.records(BORROWER);
            assertEq(rescued, 0, "record untouched");
            assertEq(IERC20(QUSDC).balanceOf(presser), 0, "no tip on a failed repay");
            assertEq(IERC20(QUSDC).allowance(VAULT, QQUSDC), 0);
            vm.revertToState(snap);
        }
        // code 0 while nothing was pulled (a market that lies): the balance-delta check refuses
        vm.mockCall(QQUSDC, abi.encodeWithSelector(IQToken.repayBorrowBehalf.selector), abi.encode(uint256(0)));
        vm.prank(presser);
        vm.expectRevert(abi.encodeWithSelector(KinVault.RepayFailed.selector, type(uint256).max));
        v.rescue(BORROWER);
    }

    // ================================================================ S8 reentrancy
    /// With the REAL token, router, pair and market, no call reaches back into the vault during any write.
    function test_S8a_no_callback_into_the_vault_from_real_counterparties() public {
        _fund(backer, 500_000);
        vm.deal(backer, 3e18);
        vm.startStateDiffRecording();
        vm.prank(backer);
        v.pledgeQUSDC(BORROWER, 100_000);
        vm.prank(backer);
        v.pledgeQIE{value: 2e18}(BORROWER); // top-up through the real QIEDEX router and pair
        v.activate(BORROWER);
        vm.prank(presser);
        v.rescue(BORROWER); // real qQUSDC repayBorrowBehalf, real comptroller hooks
        vm.prank(BORROWER);
        v.declinePending();
        VmSafe.AccountAccess[] memory acc = vm.stopAndReturnStateDiff();
        uint256 vaultEntries;
        for (uint256 i = 0; i < acc.length; i++) {
            if (acc[i].account == VAULT && acc[i].kind == _callKind()) {
                assertTrue(acc[i].accessor != QUSDC && acc[i].accessor != ROUTER && acc[i].accessor != PAIR && acc[i].accessor != QQUSDC && acc[i].accessor != WQIE && acc[i].accessor != COMP, "a counterparty called back into the vault");
                vaultEntries++;
            }
        }
        assertGe(vaultEntries, 5, "the recorder saw the five top-level calls");
    }

    function _callKind() internal pure returns (VmSafe.AccountAccessKind) {
        return VmSafe.AccountAccessKind.Call;
    }

    /// A hostile token (etched over QUSDC) re-enters on every transfer of every write: the deployed lock refuses each
    /// re-entry with Reentrant, and activate (unlocked, view-only reads) cannot change any balance.
    function test_S8b_hostile_token_reentry_is_refused_by_the_deployed_lock() public {
        HostileToken impl = new HostileToken();
        vm.etch(QUSDC, address(impl).code); // its balance mapping shares slot 0 with the real token, so the market's cash reads
        HostileToken t = HostileToken(QUSDC);
        t.mintTo(backer, 2_000_000);
        uint256 start = t.balanceOf(backer);
        vm.prank(backer);
        t.approve(VAULT, type(uint256).max);
        t.setup(VAULT, BORROWER, 5); // transferFrom inside pledgeQUSDC re-enters pledgeQUSDC
        vm.prank(backer);
        v.pledgeQUSDC(BORROWER, 500_000);
        assertGt(t.attempts(), 0);
        assertEq(t.reentered(), 0);
        assertEq(t.lastError(), KinVault.Reentrant.selector);
        v.activate(BORROWER);
        uint8[4] memory modes = [uint8(1), 2, 4, 3]; // rescue (tip push), refund, decline, release
        for (uint256 i = 0; i < modes.length; i++) {
            uint256 snap = vm.snapshotState();
            t.setup(VAULT, BORROWER, modes[i]);
            if (modes[i] == 1) {
                vm.prank(presser);
                (, uint256 tip) = v.rescue(BORROWER); // the REAL market pulls the repay through the hostile transferFrom
                assertEq(t.balanceOf(presser), tip);
            } else if (modes[i] == 2) {
                vm.warp(block.timestamp + 31 days);
                v.refund(BORROWER);
            } else if (modes[i] == 4) {
                vm.prank(BORROWER);
                v.declinePending();
            } else {
                _mockDebt(BORROWER, 0);
                v.release(BORROWER);
            }
            assertGt(t.attempts(), 0, "the hostile token did try");
            assertEq(t.reentered(), 0, "no re-entry succeeded");
            assertEq(t.lastError(), KinVault.Reentrant.selector, "the deployed lock answered Reentrant");
            if (modes[i] != 1) assertEq(t.balanceOf(backer), start, "the backer got the whole pledge back exactly once");
            vm.revertToState(snap);
        }
    }

    // ================================================================ S9 dust pledges and rounding at the minimum
    function test_S9a_below_minimum_and_dust_qie_refused() public {
        _fund(stranger, 49_999);
        vm.prank(stranger);
        vm.expectRevert(KinVault.BelowMin.selector);
        v.pledgeQUSDC(BORROWER, 49_999);
        vm.prank(stranger);
        vm.expectRevert(KinVault.ZeroAmount.selector);
        v.pledgeQUSDC(BORROWER, 0);
        vm.deal(stranger, 1e15); // 0.001 QIE swaps to far below 0.05 QUSDC
        vm.prank(stranger);
        vm.expectRevert(KinVault.BelowMin.selector);
        v.pledgeQIE{value: 1e15}(BORROWER);
        assertEq(stranger.balance, 1e15, "the dust QIE is returned by the revert");
        vm.prank(stranger);
        vm.expectRevert(KinVault.ZeroAmount.selector);
        v.pledgeQIE{value: 0}(BORROWER);
    }

    /// Rounding: for any pledge and any debt, repay + tip never exceeds the pledge, the tip is the floor of 5 percent,
    /// the leftover is what the slot still records, and that leftover always comes home (decline) exactly.
    /// forge-config: default.fuzz.runs = 64
    function testFuzz_S9b_rounding_never_overspends_and_leftover_is_recoverable(uint256 amt, uint256 debt) public {
        amt = bound(amt, 50_000, 500_000);
        debt = bound(debt, 1, 2_000_000);
        _pledge(backer, BORROWER, amt);
        v.activate(BORROWER);
        _mockDebt(BORROWER, debt); // TEST DEVICE: the debt read only, through the deployed preview (same plan as rescue)
        (,, uint256 pRepaid, uint256 pTip, bool allowed) = v.previewRescue(BORROWER);
        vm.clearMockedCalls();
        assertLe(pRepaid + pTip, amt, "plan never above the pledge");
        assertEq(pTip, pRepaid * 500 / 10_000, "tip is the floor of tipBps");
        if (allowed) assertLe(pRepaid, debt, "never more than the debt");
        uint256 backerBefore = IERC20(QUSDC).balanceOf(backer);
        vm.prank(BORROWER);
        v.declinePending();
        assertEq(IERC20(QUSDC).balanceOf(backer) - backerBefore, amt, "the full pledge returns on decline");
    }

    /// The rounding tail: repeated maximal rescues shrink the slot until the remainder is too small to repay (ZeroAmount);
    /// it is not stuck, decline returns it, and repaid + tips + tail equals the pledge exactly.
    function test_S9c_unrepayable_tail_is_not_stuck_and_value_is_exact() public {
        _pledge(backer, BORROWER, 50_001);
        v.activate(BORROWER);
        uint256 out;
        bool zero;
        for (uint256 i = 0; i < 5 && _amount(BORROWER) > 0; i++) {
            _setHealth(0.2e18); // TEST DEVICE: deep under water, the plan wants the whole pledge
            uint256 left = _amount(BORROWER);
            vm.prank(presser);
            try v.rescue(BORROWER) returns (uint256 repaid, uint256 tip) {
                assertLe(repaid + tip, left);
                out += repaid + tip;
            } catch (bytes memory err) {
                assertEq(bytes4(err), KinVault.ZeroAmount.selector, "only the empty plan refuses");
                zero = true;
                break;
            }
            vm.warp(block.timestamp + 1 hours);
        }
        uint256 tail = _amount(BORROWER);
        assertLe(tail, 1, "rounding leaves at most one unit");
        if (tail > 0) {
            assertTrue(zero);
            uint256 before = IERC20(QUSDC).balanceOf(backer);
            vm.prank(BORROWER);
            v.declinePending();
            assertEq(IERC20(QUSDC).balanceOf(backer) - before, tail, "the tail comes home");
        }
        assertEq(out + tail, 50_001, "repaid + tips + tail = pledge");
        assertEq(IERC20(QUSDC).balanceOf(VAULT), 0);
    }

    // ================================================================ S10 expiry and refund races
    function test_S10_expiry_edges_and_same_block_refund_rescue_race_conserve_value() public {
        _pledge(backer, BORROWER, 500_000);
        (,, uint40 expiry,,) = v.pledges(BORROWER);
        vm.warp(uint256(expiry) - 1);
        vm.expectRevert(KinVault.NotExpired.selector);
        v.refund(BORROWER);
        vm.warp(expiry);
        vm.expectRevert(KinVault.NotPending.selector);
        v.activate(BORROWER); // activation closes at the expiry second
        vm.prank(stranger);
        v.refund(BORROWER); // refund opens at the expiry second; a stranger triggers it, the backer is paid
        assertEq(IERC20(QUSDC).balanceOf(stranger), 0);
        // active and expired: refund and rescue in either order inside one block both conserve the pledge
        _pledge(backer, BORROWER, 500_000);
        v.activate(BORROWER);
        (,, expiry,,) = v.pledges(BORROWER);
        vm.warp(expiry);
        _setHealth(1.1e18);
        uint256 b0 = IERC20(QUSDC).balanceOf(backer);
        uint256 snap = vm.snapshotState();
        vm.prank(presser);
        (uint256 repaid, uint256 tip) = v.rescue(BORROWER); // LIMITATIONS: rescue still works after expiry
        v.refund(BORROWER);
        assertEq(repaid + tip + IERC20(QUSDC).balanceOf(backer) - b0, 500_000, "rescue then refund: value conserved");
        vm.revertToState(snap);
        v.refund(BORROWER);
        vm.prank(presser);
        vm.expectRevert(KinVault.NotActive.selector);
        v.rescue(BORROWER);
        assertEq(IERC20(QUSDC).balanceOf(backer) - b0, 500_000, "refund then rescue: the whole pledge comes home");
    }

    // ================================================================ S11 authorization of every external write
    function test_S11_every_write_from_a_stranger_and_from_the_wrong_role() public {
        _pledge(backer, BORROWER, 500_000);
        uint256 vaultBal = IERC20(QUSDC).balanceOf(VAULT);
        // declinePending keys on msg.sender: neither the stranger nor the backer can touch the borrower's slot
        vm.prank(stranger);
        vm.expectRevert(KinVault.NotPending.selector);
        v.declinePending();
        vm.prank(backer);
        vm.expectRevert(KinVault.NotPending.selector);
        v.declinePending();
        // refund before expiry: nobody, including the backer
        vm.prank(backer);
        vm.expectRevert(KinVault.NotExpired.selector);
        v.refund(BORROWER);
        // release on a pending pledge, and on an active one with debt
        vm.prank(stranger);
        vm.expectRevert(KinVault.NotActive.selector);
        v.release(BORROWER);
        v.activate(BORROWER);
        vm.prank(stranger);
        vm.expectRevert(KinVault.NotReleasable.selector);
        v.release(BORROWER);
        // pledging into someone else's slot is refused; pledging with no allowance moves nothing
        _fund(stranger, 50_000);
        vm.prank(stranger);
        vm.expectRevert(KinVault.WrongBacker.selector);
        v.pledgeQUSDC(BORROWER, 50_000); // the slot belongs to the backer
        assertEq(IERC20(QUSDC).balanceOf(stranger), 50_000);
        vm.prank(address(0x5758));
        vm.expectRevert(KinVault.TransferFailed.selector);
        v.pledgeQUSDC(address(0xD00D), 50_000); // no balance, no allowance
        // a stranger's rescue pays the stranger the tip and the borrower's debt, never the stranger more
        address other = address(0x5759);
        vm.prank(other);
        (uint256 repaid, uint256 tip) = v.rescue(BORROWER);
        assertEq(IERC20(QUSDC).balanceOf(other), tip);
        assertEq(vaultBal - IERC20(QUSDC).balanceOf(VAULT), repaid + tip);
        // the borrower's own decline pays the backer, never the borrower
        uint256 borrowerBefore = IERC20(QUSDC).balanceOf(BORROWER);
        vm.prank(BORROWER);
        v.declinePending();
        assertEq(IERC20(QUSDC).balanceOf(BORROWER), borrowerBefore);
        assertEq(IERC20(QUSDC).balanceOf(VAULT), 0);
    }

    // ================================================================ S12 issuer trust (QUSDC admin burn)
    /// QUSDC is a plain AccessControl token (no proxy, no pause, no blacklist, but mint and burn(address,uint256) for a
    /// role). A burn of the vault's balance is outside the vault's control: the shortfall lands on the last exitor and the
    /// vault fails closed (TransferFailed), it never pays one backer with another's money beyond what it holds.
    function test_S12_external_balance_shock_fails_closed() public {
        _pledge(backer, BORROWER, 300_000);
        address b2 = address(0xB0C);
        _pledge(b2, address(0xD00D), 200_000);
        deal(QUSDC, VAULT, 450_000); // TEST DEVICE: an issuer burn of 50_000 from the vault
        vm.prank(BORROWER);
        v.declinePending(); // the first exitor is paid in full
        assertEq(IERC20(QUSDC).balanceOf(backer), 300_000);
        vm.prank(address(0xD00D));
        vm.expectRevert(KinVault.TransferFailed.selector);
        v.declinePending(); // the last exitor bears the shortfall: the vault refuses rather than underpays silently
    }

    // ================================================================ S13 accounting conservation under random sequences
    /// Random pledge, QIE pledge, activate, rescue, release, refund, decline and time moves across three borrowers on the
    /// deployed vault. After EVERY step: the vault balance equals the sum of live pledges EXACTLY (no shortfall and no
    /// stranded surplus, stronger than T_F1), and the QUSDC held by {vault, backers, pressers, market, pair} is conserved.
    /// forge-config: default.fuzz.runs = 32
    function testFuzz_S13_value_in_equals_value_out(uint256 seed) public {
        address[3] memory bs = [BORROWER, address(0xD001), address(0xD002)];
        address[3] memory backers = [address(0xB0B1), address(0xB0B2), address(0xB0B3)];
        for (uint256 i = 0; i < 3; i++) {
            _fund(backers[i], 3_000_000);
            vm.deal(backers[i], 20e18);
            if (i > 0) _mockDebt(bs[i], 1e6);
        }
        uint256 total = _held(backers);
        for (uint256 step = 0; step < 14; step++) {
            uint256 r = uint256(keccak256(abi.encode(seed, step)));
            uint256 k = r % 3;
            uint256 op = (r >> 8) % 8;
            _op(op, bs[k], backers[k], r);
            assertEq(IERC20(QUSDC).balanceOf(VAULT), _amount(bs[0]) + _amount(bs[1]) + _amount(bs[2]), "vault balance == sum of pledges, exactly");
            assertEq(_held(backers), total, "QUSDC is conserved across all parties (value in = value out)");
        }
    }

    function _held(address[3] memory backers) internal view returns (uint256 s) {
        s = IERC20(QUSDC).balanceOf(VAULT) + IERC20(QUSDC).balanceOf(QQUSDC) + IERC20(QUSDC).balanceOf(PAIR)
            + IERC20(QUSDC).balanceOf(presser);
        for (uint256 i = 0; i < 3; i++) s += IERC20(QUSDC).balanceOf(backers[i]);
    }

    function _op(uint256 op, address borrower, address who, uint256 r) internal {
        if (op == 0) { vm.prank(who); try v.pledgeQUSDC(borrower, 50_000 + (r >> 16) % 450_000) {} catch {} }
        else if (op == 1) { vm.prank(who); try v.pledgeQIE{value: 1e18 + (r >> 16) % 2e18}(borrower) {} catch {} }
        else if (op == 2) { try v.activate(borrower) {} catch {} }
        else if (op == 3) { vm.prank(presser); try v.rescue(borrower) {} catch {} }
        else if (op == 4) { if (borrower != BORROWER) _mockDebt(borrower, 0); try v.release(borrower) {} catch {} if (borrower != BORROWER) _mockDebt(borrower, 1e6); }
        else if (op == 5) { try v.refund(borrower) {} catch {} }
        else if (op == 6) { vm.prank(borrower); try v.declinePending() {} catch {} }
        else { vm.warp(block.timestamp + 1 + (r >> 16) % 10 days); }
    }
}
