# Would you hand it over?

[Play or download the 1080p film](https://github.com/eminentcodes/kova/raw/refs/heads/main/demo/kova-demo.mp4) · [Smaller 720p copy](kova-demo-720p.mp4) · [Local master](kova-demo.mp4) · [English captions](kova.en.vtt) · [Poster](poster.jpg)

A tailor has a uniform ready for pickup. The person at the counter has a screenshot. The film follows the bill until the tailor has something better: a settled order they can check on their own screen.

| Time | What to watch |
| --- | --- |
| 0:00–0:12 | Why a screenshot isn’t enough to release the order. The opening ticket is an illustration. |
| 0:12–0:45 | Open the running app, register Loom & Hem, verify its wallet, and quote ₦15,000. |
| 0:45–1:10 | Copy the bill behind the QR. A separate buyer wallet opens it, checks the payee, and reviews one token authorization. |
| 1:10–1:33 | Authorize payment, see **Bill paid** on the shop’s screen, and test an edited receipt against its seal. |
| 1:33–2:00 | See what `KovaRegistry` and `KovaCheckout` do on QDay Aevum, then follow the stack from the React screen to the ML-DSA-65 receipt. |

## Verify the sale

The app recording uses a production build, real signatures from disposable wallets, and contracts on **local Anvil**. The wallet approval panel belongs to the recording’s local signer; it is not a Rabby or MetaMask screen. The signer checks the token, checkout contract, payer and amount before signing. The operator verified the shop on this chain. No customer wallet, public gas or project signing key was used. The customer opened a copied link; no WhatsApp message was sent.

From the repository root after `npm ci`:

```sh
npm run proof:verify -- demo/proof 9414814732a625e6f0d232d95d2d5a50f28c7e9dc1a83bc4b2bbd55bcc989114
```

Match the [receipt](proof/receipt.json) to the [settlement event](proof/run.json): **10.893402 tUSD8** from the buyer, **10.838935** to the shop, **0.054467** to the treasury. Buyer gas: **0**. Transaction: `0x092a920b6cfc8396702a24d010cc80b574b62668a176f84019b14255179977ad`. These are different amounts from the separate fixed-rate coffee test.

The closing diagram uses the [public deployment manifest](../deployments/aevum.json). `npm run proof:aevum` checks both Aevum deployment transactions and contract settings. We read the public relayer balance before filming: it was zero. We did not top it up or present the local sale as a public payment.

## Make a new cut

The [timecoded script](story.json) also sets the Bountiq narrator preset: Microsoft `en-US-JennyNeural` at `-10%`. The music is an original synthesized score, ducked under the voice. The graphics use Kova’s mark, Host Grotesk, paper, forest green and lime. The app footage is a browser recording, not a reconstruction from stills. Pauses are shortened in the edit.

1. Install the app with `npm ci` and `npm run compile`. For capture, use the [wallet browser prerequisites](../docs/operations.md#browser-checks): Anvil, Chromium, Playwright Core and its video encoder. Set `KOVA_ANVIL`, `KOVA_CHROME` or `KOVA_PLAYWRIGHT` for nonstandard paths. The quote needs the published rate feed. No `.env.local` or funded public wallet is required.
2. Run `node scripts/test-local.mjs --capture-demo`. It starts a fresh local chain and an isolated app, records both browser contexts and checks balances, receipt and tamper rejection. Raw footage and the new public proof files go in `.cache/demo/`. A rerun will have different wallets, transaction, exchange rate and receipt. Never substitute one run’s proof for another’s footage.
3. With Python 3.11+, FFmpeg and FFprobe available, install `python -m pip install -r demo/requirements.txt`. Run `python demo/voice.py` (sends narration text only to the speech service), then `python demo/audio.py` (offline score, mix and captions).
4. Run `python demo/render.py --stills` and review `.cache/demo/contact.jpg`, especially the signed amount and **Bill paid**. Adjust the edit points for a new take if needed. `python demo/render.py --workers 2` exports the 1080p60 MP4 together with that take’s receipt. Run `node demo/check.mjs` before publishing; update any pinned proof references if the take changes.

For a smaller upload, run `python demo/render.py --share` on the finished master. It keeps the narration, score and English subtitle track. The published master measured −17.3 LUFS integrated and −1.6 dBTP; these are signal measurements, not a listening review.
