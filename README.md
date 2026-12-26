# Finish Window

An offline field guide for an agent reviewing a close finish from sparse video. Five Knolo cards explain how to bracket a crossing, compare clocks and ask for better evidence. An independent exact-arithmetic checker makes the rules testable.

**Try it in 30 seconds.** Open the downloaded [index.html](index.html) in a modern browser. Switch **Shared** to **Independent** while leaving the bound at ±3 ms. The frame labels stay fixed. Only the clock relationship changes.

| Capture assumption | Possible crossing of A | Possible crossing of B | Result |
|---|---|---|---|
| One constant offset, removed from both | (8, 16] ms | (16, 24] ms | A_FIRST |
| Independent offsets of up to 3 ms each | (5, 19] ms | (13, 27] ms | UNRESOLVED |

At 16 ms in the first case, A has crossed and B is still short. In the second case the ordering can reverse. A tie is possible. First ask whether both tracks came from the same recording clock. A nominal frame rate cannot answer that.

## Check the pack

Use Node.js 22 or newer. The local lab and `npm test` work without installing packages. The repository stores the [binary image](finish.v5.b64) as lossless base64 for text-only transport. The small [decoder](unpack.mjs) checks it against the pin and refuses to overwrite a different image. Restore it before the first Knolo run.

```sh
node unpack.mjs
npm ci --ignore-scripts
npm test
npm run smoke
```

The smoke test builds a fresh image using Box 0.1.2, compares the bytes with `finish.v5`, and mounts it with MCP 0.2.4 over stdio. It checks that each of five queries retrieves its intended card first, exports each receipt with CLI 6.2.11 and removes the publisher directory. A separate reader verifies and cites all five fresh bundles and all five shipped bundles using the image. [verification.json](verification.json) contains the actual verify and cite responses for the shipped records.

To verify one without running the full test, use these commands after restoring the image and installing the locked dependencies.

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify offset.receipt.json --pack finish.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite offset.receipt.json --pack finish.v5
```

The saved query is `offset cancellation`. Its receipt ID is `qr_c8a3c1c6b661417d8665ef73`. The verifier returns `ok=true`, `integrity=record-and-replay` and `decision=allow`. The cite response identifies this pack and its receipt bundle. An integrity check cannot validate a physical observation, a label or a calibration.

| [Pinned V5 image](pin.json) | Value |
|---|---|
| sha256 | `a5a0891ef6639c0cc0f1a8a8f796756b778113e901f0bd71529542448ed72ceb` |
| stateRoot | `sha256-c5d0e8594f716d1fd2b56464b43b0afabfa4e45f6f94deef7193abe2cf8a6e01` |

## Reuse

- Use [rules.json](rules.json) to inspect or edit the five original cards. Run `node build.mjs rebuilt` to produce a separate image, policy and pin. A new image requires fresh receipts. The builder only reads this explicit card list.
- For a disposable local mount, call `mountFile(emptyDir)` from [probe.mjs](probe.mjs) with an absolute path to an empty writable directory. It copies the image and read policy, pins both IDs, and returns the config path. Start `node node_modules/@knolo/mcp/bin/knolo-mcp.mjs --config PATH` from a stdio host. Use agent `finish-reader`, image ID `crossing`, and tool `knolo_search`. See [smoke.mjs](smoke.mjs) for queries and export. The workflow follows the upstream [mount guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [bundle guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md).
- For a decision only, run `node decide.mjs input.json` or pipe an input object to stdin. Copy the **input** object of any row in [fixtures.json](fixtures.json). The seven cases include mixed time bases, a missing frame and an overlap lost by premature rounding.

Each track uses one clock and strictly increasing `[tick, label]` pairs. Ticks and clock parameters are decimal integer strings of at most 39 digits. Labels are numeric 0 (short) and 1 (at or beyond). The clock has positive seconds per tick `num/den`, an origin tick, an anchor in microseconds and a nonnegative error bound. Nominal time in microseconds is `anchorUs + (tick - origin) × num × 1000000 / den`. Only the SVG display uses floating point.

Use the same ID only for a shared constant shift. Distinct IDs allow independent offsets within their stated bounds. Compare the last zero and first one as an open-left, closed-right interval. `INVALID` (exit 2) rejects inadmissible traces. `UNRESOLVED` means the input is valid but supports more than one order. Tests include 7,776 comparisons with an independent discrete enumerator and 18 malformed inputs.

These are synthetic observations under a single forward crossing and an agreed marker. Real footage needs a reviewer to check cuts, exposure, drift and label quality first. This example does not decode video or officiate real competitions. For timestamp semantics see [FFmpeg AVFrame](https://ffmpeg.org/doxygen/trunk/structAVFrame.html), [AVStream](https://ffmpeg.org/doxygen/trunk/structAVStream.html) and [WebCodecs VideoFrame.timestamp](https://developer.mozilla.org/en-US/docs/Web/API/VideoFrame/timestamp).

## License and provenance

[Apache-2.0](LICENSE) covers the original cards, image, examples, viewer and code. Created with OpenAI Codex assistance for [Knolo Open-Source Challenge, lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294). All inputs and reader identifiers are synthetic. No recordings, private memories, transcripts, credentials or application data were used. The dependencies retain their respective licenses.
