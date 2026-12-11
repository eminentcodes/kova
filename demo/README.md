# Would you hand it over?

The video and its media exports stay on the recording machine. This repository contains the script and [signed payment proof](#verify-the-sale); neither requires uploading the film.

A tailor has a uniform ready for pickup. The aunt is at the counter, but the parent paying is at work. A screenshot arrives. Would you let the uniform go? The [narration](voice-first.md) follows that family from the first alert to the receipt at closing time. The tailor is an illustration; Chineye Okoro’s loss is a separate case she reported to *PUNCH*, sourced in the [project README](../README.md#the-problem-we-are-solving).

| Time | What to watch |
| --- | --- |
| 0:00–0:18 | The aunt shows up for a ₦15,000 uniform. The tailor has a screenshot, but not confirmation. |
| 0:18–0:40 | Okoro’s ₦57,000 false alert and what her bank found. |
| 0:40–0:55 | Why enough test dollars still won’t cover native gas, and why a QR sticker alone can’t identify a shop. |
| 0:55–1:17 | Loom & Hem quotes the uniform. The buyer opens the same bill as the QR, checks the payee and signs with a separate wallet. |
| 1:17–1:24 | Back at the counter: **Bill paid** appears on the tailor’s screen. |
| 1:24–2:00 | Follow the settlement event, see an edited receipt rejected, and return to the shop at closing time. |

## Verify the sale

The app recording uses a production build, real signatures from disposable wallets, and contracts on **local Anvil**. The wallet approval panel belongs to the recording’s local signer; it is not a Rabby or MetaMask screen. The signer checks the token, checkout contract, payer and amount before signing. The operator verified the shop on this chain. No customer wallet, public gas or project signing key was used. The customer opened a copied link; no WhatsApp message was sent.

From the repository root after `npm ci`:

```sh
npm run proof:verify -- demo/proof 9414814732a625e6f0d232d95d2d5a50f28c7e9dc1a83bc4b2bbd55bcc989114
```

Match the [receipt](proof/receipt.json) to the [settlement event](proof/run.json): **10.893402 tUSD8** from the buyer, **10.838935** to the shop, **0.054467** to the treasury. Buyer gas: **0**. Transaction: `0x092a920b6cfc8396702a24d010cc80b574b62668a176f84019b14255179977ad`. These are different amounts from the separate fixed-rate coffee test.

The contract diagram uses the [public deployment manifest](../deployments/aevum.json). `npm run proof:aevum` checks both Aevum deployment transactions and contract settings. We read the public relayer balance before filming: it was zero. We did not top it up or present the local sale as a public payment.

## Make a new cut

The narrator reads the [whole story](voice-first.md) in one take using the Bountiq preset, `en-US-JennyNeural` at `-10%`. The picture follows the spoken words, not the other way around. There is no per-screen voice generation or time stretching. The quiet original score ducks under speech and leaves room for “Bill paid.” The wallet footage comes from the running app.

1. Install the app with `npm ci` and `npm run compile`. For capture, use the [wallet browser prerequisites](../docs/operations.md#browser-checks): Anvil, Chromium, Playwright Core and its video encoder. Set `KOVA_ANVIL`, `KOVA_CHROME` or `KOVA_PLAYWRIGHT` for nonstandard paths. The quote needs the published rate feed. No `.env.local` or funded public wallet is required.
2. Run `node scripts/test-local.mjs --capture-demo`. It starts a fresh local chain and an isolated app, records both browser contexts and checks balances, receipt and tamper rejection. Raw footage and the new public proof files go in `.cache/demo/`. A rerun will have different wallets, transaction, exchange rate and receipt. Never substitute one run’s proof for another’s footage.
3. With Python 3.11+, FFmpeg and FFprobe available, install `python -m pip install -r demo/requirements.txt`. Run `python demo/read_through.py` for one narration take, word times and captions, then `python demo/story_mix.py` for the offline mix. Only narration text goes to the speech service. Audition the dry take in `demo/kova-narration.m4a`.
4. Run `python demo/director.py --stills` and review `.cache/demo-voice-first/contact.jpg`, especially the signed amount, merchant confirmation and altered receipt. The director requires the capture’s receipt to match `demo/proof/receipt.json`; verify and pin any new take rather than combining evidence from different sales.
5. Run `python demo/director.py --workers 2` to export `demo/kova-voice-first.mp4`. `node demo/check.mjs` probes that master, compares its embedded captions to the spoken script and verifies the local payment proof. All media stays on disk.

The earlier scene-by-scene cut is separate: `demo/render.py` writes `demo/kova-demo.mp4`. Use `node demo/check.mjs --original` to check it without changing the new master.
