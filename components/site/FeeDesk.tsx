"use client";

import { useState } from "react";
import { formatKobo } from "@/lib/money";

function FeeSculpture({ amount, fee, net }: { amount: string; fee: string; net: string }) {
  return (
    <figure className="kd-sculpture">
      <svg
        viewBox="0 0 420 274"
        role="img"
        aria-label={`Bill total ${amount}, Kova platform fee ${fee}, merchant receives ${net}.`}
      >
        <defs>
          <linearGradient id="fee-ivory" x2="1" y2="1">
            <stop stopColor="#fffdf0" />
            <stop offset="1" stopColor="#e8e7d4" />
          </linearGradient>
          <linearGradient id="fee-green" x2="1" y2="1">
            <stop stopColor="#327957" />
            <stop offset="1" stopColor="#124831" />
          </linearGradient>
          <filter id="fee-cast" x="-40%" y="-150%" width="180%" height="400%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <path d="M40 227h315" stroke="#97b056" strokeDasharray="2 5" />
        <ellipse cx="182" cy="222" rx="121" ry="8" fill="#718b43" opacity=".32" filter="url(#fee-cast)" />
        <g>
          <path d="m57 78 24-13 70 6-23 15z" fill="#fffff5" />
          <path d="m57 78 71 8v134l-71-10z" fill="url(#fee-ivory)" />
          <path d="m128 86 23-15v134l-23 15z" fill="#c3c6ac" />
        </g>
        <g>
          <path d="m176 83 25-14 74 6-24 16z" fill="#478464" />
          <path d="m176 83 75 8v134l-75-10z" fill="url(#fee-green)" />
          <path d="m251 91 24-16v134l-24 16z" fill="#093c2c" />
        </g>
        <g key={fee} className="k-stamp">
          <rect x="150" y="32" width="124" height="27" rx="13.5" fill="#dff272" />
          <text x="212" y="50" textAnchor="middle" fontSize="12" fontWeight="630" fill="#20452d">
            Kova fee {fee}
          </text>
        </g>
        <path d="M212 60v10l12 12" fill="none" stroke="#4f6330" strokeWidth="1.4" />
        <g fill="#23412a" fontSize="13">
          <text x="58" y="251">Bill total</text>
          <text x="174" y="251">Merchant receives</text>
        </g>
      </svg>
      <figcaption>Illustrated settlement · zero Kova platform fee in sandbox</figcaption>
    </figure>
  );
}

export function FeeDesk() {
  const [bill, setBill] = useState(15000);
  const grossKobo = bill * 100;
  const feeKobo = 0;
  const netKobo = grossKobo - feeKobo;
  return (
    <section className="k-wrap kd-fee-wrap" id="fees" data-reveal>
      <div className="kd-fee">
        <div className="kd-fee-head">
          <div>
            <p className="k-index">Settlement counter</p>
            <h2>
              Every kobo,
              <br />
              accounted for.
            </h2>
            <p>
              Kova quotes and settles in Naira. In sandbox mode Kova takes no platform fee, so the merchant
              receives the full bill total.
            </p>
          </div>
          <FeeSculpture
            amount={formatKobo(grossKobo)}
            fee={formatKobo(feeKobo)}
            net={formatKobo(netKobo)}
          />
        </div>
        <div className="kd-desk">
          <div className="kd-controls">
            <label>
              Example bill
              <select value={bill} onChange={(event) => setBill(Number(event.target.value))}>
                {[7500, 15000, 30000].map((value) => (
                  <option key={value} value={value}>
                    {formatKobo(value * 100, { decimals: false })}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="kd-settlement" aria-live="polite">
            <div>
              <small>Bill total</small>
              <strong>{formatKobo(grossKobo)}</strong>
            </div>
            <div>
              <small>Kova platform fee</small>
              <strong>{formatKobo(feeKobo)}</strong>
            </div>
            <div>
              <small>Merchant receives</small>
              <strong>{formatKobo(netKobo)}</strong>
            </div>
          </div>
        </div>
        <p className="kd-footnote">
          Sandbox settlement credits the full invoice total. On live rails, Paystack charges its own provider
          fees separately; Kova does not deduct them from the quoted bill.
        </p>
      </div>
    </section>
  );
}
