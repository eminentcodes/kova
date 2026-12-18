import { useId } from "react";

export function Banknote() {
  const id = useId().replace(/:/g, "");
  const note = "M12 0h192q12 0 12 12v108q0 12-12 12H12q-12 0-12-12V12Q0 0 12 0Z";
  return <svg className="desk-banknote" viewBox="0 0 280 236" aria-hidden="true" fill="none"><defs><clipPath id={`${id}-clip`}><path d={note}/></clipPath></defs>
    <g transform="translate(35 62) rotate(-18 108 66)"><path d={note} transform="translate(-8 15)" fill="#5d775c" stroke="#224d38"/><path d={note} transform="translate(-5 10)" fill="#b4c5a1" stroke="#345741"/><path d={note} transform="translate(-2 5)" fill="#d0d9b6" stroke="#577651"/><path d={note} fill="#e3f67d"/>
      <g clipPath={`url(#${id}-clip)`}>{Array.from({length:30},(_,index)=><path key={index} d={`M${-120+index*7} -8q96 32 71 78t78 80`} stroke="#638346" opacity=".46" strokeWidth=".85"/>)}</g>
      <rect x="8" y="8" width="200" height="116" rx="7" stroke="#77954e"/><path d="M18 34h24m-24 5h13m140 64h26m-20 4h20" stroke="#658244"/>
      <g transform="translate(119 66)">{Array.from({length:20},(_,index)=><ellipse key={index} rx="40" ry="28" transform={`rotate(${index*9})`} stroke="#5e7e3d" strokeWidth=".9"/>)}<circle r="26" fill="#e1f17f" stroke="#638343"/><text y="13" textAnchor="middle" fontSize="39" fontWeight="580" letterSpacing="-3" fill="#1d5034">₦</text></g>
      <g fill="#345c38" fontSize="8" fontWeight="650"><text x="17" y="23">KOVA</text><text x="17" y="115">TEST ISSUE</text><text x="177" y="23">NGN</text></g>
    </g></svg>;
}

export function Postage() {
  return <svg className="desk-postage" viewBox="0 0 190 124" aria-hidden="true" fill="none"><path d="M0 82c20 23 43 10 40-6s-24-13-14 1 38 6 52-3" stroke="#79907a" strokeDasharray="2 4" strokeWidth="1.5"/>
    <g transform="translate(51 24) rotate(-13 60 40)"><rect x="-3" y="6" width="119" height="73" rx="5" fill="#c0c7b5"/><rect width="120" height="75" rx="5" fill="#fffdf1" stroke="#7f927c"/><path d="m1 72 39-38m80 38-43-40" stroke="#aaba9e"/><path d="m1 3 54 40a9 9 0 0 0 10 0l54-40" fill="#f2f1dc" stroke="#80947c"/>
      <path d="m82 10 2-2 3 2 3-2 3 2 3-2 3 2 3-2 3 2 2-1v22l-2 1-3-2-3 2-3-2-3 2-3-2-3 2-3-2-2 1z" fill="#276047"/><path d="m88 21 10-6m-6 0h6v6" stroke="#e6edb9" strokeWidth="1.6"/>
      <g stroke="#789278" strokeWidth=".9"><circle cx="83" cy="31" r="10"/><circle cx="83" cy="31" r="7"/>{[0,1,2].map(line=><path key={line} d={`M90 ${27+line*4}q5-4 11-1t12-1`}/>)}</g></g></svg>;
}
