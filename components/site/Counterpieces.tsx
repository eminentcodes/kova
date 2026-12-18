import { FieldIcon, type FieldIconName } from "./FieldIcon";

const pieces: { id: string; face: string; top: string; edge: string; ink: string; mark: FieldIconName | "naira" | "kova" }[] = [
  { id: "naira", face: "#e0e9c9", top: "#f5f8e9", edge: "#a5b29c", ink: "#254d38", mark: "naira" },
  { id: "mist", face: "#d3dbd5", top: "#f3f4ed", edge: "#a4b2a9", ink: "#789484", mark: "qr" },
  { id: "seal", face: "#224b39", top: "#497557", edge: "#153827", ink: "#cfe1ba", mark: "seal" },
  { id: "edge", face: "#e8ebe0", top: "#fcfcf6", edge: "#bbc6b9", ink: "#79937b", mark: "ticket" },
  { id: "claim", face: "#e0e6d9", top: "#f5f7ec", edge: "#b7c2ad", ink: "#67836c", mark: "drop" },
  { id: "lime", face: "#d7ec78", top: "#eff9b8", edge: "#9eb956", ink: "#385833", mark: "kova" },
  { id: "code", face: "#c7d8ca", top: "#e7efe2", edge: "#98af9c", ink: "#50745a", mark: "qr" },
];

export function Counterpieces(){return <div className="k-counterpieces" aria-hidden="true">{pieces.map(piece=><div key={piece.id} className={`k-piece piece-${piece.id}`}><div className="k-piece-depth"><svg viewBox="0 0 124 126" fill="none" focusable="false"><path d="m7 29 33-22q2-1 5-1l70 13-31 24z" fill={piece.top}/><path d="m84 42 31-23q2 0 2 4l-2 66q0 3-3 5l-29 22z" fill={piece.edge}/><path d="M7 29q0-2 4-1l71 13q4 1 4 5l-2 67q0 4-4 3L10 102q-4-1-4-5z" fill={piece.face}/><path d="m10 29 72 14 30-22" stroke="#fff" opacity=".47"/><g transform="matrix(.94 .18 -.02 .94 13 40)" color={piece.ink}>{piece.mark==="naira"?<text x="31" y="43" textAnchor="middle" fill="currentColor" fontSize="44" fontWeight="580">₦</text>:piece.mark==="kova"?<path d="M13 8h8v19L40 8h10L28 30l21 20H38L21 34v16h-8z" fill="currentColor"/>:<svg x="12" y="8" width="43" height="43" viewBox="0 0 24 24"><FieldIcon name={piece.mark} size={24}/></svg>}</g></svg></div></div>)}</div>;}
