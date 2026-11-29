// SPDX-License-Identifier: MIT
// File: contracts/test/DebugP2.t.sol
// Debug phase 2 witnesses for the contract-bound limitations in LIMITATIONS.md. KinVault is deployed bytecode and
// cannot change, so these tests do not assert a fix: they PIN the documented behaviour and its bound on the mainnet
// fork, so a reader can see exactly what each accepted limitation can and cannot do.
// TEST DEVICES (labelled): W1 mocks only the debt READ of a sock-puppet address, because opening a real QIELend loan
// for ten fake accounts is not the point; W4 mocks only the feed freshness (the live feed is over a day old).
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {KinVault} from "../src/KinVault.sol";
import {IERC20, IQToken, IFeed} from "../src/interfaces/IQie.sol";

interface IRouterDump {
    function swapExactETHForTokens(uint256, address[] calldata, address, uint256)
        external
        payable
        returns (uint256[] memory);
}

contract DebugP2Test is Test {
    address constant QUSDC = 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5;
    address constant QQUSDC = 0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542;
    address constant QWQIE = 0x25A9bD97C90161A622a75A4Fd87ea0e7507324CA;
    address constant COMP = 0x69a31E3D361C69B37463aa67Ef93067dC760fBD4;
    address constant ROUTER = 0x08cd2e72e156D8563B4351eb4065C262A9f553Ef;
    address constant WQIE = 0x0087904D95BEe9E5F24dc8852804b547981A9139;
    address constant FEED = 0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17;
    address constant PAIR = 0x73a3cCF7da7e473ed2e9994aE764f0E30f4e4DFe;
    address constant BORROWER = 0x8CdA928514D6F03A2F3B6d0c592bd45C92218300;

    event PriceDisagree(uint256 feedPrice, uint256 poolPrice, uint256 feedAge);

    function _params(uint256 minPledge) internal pure returns (KinVault.Params memory) {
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
            minPledge: minPledge
        });
    }

    function _pledge(KinVault v, address who, address borrower, uint256 amt) internal {
        deal(QUSDC, who, amt);
        vm.startPrank(who);
        IERC20(QUSDC).approve(address(v), amt);
        v.pledgeQUSDC(borrower, amt);
        vm.stopPrank();
    }

    /// W1 record gaming: a sock puppet loops pledge, activate, release and lifts its own cap to the ceiling.
    /// The bound is baseCap + 10 * capStep = 5.5 QUSDC; the 11th loop adds nothing; nobody loses funds.
    function test_DP2_W1_record_gaming_is_capped_at_ten_steps() public {
        KinVault v = new KinVault(_params(50_000));
        address puppet = address(0x5C0C);
        address friend = address(0xF00D);
        for (uint256 i = 0; i < 11; i++) {
            _pledge(v, friend, puppet, 50_000);
            vm.mockCall(QQUSDC, abi.encodeWithSelector(IQToken.borrowBalanceStored.selector, puppet), abi.encode(uint256(1)));
            v.activate(puppet);
            vm.mockCall(QQUSDC, abi.encodeWithSelector(IQToken.borrowBalanceStored.selector, puppet), abi.encode(uint256(0)));
            v.release(puppet);
            assertEq(IERC20(QUSDC).balanceOf(friend), 50_000, "the backer always gets the stake back");
        }
        (, uint32 released,) = v.records(puppet);
        assertEq(released, 11);
        assertEq(v.pledgeCap(puppet), 500_000 + 10 * 500_000, "the cap saturates at ten steps");
        deal(QUSDC, friend, 5_500_001);
        vm.startPrank(friend);
        IERC20(QUSDC).approve(address(v), 5_500_001);
        vm.expectRevert(abi.encodeWithSelector(KinVault.OverCap.selector, uint256(5_500_000)));
        v.pledgeQUSDC(puppet, 5_500_001);
        v.pledgeQUSDC(puppet, 5_500_000);
        vm.stopPrank();
    }

    /// W2 slot squatting: a stranger holds the one slot, a second backer is refused, the borrower frees it, the
    /// squatter can squat again. The only cost to the squatter is gas and a locked dust stake.
    function test_DP2_W2_squat_blocks_other_backers_until_the_borrower_declines_and_can_repeat() public {
        KinVault v = new KinVault(_params(50_000));
        address squatter = address(0x5757);
        address relative = address(0xA11CE);
        _pledge(v, squatter, BORROWER, 50_000);
        deal(QUSDC, relative, 100_000);
        vm.startPrank(relative);
        IERC20(QUSDC).approve(address(v), 100_000);
        vm.expectRevert(KinVault.WrongBacker.selector);
        v.pledgeQUSDC(BORROWER, 100_000);
        vm.stopPrank();
        vm.prank(BORROWER);
        v.declinePending();
        assertEq(IERC20(QUSDC).balanceOf(squatter), 50_000, "the stake returns, nothing is lost");
        _pledge(v, squatter, BORROWER, 50_000); // the squat can be repeated: griefing costs gas only
        (address b,,,,) = v.pledges(BORROWER);
        assertEq(b, squatter);
    }

    /// W3 borrower-controlled caller: when the borrower presses rescue the 5 percent tip returns to the borrower.
    /// The tip is still bounded by tipBps of the repaid amount and the debt still falls.
    function test_DP2_W3_borrower_can_collect_the_tip_on_their_own_rescue() public {
        KinVault v = new KinVault(_params(50_000));
        _pledge(v, address(0xB0B), BORROWER, 500_000);
        v.activate(BORROWER);
        uint256 debtBefore = IQToken(QQUSDC).borrowBalanceStored(BORROWER);
        uint256 before = IERC20(QUSDC).balanceOf(BORROWER);
        vm.prank(BORROWER);
        (uint256 repaid, uint256 tip) = v.rescue(BORROWER);
        assertGt(tip, 0);
        assertEq(IERC20(QUSDC).balanceOf(BORROWER) - before, tip, "the borrower collected the tip");
        assertLe(tip, repaid * 500 / 10_000, "bounded by tipBps");
        assertLt(IQToken(QQUSDC).borrowBalanceStored(BORROWER), debtBefore, "the debt still fell");
    }

    /// W4 pool-push asymmetry: pledgeQIE refuses a pool that disagrees with a fresh feed, but rescue only emits
    /// PriceDisagree and proceeds on the worse (lower) price. This is the documented v2 item.
    function test_DP2_W4_rescue_proceeds_under_disagreement_while_pledgeQIE_refuses() public {
        KinVault v = new KinVault(_params(50_000));
        (, int256 ans,,,) = IFeed(FEED).latestRoundData();
        vm.mockCall( // TEST DEVICE: freshness only, the answer is the live one
            FEED,
            abi.encodeWithSelector(IFeed.latestRoundData.selector),
            abi.encode(uint80(1), ans, uint256(0), block.timestamp, uint80(1))
        );
        _pledge(v, address(0xB0B), BORROWER, 500_000);
        v.activate(BORROWER);
        address whale = address(0xBAD);
        vm.deal(whale, 20_000e18);
        address[] memory path = new address[](2);
        path[0] = WQIE;
        path[1] = QUSDC;
        vm.prank(whale);
        IRouterDump(ROUTER).swapExactETHForTokens{value: 20_000e18}(0, path, whale, block.timestamp);

        vm.deal(address(0xB0B), 1e18);
        vm.prank(address(0xB0B));
        vm.expectRevert(abi.encodeWithSelector(KinVault.PoolDisagrees.selector));
        v.pledgeQIE{value: 1e18}(BORROWER);

        vm.expectEmit(false, false, false, false, address(v));
        emit PriceDisagree(0, 0, 0);
        vm.prank(address(0xCAFE));
        (uint256 repaid,) = v.rescue(BORROWER);
        assertGt(repaid, 0, "rescue proceeded under disagreement");
    }

    /// W5 cooldown does not survive a fully spent pledge: the slot is deleted, so a new pledge on the same borrower
    /// can be rescued in the same block. The exposure is bounded by the new pledge itself (no pledge, no rescue).
    function test_DP2_W5_cooldown_is_not_carried_over_a_fully_spent_pledge() public {
        KinVault v = new KinVault(_params(1));
        _pledge(v, address(0xB0B), BORROWER, 1050); // spends exactly: 1000 repaid + 50 tip
        v.activate(BORROWER);
        vm.prank(address(0xCAFE));
        v.rescue(BORROWER);
        _pledge(v, address(0xB0C), BORROWER, 1050);
        v.activate(BORROWER);
        vm.prank(address(0xCAFE));
        (uint256 repaid,) = v.rescue(BORROWER); // same block: no Cooldown revert
        assertEq(repaid, 1000);
        (uint32 rescued,,) = v.records(BORROWER);
        assertEq(rescued, 2);
    }
}
