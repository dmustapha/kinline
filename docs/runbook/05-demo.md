# 05 Demo presenter checklist

Say on screen and in the voiceover: these are our own TEAM wallets, labelled, not users. No liquidation has ever fired on QIELend. The QIE/USD feed is stale and the guard accepts it only because the pool price corroborates it.

## Before the take
0. Run the read-only preflight. It prints READY only when the staged position can be rescued now, the caller has gas and no stuck nonce, the live app answers, and it prints the feed age to say on camera:
   ```bash
   bash scripts/demo-preflight.sh            # TEAM BORROWER-NEAR-LINE by default; pass another borrower to check it
   ```
   It never signs. Do not push to main during a take: every push redeploys the live app.
1. Pause every keeper so it cannot rescue the staged position first:
   ```bash
   tmux kill-session -t kinline-keeper 2>/dev/null; gh workflow disable keeper-once.yml 2>/dev/null; pgrep -fl 'tsx.*keeper' | wc -l
   ```
   Expected `0` locally; also stop the VM service if one exists. Note the pause in `HONESTY-LEDGER.md` (a labelled rehearsal pause). Re-enable after the take.
2. Re-arm TEAM A (it needs at least one hour of age before the take): `pnpm seed:execute` as in `03-seed.md`, then pledge and activate by hand and `rec` each hash. Arm TEAM B the same way as the spare.
3. Dry run twice, ten minutes apart, on the live page and with cast. Both must read allowed true with health between 1.10 and 1.24:
   ```bash
   cast call $V "previewRescue(address)(uint256,uint256,uint256,uint256,bool)" <team-a-address> --rpc-url https://rpc5mainnet.qie.digital; sleep 600; cast call $V "previewRescue(address)(uint256,uint256,uint256,uint256,bool)" <team-a-address> --rpc-url https://rpc5mainnet.qie.digital
   ```
4. Read the preview ten minutes before each take again. If the feed moved and allowed is false, re-arm with one more real borrow or switch to the spare.

## Fallbacks, in order
1. Spare position (TEAM B), listed on `/demo`.
2. The recorded real rescue: `0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a`, shown beside the live dry-run read, with "recorded real transaction" said on screen.
Never touch a price or a display to make a position look ready.

## Script timing (180 seconds)
Scene 1 0:00 to 0:20, Scene 2 to 0:50, Scene 3 to 1:15, Scene 4 to 1:35, Scene 5 (the press) to 2:15, Scene 6 to 2:30, Scene 7 to 2:50, Scene 8 to 3:00.

## Disclosure check
`curl -s https://<live-url>/census | rg -c TEAM` must be above 0 and `pnpm census -- --assert-team-disjoint` must print `PASS team-disjoint`. A missing TEAM label stops the take.
