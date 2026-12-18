export function BillTickets() {
  return (
    <svg
      viewBox="0 0 460 292"
      role="img"
      aria-label="A merchant's Naira invoice and its matching ML-DSA-65 signed receipt"
      className="k-tickets"
    >
      <path
        d="M15 218c56 34 78 5 97-40s62-58 91-43S236 246 315 247s112-69 125-126"
        stroke="#90b294"
        strokeDasharray="2 6"
        strokeWidth="2"
        fill="none"
      />
      <g transform="translate(60 42) rotate(-12 128 58)">
        <rect width="245" height="106" rx="9" fill="#e8efce" />
        <path d="M188 2v102" stroke="#607651" strokeDasharray="3 4" />
        <g fill="#284b34">
          <text x="16" y="25" fontSize="13">Merchant / Invoice total</text>
          <text x="15" y="78" fontSize="36" letterSpacing="-2">₦25,000</text>
        </g>
        <path d="M201 25h9v9h-9zm15 0h9v9h-9zm-15 15h9v9h-9zm15 0h4v5h5v5h-9z" fill="#31583b" />
      </g>
      <g transform="translate(155 130) rotate(8 132 60)">
        <rect width="255" height="109" rx="9" fill="#ddf16d" />
        <path d="M188 2v105" stroke="#677c33" strokeDasharray="3 4" />
        <g fill="#174630">
          <text x="16" y="26" fontSize="13">Customer / Signed receipt</text>
          <text x="16" y="46" fontSize="10">ML-DSA-65 verified</text>
          <text x="14" y="78" fontSize="39" letterSpacing="-2">Paid</text>
          <circle cx="222" cy="55" r="20" />
        </g>
        <path d="m212 55 7 6 12-15" stroke="#dff372" strokeWidth="3" fill="none" />
      </g>
    </svg>
  );
}
