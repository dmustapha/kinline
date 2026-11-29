// SPDX-License-Identifier: MIT
// File: contracts/src/PriceGuard.sol
pragma solidity 0.8.24;

import {IFeed, IPair} from "./interfaces/IQie.sol";

/// L1 corroborated price guard. Returns the WORSE (lower) of the QIE/USD feed and the QIEDEX pool spot price,
/// in USD per QIE scaled 1e18. Refuses a feed older than maxAge that the pool does not corroborate within bandBps.
/// Internal library: inlined into KinVault, no separate deploy.
library PriceGuard {
    error FeedStaleUncorroborated(uint256 age, uint256 feedPrice, uint256 poolPrice);
    error BadFeed();
    error BadPool();

    struct Reading {
        uint256 price; // the worse (lower) of feedPrice and poolPrice
        uint256 feedPrice; // 1e18
        uint256 poolPrice; // 1e18
        uint256 age; // seconds since the feed's updatedAt
        bool disagree; // feed and pool differ by more than bandBps
    }

    function read(IFeed feed, IPair pair, bool wqieIsToken0, uint256 maxAge, uint256 bandBps)
        internal
        view
        returns (Reading memory r)
    {
        (, int256 answer,, uint256 updatedAt,) = feed.latestRoundData();
        if (answer <= 0 || updatedAt == 0 || updatedAt > block.timestamp) revert BadFeed();
        r.feedPrice = uint256(answer) * 1e10; // the feed has 8 decimals
        r.age = block.timestamp - updatedAt;

        (uint112 r0, uint112 r1,) = pair.getReserves();
        (uint256 wq, uint256 us) = wqieIsToken0 ? (uint256(r0), uint256(r1)) : (uint256(r1), uint256(r0));
        if (wq == 0 || us == 0) revert BadPool();
        r.poolPrice = us * 1e30 / wq; // QUSDC has 6 decimals: us * 1e12 * 1e18 / wq

        (uint256 hi, uint256 lo) =
            r.feedPrice > r.poolPrice ? (r.feedPrice, r.poolPrice) : (r.poolPrice, r.feedPrice);
        r.disagree = (hi - lo) * 10_000 > hi * bandBps;
        if (r.age > maxAge && r.disagree) revert FeedStaleUncorroborated(r.age, r.feedPrice, r.poolPrice);
        r.price = lo;
    }
}
