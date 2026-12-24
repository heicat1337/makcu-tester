import { buttons } from './useSerial';

const points = [
  { x: 253, y: 101, line: '190,48 125,48', row: 48 },
  { x: 347, y: 101, line: '410,48 475,48', row: 48 },
  { x: 300, y: 127, line: '410,173 475,173', row: 173 },
  { x: 207, y: 159, line: '167,159 125,159', row: 159 },
  { x: 208, y: 205, line: '161,255 125,255', row: 255 },
];

function Mouse({ active }) {
  return (
    <g className="mouse-art">
      <defs>
        <linearGradient id="rim">
          <stop stopColor="#25262a"/><stop offset=".12" stopColor="#090a0b"/>
          <stop offset=".5" stopColor="#33353a"/><stop offset=".9" stopColor="#040505"/>
          <stop offset="1" stopColor="#292a2c"/>
        </linearGradient>
        <radialGradient id="palm" cx=".43" cy=".26" r=".76">
          <stop stopColor="#52545a"/><stop offset=".42" stopColor="#3c3e43"/>
          <stop offset=".72" stopColor="#25262b"/><stop offset=".91" stopColor="#17181b"/>
          <stop offset=".97" stopColor="#0e0f11"/><stop offset="1" stopColor="#313234"/>
        </radialGradient>
        <linearGradient id="keys" x1="0" y1=".4" x2="1" y2=".48">
          <stop stopColor="#141517"/><stop offset=".08" stopColor="#343539"/>
          <stop offset=".26" stopColor="#4d4f54"/><stop offset=".78" stopColor="#3a3c40"/>
          <stop offset="1" stopColor="#2a2b2f"/>
        </linearGradient>
        <linearGradient id="keyShade" x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".18"/><stop offset=".035" stopColor="#fff" stopOpacity=".04"/>
          <stop offset=".15" stopOpacity=".08"/><stop offset=".86" stopOpacity="0"/>
          <stop offset="1" stopOpacity=".25"/>
        </linearGradient>
        <linearGradient id="edge" x2=".2" y2="1">
          <stop stopColor="#aaaeb5"/><stop offset=".5" stopColor="#4b4d53"/>
          <stop offset="1" stopColor="#191a1e"/>
        </linearGradient>
        <linearGradient id="wheel">
          <stop stopColor="#111"/><stop offset=".34" stopColor="#67686a"/>
          <stop offset=".7" stopColor="#39393b"/><stop offset="1" stopColor="#101113"/>
        </linearGradient>
        <pattern id="grooves" width="18" height="4" patternUnits="userSpaceOnUse">
          <rect width="18" height="2" fill="#0b0b0b" />
          <path d="M0 2.5H18" stroke="#000" strokeOpacity=".5"/>
        </pattern>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="1.5" numOctaves="3" stitchTiles="stitch"/>
          <feColorMatrix type="saturate" values="0"/>
          <feComposite in2="SourceGraphic" operator="in"/>
        </filter>
        <path id="body" d="M300 38C372 38 392 54 396 103C400 144 385 178 394 228C407 295 406 364 300 364S193 295 206 228C215 178 200 144 204 103C208 54 228 38 300 38Z"/>
        <path id="key" d="M297.7 40V78Q297 83 291 86Q280 91 280 110V179L213 153C210 122 207 82 227 60Q244 41 297.7 40Z"/>
      </defs>
      <use href="#body" fill="url(#rim)" stroke="#060608" strokeWidth="3"/>
      <use href="#body" fill="none" stroke="url(#edge)" strokeWidth="1.2"/>
      <path className="led" d="M211 313Q225 362 300 362Q375 362 389 313" strokeWidth="2" fill="none"/>
      <path d="M212 148Q222 177 210 231C195 315 221 358 300 358S405 315 390 231Q378 177 388 148L300 168Z" fill="url(#palm)" stroke="#101113" strokeWidth="2"/>
      <path d="M213 156L280 182Q300 195 320 182L387 156" fill="none" stroke="#747579" opacity=".58"/>
      <path d="M280 177V100Q280 90 295 77V40H305V77Q320 90 320 100V177Q300 194 280 177" fill="#101113"/>
      {[0, 1].map(i => (
        <g key={i} transform={i ? 'translate(600 0) scale(-1 1)' : undefined}>
          <use href="#key" fill="url(#keys)" stroke="#090a0c" strokeWidth="3"/>
          <use href="#key" fill="url(#keyShade)" stroke="url(#edge)" strokeWidth="1.2"/>
          {active[i] && <use href="#key" className="pressed"/>}
        </g>
      ))}
      <use href="#body" filter="url(#grain)" opacity=".12"/>
      <rect x="286" y="86" width="28" height="76" rx="14" fill="#050506" stroke="#44464a"/>
      <rect x="289" y="94" width="22" height="58" rx="10" className="led" fill={active[2] ? '#ff6935' : '#171718'} strokeWidth="1.8"/>
      <rect x="291" y="95" width="18" height="56" rx="8" fill="url(#wheel)"/>
      <rect x="291" y="95" width="18" height="56" rx="8" fill="url(#grooves)"/>
      <path d="M297 174H303" strokeLinecap="round" className="led" strokeWidth="2.5"/>
      <g stroke="#070708" strokeWidth="1.5" fill="url(#wheel)">
        <rect x="201" y="137" width="11" height="42" rx="4" transform="rotate(-5 206 158)" className={active[3] ? 'pressed' : ''}/>
        <rect x="202" y="182" width="11" height="43" rx="4" transform="rotate(5 207 202)" className={active[4] ? 'pressed' : ''}/>
      </g>
      <image href="/mark.svg" x="280" y="271" width="40" height="28" className="mark"/>
    </g>
  );
}

export default function MouseDiagram({ mask, counts, t }) {
  const labels = t(['左键', '右键', '中键', '侧键 1', '侧键 2'], ['Left', 'Right', 'Middle', 'Side 1', 'Side 2']);
  const active = buttons.map((_, i) => Boolean(mask & (1 << i)));
  return (
    <div className="diagram">
      <svg viewBox="0 0 600 400" aria-hidden="true">
        <g className="rings" fill="none">
          <circle cx="300" cy="200" r="184" strokeDasharray="3 6"/>
          <circle cx="300" cy="200" r="147"/>
        </g>
        <Mouse active={active}/>
        {points.map(({x, y, line}, i) => (
          <g key={i} className={active[i] ? 'indicator on' : 'indicator'}>
            <polyline points={x + ',' + y + ' ' + line} fill="none"/>
            <circle cx={x} cy={y} r="7" fill="currentColor" opacity=".2"/>
            <circle cx={x} cy={y} r="3" fill="currentColor"/>
          </g>
        ))}
      </svg>
      {points.map(({ x, row }, i) => (
        <div key={i} style={{ top: row / 4 + '%' }} className={'callout ' + (x < 300 ? 'left' : 'right') + (active[i] ? ' on' : '')}>
          {labels[i]}<span>{counts[i]}</span>
        </div>
      ))}
    </div>
  );
}
