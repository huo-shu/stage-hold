# Stage Hold · Should the host draw one more seat?

A bilingual Knolo field guide for the moment a projector goes dark during a free event. With a quota of 13 and a display cap of 12, the same screen of twelve names can mean **draw one more** or **stop immediately**. A second operator's announcement log makes the difference.

This is an original entry for [Knolo #294, lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294). The batch example comes from testing a separate offline event tool. This repository contains new instructions and an advisory checker. It neither runs a draw nor needs attendee data.

## Try the failure drill

Use Node 22+ and npm. Tested with Node 26 on Windows. The rule tests use just Node. Install the locked Knolo packages for the live proof.

```sh
npm test
npm ci --ignore-scripts --no-fund --no-audit
npm run proof
```

The proof starts a local stdio MCP server with the included policy and pinned image, runs three searches, exports fresh receipts, then verifies and cites both the new and committed bundles. It checks the first hit against the expected card and the archived object ID. New receipt IDs can differ. No remote model, network service, tokens or guest list are needed for the proof after installation.

| Independent evidence | Expected action | Card and saved CLI output |
|---|---|---|
| 12 confirmed in both logs, 120 at start | READY for one seat, 108 still eligible | [Batch remainder](cards/batch-remainder/SKILL.md) · [verify and cite](evidence/batch-remainder.output.json) |
| Both logs show 13, but A013 was announced and A014 was stored | HOLD the draw | [Stale checkpoint](cards/stale-checkpoint/SKILL.md) · [verify and cite](evidence/stale-checkpoint.output.json) |
| The checkpoint belongs to rehearsal | HOLD before restore | [Session boundary](cards/session-boundary/SKILL.md) · [verify and cite](evidence/session-boundary.output.json) |

**现场提示**　先核对正式场标识和名单版本，再逐批对照备份与现场已报编号。即使两边都写着 13 人，编号不一致也要停手。保留原窗口，请第二位工作人员核对，不补抽。

## Inspect one incident

```sh
npx --no-install knolo receipt verify evidence/stale-checkpoint.json --pack evidence/skills.v5
npx --no-install knolo receipt cite evidence/stale-checkpoint.json --pack evidence/skills.v5
```

[Image pin](evidence/pin.json)

- sha256 `2c9e819bf95d03fe0beff0818dd1fb7308a040263858ded65d551c272bfcff13`
- stateRoot `sha256-db7d1ccbda907e9c8c8dbbd33fdafeabeb7a8aa14c094a85fae57fcc91b124f4`

The receipts attest to retrieval. They cannot establish that a real-world announcement was recorded correctly. The checker is separate from the MCP queries. It assumes two independent ledgers in strict batch and seat order and a trusted roster revision. Reordered IDs trigger review. Two copies of the same mistaken log can still agree. Only a human lead can resolve a discrepancy.

[reconcile.mjs](reconcile.mjs) exports a synthetic fixture and a pure function. For another host, supply the plan, backup and independent ledger in the same shape. Capture the session ID and revision separately if the drawing app does not supply them. Keep the ledgers local. Only generic card names are sent to the local server.

## Build from the cards

In a disposable checkout run `node proof.mjs build`. This intentionally replaces the evidence files. Compare the new pin before distribution and update the README if it changes. The build uses an isolated home under the ignored .work directory and takes input only from the three cards and an empty managed folder. The proof follows the upstream [pack guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [receipt guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md).

Apache-2.0 · AI-assisted with OpenAI Codex. All seat identifiers are fictitious.
