"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { formatLagosDateTime } from "@/lib/format";
import { paymentRailLabel } from "@/lib/labels";
import { formatKobo } from "@/lib/money";
import type { ReceiptVerification } from "@/lib/types";
import { Heading, Icon, ModeTag, Notice, Rows } from "./Ui";

type BarcodeDetectorLike = {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
};

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

function extractReceiptId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (!trimmed.includes("/")) return trimmed.toUpperCase();
  const withoutQuery = trimmed.split(/[?#]/)[0];
  const segments = withoutQuery.split("/").filter(Boolean);
  return (segments.pop() ?? "").toUpperCase();
}

function tamperedNairaFor(amountKobo?: number): string {
  const baseKobo = typeof amountKobo === "number" && amountKobo > 0 ? amountKobo : 10_000;
  const editedKobo = Math.max(100, Math.round(baseKobo * 10));
  return String(Math.floor(editedKobo / 100));
}

export default function Verify({ initialReceiptId = "" }: { initialReceiptId?: string }) {
  const [receiptId, setReceiptId] = useState(initialReceiptId);
  const [verification, setVerification] = useState<ReceiptVerification | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tamperActive, setTamperActive] = useState(false);
  const [canScan, setCanScan] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const runVerify = useCallback(async (targetId: string, tamperedAmountNaira?: string) => {
    const cleaned = extractReceiptId(targetId);
    if (!cleaned) {
      setError("Enter a receipt ID or verification link.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api<{ verification: ReceiptVerification }>("/api/receipts/verify", {
        receiptId: cleaned,
        ...(tamperedAmountNaira ? { tamperedAmountNaira } : {}),
      });
      setVerification(result.verification);
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }, []);

  const stopScan = useCallback(() => {
    if (scanTimer.current) {
      clearInterval(scanTimer.current);
      scanTimer.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
  }, []);

  useEffect(() => {
    if (initialReceiptId) void runVerify(initialReceiptId);
  }, [initialReceiptId, runVerify]);

  useEffect(() => {
    const hasSupport =
      typeof window !== "undefined" &&
      "BarcodeDetector" in window &&
      Boolean(navigator.mediaDevices?.getUserMedia);
    setCanScan(hasSupport);
    return () => stopScan();
  }, [stopScan]);

  async function startScan() {
    setScanError("");
    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setScanError("This browser cannot scan QR codes. Enter the receipt ID instead.");
      return;
    }
    try {
      const detector = new Detector({ formats: ["qr_code"] });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        throw new Error("Camera preview is not ready.");
      }
      streamRef.current = stream;
      video.srcObject = stream;
      await video.play();
      setScanning(true);
      scanTimer.current = setInterval(() => {
        void (async () => {
          const current = videoRef.current;
          if (!current || current.readyState < 2) return;
          try {
            const codes = await detector.detect(current);
            const found = codes[0]?.rawValue ? extractReceiptId(codes[0].rawValue) : "";
            if (found) {
              stopScan();
              setReceiptId(found);
              setTamperActive(false);
              await runVerify(found);
            }
          } catch {
            // Keep scanning until a valid QR frame is found or the user stops the camera.
          }
        })();
      }, 450);
    } catch (reason) {
      stopScan();
      setScanError(messageOf(reason));
    }
  }

  const heading = verification?.valid
    ? "VERIFIED & SETTLED"
    : verification?.tampered
      ? "TAMPERED RECEIPT"
      : verification?.found
        ? "INVALID RECEIPT"
        : "RECEIPT NOT FOUND";

  const detail = verification?.valid
    ? "Authentic receipt. The ML-DSA-65 signature matches the settled invoice."
    : verification?.tampered
      ? "Edited amount rejected. The ML-DSA-65 signature does not match this payload."
      : verification?.reason || "No receipt exists with this ID.";

  return (
    <>
      <Heading
        title="Verify a receipt"
        intro="Check a receipt ID or scan its QR code. Kova verifies the ML-DSA-65 signature against its published key and the settled invoice."
        tag="ML-DSA-65"
      />

      <div className="desk-library">
        <section className="desk-idcard">
          <div>
            <Icon name="seal" size={26} />
            <ModeTag>Public key check</ModeTag>
          </div>
          <h2>One scan. One clear answer.</h2>
          <p>
            Kova recomputes the canonical receipt payload and checks the ML-DSA-65 signature before it
            shows a verdict.
          </p>
          <p>
            Any edited amount or fake screenshot fails verification immediately. No bank app or owner
            login is needed.
          </p>
        </section>

        <section className="desk-paper wk-stack">
          <form
            className="wk-stack"
            onSubmit={(event) => {
              event.preventDefault();
              setTamperActive(false);
              void runVerify(receiptId);
            }}
          >
            <div className="desk-paper-head">
              <span>Receipt lookup</span>
              <span>QR or ID</span>
            </div>
            <label className="wk-field">
              Receipt ID or verification link
              <input
                required
                value={receiptId}
                onChange={(event) => {
                  setReceiptId(event.target.value);
                  setTamperActive(false);
                }}
                placeholder="RCP-9921"
                autoCapitalize="characters"
                spellCheck={false}
                disabled={busy}
              />
            </label>
            <div className="wk-actions">
              <button className="wk-btn primary" type="submit" disabled={busy}>
                <Icon name="seal" />
                {busy ? "Verifying..." : "Verify receipt"}
              </button>
              {canScan && (
                <button
                  className="wk-btn quiet"
                  type="button"
                  disabled={busy}
                  onClick={() => (scanning ? stopScan() : void startScan())}
                >
                  <Icon name="qr" />
                  {scanning ? "Stop camera" : "Scan QR with camera"}
                </button>
              )}
            </div>
            {scanning && (
              <video
                ref={videoRef}
                className="wk-scan-video"
                muted
                playsInline
                aria-label="Camera preview for scanning a receipt QR code"
              />
            )}
            {scanError && <Notice error>{scanError}</Notice>}
            {error && <Notice error>{error}</Notice>}
            {!canScan && (
              <p className="wk-help">
                Camera QR scanning depends on browser support. You can always type the receipt ID or paste
                the verification link.
              </p>
            )}
            {tamperActive && verification && (
              <Notice>
                Tamper test mode: checking an edited copy only. The stored receipt has not changed.
              </Notice>
            )}
          </form>
        </section>
      </div>

      {verification && (
        <section
          className={`wk-verify wk-lower ${verification.valid ? "wk-verify-valid" : "wk-verify-invalid"}`}
          role="status"
          aria-live="polite"
        >
          <div className="wk-verify-head">
            <span className="wk-verify-icon">
              <Icon name={verification.valid ? "seal" : verification.found ? "close" : "search"} size={30} />
            </span>
            <div>
              <small>
                {verification.testMode
                  ? "Tamper test result"
                  : verification.found
                    ? "Signature check"
                    : "Lookup result"}
              </small>
              <h2>{heading}</h2>
              <p>{detail}</p>
            </div>
          </div>

          {verification.found && (
            <div className="wk-verify-grid">
              <Rows
                rows={[
                  ["Merchant", verification.merchant || "-"],
                  ["Item", verification.itemDescription || "-"],
                  [
                    verification.testMode ? "Amount checked" : "Amount",
                    typeof verification.amountKobo === "number"
                      ? formatKobo(verification.amountKobo)
                      : "-",
                  ],
                  ["Payment rail", paymentRailLabel(verification.paymentRail)],
                  ["Paid by", verification.payerName || "-"],
                  ["Settled at", verification.timestamp ? formatLagosDateTime(verification.timestamp) : "-"],
                  ["Receipt ID", verification.receiptId],
                  ["Algorithm", verification.algorithm || "ML-DSA-65"],
                  ["Signing key", verification.keyId || "-"],
                  ["Signature", verification.signatureTruncated || "-"],
                ]}
              />
            </div>
          )}

          <div className="wk-actions">
            {verification.valid && (
              <button
                className="wk-btn quiet"
                type="button"
                disabled={busy}
                onClick={() => {
                  setTamperActive(true);
                  void runVerify(verification.receiptId, tamperedNairaFor(verification.amountKobo));
                }}
              >
                <Icon name="close" />
                Test tamper detection
              </button>
            )}
            {verification.testMode && (
              <button
                className="wk-btn primary"
                type="button"
                disabled={busy}
                onClick={() => {
                  setTamperActive(false);
                  void runVerify(verification.receiptId);
                }}
              >
                <Icon name="tick" />
                Verify original receipt
              </button>
            )}
            {verification.found && (
              <Link className="wk-btn quiet" href={`/receipt/${encodeURIComponent(verification.receiptId)}`}>
                <Icon name="ticket" />
                Open receipt
              </Link>
            )}
          </div>
        </section>
      )}
    </>
  );
}
