import type { ReactNode } from 'react';

interface FlagVisualProps {
  code: string;
  revealedLabel?: string;
  className?: string;
}

function starPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 5,
  startAngleDeg = -90,
): string {
  const coords: string[] = [];
  const step = Math.PI / points;
  let angle = (startAngleDeg * Math.PI) / 180;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    coords.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    angle += step;
  }
  return coords.join(' ');
}

function UnionJackGroup({ width = 900, height = 600 }: { width?: number; height?: number }) {
  const sx = width / 60;
  const sy = height / 30;
  return (
    <g transform={`scale(${sx}, ${sy})`}>
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#FFFFFF" strokeWidth="6" />
      <path d="M0,0 L30,15" stroke="#C8102E" strokeWidth="2.2" transform="translate(0, 1.2)" />
      <path d="M30,15 L60,30" stroke="#C8102E" strokeWidth="2.2" transform="translate(0, -1.2)" />
      <path d="M60,0 L30,15" stroke="#C8102E" strokeWidth="2.2" transform="translate(0, -1.2)" />
      <path d="M30,15 L0,30" stroke="#C8102E" strokeWidth="2.2" transform="translate(0, 1.2)" />
      <path d="M30,0 V30 M0,15 H60" stroke="#FFFFFF" strokeWidth="10" />
      <path d="M30,0 V30 M0,15 H60" stroke="#C8102E" strokeWidth="6" />
    </g>
  );
}

function HorizontalStripes(colors: string[]): ReactNode {
  const h = 600 / colors.length;
  return (
    <>
      {colors.map((fill, i) => (
        <rect key={i} x="0" y={i * h} width="900" height={h + 0.6} fill={fill} />
      ))}
    </>
  );
}

function VerticalStripes(colors: string[]): ReactNode {
  const w = 900 / colors.length;
  return (
    <>
      {colors.map((fill, i) => (
        <rect key={i} x={i * w} y="0" width={w + 0.6} height="600" fill={fill} />
      ))}
    </>
  );
}

function renderFlagArtwork(code: string): ReactNode {
  switch (code) {
    // ---------------- ARAB COUNTRIES ----------------
    case 'sa':
      return (
        <>
          <rect width="900" height="600" fill="#006C35" />
          {/* Stylized Shahada calligraphy motif + Arab sword */}
          <g fill="#FFFFFF" stroke="#FFFFFF" strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M235 245 C255 215, 290 215, 305 245 M275 215 V260 M335 210 V260 M360 225 C385 210, 415 225, 420 255 M445 212 V262 M470 225 H525 M495 205 V260 M550 220 C570 205, 600 218, 605 258 M630 212 V260 M655 232 C675 212, 700 228, 700 258"
              fill="none"
              strokeWidth="12"
            />
            <path
              d="M240 285 H680 M280 185 L292 175 M390 182 L404 174 M510 180 L522 174 M620 184 L632 176"
              fill="none"
              strokeWidth="9"
            />
            {/* Sword */}
            <path d="M230 378 L630 378 L668 365 L630 392 L230 392 Z" stroke="none" />
            <rect x="652" y="346" width="12" height="66" rx="4" stroke="none" />
            <rect x="664" y="370" width="42" height="16" rx="6" stroke="none" />
          </g>
        </>
      );

    case 'eg':
      return (
        <>
          {HorizontalStripes(['#CE1126', '#FFFFFF', '#000000'])}
          {/* Golden Eagle of Saladin */}
          <g transform="translate(450, 300)" fill="#C09300">
            <path d="M-12 -64 C-4 -76, 12 -74, 18 -62 L10 -52 L14 -32 L54 -44 L44 26 L18 14 L18 54 L28 70 L-28 70 L-18 54 L-18 14 L-44 26 L-54 -44 L-14 -32 L-10 -52 Z" />
            <rect x="-12" y="-26" width="24" height="58" rx="4" fill="#FFFFFF" stroke="#C09300" strokeWidth="4" />
            <line x1="0" y1="-26" x2="0" y2="32" stroke="#C09300" strokeWidth="4" />
          </g>
        </>
      );

    case 'ae':
      return (
        <>
          <rect x="225" y="0" width="675" height="200.5" fill="#00732F" />
          <rect x="225" y="200" width="675" height="200.5" fill="#FFFFFF" />
          <rect x="225" y="400" width="675" height="200" fill="#000000" />
          <rect x="0" y="0" width="225" height="600" fill="#FF0000" />
        </>
      );

    case 'kw':
      return (
        <>
          {HorizontalStripes(['#007A3D', '#FFFFFF', '#CE1126'])}
          <polygon points="0,0 245,200 245,400 0,600" fill="#000000" />
        </>
      );

    case 'qa': {
      const teeth: string[] = ['0,0', '260,0'];
      const count = 9;
      const step = 600 / count;
      for (let i = 0; i < count; i++) {
        teeth.push(`340,${(i * step + step / 2).toFixed(1)}`);
        teeth.push(`260,${((i + 1) * step).toFixed(1)}`);
      }
      teeth.push('0,600');
      return (
        <>
          <rect width="900" height="600" fill="#8A1538" />
          <polygon points={teeth.join(' ')} fill="#FFFFFF" />
        </>
      );
    }

    case 'bh': {
      const teeth: string[] = ['0,0', '235,0'];
      const count = 5;
      const step = 600 / count;
      for (let i = 0; i < count; i++) {
        teeth.push(`330,${(i * step + step / 2).toFixed(1)}`);
        teeth.push(`235,${((i + 1) * step).toFixed(1)}`);
      }
      teeth.push('0,600');
      return (
        <>
          <rect width="900" height="600" fill="#CE1126" />
          <polygon points={teeth.join(' ')} fill="#FFFFFF" />
        </>
      );
    }

    case 'om':
      return (
        <>
          {HorizontalStripes(['#FFFFFF', '#DB161B', '#008000'])}
          <rect x="0" y="0" width="245" height="600" fill="#DB161B" />
          {/* Khanjar & crossed swords */}
          <g transform="translate(122, 115)" stroke="#FFFFFF" strokeWidth="7" fill="none" strokeLinecap="round">
            <line x1="-42" y1="36" x2="42" y2="-36" />
            <line x1="-42" y1="-36" x2="42" y2="36" />
            <path d="M0 -44 V14 C0 32, 18 38, 28 34" strokeWidth="9" />
            <line x1="-18" y1="-18" x2="18" y2="-18" strokeWidth="7" />
          </g>
        </>
      );

    case 'jo':
      return (
        <>
          {HorizontalStripes(['#000000', '#FFFFFF', '#007A3D'])}
          <polygon points="0,0 440,300 0,600" fill="#CE1126" />
          <polygon points={starPoints(145, 300, 48, 22, 7)} fill="#FFFFFF" />
        </>
      );

    case 'ps':
      return (
        <>
          {HorizontalStripes(['#000000', '#FFFFFF', '#007A3D'])}
          <polygon points="0,0 360,300 0,600" fill="#EE2A35" />
        </>
      );

    case 'lb':
      return (
        <>
          <rect x="0" y="0" width="900" height="150.5" fill="#EE161F" />
          <rect x="0" y="150" width="900" height="300.5" fill="#FFFFFF" />
          <rect x="0" y="450" width="900" height="150" fill="#EE161F" />
          {/* Cedar of Lebanon */}
          <g fill="#00A651" transform="translate(450, 300)">
            <polygon points="0,-118 -38,-68 -14,-68 -68,-20 -26,-20 -95,38 -18,38 -18,92 18,92 18,38 95,38 26,-20 68,-20 14,-68 38,-68" />
          </g>
        </>
      );

    case 'sy':
      return (
        <>
          {HorizontalStripes(['#CE1126', '#FFFFFF', '#000000'])}
          <polygon points={starPoints(315, 300, 56, 21, 5)} fill="#007A3D" />
          <polygon points={starPoints(585, 300, 56, 21, 5)} fill="#007A3D" />
        </>
      );

    case 'iq':
      return (
        <>
          {HorizontalStripes(['#CE1126', '#FFFFFF', '#000000'])}
          {/* Stylized green Kufic Takbir */}
          <g fill="none" stroke="#007A3D" strokeWidth="13" strokeLinecap="square" strokeLinejoin="miter">
            <path d="M250 260 V340 M285 260 V340 H345 V292 H315 M380 260 V340 H435 V260" />
            <path d="M475 260 V340 M515 260 V340 H575 V295 H545 M605 260 V340 H655 V295" />
          </g>
        </>
      );

    case 'ye':
      return HorizontalStripes(['#CE1126', '#FFFFFF', '#000000']);

    case 'sd':
      return (
        <>
          {HorizontalStripes(['#D21034', '#FFFFFF', '#000000'])}
          <polygon points="0,0 330,300 0,600" fill="#007229" />
        </>
      );

    case 'ma':
      return (
        <>
          <rect width="900" height="600" fill="#C1272D" />
          <polygon
            points="450,180 518,390 340,260 560,260 382,390"
            fill="none"
            stroke="#006233"
            strokeWidth="19"
            strokeLinejoin="miter"
          />
        </>
      );

    case 'dz':
      return (
        <>
          <rect x="0" y="0" width="450" height="600" fill="#006233" />
          <rect x="450" y="0" width="450" height="600" fill="#FFFFFF" />
          <circle cx="450" cy="300" r="145" fill="#D21034" />
          <circle cx="488" cy="300" r="115" fill="#FFFFFF" />
          <path d="M 488 185 A 115 115 0 1 0 488 415 A 145 145 0 0 1 488 185 Z" fill="#D21034" />
          {/* Clean crescent mask */}
          <path
            d="M525 186 A138 138 0 1 0 525 414 A110 110 0 1 1 525 186 Z"
            fill="#D21034"
          />
          <polygon points={starPoints(522, 300, 56, 21, 5, -18)} fill="#D21034" />
        </>
      );

    case 'tn':
      return (
        <>
          <rect width="900" height="600" fill="#E70013" />
          <circle cx="450" cy="300" r="150" fill="#FFFFFF" />
          <path
            d="M498 202 A108 108 0 1 0 498 398 A86 86 0 1 1 498 202 Z"
            fill="#E70013"
          />
          <polygon points={starPoints(495, 300, 48, 18, 5, -18)} fill="#E70013" />
        </>
      );

    case 'ly':
      return (
        <>
          <rect x="0" y="0" width="900" height="150.5" fill="#E70013" />
          <rect x="0" y="150" width="900" height="300.5" fill="#000000" />
          <rect x="0" y="450" width="900" height="150" fill="#239E46" />
          <path
            d="M482 222 A86 86 0 1 0 482 378 A70 70 0 1 1 482 222 Z"
            fill="#FFFFFF"
          />
          <polygon points={starPoints(502, 300, 36, 14, 5, -18)} fill="#FFFFFF" />
        </>
      );

    case 'mr':
      return (
        <>
          <rect width="900" height="600" fill="#00A95C" />
          <rect x="0" y="0" width="900" height="90" fill="#D01C1F" />
          <rect x="0" y="510" width="900" height="90" fill="#D01C1F" />
          <path
            d="M320 265 A135 135 0 0 0 580 265 A155 155 0 0 1 320 265 Z"
            fill="#FFD700"
          />
          <path
            d="M312 245 A145 145 0 0 0 588 245 A145 110 0 0 1 312 245 Z"
            fill="#FFD700"
          />
          <polygon points={starPoints(450, 232, 48, 19, 5)} fill="#FFD700" />
        </>
      );

    case 'so':
      return (
        <>
          <rect width="900" height="600" fill="#4189DD" />
          <polygon points={starPoints(450, 300, 140, 54, 5)} fill="#FFFFFF" />
        </>
      );

    case 'dj':
      return (
        <>
          {HorizontalStripes(['#6AB2E7', '#12AD2B'])}
          <polygon points="0,0 440,300 0,600" fill="#FFFFFF" />
          <polygon points={starPoints(155, 300, 62, 24, 5)} fill="#D7141A" />
        </>
      );

    case 'km':
      return (
        <>
          {HorizontalStripes(['#FFC61E', '#FFFFFF', '#CE1126', '#3A75C4'])}
          <polygon points="0,0 420,300 0,600" fill="#3D8E33" />
          <path
            d="M170 218 A88 88 0 1 0 170 382 A72 72 0 1 1 170 218 Z"
            fill="#FFFFFF"
          />
          {[242, 280, 318, 356].map((y, idx) => (
            <polygon key={idx} points={starPoints(185, y, 13, 5, 5)} fill="#FFFFFF" />
          ))}
        </>
      );

    // ---------------- ASIA & MIDDLE EAST ----------------
    case 'jp':
      return (
        <>
          <rect width="900" height="600" fill="#FFFFFF" />
          <circle cx="450" cy="300" r="180" fill="#BC002D" />
        </>
      );

    case 'kr':
      return (
        <>
          <rect width="900" height="600" fill="#FFFFFF" />
          <g transform="translate(450, 300) rotate(-33)">
            <path d="M-135,0 A135,135 0 0,1 135,0 A67.5,67.5 0 0,1 0,0 A67.5,67.5 0 0,0 -135,0 Z" fill="#CD2E3A" />
            <path d="M135,0 A135,135 0 0,1 -135,0 A67.5,67.5 0 0,1 0,0 A67.5,67.5 0 0,0 135,0 Z" fill="#0047A0" />
          </g>
          {/* Four corner trigrams */}
          <g stroke="#000000" strokeWidth="14">
            <g transform="translate(195, 135) rotate(-33)">
              <line x1="-55" y1="-28" x2="55" y2="-28" />
              <line x1="-55" y1="0" x2="55" y2="0" />
              <line x1="-55" y1="28" x2="55" y2="28" />
            </g>
            <g transform="translate(705, 135) rotate(33)">
              <line x1="-55" y1="-28" x2="-8" y2="-28" />
              <line x1="8" y1="-28" x2="55" y2="-28" />
              <line x1="-55" y1="0" x2="55" y2="0" />
              <line x1="-55" y1="28" x2="-8" y2="28" />
              <line x1="8" y1="28" x2="55" y2="28" />
            </g>
            <g transform="translate(195, 465) rotate(33)">
              <line x1="-55" y1="-28" x2="55" y2="-28" />
              <line x1="-55" y1="0" x2="-8" y2="0" />
              <line x1="8" y1="0" x2="55" y2="0" />
              <line x1="-55" y1="28" x2="55" y2="28" />
            </g>
            <g transform="translate(705, 465) rotate(-33)">
              <line x1="-55" y1="-28" x2="-8" y2="-28" />
              <line x1="8" y1="-28" x2="55" y2="-28" />
              <line x1="-55" y1="0" x2="-8" y2="0" />
              <line x1="8" y1="0" x2="55" y2="0" />
              <line x1="-55" y1="28" x2="-8" y2="28" />
              <line x1="8" y1="28" x2="55" y2="28" />
            </g>
          </g>
        </>
      );

    case 'cn':
      return (
        <>
          <rect width="900" height="600" fill="#EE1C25" />
          <polygon points={starPoints(150, 150, 82, 32, 5)} fill="#FFFF00" />
          <polygon points={starPoints(285, 65, 26, 10, 5, -65)} fill="#FFFF00" />
          <polygon points={starPoints(340, 125, 26, 10, 5, -35)} fill="#FFFF00" />
          <polygon points={starPoints(340, 205, 26, 10, 5, -5)} fill="#FFFF00" />
          <polygon points={starPoints(285, 265, 26, 10, 5, 20)} fill="#FFFF00" />
        </>
      );

    case 'in':
      return (
        <>
          {HorizontalStripes(['#FF9933', '#FFFFFF', '#138808'])}
          <circle cx="450" cy="300" r="78" fill="none" stroke="#000080" strokeWidth="9" />
          <circle cx="450" cy="300" r="14" fill="#000080" />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i * Math.PI) / 6;
            return (
              <line
                key={i}
                x1={450 - Math.cos(a) * 74}
                y1={300 - Math.sin(a) * 74}
                x2={450 + Math.cos(a) * 74}
                y2={300 + Math.sin(a) * 74}
                stroke="#000080"
                strokeWidth="4"
              />
            );
          })}
        </>
      );

    case 'pk':
      return (
        <>
          <rect width="900" height="600" fill="#01411C" />
          <rect x="0" y="0" width="225" height="600" fill="#FFFFFF" />
          <g transform="translate(565, 300) rotate(-35)">
            <circle cx="0" cy="0" r="150" fill="#FFFFFF" />
            <circle cx="42" cy="-10" r="128" fill="#01411C" />
            <polygon points={starPoints(66, -16, 48, 19, 5, -20)} fill="#FFFFFF" />
          </g>
        </>
      );

    case 'tr':
      return (
        <>
          <rect width="900" height="600" fill="#E30A17" />
          <circle cx="385" cy="300" r="150" fill="#FFFFFF" />
          <circle cx="425" cy="300" r="120" fill="#E30A17" />
          <polygon points={starPoints(572, 300, 68, 26, 5, -18)} fill="#FFFFFF" />
        </>
      );

    case 'id':
      return HorizontalStripes(['#FF0000', '#FFFFFF']);

    case 'mc':
      return HorizontalStripes(['#CE1126', '#FFFFFF']);

    case 'pl':
      return HorizontalStripes(['#FFFFFF', '#DC143C']);

    case 'my':
      return (
        <>
          {Array.from({ length: 14 }).map((_, i) => (
            <rect
              key={i}
              x="0"
              y={(i * 600) / 14}
              width="900"
              height={600 / 14 + 0.6}
              fill={i % 2 === 0 ? '#CC0001' : '#FFFFFF'}
            />
          ))}
          <rect x="0" y="0" width="450" height="343" fill="#010066" />
          <circle cx="178" cy="171" r="102" fill="#FFCC00" />
          <circle cx="208" cy="171" r="84" fill="#010066" />
          <polygon points={starPoints(282, 171, 72, 32, 14)} fill="#FFCC00" />
        </>
      );

    case 'th':
      return (
        <>
          <rect x="0" y="0" width="900" height="100.5" fill="#A51931" />
          <rect x="0" y="100" width="900" height="100.5" fill="#F4F5F8" />
          <rect x="0" y="200" width="900" height="200.5" fill="#2D2A4A" />
          <rect x="0" y="400" width="900" height="100.5" fill="#F4F5F8" />
          <rect x="0" y="500" width="900" height="100" fill="#A51931" />
        </>
      );

    case 'vn':
      return (
        <>
          <rect width="900" height="600" fill="#DA251D" />
          <polygon points={starPoints(450, 300, 165, 64, 5)} fill="#FFFF00" />
        </>
      );

    case 'bd':
      return (
        <>
          <rect width="900" height="600" fill="#006A4E" />
          <circle cx="405" cy="300" r="185" fill="#F42A41" />
        </>
      );

    // ---------------- EUROPE ----------------
    case 'gb':
      return <UnionJackGroup width={900} height={600} />;

    case 'fr':
      return VerticalStripes(['#0055A4', '#FFFFFF', '#EF4135']);

    case 'de':
      return HorizontalStripes(['#000000', '#DD0000', '#FFCE00']);

    case 'it':
      return VerticalStripes(['#009246', '#FFFFFF', '#CE2B37']);

    case 'es':
      return (
        <>
          <rect x="0" y="0" width="900" height="150.5" fill="#AA151B" />
          <rect x="0" y="150" width="900" height="300.5" fill="#F1BF00" />
          <rect x="0" y="450" width="900" height="150" fill="#AA151B" />
          {/* Royal Coat of Arms stylized */}
          <g transform="translate(275, 300)">
            <rect x="-56" y="-58" width="14" height="110" rx="3" fill="#B91C1C" />
            <rect x="42" y="-58" width="14" height="110" rx="3" fill="#B91C1C" />
            <path d="M-36 -55 H36 V15 C36 52, 0 72, 0 72 C0 72, -36 52, -36 15 Z" fill="#AA151B" stroke="#854D0E" strokeWidth="4" />
            <rect x="-34" y="-53" width="34" height="48" fill="#DC2626" />
            <rect x="0" y="-53" width="34" height="48" fill="#F8FAFC" />
            <rect x="0" y="-5" width="34" height="48" fill="#FACC15" />
            <circle cx="0" cy="-2" r="14" fill="#1D4ED8" />
            <path d="M-34 -62 Q0 -96 34 -62 Z" fill="#F59E0B" />
          </g>
        </>
      );

    case 'pt':
      return (
        <>
          <rect x="0" y="0" width="360" height="600" fill="#006600" />
          <rect x="360" y="0" width="540" height="600" fill="#FF0000" />
          <circle cx="360" cy="300" r="115" fill="#FFFF00" stroke="#B45309" strokeWidth="8" />
          <path d="M318 248 H402 V320 C402 354, 360 374, 360 374 C360 374, 318 354, 318 320 Z" fill="#DA291C" stroke="#FFFFFF" strokeWidth="4" />
          <path d="M334 264 H386 V316 C386 338, 360 352, 360 352 C360 352, 334 338, 334 316 Z" fill="#FFFFFF" />
        </>
      );

    case 'nl':
      return HorizontalStripes(['#AE1C28', '#FFFFFF', '#21468B']);

    case 'be':
      return VerticalStripes(['#000000', '#FAE042', '#ED2939']);

    case 'ch':
      return (
        <>
          <rect width="900" height="600" fill="#FF0000" />
          <rect x="390" y="120" width="120" height="360" fill="#FFFFFF" />
          <rect x="270" y="240" width="360" height="120" fill="#FFFFFF" />
        </>
      );

    case 'se':
      return (
        <>
          <rect width="900" height="600" fill="#006AA7" />
          <rect x="270" y="0" width="110" height="600" fill="#FECC02" />
          <rect x="0" y="245" width="900" height="110" fill="#FECC02" />
        </>
      );

    case 'no':
      return (
        <>
          <rect width="900" height="600" fill="#BA0C2F" />
          <rect x="245" y="0" width="150" height="600" fill="#FFFFFF" />
          <rect x="0" y="225" width="900" height="150" fill="#FFFFFF" />
          <rect x="282" y="0" width="76" height="600" fill="#00205B" />
          <rect x="0" y="262" width="900" height="76" fill="#00205B" />
        </>
      );

    case 'is':
      return (
        <>
          <rect width="900" height="600" fill="#02529C" />
          <rect x="245" y="0" width="150" height="600" fill="#FFFFFF" />
          <rect x="0" y="225" width="900" height="150" fill="#FFFFFF" />
          <rect x="282" y="0" width="76" height="600" fill="#DC1E35" />
          <rect x="0" y="262" width="900" height="76" fill="#DC1E35" />
        </>
      );

    case 'fi':
      return (
        <>
          <rect width="900" height="600" fill="#FFFFFF" />
          <rect x="250" y="0" width="145" height="600" fill="#002F6C" />
          <rect x="0" y="227" width="900" height="145" fill="#002F6C" />
        </>
      );

    case 'dk':
      return (
        <>
          <rect width="900" height="600" fill="#C8102E" />
          <rect x="265" y="0" width="96" height="600" fill="#FFFFFF" />
          <rect x="0" y="252" width="900" height="96" fill="#FFFFFF" />
        </>
      );

    case 'ie':
      return VerticalStripes(['#169B62', '#FFFFFF', '#FF883E']);

    case 'ci':
      return VerticalStripes(['#F77F00', '#FFFFFF', '#009E60']);

    case 'ro':
      return VerticalStripes(['#002B7F', '#FCD116', '#CE1126']);

    case 'td':
      return VerticalStripes(['#002664', '#FECB00', '#C60C30']);

    case 'ru':
      return HorizontalStripes(['#FFFFFF', '#0039A6', '#D52B1E']);

    case 'ua':
      return HorizontalStripes(['#005BBB', '#FFD500']);

    case 'gr':
      return (
        <>
          {Array.from({ length: 9 }).map((_, i) => (
            <rect
              key={i}
              x="0"
              y={(i * 600) / 9}
              width="900"
              height={600 / 9 + 0.6}
              fill={i % 2 === 0 ? '#0D5EAF' : '#FFFFFF'}
            />
          ))}
          <rect x="0" y="0" width="333.5" height="333.5" fill="#0D5EAF" />
          <rect x="133" y="0" width="67" height="333.5" fill="#FFFFFF" />
          <rect x="0" y="133" width="333.5" height="67" fill="#FFFFFF" />
        </>
      );

    // ---------------- AMERICAS & OCEANIA ----------------
    case 'us':
      return (
        <>
          {Array.from({ length: 13 }).map((_, i) => (
            <rect
              key={i}
              x="0"
              y={(i * 600) / 13}
              width="900"
              height={600 / 13 + 0.6}
              fill={i % 2 === 0 ? '#B22234' : '#FFFFFF'}
            />
          ))}
          <rect x="0" y="0" width="385" height={(600 * 7) / 13} fill="#3C3B6E" />
          {Array.from({ length: 5 }).map((_, row) =>
            Array.from({ length: 6 }).map((__, col) => (
              <polygon
                key={`${row}_${col}`}
                points={starPoints(34 + col * 62, 34 + row * 62, 13, 5, 5)}
                fill="#FFFFFF"
              />
            )),
          )}
        </>
      );

    case 'ca':
      return (
        <>
          <rect x="0" y="0" width="225" height="600" fill="#FF0000" />
          <rect x="225" y="0" width="450" height="600" fill="#FFFFFF" />
          <rect x="675" y="0" width="225" height="600" fill="#FF0000" />
          {/* Maple leaf */}
          <path
            d="M450 132 L478 202 L522 190 L506 266 L568 232 L560 272 L608 286 L584 326 L604 352 L520 368 L532 406 L462 396 L462 475 H438 V396 L368 406 L380 368 L296 352 L316 326 L292 286 L340 272 L332 232 L394 266 L378 190 L422 202 Z"
            fill="#FF0000"
          />
        </>
      );

    case 'mx':
      return (
        <>
          {VerticalStripes(['#006847', '#FFFFFF', '#CE1126'])}
          {/* Simplified Mexican Coat of Arms */}
          <g transform="translate(450, 305)">
            <path d="M-74 28 Q0 82 74 28" fill="none" stroke="#15803D" strokeWidth="14" strokeLinecap="round" />
            <ellipse cx="0" cy="-12" rx="46" ry="52" fill="#854D0E" />
            <circle cx="-12" cy="-54" r="18" fill="#713F12" />
            <polygon points="-28,-54 -44,-46 -28,-40" fill="#FACC15" />
          </g>
        </>
      );

    case 'br':
      return (
        <>
          <rect width="900" height="600" fill="#009C3B" />
          <polygon points="450,72 805,300 450,528 95,300" fill="#FFDF00" />
          <circle cx="450" cy="300" r="142" fill="#002776" />
          <path d="M312 272 Q450 228 588 326" fill="none" stroke="#FFFFFF" strokeWidth="22" />
        </>
      );

    case 'ar':
      return (
        <>
          {HorizontalStripes(['#74ACDF', '#FFFFFF', '#74ACDF'])}
          <circle cx="450" cy="300" r="56" fill="#F6B40E" stroke="#85340A" strokeWidth="3" />
          {Array.from({ length: 16 }).map((_, i) => {
            const a = (i * Math.PI) / 8;
            return (
              <line
                key={i}
                x1={450 + Math.cos(a) * 58}
                y1={300 + Math.sin(a) * 58}
                x2={450 + Math.cos(a) * 84}
                y2={300 + Math.sin(a) * 84}
                stroke="#F6B40E"
                strokeWidth="7"
                strokeLinecap="round"
              />
            );
          })}
        </>
      );

    case 'co':
      return (
        <>
          <rect x="0" y="0" width="900" height="300.5" fill="#FCD116" />
          <rect x="0" y="300" width="900" height="150.5" fill="#003893" />
          <rect x="0" y="450" width="900" height="150" fill="#CE1126" />
        </>
      );

    case 'au':
      return (
        <>
          <rect width="900" height="600" fill="#012169" />
          <UnionJackGroup width={450} height={300} />
          <polygon points={starPoints(225, 450, 72, 30, 7)} fill="#FFFFFF" />
          <polygon points={starPoints(675, 130, 32, 13, 7)} fill="#FFFFFF" />
          <polygon points={starPoints(580, 265, 32, 13, 7)} fill="#FFFFFF" />
          <polygon points={starPoints(765, 235, 32, 13, 7)} fill="#FFFFFF" />
          <polygon points={starPoints(675, 475, 32, 13, 7)} fill="#FFFFFF" />
          <polygon points={starPoints(725, 345, 18, 8, 5)} fill="#FFFFFF" />
        </>
      );

    case 'nz':
      return (
        <>
          <rect width="900" height="600" fill="#00247D" />
          <UnionJackGroup width={450} height={300} />
          {[
            [675, 135, 34],
            [595, 275, 30],
            [755, 250, 30],
            [675, 465, 38],
          ].map(([cx, cy, r], i) => (
            <polygon
              key={i}
              points={starPoints(cx, cy, r, r * 0.4, 5)}
              fill="#CC142B"
              stroke="#FFFFFF"
              strokeWidth="5"
            />
          ))}
        </>
      );

    // ---------------- AFRICA ----------------
    case 'za':
      return (
        <>
          <rect x="0" y="0" width="900" height="300" fill="#E03C31" />
          <rect x="0" y="300" width="900" height="300" fill="#001489" />
          <polygon points="0,0 130,0 480,235 900,235 900,365 480,365 130,600 0,600" fill="#FFFFFF" />
          <polygon points="0,0 75,0 445,250 900,250 900,350 445,350 75,600 0,600" fill="#007749" />
          <polygon points="0,72 340,300 0,528" fill="#FFB81C" />
          <polygon points="0,122 265,300 0,478" fill="#000000" />
        </>
      );

    case 'ng':
      return VerticalStripes(['#008751', '#FFFFFF', '#008751']);

    case 'sn':
      return (
        <>
          {VerticalStripes(['#00853F', '#FDEF42', '#E31B23'])}
          <polygon points={starPoints(450, 300, 95, 36, 5)} fill="#00853F" />
        </>
      );

    case 'ke':
      return (
        <>
          <rect x="0" y="0" width="900" height="175" fill="#000000" />
          <rect x="0" y="175" width="900" height="32" fill="#FFFFFF" />
          <rect x="0" y="207" width="900" height="186" fill="#BB0000" />
          <rect x="0" y="393" width="900" height="32" fill="#FFFFFF" />
          <rect x="0" y="425" width="900" height="175" fill="#006600" />
          {/* Maasai shield & spears */}
          <g transform="translate(450, 300)">
            <line x1="-115" y1="155" x2="115" y2="-155" stroke="#FFFFFF" strokeWidth="14" strokeLinecap="round" />
            <line x1="115" y1="155" x2="-115" y2="-155" stroke="#FFFFFF" strokeWidth="14" strokeLinecap="round" />
            <ellipse cx="0" cy="0" rx="82" ry="155" fill="#BB0000" stroke="#000000" strokeWidth="10" />
            <path d="M-74 -45 Q0 -150 74 -45 Q35 0 74 45 Q0 150 -74 45 Q-35 0 -74 -45 Z" fill="#000000" />
            <ellipse cx="0" cy="0" rx="22" ry="118" fill="#FFFFFF" />
            <circle cx="0" cy="0" r="24" fill="#BB0000" stroke="#FFFFFF" strokeWidth="8" />
          </g>
        </>
      );

    // ---------------- EXTRA COUNTRIES ----------------
    case 'at':
      return HorizontalStripes(['#ED2939', '#FFFFFF', '#ED2939']);
    case 'hu':
      return HorizontalStripes(['#CD2A3E', '#FFFFFF', '#436F4D']);
    case 'bg':
      return HorizontalStripes(['#FFFFFF', '#00966E', '#D62612']);
    case 'lt':
      return HorizontalStripes(['#FDB913', '#006A44', '#C1272D']);
    case 'ee':
      return HorizontalStripes(['#0072CE', '#000000', '#FFFFFF']);
    case 'lv':
      return (
        <>
          <rect width="900" height="240" fill="#9E3039" />
          <rect y="240" width="900" height="120" fill="#FFFFFF" />
          <rect y="360" width="900" height="240" fill="#9E3039" />
        </>
      );
    case 'lu':
      return HorizontalStripes(['#ED2939', '#FFFFFF', '#00A1DE']);
    case 'cz':
      return (
        <>
          <rect x="0" y="0" width="900" height="300" fill="#FFFFFF" />
          <rect x="0" y="300" width="900" height="300" fill="#D7141A" />
          <polygon points="0,0 450,300 0,600" fill="#11457E" />
        </>
      );
    case 'sk':
      return (
        <>
          {HorizontalStripes(['#FFFFFF', '#0B4EA2', '#EE1C25'])}
          <g transform="translate(270, 300)">
            <path d="M-75 -110 H75 V10 C75 85 0 120 0 120 C0 120 -75 85 -75 10 Z" fill="#EE1C25" stroke="#FFFFFF" strokeWidth="10" />
            <rect x="-10" y="-82" width="20" height="145" fill="#FFFFFF" />
            <rect x="-42" y="-54" width="84" height="18" fill="#FFFFFF" />
            <rect x="-54" y="-18" width="108" height="18" fill="#FFFFFF" />
            <path d="M-70 72 Q-35 30 0 52 Q35 30 70 72 V20 C70 85 0 112 0 112 C0 112 -70 85 -70 20 Z" fill="#0B4EA2" />
          </g>
        </>
      );
    case 'hr':
      return (
        <>
          {HorizontalStripes(['#FF0000', '#FFFFFF', '#171796'])}
          <g transform="translate(450, 300)">
            <rect x="-70" y="-85" width="140" height="165" rx="18" fill="#FFFFFF" stroke="#FF0000" strokeWidth="10" />
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) =>
                (r + c) % 2 === 0 ? (
                  <rect key={`${r}-${c}`} x={-60 + c * 30} y={-75 + r * 35} width="30" height="35" fill="#FF0000" />
                ) : null,
              ),
            )}
          </g>
        </>
      );
    case 'rs':
      return (
        <>
          {HorizontalStripes(['#C6363C', '#0C4076', '#FFFFFF'])}
          <g transform="translate(300, 315)">
            <path d="M-65 -95 H65 V15 C65 80 0 115 0 115 C0 115 -65 80 -65 15 Z" fill="#C6363C" stroke="#EDB92E" strokeWidth="10" />
            <polygon points="0,-130 -35,-100 35,-100" fill="#EDB92E" />
          </g>
        </>
      );
    case 'mt':
      return (
        <>
          {VerticalStripes(['#FFFFFF', '#CF142B'])}
          <g transform="translate(110, 110)" fill="#CBD5E1" stroke="#64748B" strokeWidth="6">
            <rect x="-18" y="-48" width="36" height="96" />
            <rect x="-48" y="-18" width="96" height="36" />
          </g>
        </>
      );
    case 'al':
      return (
        <>
          <rect width="900" height="600" fill="#E41E20" />
          <g transform="translate(450, 300)" fill="#000000">
            <path d="M-120 -55 L-40 -25 L-18 -85 L0 -55 L18 -85 L40 -25 L120 -55 L85 20 L40 15 L55 110 L0 70 L-55 110 L-40 15 L-85 20 Z" />
          </g>
        </>
      );
    case 'sg':
      return (
        <>
          <rect width="900" height="300" fill="#EF3340" />
          <rect y="300" width="900" height="300" fill="#FFFFFF" />
          <circle cx="215" cy="150" r="88" fill="#FFFFFF" />
          <circle cx="242" cy="150" r="76" fill="#EF3340" />
          {[
            [270, 95],
            [318, 128],
            [300, 185],
            [240, 185],
            [222, 128],
          ].map(([cx, cy], i) => (
            <polygon key={i} points={starPoints(cx, cy, 18, 7, 5)} fill="#FFFFFF" />
          ))}
        </>
      );
    case 'ph':
      return (
        <>
          <rect width="900" height="300" fill="#0038A8" />
          <rect y="300" width="900" height="300" fill="#CE1126" />
          <polygon points="0,0 440,300 0,600" fill="#FFFFFF" />
          <circle cx="155" cy="300" r="56" fill="#FCD116" />
          <polygon points={starPoints(55, 80, 24, 10, 5)} fill="#FCD116" />
          <polygon points={starPoints(55, 520, 24, 10, 5)} fill="#FCD116" />
          <polygon points={starPoints(345, 300, 24, 10, 5)} fill="#FCD116" />
        </>
      );
    case 'la':
      return (
        <>
          <rect width="900" height="150" fill="#CE1126" />
          <rect y="150" width="900" height="300" fill="#002868" />
          <rect y="450" width="900" height="150" fill="#CE1126" />
          <circle cx="450" cy="300" r="112" fill="#FFFFFF" />
        </>
      );
    case 'np':
      return (
        <>
          <rect width="900" height="600" fill="#0E1525" />
          <polygon points="220,40 620,275 385,275 645,560 220,560" fill="#DC143C" stroke="#003893" strokeWidth="26" strokeLinejoin="round" />
          <circle cx="330" cy="200" r="44" fill="#FFFFFF" />
          <polygon points={starPoints(330, 425, 58, 28, 12)} fill="#FFFFFF" />
        </>
      );
    case 'mv':
      return (
        <>
          <rect width="900" height="600" fill="#D21034" />
          <rect x="135" y="120" width="630" height="360" fill="#007E3A" />
          <circle cx="470" cy="300" r="95" fill="#FFFFFF" />
          <circle cx="498" cy="300" r="82" fill="#007E3A" />
        </>
      );
    case 'kz':
      return (
        <>
          <rect width="900" height="600" fill="#00AFCA" />
          <circle cx="450" cy="275" r="96" fill="#FEC50C" />
          <path d="M310 385 Q450 455 590 385 Q450 415 310 385 Z" fill="#FEC50C" />
          <rect x="42" y="40" width="38" height="520" fill="#FEC50C" rx="8" />
        </>
      );
    case 'uz':
      return (
        <>
          <rect width="900" height="190" fill="#0099B5" />
          <rect y="190" width="900" height="15" fill="#CE1126" />
          <rect y="205" width="900" height="190" fill="#FFFFFF" />
          <rect y="395" width="900" height="15" fill="#CE1126" />
          <rect y="410" width="900" height="190" fill="#1EB53A" />
          <circle cx="135" cy="95" r="52" fill="#FFFFFF" />
          <circle cx="152" cy="95" r="44" fill="#0099B5" />
          {[0, 1, 2, 3].map((i) => (
            <polygon key={i} points={starPoints(235 + i * 38, 115, 13, 5, 5)} fill="#FFFFFF" />
          ))}
        </>
      );
    case 'az':
      return (
        <>
          {HorizontalStripes(['#00B5E2', '#EF3340', '#509E2F'])}
          <circle cx="435" cy="300" r="82" fill="#FFFFFF" />
          <circle cx="455" cy="300" r="68" fill="#EF3340" />
          <polygon points={starPoints(520, 300, 34, 15, 8)} fill="#FFFFFF" />
        </>
      );
    case 'ge':
      return (
        <>
          <rect width="900" height="600" fill="#FFFFFF" />
          <rect x="390" width="120" height="600" fill="#FF0000" />
          <rect y="240" width="900" height="120" fill="#FF0000" />
          {[
            [195, 120],
            [705, 120],
            [195, 480],
            [705, 480],
          ].map(([cx, cy], i) => (
            <g key={i} transform={`translate(${cx}, ${cy})`} fill="#FF0000">
              <rect x="-12" y="-42" width="24" height="84" />
              <rect x="-42" y="-12" width="84" height="24" />
            </g>
          ))}
        </>
      );
    case 'am':
      return HorizontalStripes(['#D90012', '#0033A0', '#F2A800']);
    case 'gh':
      return (
        <>
          {HorizontalStripes(['#CE1126', '#FCD116', '#006B3F'])}
          <polygon points={starPoints(450, 300, 92, 35, 5)} fill="#000000" />
        </>
      );
    case 'et':
      return (
        <>
          {HorizontalStripes(['#078930', '#FCDD09', '#DA121A'])}
          <circle cx="450" cy="300" r="110" fill="#0F47AF" />
          <polygon points={starPoints(450, 300, 80, 32, 5)} fill="#FCDD09" />
        </>
      );
    case 'tz':
      return (
        <>
          <polygon points="0,0 900,0 0,600" fill="#1EB53A" />
          <polygon points="900,0 900,600 0,600" fill="#00A3DD" />
          <path d="M-80 620 L980 -20" stroke="#FCD116" strokeWidth="210" />
          <path d="M-80 620 L980 -20" stroke="#000000" strokeWidth="145" />
        </>
      );
    case 'ug':
      return (
        <>
          {HorizontalStripes(['#000000', '#FCDC04', '#D90000', '#000000', '#FCDC04', '#D90000'])}
          <circle cx="450" cy="300" r="94" fill="#FFFFFF" />
          <circle cx="450" cy="272" r="24" fill="#D90000" />
          <path d="M432 292 H468 L458 355 H442 Z" fill="#000000" />
        </>
      );
    case 'cm':
      return (
        <>
          {VerticalStripes(['#007A5E', '#CE1126', '#FCD116'])}
          <polygon points={starPoints(450, 300, 88, 34, 5)} fill="#FCD116" />
        </>
      );
    case 'ml':
      return VerticalStripes(['#14B53A', '#FCD116', '#CE1126']);
    case 'gn':
      return VerticalStripes(['#CE1126', '#FCD116', '#009460']);
    case 'ne':
      return (
        <>
          {HorizontalStripes(['#E05206', '#FFFFFF', '#0DB02B'])}
          <circle cx="450" cy="300" r="76" fill="#E05206" />
        </>
      );
    case 'bw':
      return (
        <>
          <rect width="900" height="225" fill="#75AADB" />
          <rect y="225" width="900" height="25" fill="#FFFFFF" />
          <rect y="250" width="900" height="100" fill="#000000" />
          <rect y="350" width="900" height="25" fill="#FFFFFF" />
          <rect y="375" width="900" height="225" fill="#75AADB" />
        </>
      );
    case 'na':
      return (
        <>
          <polygon points="0,0 900,0 0,600" fill="#003580" />
          <polygon points="900,0 900,600 0,600" fill="#009543" />
          <path d="M-80 620 L980 -20" stroke="#FFFFFF" strokeWidth="205" />
          <path d="M-80 620 L980 -20" stroke="#D21034" strokeWidth="140" />
          <polygon points={starPoints(175, 130, 68, 34, 12)} fill="#FFCE00" />
        </>
      );
    case 'mg':
      return (
        <>
          <rect width="300" height="600" fill="#FFFFFF" />
          <rect x="300" width="600" height="300" fill="#FC3D32" />
          <rect x="300" y="300" width="600" height="300" fill="#007E3A" />
        </>
      );
    case 'cl':
      return (
        <>
          <rect width="900" height="300" fill="#FFFFFF" />
          <rect y="300" width="900" height="300" fill="#D52B1E" />
          <rect width="300" height="300" fill="#0039A6" />
          <polygon points={starPoints(150, 150, 74, 29, 5)} fill="#FFFFFF" />
        </>
      );
    case 'pe':
      return VerticalStripes(['#D91023', '#FFFFFF', '#D91023']);
    case 've':
      return (
        <>
          {HorizontalStripes(['#CF142B', '#00247D', '#FFCC00'])}
          {/* Note: top yellow, center blue, bottom red */}
          <rect y="0" width="900" height="200" fill="#FFCC00" />
          <rect y="200" width="900" height="200" fill="#00247D" />
          <rect y="400" width="900" height="200" fill="#CF142B" />
          {[-180, -120, -60, 0, 60, 120, 180].map((dx, i) => (
            <polygon
              key={i}
              points={starPoints(450 + dx, 315 + Math.abs(dx) * 0.14, 16, 6, 5)}
              fill="#FFFFFF"
            />
          ))}
        </>
      );
    case 'ec':
      return (
        <>
          <rect y="0" width="900" height="300" fill="#FFD100" />
          <rect y="300" width="900" height="150" fill="#0033A0" />
          <rect y="450" width="900" height="150" fill="#EF3340" />
          <circle cx="450" cy="300" r="68" fill="#B45309" stroke="#FFD100" strokeWidth="8" />
        </>
      );
    case 'bo':
      return HorizontalStripes(['#D52B1E', '#F9E300', '#007934']);
    case 'uy':
      return (
        <>
          {HorizontalStripes([
            '#FFFFFF',
            '#0038A8',
            '#FFFFFF',
            '#0038A8',
            '#FFFFFF',
            '#0038A8',
            '#FFFFFF',
            '#0038A8',
            '#FFFFFF',
          ])}
          <rect width="333" height="333" fill="#FFFFFF" />
          <polygon points={starPoints(166, 166, 95, 48, 16)} fill="#FCD116" />
        </>
      );
    case 'cu':
      return (
        <>
          {HorizontalStripes(['#002A8F', '#FFFFFF', '#002A8F', '#FFFFFF', '#002A8F'])}
          <polygon points="0,0 440,300 0,600" fill="#CF142B" />
          <polygon points={starPoints(145, 300, 72, 28, 5)} fill="#FFFFFF" />
        </>
      );
    case 'jm':
      return (
        <>
          <rect width="900" height="600" fill="#009B3A" />
          <polygon points="0,0 450,300 0,600" fill="#000000" />
          <polygon points="900,0 450,300 900,600" fill="#000000" />
          <path d="M0,0 L900,600 M900,0 L0,600" stroke="#FED100" strokeWidth="92" />
        </>
      );
    case 'pa':
      return (
        <>
          <rect x="0" y="0" width="450" height="300" fill="#FFFFFF" />
          <rect x="450" y="0" width="450" height="300" fill="#DA121A" />
          <rect x="0" y="300" width="450" height="300" fill="#072357" />
          <rect x="450" y="300" width="450" height="300" fill="#FFFFFF" />
          <polygon points={starPoints(225, 150, 72, 28, 5)} fill="#072357" />
          <polygon points={starPoints(675, 450, 72, 28, 5)} fill="#DA121A" />
        </>
      );
    case 'ir':
      return (
        <>
          {HorizontalStripes(['#239F40', '#FFFFFF', '#DA0000'])}
          <circle cx="450" cy="300" r="64" fill="none" stroke="#DA0000" strokeWidth="14" />
          <rect x="443" y="222" width="14" height="156" fill="#DA0000" rx="6" />
        </>
      );

    default:
      return (
        <>
          <rect width="900" height="600" fill="#1E293B" />
          <circle cx="450" cy="300" r="120" fill="#F59E0B" />
        </>
      );
  }
}

export function FlagVisual({
  code,
  revealedLabel,
  className = '',
}: FlagVisualProps) {
  const hasMaxWidth = /\bmax-w-/.test(className);
  return (
    <div
      className={`relative aspect-[3/2] w-full ${hasMaxWidth ? '' : 'max-w-[420px]'} mx-auto rounded-2xl overflow-hidden border border-white/15 bg-[#0B101B] shadow-2xl select-none ${className}`}
    >
      <svg
        viewBox="0 0 900 600"
        className="w-full h-full block"
        role="img"
        aria-label={revealedLabel ? `علم ${revealedLabel}` : 'علم دولة'}
      >
        {renderFlagArtwork(code.toLowerCase())}
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/15 via-transparent to-white/[0.08]"
      />
    </div>
  );
}
