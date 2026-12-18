const keys = ["1","2","3","4","5","6","7","8","9","·","0","↵"];

export function CounterPress() {
  return (
    <svg className="k-press-art" viewBox="0 0 520 470" role="img" aria-label="An illustrated forest-green Kova till printing a Naira invoice and signed receipt">
      <defs><linearGradient id="press-case" x2=".72" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#386853"/><stop offset="1" stopColor="#123c2c"/></linearGradient><linearGradient id="press-paper" x2="0" y2="1"><stop stopColor="#fffdf0"/><stop offset=".82" stopColor="#f0edd6"/><stop offset="1" stopColor="#b5b69e"/></linearGradient><filter id="press-shadow" x="-40%" y="-30%" width="190%" height="190%"><feGaussianBlur stdDeviation="8"/></filter><pattern id="press-rib" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M1 0v5" stroke="#41644f" strokeWidth="1.2"/></pattern></defs>
      <path d="M52 364c119-23 288-30 397-13M54 391c116-19 273-26 378-12" fill="none" stroke="#8ba340" opacity=".33" strokeDasharray="2 6"/>
      <g transform="translate(72 36) rotate(-10 180 200)">
        <rect x="72" y="98" width="248" height="300" rx="25" fill="#424e25" opacity=".27" filter="url(#press-shadow)" transform="translate(12 12)"/>
        <rect x="66" y="108" width="248" height="284" rx="23" fill="#0c281d"/>
        <rect x="62" y="96" width="248" height="283" rx="23" fill="url(#press-case)" stroke="#173f2b" strokeWidth="2"/>
        <path d="M74 121q0-14 15-14h191" stroke="#71917c" opacity=".68" fill="none" strokeWidth="2"/>
        <rect x="82" y="117" width="205" height="12" rx="6" fill="#09271a"/><rect x="87" y="124" width="196" height="3" rx="1.5" fill="#64816a"/>
        <g className="k-paper"><path d="M111 124c8-37 2-62 7-102l8 5 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6c-6 39 1 69-7 100z" fill="url(#press-paper)" stroke="#bcc19d"/><text x="131" y="49" fill="#244832" fontSize="13" fontWeight="650">kova / invoice</text><path d="M130 59h107" stroke="#77917a" strokeDasharray="2 3"/><text x="129" y="74" fontSize="8.5" fill="#4c604d">Amount due</text><text x="128" y="94" fontSize="18" fontWeight="600" fill="#173d2c">₦25,000</text><text x="129" y="111" fontSize="8" fill="#4c604d">Signed · ML-DSA-65</text><path d="M128 118h93" stroke="#9ca68b"/></g>
        <rect x="81" y="143" width="207" height="90" rx="11" fill="#102f23"/><rect x="88" y="150" width="193" height="75" rx="6" fill="#e0efb1"/>
        <g fill="#1e482f"><text x="100" y="169" fontSize="10" fontWeight="600">Amount due</text><text x="99" y="201" fontSize="29" letterSpacing="-1.5" fontWeight="580">₦25,000</text><text x="100" y="216" fontSize="8.5">Kova Wallet · Bank transfer</text></g>
        <rect x="82" y="245" width="144" height="112" rx="9" fill="#123627"/>
        {keys.map((key,index)=>{const left=88+(index%3)*44,top=250+Math.floor(index/3)*26;return <g key={key}><rect x={left} y={top+2} width="38" height="21" rx="5" fill="#08251b"/><rect x={left} y={top} width="38" height="20" rx="5" fill={index===11?"#dff378":"#47765d"}/><text x={left+19} y={top+14} textAnchor="middle" fontSize="12" fontWeight="550" fill={index===11?"#20442e":"#f5f8e7"}>{key}</text></g>;})}
        <rect x="239" y="247" width="43" height="50" rx="7" fill="url(#press-rib)"/><circle cx="260" cy="319" r="13" fill="#f17b55"/><path d="m255 319 3 3 7-7" stroke="#503b22" strokeWidth="2" fill="none"/><text x="241" y="352" fontSize="12" fontWeight="650" fill="#d7e8bb">kova</text>
      </g>
    </svg>
  );
}
