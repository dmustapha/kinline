// SPDX-License-Identifier: MIT
// File: contracts/script/Deploy.s.sol
pragma solidity 0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {KinVault} from "../src/KinVault.sol";
import {IFeed, IPair} from "../src/interfaces/IQie.sol";

/// Deploys KinVault on QIE mainnet (chain 1990) with the official hard-coded addresses.
/// The deployer key comes from the DEPLOYER_PRIVATE_KEY environment variable and is never logged.
/// Tunables may be overridden by env (TIP_BPS, MAX_FEED_AGE, BAND_BPS, SLIPPAGE_BPS); the defaults are the
/// RESOLVED values of PRD section 4. Without --broadcast this is a simulation and sends nothing.
contract Deploy is Script {
    address constant QUSDC = 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5;
    address constant QQUSDC = 0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542;
    address constant QWQIE = 0x25A9bD97C90161A622a75A4Fd87ea0e7507324CA;
    address constant COMPTROLLER = 0x69a31E3D361C69B37463aa67Ef93067dC760fBD4;
    address constant ROUTER = 0x08cd2e72e156D8563B4351eb4065C262A9f553Ef;
    address constant WQIE = 0x0087904D95BEe9E5F24dc8852804b547981A9139;
    address constant FEED = 0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17;
    address constant PAIR = 0x73a3cCF7da7e473ed2e9994aE764f0E30f4e4DFe;

    function run() external returns (KinVault vault) {
        require(block.chainid == 1990, "Deploy: not QIE mainnet (chain 1990)");
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        KinVault.Params memory p = KinVault.Params({
            qusdc: QUSDC,
            qQusdc: QQUSDC,
            qWqie: QWQIE,
            comptroller: COMPTROLLER,
            router: ROUTER,
            feed: FEED,
            pair: PAIR,
            wqie: WQIE,
            tipBps: vm.envOr("TIP_BPS", uint256(500)),
            triggerHf: 1.25e18,
            targetHf: 1.5e18,
            cooldown: 3600,
            maxFeedAge: vm.envOr("MAX_FEED_AGE", uint256(86400)),
            bandBps: vm.envOr("BAND_BPS", uint256(500)),
            slippageBps: vm.envOr("SLIPPAGE_BPS", uint256(200)),
            baseCap: 500_000,
            capStep: 500_000,
            minPledge: 50_000
        });
        _logLiveGap(p.bandBps);

        vm.startBroadcast(deployerKey);
        vault = new KinVault(p);
        vm.stopBroadcast();

        console.log("KinVault deployed at", address(vault));
        console.log("tipBps", p.tipBps);
        console.log("maxFeedAge", p.maxFeedAge);
        console.log("bandBps", p.bandBps);
        console.log("slippageBps", p.slippageBps);
    }

    /// INVARIANTS D-17: read the live feed-to-pool gap so the band choice is visible before sending.
    function _logLiveGap(uint256 bandBps) internal view {
        (, int256 answer,, uint256 updatedAt,) = IFeed(FEED).latestRoundData();
        (uint112 r0, uint112 r1,) = IPair(PAIR).getReserves();
        uint256 feedPrice = uint256(answer) * 1e10;
        uint256 poolPrice = uint256(r1) * 1e30 / uint256(r0); // token0 is WQIE, token1 is QUSDC
        uint256 hi = feedPrice > poolPrice ? feedPrice : poolPrice;
        uint256 lo = feedPrice > poolPrice ? poolPrice : feedPrice;
        uint256 gapBps = (hi - lo) * 10_000 / hi;
        console.log("feed age seconds", block.timestamp - updatedAt);
        console.log("feed price 1e18", feedPrice);
        console.log("pool price 1e18", poolPrice);
        console.log("feed-pool gap bps", gapBps);
        if (gapBps > 300 && bandBps < 1000) console.log("WARNING: gap above 300 bps, consider BAND_BPS=1000");
    }
}
