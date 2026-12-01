// SPDX-License-Identifier: MIT
// File: contracts/test/KinVault.t.sol
pragma solidity 0.8.24;

import {Test, Vm, console} from "forge-std/Test.sol";
import {KinVault} from "../src/KinVault.sol";
import {PriceGuard} from "../src/PriceGuard.sol";
import {IERC20, IQToken, IFeed, IPair} from "../src/interfaces/IQie.sol";

interface IRouterFull {
    function swapExactETHForTokens(uint256, address[] calldata, address, uint256)
        external
        payable
        returns (uint256[] memory);
}

interface IRouterSell {
    function swapExactTokensForETH(uint256, uint256, address[] calldata, address, uint256)
        external
        returns (uint256[] memory);
}

interface IQLiquidate {
    function liquidateBorrow(address borrower, uint256 repayAmount, address qTokenCollateral)
        external
        returns (uint256);
}

/// Malicious qQUSDC stand-in: tries to re-enter rescue() from inside repayBorrowBehalf and bubbles the revert.
contract ReenterQToken {
    KinVault public vault;
    address public target;

    function arm(KinVault v, address borrower) external {
        vault = v;
        target = borrower;
    }

    function borrowBalanceStored(address) external pure returns (uint256) {
        return 1e6;
    }

    function repayBorrowBehalf(address, uint256) external returns (uint256) {
        try vault.rescue(target) {}
        catch (bytes memory err) {
            assembly { revert(add(err, 32), mload(err)) }
        }
        return 0;
    }
}

/// Malicious router stand-in: tries to re-enter pledgeQUSDC() from inside the swap and bubbles the revert.
contract ReenterRouter {
    KinVault public vault;

    function arm(KinVault v) external {
        vault = v;
    }

    function swapExactETHForTokens(uint256, address[] calldata, address, uint256)
        external
        payable
        returns (uint256[] memory)
    {
        try vault.pledgeQUSDC(address(1), 1) {}
        catch (bytes memory err) {
            assembly { revert(add(err, 32), mload(err)) }
        }
        return new uint256[](0);
    }
}

/// Test-only peek at the library (internal functions need a caller contract).
contract PriceGuardHarnessImpl {
    function peek(address feed, address pair) external view returns (PriceGuard.Reading memory) {
        return PriceGuard.read(IFeed(feed), IPair(pair), true, 365 days, 10_000);
    }
}

/// Run: forge test --fork-url https://rpc5mainnet.qie.digital --fork-block-number 12271465   (fork-local only, no broadcast;
/// pinned so the result does not move with live chain state; `pnpm test:contracts` passes the same pin)
contract KinVaultForkTest is Test {
    address constant QUSDC = 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5;
    address constant QQUSDC = 0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542;
    address constant QWQIE = 0x25A9bD97C90161A622a75A4Fd87ea0e7507324CA;
    address constant COMP = 0x69a31E3D361C69B37463aa67Ef93067dC760fBD4;
    address constant ROUTER = 0x08cd2e72e156D8563B4351eb4065C262A9f553Ef;
    address constant WQIE = 0x0087904D95BEe9E5F24dc8852804b547981A9139;
    address constant FEED = 0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17;
    address constant PAIR = 0x73a3cCF7da7e473ed2e9994aE764f0E30f4e4DFe;
    address constant BORROWER = 0x8CdA928514D6F03A2F3B6d0c592bd45C92218300; // live QIELend debt holder (TEAM-looking)

    KinVault v;
    address backer = address(0xB0B);
    address keeper = address(0xCAFE);

    function setUp() public {
        v = new KinVault(_params());
        _armIfHealthy();
    }

    // ------------------------------------------------------------- helpers
    function _params() internal pure returns (KinVault.Params memory) {
        return KinVault.Params({
            qusdc: QUSDC,
            qQusdc: QQUSDC,
            qWqie: QWQIE,
            comptroller: COMP,
            router: ROUTER,
            feed: FEED,
            pair: PAIR,
            wqie: WQIE,
            tipBps: 500,
            triggerHf: 1.25e18,
            targetHf: 1.5e18,
            cooldown: 1 hours,
            maxFeedAge: 24 hours,
            bandBps: 500,
            slippageBps: 200,
            baseCap: 500_000,
            capStep: 500_000,
            minPledge: 50_000
        });
    }

    function _vaultMinOne() internal returns (KinVault) {
        KinVault.Params memory p = _params();
        p.minPledge = 1;
        return new KinVault(p);
    }

    function _mockFeed(int256 answer, uint256 updatedAt) internal {
        vm.mockCall(
            FEED,
            abi.encodeWithSelector(IFeed.latestRoundData.selector),
            abi.encode(uint80(1), answer, uint256(0), updatedAt, uint80(1))
        );
    }

    function _mockPool(uint112 wq, uint112 us) internal {
        vm.mockCall(PAIR, abi.encodeWithSelector(IPair.getReserves.selector), abi.encode(wq, us, uint32(0)));
    }

    /// If the live borrower is no longer under the 1.25 line, scale BOTH price opinions so the position is
    /// at health 1.0. This is a TEST DEVICE and it logs loudly; on the day of the verified run it was not needed.
    function _armIfHealthy() internal {
        (uint256 hf,) = v.health(BORROWER);
        if (hf < 1.25e18) return;
        (, int256 ans,,,) = IFeed(FEED).latestRoundData();
        (uint112 r0, uint112 r1,) = IPair(PAIR).getReserves();
        _mockFeed(int256(uint256(ans) * 1e18 / hf), block.timestamp);
        _mockPool(r0, uint112(uint256(r1) * 1e18 / hf));
        console.log("ARMED BY PRICE MOCK: live borrower healed, original hf", hf);
    }

    function _pledgeFor(KinVault vault, address borrower, uint256 amt) internal {
        deal(QUSDC, backer, amt);
        vm.startPrank(backer);
        IERC20(QUSDC).approve(address(vault), amt);
        vault.pledgeQUSDC(borrower, amt);
        vm.stopPrank();
    }

    function _pledge(uint256 amt) internal {
        _pledgeFor(v, BORROWER, amt);
    }

    function _debt() internal view returns (uint256) {
        return IQToken(QQUSDC).borrowBalanceStored(BORROWER);
    }

    function _pledgeAmount(address borrower) internal view returns (uint256 amt) {
        (, amt,,,) = v.pledges(borrower);
    }

    // ================================================== ported from the spike (T0 to T7b)
    function test_T0_sanity_reads() public view {
        (uint256 hf, uint256 debt) = v.health(BORROWER);
        console.log("debt", debt);
        console.log("hf", hf);
        assertGt(debt, 0);
        assertLt(hf, 1.25e18);
    }

    function test_T1_activation_blocks_without_borrow_and_succeeds_with() public {
        address nobody = address(0xD00D);
        _pledgeFor(v, nobody, 100_000);
        vm.expectRevert(KinVault.NoDebt.selector);
        v.activate(nobody);

        _pledge(100_000);
        v.activate(BORROWER);
        (,,,, bool active) = v.pledges(BORROWER);
        assertTrue(active);
        vm.expectRevert(KinVault.NotPending.selector);
        v.activate(BORROWER);
    }

    function test_T2_third_party_rescue_repays_real_debt() public {
        _pledge(500_000);
        v.activate(BORROWER);
        uint256 debt0 = _debt();
        uint256 keeperBefore = IERC20(QUSDC).balanceOf(keeper);
        vm.prank(keeper);
        uint256 g = gasleft();
        (uint256 repaid, uint256 tip) = v.rescue(BORROWER);
        console.log("rescue gas", g - gasleft());
        assertGt(repaid, 0);
        assertEq(tip, repaid * 500 / 10_000);
        assertLt(_debt(), debt0, "debt must drop");
        assertEq(IERC20(QUSDC).balanceOf(keeper) - keeperBefore, tip);
        (uint256 hf,) = v.health(BORROWER);
        console.log("hf after", hf);
        assertGe(hf, 1.45e18);
        assertEq(_pledgeAmount(BORROWER), 500_000 - repaid - tip);
        vm.prank(keeper);
        vm.expectRevert(KinVault.Cooldown.selector);
        v.rescue(BORROWER);
    }

    function test_T2b_rescue_refused_when_healthy_via_mocked_price() public {
        // TEST DEVICE: mock the feed AND the pool to a much higher price so the position is healthy.
        _pledge(500_000);
        v.activate(BORROWER);
        _mockFeed(5e8, block.timestamp);
        _mockPool(1_000e18, 5_000e6);
        vm.expectPartialRevert(KinVault.Healthy.selector);
        v.rescue(BORROWER);
    }

    function test_T3_unfunded_vault_returns_13_and_reverts_no_tip() public {
        _pledge(500_000);
        v.activate(BORROWER);
        deal(QUSDC, address(v), 0); // vault accounting says 0.5, real balance 0 -> Compound code 13
        uint256 debt0 = _debt();
        vm.prank(keeper);
        vm.expectRevert(abi.encodeWithSelector(KinVault.RepayFailed.selector, 13));
        v.rescue(BORROWER);
        assertEq(IERC20(QUSDC).balanceOf(keeper), 0);
        assertEq(_debt(), debt0);
        assertEq(_pledgeAmount(BORROWER), 500_000, "state rolled back");
    }

    function test_T3b_code12_allowance_mocked_reverts() public {
        _pledge(500_000);
        v.activate(BORROWER);
        // TEST DEVICE: the vault sets its own allowance, so code 12 is injected by mocking the market.
        vm.mockCall(QQUSDC, abi.encodeWithSelector(IQToken.repayBorrowBehalf.selector), abi.encode(uint256(12)));
        vm.prank(keeper);
        vm.expectRevert(abi.encodeWithSelector(KinVault.RepayFailed.selector, 12));
        v.rescue(BORROWER);
        assertEq(IERC20(QUSDC).balanceOf(keeper), 0);
    }

    function test_T3c_code0_with_wrong_balance_delta_reverts() public {
        // TEST DEVICE: the market claims success (code 0) but pulls nothing: the balance-delta guard must catch it.
        _pledge(500_000);
        v.activate(BORROWER);
        vm.mockCall(QQUSDC, abi.encodeWithSelector(IQToken.repayBorrowBehalf.selector), abi.encode(uint256(0)));
        vm.prank(keeper);
        vm.expectRevert(abi.encodeWithSelector(KinVault.RepayFailed.selector, type(uint256).max));
        v.rescue(BORROWER);
        assertEq(IERC20(QUSDC).balanceOf(keeper), 0);
    }

    function test_T4a_qie_pledge_swaps_via_real_router() public {
        vm.deal(backer, 100e18);
        uint256 qie = 2e18;
        PriceGuard.Reading memory r = new PriceGuardHarnessImpl().peek(FEED, PAIR);
        uint256 minOut = qie * r.price / 1e30 * 9800 / 10_000;
        vm.prank(backer);
        uint256 g = gasleft();
        v.pledgeQIE{value: qie}(BORROWER);
        console.log("pledgeQIE gas", g - gasleft());
        uint256 amt = _pledgeAmount(BORROWER);
        console.log("QUSDC pledged", amt);
        console.log("minOut", minOut);
        assertGe(amt, minOut);
        assertEq(IERC20(QUSDC).balanceOf(address(v)), amt);
    }

    function test_T4b_manipulated_pool_makes_minout_revert() public {
        // Real manipulation: dump QIE into the real pool so spot falls, then pledge. The feed FRESHNESS is mocked
        // (TEST DEVICE) so the disagreement band (PD-9), not the stale guard, is what refuses the pledge at any hour.
        address whale = address(0xBAD);
        vm.deal(whale, 20_000e18);
        address[] memory path = new address[](2);
        path[0] = WQIE;
        path[1] = QUSDC;
        (, int256 ans,,,) = IFeed(FEED).latestRoundData();
        vm.prank(whale);
        IRouterFull(ROUTER).swapExactETHForTokens{value: 20_000e18}(0, path, whale, block.timestamp);
        _mockFeed(ans, block.timestamp - 1 hours);
        PriceGuard.Reading memory r = new PriceGuardHarnessImpl().peek(FEED, PAIR);
        console.log("pool price after dump", r.poolPrice);
        console.log("feed price", r.feedPrice);
        vm.deal(backer, 10_000e18);
        vm.prank(backer);
        vm.expectRevert(abi.encodeWithSelector(KinVault.PoolDisagrees.selector)); // PD-9: the band trips before the router floor
        v.pledgeQIE{value: 3_000e18}(BORROWER);
    }

    function test_T4c_stale_feed_uncorroborated_by_pool_reverts() public {
        // TEST DEVICE: feed 5 days old and 3x the pool price -> guard refuses before any swap.
        _mockFeed(50e6, block.timestamp - 5 days);
        vm.deal(backer, 10e18);
        vm.prank(backer);
        vm.expectPartialRevert(PriceGuard.FeedStaleUncorroborated.selector);
        v.pledgeQIE{value: 1e18}(BORROWER);
    }

    function test_T5_early_release_on_full_repay() public {
        _pledge(500_000);
        v.activate(BORROWER);
        vm.expectRevert(KinVault.NotReleasable.selector);
        v.release(BORROWER);
        address payer = address(0xFEED);
        uint256 debt = _debt();
        deal(QUSDC, payer, debt + 1e6);
        vm.startPrank(payer);
        IERC20(QUSDC).approve(QQUSDC, type(uint256).max);
        uint256 code = IQToken(QQUSDC).repayBorrowBehalf(BORROWER, type(uint256).max);
        vm.stopPrank();
        assertEq(code, 0);
        assertEq(_debt(), 0);
        v.release(BORROWER);
        assertEq(IERC20(QUSDC).balanceOf(backer), 500_000);
        assertEq(IERC20(QUSDC).balanceOf(address(v)), 0);
        assertEq(_pledgeAmount(BORROWER), 0);
        (, uint32 released,) = v.records(BORROWER);
        assertEq(released, 1);
    }

    function test_T6_cap_applies_and_grows_with_record_at_cents_scale() public {
        assertEq(v.pledgeCap(BORROWER), 500_000);
        deal(QUSDC, backer, 100e6);
        vm.startPrank(backer);
        IERC20(QUSDC).approve(address(v), type(uint256).max);
        vm.expectRevert(abi.encodeWithSelector(KinVault.OverCap.selector, 500_000));
        v.pledgeQUSDC(BORROWER, 600_000);
        v.pledgeQUSDC(BORROWER, 500_000);
        vm.stopPrank();
        v.activate(BORROWER);
        vm.prank(keeper);
        v.rescue(BORROWER); // one Rescued record entry
        assertEq(v.pledgeCap(BORROWER), 1_000_000);
        uint256 left = _pledgeAmount(BORROWER);
        vm.prank(backer);
        vm.expectRevert(abi.encodeWithSelector(KinVault.OverCap.selector, 1_000_000));
        v.pledgeQUSDC(BORROWER, 600_000); // 0.6 + ~0.47 left > grown cap 1.0: the cap still applies
        vm.prank(backer);
        v.pledgeQUSDC(BORROWER, 500_000); // 0.5 + ~0.47 <= 1.0: the grown cap admits it
        assertEq(_pledgeAmount(BORROWER), left + 500_000);
    }

    function test_T7_stranger_cannot_redirect_and_tip_bounded() public {
        _pledge(500_000);
        v.activate(BORROWER);
        address stranger = address(0x5757);
        deal(QUSDC, stranger, 100_000);
        vm.startPrank(stranger);
        IERC20(QUSDC).approve(address(v), 100_000);
        vm.expectRevert(KinVault.WrongBacker.selector);
        v.pledgeQUSDC(BORROWER, 100_000);
        vm.expectRevert(KinVault.NotReleasable.selector);
        v.release(BORROWER);
        vm.expectRevert(KinVault.NotExpired.selector);
        v.refund(BORROWER);
        vm.stopPrank();
        vm.prank(stranger);
        (uint256 repaid, uint256 tip) = v.rescue(BORROWER);
        assertEq(tip, repaid * 500 / 10_000);
        assertLe(repaid + tip, 500_000);
        assertEq(IERC20(QUSDC).balanceOf(stranger), 100_000 + tip); // 100_000 = its own dealt funds
        KinVault.Params memory p;
        p.tipBps = 1001;
        vm.expectRevert(KinVault.TipTooHigh.selector);
        new KinVault(p);
    }

    function test_T7b_rescue_never_exceeds_pledge() public {
        KinVault v1 = _vaultMinOne();
        _pledgeFor(v1, BORROWER, 1); // 1 raw unit pledge, huge need
        v1.activate(BORROWER);
        vm.prank(keeper);
        vm.expectRevert(KinVault.ZeroAmount.selector); // 1 * 10000/10500 = 0 -> refuses dust
        v1.rescue(BORROWER);
        KinVault v2 = _vaultMinOne();
        _pledgeFor(v2, BORROWER, 1000);
        v2.activate(BORROWER);
        vm.prank(keeper);
        (uint256 repaid, uint256 tip) = v2.rescue(BORROWER);
        assertLe(repaid + tip, 1000);
    }

    // ================================================== D1 minimum pledge
    function test_T_D1a_below_min_qusdc_reverts_and_min_passes() public {
        deal(QUSDC, backer, 1e6);
        vm.startPrank(backer);
        IERC20(QUSDC).approve(address(v), 1e6);
        vm.expectRevert(KinVault.BelowMin.selector);
        v.pledgeQUSDC(BORROWER, 49_999);
        v.pledgeQUSDC(BORROWER, 50_000);
        vm.expectRevert(KinVault.BelowMin.selector);
        v.pledgeQUSDC(BORROWER, 49_999); // a top-up below the floor is refused too
        vm.stopPrank();
        assertEq(_pledgeAmount(BORROWER), 50_000);
    }

    function test_T_D1b_qie_pledge_swapping_to_less_than_min_reverts_and_returns_qie() public {
        vm.deal(backer, 1e18);
        vm.prank(backer);
        vm.expectRevert(KinVault.BelowMin.selector); // 0.1 QIE is about 0.017 QUSDC
        v.pledgeQIE{value: 0.1e18}(BORROWER);
        assertEq(backer.balance, 1e18, "nothing taken");
        assertEq(IERC20(QUSDC).balanceOf(address(v)), 0);
    }

    // ================================================== D2 declinePending
    function test_T_D2a_borrower_declines_pending_and_slot_frees() public {
        _pledge(100_000);
        vm.prank(BORROWER);
        v.declinePending();
        assertEq(IERC20(QUSDC).balanceOf(backer), 100_000);
        assertEq(_pledgeAmount(BORROWER), 0);
        address other = address(0xA11CE);
        deal(QUSDC, other, 100_000);
        vm.startPrank(other);
        IERC20(QUSDC).approve(address(v), 100_000);
        v.pledgeQUSDC(BORROWER, 100_000); // the slot is free for a different backer
        vm.stopPrank();
        (address b,,,,) = v.pledges(BORROWER);
        assertEq(b, other);
    }

    function test_T_D2b_only_borrower_and_only_pending() public {
        _pledge(100_000);
        vm.prank(address(0x5757)); // a stranger has no slot of their own
        vm.expectRevert(KinVault.NotPending.selector);
        v.declinePending();
        v.activate(BORROWER); // a stranger may activate a squat; PD-10: the borrower can still decline it
        vm.prank(BORROWER);
        v.declinePending();
        assertEq(IERC20(QUSDC).balanceOf(backer), 100_000, "stake returns to the squatter");
        assertEq(IERC20(QUSDC).balanceOf(address(v)), 0);
        assertEq(_pledgeAmount(BORROWER), 0);
        vm.prank(BORROWER);
        vm.expectRevert(KinVault.NotPending.selector); // nothing left to decline
        v.declinePending();
    }

    // ================================================== D3 previewRescue
    function test_T_D3a_preview_equals_execution() public {
        _pledge(500_000);
        (,,,, bool allowedBefore) = v.previewRescue(BORROWER);
        assertFalse(allowedBefore, "not active yet");
        v.activate(BORROWER);
        (uint256 hf, uint256 debt, uint256 pRepaid, uint256 pTip, bool allowed) = v.previewRescue(BORROWER);
        assertTrue(allowed);
        assertEq(debt, _debt());
        assertLt(hf, 1.25e18);
        vm.prank(keeper);
        (uint256 repaid, uint256 tip) = v.rescue(BORROWER);
        assertEq(repaid, pRepaid);
        assertEq(tip, pTip);
        (,,,, bool allowedAfter) = v.previewRescue(BORROWER);
        assertFalse(allowedAfter, "cooldown and health both refuse");
    }

    function test_T_D3b_preview_reports_not_allowed_instead_of_reverting() public {
        _pledge(500_000);
        v.activate(BORROWER);
        _mockFeed(50e6, block.timestamp - 5 days); // stale and 3x the pool: the guard refuses
        (uint256 hf, uint256 debt,,, bool allowed) = v.previewRescue(BORROWER);
        assertFalse(allowed);
        assertEq(hf, 0);
        assertGt(debt, 0);
        address nobody = address(0xD00D);
        (uint256 hf2, uint256 debt2,,, bool allowed2) = v.previewRescue(nobody);
        assertEq(debt2, 0);
        assertEq(hf2, type(uint256).max);
        assertFalse(allowed2);
    }

    // ================================================== D4 expiry of pending and active pledges
    function test_T_D4a_active_pledge_refund_after_30_days_only() public {
        _pledge(300_000);
        v.activate(BORROWER);
        vm.warp(block.timestamp + 30 days - 1);
        vm.expectRevert(KinVault.NotExpired.selector);
        v.refund(BORROWER);
        vm.warp(block.timestamp + 1);
        vm.prank(address(0x5757)); // a stranger triggers it, funds go to the backer only
        v.refund(BORROWER);
        assertEq(IERC20(QUSDC).balanceOf(backer), 300_000);
        assertEq(_pledgeAmount(BORROWER), 0);
    }

    function test_T_D4b_pending_pledge_expires_in_7_days_and_cannot_activate_after() public {
        _pledge(300_000);
        vm.warp(block.timestamp + 7 days - 1);
        vm.expectRevert(KinVault.NotExpired.selector);
        v.refund(BORROWER);
        vm.warp(block.timestamp + 1);
        vm.expectRevert(KinVault.NotPending.selector); // an expired pending pledge refunds, it does not activate
        v.activate(BORROWER);
        v.refund(BORROWER);
        assertEq(IERC20(QUSDC).balanceOf(backer), 300_000);
    }

    function test_T_D4c_top_up_of_active_pledge_keeps_the_30_day_clock() public {
        _pledge(100_000);
        v.activate(BORROWER);
        vm.warp(block.timestamp + 10 days);
        deal(QUSDC, backer, 100_000);
        vm.startPrank(backer);
        IERC20(QUSDC).approve(address(v), 100_000);
        v.pledgeQUSDC(BORROWER, 100_000);
        vm.stopPrank();
        (,, uint40 expiry,,) = v.pledges(BORROWER);
        assertEq(uint256(expiry), block.timestamp + 30 days);
    }

    // ================================================== D5 cents-scale parameters, D6 feed age
    function test_T_D5_deployed_parameters_are_the_cents_scale_set() public view {
        assertEq(v.baseCap(), 500_000);
        assertEq(v.capStep(), 500_000);
        assertEq(v.minPledge(), 50_000);
        assertEq(v.tipBps(), 500);
        assertEq(v.triggerHf(), 1.25e18);
        assertEq(v.targetHf(), 1.5e18);
        assertEq(v.cooldown(), 3600);
        assertEq(v.PENDING_TTL(), 7 days);
        assertEq(v.ACTIVE_TTL(), 30 days);
        assertTrue(v.wqieIsToken0());
    }

    function test_T_D6_feed_age_24h_boundary_with_pool_disagreement() public {
        // feed answer 3x the pool, age just inside / just outside 24h (TEST DEVICE: feed mocked)
        _mockFeed(50e6, block.timestamp - 24 hours);
        (uint256 price,, uint256 poolPrice,, bool disagree) = v.guardedPrice();
        assertTrue(disagree);
        assertEq(price, poolPrice, "the worse (lower) price is used");
        _mockFeed(50e6, block.timestamp - 24 hours - 1);
        vm.expectPartialRevert(PriceGuard.FeedStaleUncorroborated.selector);
        v.guardedPrice();
    }

    // ================================================== A-series adversarial tests
    function test_T_A1a_reentrancy_through_the_market_is_blocked() public {
        ReenterQToken evil = new ReenterQToken();
        KinVault.Params memory p = _params();
        p.qQusdc = address(evil);
        KinVault vx = new KinVault(p);
        evil.arm(vx, BORROWER);
        _pledgeFor(vx, BORROWER, 500_000);
        vx.activate(BORROWER);
        vm.expectRevert(KinVault.Reentrant.selector);
        vx.rescue(BORROWER);
    }

    function test_T_A1b_reentrancy_through_the_router_is_blocked() public {
        ReenterRouter evil = new ReenterRouter();
        KinVault.Params memory p = _params();
        p.router = address(evil);
        KinVault vx = new KinVault(p);
        evil.arm(vx);
        vm.deal(backer, 1e18);
        vm.prank(backer);
        vm.expectRevert(KinVault.Reentrant.selector);
        vx.pledgeQIE{value: 1e18}(BORROWER);
    }

    function test_T_A2_interface_has_no_function_that_takes_a_destination() public view {
        string memory json = vm.readFile("out/KinVault.sol/KinVault.json");
        string[] memory keys = vm.parseJsonKeys(json, ".methodIdentifiers");
        string[34] memory allowed = [
            "ACTIVE_TTL()", "PENDING_TTL()", "activate(address)", "bandBps()", "baseCap()", "capStep()",
            "comptroller()", "cooldown()", "declinePending()", "feed()", "guardedPrice()", "health(address)",
            "maxFeedAge()", "minPledge()", "pair()", "pledgeCap(address)", "pledgeQIE(address)",
            "pledgeQUSDC(address,uint256)", "pledges(address)", "previewRescue(address)", "qQusdc()", "qWqie()",
            "qusdc()", "records(address)", "refund(address)", "release(address)", "rescue(address)", "router()",
            "slippageBps()", "targetHf()", "tipBps()", "triggerHf()", "wqie()", "wqieIsToken0()"
        ];
        assertEq(keys.length, allowed.length, "exact method count");
        for (uint256 i = 0; i < keys.length; i++) {
            bool found;
            for (uint256 j = 0; j < allowed.length; j++) {
                if (keccak256(bytes(keys[i])) == keccak256(bytes(allowed[j]))) found = true;
            }
            assertTrue(found, keys[i]);
        }
    }

    function test_T_A3_tip_grief_bound_and_cooldown() public {
        _pledge(500_000);
        v.activate(BORROWER);
        vm.prank(keeper);
        (uint256 repaid, uint256 tip) = v.rescue(BORROWER);
        vm.prank(keeper);
        vm.expectRevert(KinVault.Cooldown.selector);
        v.rescue(BORROWER);
        vm.warp(block.timestamp + 1 hours + 1);
        vm.prank(keeper);
        vm.expectPartialRevert(KinVault.Healthy.selector); // health 1.5 is above the 1.25 trigger
        v.rescue(BORROWER);
        assertEq(IERC20(QUSDC).balanceOf(keeper), tip);
        assertEq(tip, repaid * 500 / 10_000);
    }

    function test_T_A4a_third_party_full_repay_then_rescue_reverts_nodebt() public {
        _pledge(500_000);
        v.activate(BORROWER);
        address payer = address(0xFEED);
        deal(QUSDC, payer, _debt() + 1e6);
        vm.startPrank(payer);
        IERC20(QUSDC).approve(QQUSDC, type(uint256).max);
        assertEq(IQToken(QQUSDC).repayBorrowBehalf(BORROWER, type(uint256).max), 0);
        vm.stopPrank();
        vm.prank(keeper);
        vm.expectRevert(KinVault.NoDebt.selector);
        v.rescue(BORROWER);
    }

    function test_T_A4b_liquidation_attempt_then_rescue_never_over_repays() public {
        _pledge(500_000);
        v.activate(BORROWER);
        address liquidator = address(0x11CD);
        deal(QUSDC, liquidator, 1e6);
        vm.startPrank(liquidator);
        IERC20(QUSDC).approve(QQUSDC, type(uint256).max);
        uint256 code = IQLiquidate(QQUSDC).liquidateBorrow(BORROWER, _debt() / 4, QWQIE);
        vm.stopPrank();
        console.log("liquidateBorrow code (0 means a real liquidation ran)", code);
        if (code != 0) {
            // QIELend refused (no shortfall at this hour). A liquidation and a third-party repay both only lower the
            // debt, so model the race with a real third-party repayBorrowBehalf of a quarter of the debt.
            address payer = address(0xFEED);
            deal(QUSDC, payer, 1e6);
            vm.startPrank(payer);
            IERC20(QUSDC).approve(QQUSDC, type(uint256).max);
            assertEq(IQToken(QQUSDC).repayBorrowBehalf(BORROWER, _debt() / 4), 0);
            vm.stopPrank();
        }
        uint256 debtBefore = _debt();
        (,, uint256 pRepaid,, bool allowed) = v.previewRescue(BORROWER);
        if (allowed) {
            vm.prank(keeper);
            (uint256 repaid,) = v.rescue(BORROWER);
            assertEq(repaid, pRepaid);
            assertLe(repaid, debtBefore, "never more than the remaining debt");
            assertLe(_debt(), debtBefore);
        } else {
            vm.prank(keeper);
            vm.expectPartialRevert(KinVault.Healthy.selector);
            v.rescue(BORROWER);
        }
    }

    function test_T_A5_feed_bounds() public {
        _mockFeed(0, block.timestamp);
        vm.expectRevert(PriceGuard.BadFeed.selector);
        v.guardedPrice();
        _mockFeed(-1, block.timestamp);
        vm.expectRevert(PriceGuard.BadFeed.selector);
        v.guardedPrice();
        _mockFeed(17e6, block.timestamp + 1);
        vm.expectRevert(PriceGuard.BadFeed.selector);
        v.guardedPrice();
        _mockFeed(17e6, 0);
        vm.expectRevert(PriceGuard.BadFeed.selector);
        v.guardedPrice();
        _mockFeed(17e6, block.timestamp);
        _mockPool(0, 0);
        vm.expectRevert(PriceGuard.BadPool.selector);
        v.guardedPrice();
    }

    function test_T_A6_allowance_is_zero_after_rescue() public {
        _pledge(500_000);
        v.activate(BORROWER);
        vm.prank(keeper);
        v.rescue(BORROWER);
        assertEq(IERC20(QUSDC).allowance(address(v), QQUSDC), 0);
    }

    // ================================================== extra: drained slot, constructor bounds
    function test_T_X1_a_rescue_that_spends_the_whole_pledge_frees_the_slot() public {
        KinVault v1 = _vaultMinOne();
        _pledgeFor(v1, BORROWER, 1050); // 1050 * 10000 / 10500 = 1000 repaid + 50 tip = exactly the pledge
        v1.activate(BORROWER);
        vm.prank(keeper);
        (uint256 repaid, uint256 tip) = v1.rescue(BORROWER);
        assertEq(repaid, 1000);
        assertEq(tip, 50);
        (address b, uint128 amt,,, bool active) = v1.pledges(BORROWER);
        assertEq(b, address(0));
        assertEq(amt, 0);
        assertFalse(active);
        (uint32 rescued,,) = v1.records(BORROWER);
        assertEq(rescued, 1);
    }

    function test_T_X2_constructor_rejects_bad_parameters() public {
        KinVault.Params memory p = _params();
        p.triggerHf = 2e18; // above the target
        vm.expectRevert(KinVault.BadParams.selector);
        new KinVault(p);
        p = _params();
        p.wqie = address(0xBEEF); // not a token of the pair
        vm.expectRevert(KinVault.BadParams.selector);
        new KinVault(p);
        p = _params();
        p.slippageBps = 10_001;
        vm.expectRevert(KinVault.BadParams.selector);
        new KinVault(p);
    }

    // ================================================== F-series adversarial tests (Task 1.3, Depth Enrichment 5)
    event PriceDisagree(uint256 feedPrice, uint256 poolPrice, uint256 feedAge);

    function _dumpQie(uint256 qie) internal {
        address whale = address(0xBAD);
        vm.deal(whale, qie);
        address[] memory path = new address[](2);
        path[0] = WQIE;
        path[1] = QUSDC;
        vm.prank(whale);
        IRouterFull(ROUTER).swapExactETHForTokens{value: qie}(0, path, whale, block.timestamp);
    }

    function _pumpQusdc(uint256 qusdcIn) internal {
        address pumper = address(0xB00F);
        deal(QUSDC, pumper, qusdcIn);
        address[] memory path = new address[](2);
        path[0] = QUSDC;
        path[1] = WQIE;
        vm.startPrank(pumper);
        IERC20(QUSDC).approve(ROUTER, qusdcIn);
        IRouterSell(ROUTER).swapExactTokensForETH(qusdcIn, 0, path, pumper, block.timestamp);
        vm.stopPrank();
    }

    function _freshLiveFeed() internal returns (int256 ans) {
        (, ans,,,) = IFeed(FEED).latestRoundData();
        _mockFeed(ans, block.timestamp); // TEST DEVICE: only the freshness changes, the answer is the live one
    }

    /// T_F2: whatever the pledge and the debt, the tip stays inside tipBps of the repaid amount and the repay
    /// plus the tip never exceed the pledge. Real execution for the pledge, a mocked debt read for the plan.
    /// forge-config: default.fuzz.runs = 64
    function test_T_F2_fuzz_tip_and_repay_bounds(uint256 pledgeAmt, uint256 debtIn) public {
        pledgeAmt = bound(pledgeAmt, 50_000, 500_000);
        _pledge(pledgeAmt);
        v.activate(BORROWER);
        uint256 snap = vm.snapshotState();
        vm.prank(keeper);
        (uint256 repaid, uint256 tip) = v.rescue(BORROWER);
        assertLe(tip, repaid * 500 / 10_000, "real rescue: tip within tipBps");
        assertLe(repaid + tip, pledgeAmt, "real rescue: never above the pledge");
        vm.revertToState(snap);

        uint256 debt = bound(debtIn, 1, 50e6);
        vm.mockCall(QQUSDC, abi.encodeWithSelector(IQToken.borrowBalanceStored.selector, BORROWER), abi.encode(debt)); // TEST DEVICE
        (,, uint256 pRepaid, uint256 pTip,) = v.previewRescue(BORROWER);
        assertLe(pTip, pRepaid * 500 / 10_000, "plan: tip within tipBps");
        assertLe(pRepaid + pTip, pledgeAmt, "plan: never above the pledge");
    }

    /// T_F3: a feed and pool move of plus or minus 10 percent between preview and execution never makes them
    /// disagree, and a move that lifts health above the trigger makes rescue revert Healthy.
    function test_T_F3_feed_move_preview_equals_execution() public {
        _pledge(500_000);
        v.activate(BORROWER);
        (, int256 ans0,,,) = IFeed(FEED).latestRoundData();
        (uint112 w0, uint112 u0,) = IPair(PAIR).getReserves();
        (uint256 hf0,) = v.health(BORROWER);
        uint256 snap = vm.snapshotState();

        uint256[3] memory scale = [uint256(90), 110, hf0 >= 1.3e18 ? 100 : 1.3e18 * 100 / hf0 + 10];
        for (uint256 i = 0; i < 3; i++) {
            _mockFeed(int256(uint256(ans0) * scale[i] / 100), block.timestamp); // TEST DEVICE: moved feed and pool
            _mockPool(w0, uint112(uint256(u0) * scale[i] / 100));
            (,, uint256 pRepaid, uint256 pTip, bool allowed) = v.previewRescue(BORROWER);
            vm.prank(keeper);
            if (i == 2 && hf0 < 1.3e18) {
                assertFalse(allowed, "healthy: preview refuses");
                vm.expectPartialRevert(KinVault.Healthy.selector);
                v.rescue(BORROWER);
            } else {
                try v.rescue(BORROWER) returns (uint256 repaid, uint256 tip) {
                    assertTrue(allowed, "executed, so preview allowed");
                    assertEq(repaid, pRepaid);
                    assertEq(tip, pTip);
                } catch {
                    assertFalse(allowed, "reverted, so preview refused");
                }
            }
            vm.revertToState(snap);
            snap = vm.snapshotState();
        }
    }

    /// T_F4: a stale feed is accepted only while the pool corroborates it, and PriceDisagree fires only on disagreement.
    function test_T_F4_live_stale_feed_is_accepted_only_when_the_pool_corroborates() public {
        (, int256 ans,, uint256 updatedAt,) = IFeed(FEED).latestRoundData();
        // (a) live: an old feed within the band of the pool is returned, not refused
        if (block.timestamp - updatedAt > 86_400) {
            (, uint256 liveFeed, uint256 livePool, uint256 liveAge, bool liveDisagree) = v.guardedPrice();
            assertFalse(liveDisagree);
            assertGt(liveAge, 86_400);
            console.log("live stale feed accepted, age", liveAge);
            console.log("feed vs pool", liveFeed, livePool);
        } else {
            console.log("SKIP part (a): the live feed refreshed, age", block.timestamp - updatedAt);
        }
        // (b) feed stale (live if it is, else TEST DEVICE age 25h) and the pool pushed away through the real router
        if (block.timestamp - updatedAt <= 86_400) _mockFeed(ans, block.timestamp - 25 hours);
        uint256 snap = vm.snapshotState();
        _dumpQie(2_000e18);
        vm.expectPartialRevert(PriceGuard.FeedStaleUncorroborated.selector);
        v.guardedPrice();
        vm.revertToState(snap);

        // (c) feed fresh (TEST DEVICE): PriceDisagree is silent in band and fires only when the pool is pushed out
        _mockFeed(ans, block.timestamp);
        _pledge(500_000);
        v.activate(BORROWER);
        (,,,, bool inBand) = v.guardedPrice();
        if (!inBand) {
            vm.recordLogs();
            vm.prank(keeper);
            v.rescue(BORROWER);
            Vm.Log[] memory logs = vm.getRecordedLogs();
            for (uint256 i = 0; i < logs.length; i++) {
                assertTrue(logs[i].topics[0] != PriceDisagree.selector, "no PriceDisagree inside the band");
            }
            vm.revertToState(snap);
            _mockFeed(ans, block.timestamp);
            _pledge(500_000);
            v.activate(BORROWER);
        }
        _dumpQie(2_000e18);
        (, uint256 fPrice, uint256 pPrice,, bool disagree) = v.guardedPrice();
        assertTrue(disagree);
        vm.expectEmit(false, false, false, true, address(v));
        emit PriceDisagree(fPrice, pPrice, 0);
        vm.prank(keeper);
        v.rescue(BORROWER);
    }

    /// T_F5: a small pump never costs the pledger; a price-impact dump hits the router floor; a pre-dumped pool
    /// (PD-9) trips PoolDisagrees. In every refusal the pledger keeps their QIE and the vault takes nothing.
    function test_T_F5_pool_pump_then_dump_never_below_minout() public {
        _freshLiveFeed(); // TEST DEVICE: freshness only
        vm.deal(backer, 10_000e18);
        PriceGuard.Reading memory r0 = new PriceGuardHarnessImpl().peek(FEED, PAIR);
        (, uint112 us,) = IPair(PAIR).getReserves();
        _pumpQusdc(uint256(us) * 15 / 1000); // about +3 percent on the pool price, inside the 5 percent band
        PriceGuard.Reading memory r1 = new PriceGuardHarnessImpl().peek(FEED, PAIR);
        assertGt(r1.poolPrice, r0.poolPrice, "pump raised the pool price");
        assertFalse(r1.disagree, "pump stays in band");
        uint256 minOut = 2e18 * r1.price / 1e30 * 9800 / 10_000;
        vm.prank(backer);
        v.pledgeQIE{value: 2e18}(BORROWER);
        assertGe(_pledgeAmount(BORROWER), minOut, "pumped pool: output at or above minOut");

        _dumpQie(500e18); // back to roughly the feed price, still inside the band
        vm.prank(backer);
        vm.expectRevert(bytes("QiedexRouter: INSUFFICIENT_OUTPUT_AMOUNT"));
        v.pledgeQIE{value: 3_000e18}(address(0xA11CE)); // price impact of 3,000 QIE beats the 2 percent floor
        assertEq(backer.balance, 10_000e18 - 2e18, "QIE returned on the router floor");

        _dumpQie(20_000e18); // PD-9: now far outside the band
        vm.prank(backer);
        vm.expectRevert(abi.encodeWithSelector(KinVault.PoolDisagrees.selector));
        v.pledgeQIE{value: 1e18}(address(0xA11CE));
        assertEq(backer.balance, 10_000e18 - 2e18, "QIE returned on the band refusal");
        assertEq(IERC20(QUSDC).balanceOf(address(v)), _pledgeAmount(BORROWER), "vault holds only the first pledge");
    }

    function test_T_F6_same_block_double_rescue_reverts_cooldown() public {
        _pledge(500_000);
        v.activate(BORROWER);
        vm.prank(keeper);
        v.rescue(BORROWER);
        uint256 left = _pledgeAmount(BORROWER);
        vm.prank(keeper);
        vm.expectRevert(KinVault.Cooldown.selector);
        v.rescue(BORROWER);
        assertEq(_pledgeAmount(BORROWER), left, "second call changed nothing");
    }

    /// PD-9: a pool pre-dumped under a FRESH feed sets the low price itself; pledgeQIE must refuse, not fill at it.
    function test_T_F7_fresh_feed_predumped_pool_reverts_pool_disagrees() public {
        _freshLiveFeed(); // TEST DEVICE: freshness only
        _dumpQie(20_000e18);
        vm.deal(backer, 1e18);
        vm.prank(backer);
        vm.expectRevert(abi.encodeWithSelector(KinVault.PoolDisagrees.selector));
        v.pledgeQIE{value: 1e18}(BORROWER);
        assertEq(backer.balance, 1e18, "nothing taken");
        assertEq(IERC20(QUSDC).balanceOf(address(v)), 0);
        assertEq(_pledgeAmount(BORROWER), 0);
    }

    /// PD-10: a stranger activates a dust squat; the borrower can still free the slot and the stake returns.
    function test_T_F8_stranger_activate_does_not_lock_the_slot() public {
        _pledge(50_000); // `backer` plays the squatter
        vm.prank(address(0x5757));
        v.activate(BORROWER);
        (,,,, bool active) = v.pledges(BORROWER);
        assertTrue(active, "the stranger's activate took");

        vm.expectEmit(true, true, false, true, address(v));
        emit KinVault.Released(BORROWER, backer, 50_000, "declined");
        vm.prank(BORROWER);
        v.declinePending();
        assertEq(IERC20(QUSDC).balanceOf(backer), 50_000, "stake returns to the squatter");
        assertEq(IERC20(QUSDC).balanceOf(address(v)), 0);
        assertEq(_pledgeAmount(BORROWER), 0);

        address relative = address(0xA11CE);
        deal(QUSDC, relative, 100_000);
        vm.startPrank(relative);
        IERC20(QUSDC).approve(address(v), 100_000);
        v.pledgeQUSDC(BORROWER, 100_000);
        vm.stopPrank();
        (address b,,,, bool active2) = v.pledges(BORROWER);
        assertEq(b, relative);
        assertFalse(active2, "a fresh pledge starts pending");
    }
}

/// Handler for the invariant run: three borrowers, three backers, random pledge, activate, rescue, release,
/// refund, decline and time moves. Only BORROWER holds real QIELend debt; the other two read a mocked debt
/// (TEST DEVICE) so activation, refund and decline reach their states.
contract KinVaultHandler is Test {
    address constant QUSDC = 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5;
    address constant QQUSDC = 0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542;
    address constant BORROWER = 0x8CdA928514D6F03A2F3B6d0c592bd45C92218300;

    KinVault public vault;
    address[3] public borrowers;
    address[3] public backers = [address(0xB0B1), address(0xB0B2), address(0xB0B3)];
    uint256[7] public calls; // pledge, activate, rescue, release, refund, decline, warp
    uint256[6] public ok; // successful: pledge, activate, rescue, release, refund, decline

    constructor(KinVault v) {
        vault = v;
        borrowers = [BORROWER, address(0xD001), address(0xD002)];
        for (uint256 i = 0; i < 3; i++) {
            setDebt(borrowers[i], 1e6);
            vm.prank(backers[i]);
            IERC20(QUSDC).approve(address(v), type(uint256).max);
            deal(QUSDC, backers[i], 1e12); // once here: deal() inside the fuzz loop searches storage on every call
        }
    }

    /// The borrower the call is aimed at: the first one from the fuzzed start that already holds a pledge,
    /// so transitions (activate, rescue, release, refund, decline) are reached, not just attempted on empty slots.
    function _target(uint256 b) internal view returns (address) {
        for (uint256 k = 0; k < 3; k++) {
            address candidate = borrowers[(b + k) % 3];
            (, uint128 amount,,,) = vault.pledges(candidate);
            if (amount != 0) return candidate;
        }
        return borrowers[b % 3];
    }

    /// Test device: the two synthetic borrowers have no real QIELend loan, so their debt read is mocked.
    function setDebt(address borrower, uint256 debt) public {
        if (borrower == BORROWER) return; // the real borrower keeps its real QIELend debt
        vm.mockCall(QQUSDC, abi.encodeWithSelector(IQToken.borrowBalanceStored.selector, borrower), abi.encode(debt));
    }

    function pledge(uint256 b, uint256 amt) external {
        calls[0]++;
        address borrower = borrowers[b % 3];
        amt = bound(amt, 50_000, 500_000);
        vm.prank(backers[b % 3]); // one backer per borrower; WrongBacker has its own unit test
        try vault.pledgeQUSDC(borrower, amt) { ok[0]++; } catch {}
    }

    function activate(uint256 b) external {
        calls[1]++;
        address borrower = _target(b);
        setDebt(borrower, 1e6);
        try vault.activate(borrower) { ok[1]++; } catch {}
    }

    function rescue(uint256 b) external {
        calls[2]++;
        try vault.rescue(_target(b)) { ok[2]++; } catch {}
    }

    /// Repays the (mocked) debt to zero first on half the calls, so release is reachable.
    function release(uint256 b) external {
        calls[3]++;
        address borrower = _target(b);
        if (b % 2 == 0) setDebt(borrower, 0);
        try vault.release(borrower) { ok[3]++; } catch {}
    }

    function refund(uint256 b) external {
        calls[4]++;
        try vault.refund(_target(b)) { ok[4]++; } catch {}
    }

    function decline(uint256 b) external {
        calls[5]++;
        address borrower = _target(b);
        vm.prank(borrower);
        try vault.declinePending() { ok[5]++; } catch {}
    }

    function warp(uint256 secs) external {
        calls[6]++;
        vm.warp(block.timestamp + bound(secs, 1, 10 days));
    }

    function sumPledges() external view returns (uint256 sum) {
        for (uint256 i = 0; i < 3; i++) {
            (, uint128 amount,,,) = vault.pledges(borrowers[i]);
            sum += amount;
        }
    }
}

/// T_F1: the vault's QUSDC balance always covers what it owes in pledges (no code path can create a shortfall).
contract KinVaultInvariantTest is Test {
    address constant QUSDC = 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5;

    KinVault v;
    KinVaultHandler handler;

    function setUp() public {
        v = new KinVault(
            KinVault.Params({
                qusdc: QUSDC,
                qQusdc: 0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542,
                qWqie: 0x25A9bD97C90161A622a75A4Fd87ea0e7507324CA,
                comptroller: 0x69a31E3D361C69B37463aa67Ef93067dC760fBD4,
                router: 0x08cd2e72e156D8563B4351eb4065C262A9f553Ef,
                feed: 0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17,
                pair: 0x73a3cCF7da7e473ed2e9994aE764f0E30f4e4DFe,
                wqie: 0x0087904D95BEe9E5F24dc8852804b547981A9139,
                tipBps: 500,
                triggerHf: 1.25e18,
                targetHf: 1.5e18,
                cooldown: 1 hours,
                maxFeedAge: 24 hours,
                bandBps: 500,
                slippageBps: 200,
                baseCap: 500_000,
                capStep: 500_000,
                minPledge: 50_000
            })
        );
        handler = new KinVaultHandler(v);
        targetContract(address(handler));
        bytes4[] memory sel = new bytes4[](7);
        sel[0] = KinVaultHandler.pledge.selector;
        sel[1] = KinVaultHandler.activate.selector;
        sel[2] = KinVaultHandler.rescue.selector;
        sel[3] = KinVaultHandler.release.selector;
        sel[4] = KinVaultHandler.refund.selector;
        sel[5] = KinVaultHandler.decline.selector;
        sel[6] = KinVaultHandler.warp.selector;
        targetSelector(FuzzSelector({addr: address(handler), selectors: sel}));
    }

    /// The handler reaches every transition the invariant is meant to cover (a vacuous invariant proves nothing).
    function test_T_F1_handler_reaches_every_transition() public {
        handler.pledge(0, 500_000);
        handler.activate(0);
        handler.rescue(0);
        handler.pledge(1, 100_000);
        handler.activate(1);
        handler.setDebt(address(0xD001), 0); // the mocked borrower repays in full
        handler.release(1);
        handler.pledge(2, 100_000);
        handler.decline(2);
        handler.pledge(2, 100_000);
        handler.warp(8 days);
        handler.refund(2);
        for (uint256 i = 0; i < 6; i++) {
            assertGt(handler.ok(i), 0, "transition unreachable");
        }
        assertGe(IERC20(QUSDC).balanceOf(address(v)), handler.sumPledges());
    }

    function afterInvariant() public view {
        console.log("successful calls: pledge/activate/rescue", handler.ok(0), handler.ok(1), handler.ok(2));
        console.log("successful calls: release/refund/decline", handler.ok(3), handler.ok(4), handler.ok(5));
    }

    /// forge-config: default.invariant.runs = 256
    /// forge-config: default.invariant.depth = 15
    function invariant_vault_balance_covers_every_pledge() public view {
        assertGe(IERC20(QUSDC).balanceOf(address(v)), handler.sumPledges());
    }
}
