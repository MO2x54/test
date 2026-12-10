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
    case 'cy':
      return (
        <>
          <rect width="900" height="600" fill="#FFFFFF" />
          <path
            d="M315,280 C340,220 420,210 475,220 C525,225 570,190 615,155 C595,210 560,260 540,290 C560,315 535,345 480,340 C425,355 350,350 315,280 Z"
            fill="#D57800"
          />
          <path d="M350,415 Q420,455 465,425" fill="none" stroke="#4E5B31" strokeWidth="14" strokeLinecap="round" />
          <path d="M550,415 Q480,455 435,425" fill="none" stroke="#4E5B31" strokeWidth="14" strokeLinecap="round" />
        </>
      );
    case 'ba':
      return (
        <>
          <rect width="900" height="600" fill="#002395" />
          <polygon points="240,0 700,0 700,600" fill="#FECB00" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <polygon
              key={i}
              points={starPoints(175 + i * 76, 35 + i * 90, 34, 13, 5)}
              fill="#FFFFFF"
            />
          ))}
        </>
      );
    case 'si':
      return (
        <>
          {HorizontalStripes(['#FFFFFF', '#005CE6', '#ED1C24'])}
          <path
            d="M170,145 L270,145 L270,225 C270,265 220,292 220,292 C220,292 170,265 170,225 Z"
            fill="#005CE6"
            stroke="#ED1C24"
            strokeWidth="8"
          />
          <polygon points="182,235 202,202 220,220 238,192 258,235" fill="#FFFFFF" />
          <polygon points={starPoints(220, 172, 11, 5, 6)} fill="#FFDD00" />
          <polygon points={starPoints(200, 188, 9, 4, 6)} fill="#FFDD00" />
          <polygon points={starPoints(240, 188, 9, 4, 6)} fill="#FFDD00" />
        </>
      );
    case 'by':
      return (
        <>
          <rect x="0" y="0" width="900" height="400" fill="#D22730" />
          <rect x="0" y="400" width="900" height="200" fill="#007A3D" />
          <rect x="0" y="0" width="110" height="600" fill="#FFFFFF" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <polygon
              key={i}
              points={`55,${20 + i * 96} 95,${64 + i * 96} 55,${108 + i * 96} 15,${64 + i * 96}`}
              fill="#D22730"
            />
          ))}
        </>
      );
    case 'md':
      return (
        <>
          {VerticalStripes(['#0046AE', '#FFD200', '#CC092F'])}
          <ellipse cx="450" cy="300" rx="56" ry="74" fill="#9E6B24" />
          <rect x="424" y="270" width="52" height="62" rx="10" fill="#CC092F" stroke="#FFD200" strokeWidth="6" />
        </>
      );
    case 'mk':
      return (
        <>
          <rect width="900" height="600" fill="#D20000" />
          <polygon points="0,0 135,0 450,300 0,85" fill="#FFE600" />
          <polygon points="900,0 765,0 450,300 900,85" fill="#FFE600" />
          <polygon points="0,600 135,600 450,300 0,515" fill="#FFE600" />
          <polygon points="900,600 765,600 450,300 900,515" fill="#FFE600" />
          <polygon points="415,0 485,0 450,300" fill="#FFE600" />
          <polygon points="415,600 485,600 450,300" fill="#FFE600" />
          <polygon points="0,260 0,340 450,300" fill="#FFE600" />
          <polygon points="900,260 900,340 450,300" fill="#FFE600" />
          <circle cx="450" cy="300" r="95" fill="#FFE600" stroke="#D20000" strokeWidth="18" />
        </>
      );
    case 'me':
      return (
        <>
          <rect width="900" height="600" fill="#D4AF37" />
          <rect x="30" y="30" width="840" height="540" fill="#C40308" />
          <ellipse cx="450" cy="305" rx="95" ry="110" fill="#D4AF37" />
          <rect x="415" y="275" width="70" height="72" rx="12" fill="#0066B3" stroke="#D4AF37" strokeWidth="6" />
          <rect x="415" y="318" width="70" height="29" fill="#18873D" />
        </>
      );
    case 'sm':
      return (
        <>
          {HorizontalStripes(['#FFFFFF', '#5EB6E4'])}
          <ellipse cx="450" cy="300" rx="68" ry="82" fill="#5EB6E4" stroke="#D4AF37" strokeWidth="10" />
          <path d="M412,330 L432,272 L450,295 L468,272 L488,330 Z" fill="#FFFFFF" />
        </>
      );
    case 'li':
      return (
        <>
          {HorizontalStripes(['#002B7F', '#CE1126'])}
          <path d="M125,185 L145,120 L195,152 L225,105 L255,152 L305,120 L325,185 Z" fill="#FFD83D" />
          <rect x="125" y="182" width="200" height="22" rx="6" fill="#FFD83D" />
        </>
      );
    case 'ad':
      return (
        <>
          {VerticalStripes(['#10069F', '#FEDD00', '#D50032'])}
          <path
            d="M390,220 L510,220 L510,330 C510,375 450,400 450,400 C450,400 390,375 390,330 Z"
            fill="#D50032"
            stroke="#FEDD00"
            strokeWidth="10"
          />
          <rect x="450" y="225" width="55" height="80" fill="#FEDD00" />
          <rect x="395" y="305" width="55" height="70" fill="#FEDD00" />
        </>
      );
    case 'va':
      return (
        <>
          {VerticalStripes(['#FFE000', '#FFFFFF'])}
          <path d="M625,240 L725,340 M725,240 L625,340" stroke="#C59B27" strokeWidth="18" strokeLinecap="round" />
          <circle cx="675" cy="215" r="28" fill="#FFE000" stroke="#C59B27" strokeWidth="8" />
          <circle cx="675" cy="340" r="18" fill="#D50032" />
        </>
      );
    case 'xk':
      return (
        <>
          <rect width="900" height="600" fill="#244AA5" />
          <polygon points="450,205 555,285 520,415 415,445 345,355 375,260" fill="#D0A650" />
          {[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((off, idx) => (
            <polygon
              key={idx}
              points={starPoints(450 + off * 66, 130 + Math.abs(off) * 14, 24, 9, 5)}
              fill="#FFFFFF"
            />
          ))}
        </>
      );
    case 'lk':
      return (
        <>
          <rect width="900" height="600" fill="#FFBE29" />
          <rect x="36" y="36" width="110" height="528" fill="#00534E" />
          <rect x="146" y="36" width="110" height="528" fill="#EB7400" />
          <rect x="290" y="36" width="574" height="528" fill="#8D153A" />
          <ellipse cx="585" cy="315" rx="135" ry="95" fill="#FFBE29" />
          <circle cx="490" cy="255" r="44" fill="#FFBE29" />
          <circle cx="330" cy="78" r="22" fill="#FFBE29" />
          <circle cx="822" cy="78" r="22" fill="#FFBE29" />
          <circle cx="330" cy="522" r="22" fill="#FFBE29" />
          <circle cx="822" cy="522" r="22" fill="#FFBE29" />
        </>
      );
    case 'mm':
      return (
        <>
          {HorizontalStripes(['#FECB00', '#34B233', '#EA2839'])}
          <polygon points={starPoints(450, 315, 165, 64, 5)} fill="#FFFFFF" />
        </>
      );
    case 'kh':
      return (
        <>
          <rect x="0" y="0" width="900" height="150" fill="#032EA1" />
          <rect x="0" y="150" width="900" height="300" fill="#E00025" />
          <rect x="0" y="450" width="900" height="150" fill="#032EA1" />
          <rect x="290" y="355" width="320" height="45" fill="#FFFFFF" />
          <rect x="320" y="295" width="260" height="62" fill="#FFFFFF" />
          <polygon points="450,195 495,295 405,295" fill="#FFFFFF" />
          <polygon points="365,225 400,295 330,295" fill="#FFFFFF" />
          <polygon points="535,225 570,295 500,295" fill="#FFFFFF" />
        </>
      );
    case 'mn':
      return (
        <>
          {VerticalStripes(['#DA2032', '#0066B3', '#DA2032'])}
          <circle cx="150" cy="215" r="32" fill="#FFD900" />
          <rect x="112" y="260" width="76" height="115" rx="14" fill="#FFD900" />
          <polygon points="150,140 175,180 125,180" fill="#FFD900" />
          <rect x="112" y="395" width="76" height="24" fill="#FFD900" />
        </>
      );
    case 'kp':
      return (
        <>
          <rect x="0" y="0" width="900" height="100" fill="#024FA2" />
          <rect x="0" y="100" width="900" height="25" fill="#FFFFFF" />
          <rect x="0" y="125" width="900" height="350" fill="#ED1C27" />
          <rect x="0" y="475" width="900" height="25" fill="#FFFFFF" />
          <rect x="0" y="500" width="900" height="100" fill="#024FA2" />
          <circle cx="315" cy="300" r="115" fill="#FFFFFF" />
          <polygon points={starPoints(315, 300, 100, 38, 5)} fill="#ED1C27" />
        </>
      );
    case 'bt':
      return (
        <>
          <rect width="900" height="600" fill="#FF4E12" />
          <polygon points="0,0 900,0 0,600" fill="#FFD520" />
          <path
            d="M275,425 C340,340 420,315 475,265 C525,215 585,175 635,165 C595,235 550,275 495,320 C445,365 380,410 315,445 Z"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="8"
          />
          <circle cx="375" cy="375" r="18" fill="#FFFFFF" />
          <circle cx="545" cy="235" r="18" fill="#FFFFFF" />
        </>
      );
    case 'bn':
      return (
        <>
          <rect width="900" height="600" fill="#F7E017" />
          <polygon points="0,120 900,390 900,480 0,210" fill="#FFFFFF" />
          <polygon points="0,210 900,480 900,565 0,295" fill="#000000" />
          <circle cx="450" cy="315" r="76" fill="none" stroke="#CF1126" strokeWidth="18" />
          <rect x="434" y="210" width="32" height="130" rx="8" fill="#CF1126" />
          <rect x="375" y="345" width="150" height="24" rx="8" fill="#CF1126" />
        </>
      );
    case 'kg':
      return (
        <>
          <rect width="900" height="600" fill="#E8112D" />
          <polygon points={starPoints(450, 300, 175, 118, 24)} fill="#FFEF00" />
          <circle cx="450" cy="300" r="102" fill="#E8112D" stroke="#FFEF00" strokeWidth="14" />
          <path d="M385,255 Q450,300 515,345 M385,345 Q450,300 515,255" stroke="#FFEF00" strokeWidth="12" fill="none" />
        </>
      );
    case 'tj':
      return (
        <>
          <rect x="0" y="0" width="900" height="172" fill="#CC0000" />
          <rect x="0" y="172" width="900" height="256" fill="#FFFFFF" />
          <rect x="0" y="428" width="900" height="172" fill="#006600" />
          <path d="M395,350 L415,295 L450,320 L485,295 L505,350 Z" fill="#F8C300" />
          {[-3, -2, -1, 0, 1, 2, 3].map((off) => (
            <polygon
              key={off}
              points={starPoints(450 + off * 46, 242 + Math.abs(off) * 14, 15, 6, 5)}
              fill="#F8C300"
            />
          ))}
        </>
      );
    case 'tm':
      return (
        <>
          <rect width="900" height="600" fill="#00843D" />
          <rect x="90" y="0" width="130" height="600" fill="#A6192E" />
          {[0, 1, 2, 3, 4].map((i) => (
            <ellipse key={i} cx="155" cy={65 + i * 116} rx="38" ry="26" fill="#F2A900" stroke="#FFFFFF" strokeWidth="5" />
          ))}
          <circle cx="340" cy="145" r="52" fill="#FFFFFF" />
          <circle cx="322" cy="135" r="44" fill="#00843D" />
          {[
            [270, 130],
            [295, 165],
            [260, 195],
            [305, 215],
            [340, 215],
          ].map(([x, y], i) => (
            <polygon key={i} points={starPoints(x, y, 16, 6, 5)} fill="#FFFFFF" />
          ))}
        </>
      );
    case 'af':
      return (
        <>
          {VerticalStripes(['#000000', '#BF0000', '#009900'])}
          <circle cx="450" cy="300" r="82" fill="none" stroke="#FFFFFF" strokeWidth="12" />
          <rect x="424" y="275" width="52" height="58" fill="#FFFFFF" />
          <polygon points="450,235 485,278 415,278" fill="#FFFFFF" />
        </>
      );
    case 'tl':
      return (
        <>
          <rect width="900" height="600" fill="#DC241F" />
          <polygon points="0,0 480,300 0,600" fill="#FFC726" />
          <polygon points="0,0 320,300 0,600" fill="#000000" />
          <polygon points={starPoints(118, 300, 74, 29, 5, -120)} fill="#FFFFFF" />
        </>
      );
    case 'ao':
      return (
        <>
          {HorizontalStripes(['#CC092F', '#000000'])}
          <circle cx="450" cy="300" r="102" fill="none" stroke="#FFCB00" strokeWidth="22" strokeDasharray="32 14" />
          <polygon points={starPoints(445, 265, 38, 15, 5)} fill="#FFCB00" />
          <path d="M360,375 L540,260" stroke="#FFCB00" strokeWidth="20" strokeLinecap="round" />
        </>
      );
    case 'cd':
      return (
        <>
          <rect width="900" height="600" fill="#007FFF" />
          <polygon points="0,470 760,0 900,0 900,130 140,600 0,600" fill="#F7D618" />
          <polygon points="0,505 805,0 900,0 900,95 95,600 0,600" fill="#CE1021" />
          <polygon points={starPoints(155, 145, 86, 33, 5)} fill="#F7D618" />
        </>
      );
    case 'cg':
      return (
        <>
          <rect width="900" height="600" fill="#FBDE4A" />
          <polygon points="0,0 600,0 0,600" fill="#009543" />
          <polygon points="900,0 900,600 300,600" fill="#DC241F" />
        </>
      );
    case 'rw':
      return (
        <>
          <rect x="0" y="0" width="900" height="300" fill="#00A1DE" />
          <rect x="0" y="300" width="900" height="150" fill="#FAD201" />
          <rect x="0" y="450" width="900" height="150" fill="#20603D" />
          <polygon points={starPoints(735, 130, 74, 42, 20)} fill="#E5BE01" />
          <circle cx="735" cy="130" r="34" fill="#E5BE01" stroke="#00A1DE" strokeWidth="6" />
        </>
      );
    case 'bi':
      return (
        <>
          <rect width="900" height="600" fill="#1EB53A" />
          <polygon points="0,0 900,0 450,300" fill="#CE1126" />
          <polygon points="0,600 900,600 450,300" fill="#CE1126" />
          <path d="M0,0 L900,600 M900,0 L0,600" stroke="#FFFFFF" strokeWidth="76" />
          <circle cx="450" cy="300" r="128" fill="#FFFFFF" />
          <polygon points={starPoints(450, 238, 32, 16, 6)} fill="#CE1126" />
          <polygon points={starPoints(396, 332, 32, 16, 6)} fill="#CE1126" />
          <polygon points={starPoints(504, 332, 32, 16, 6)} fill="#CE1126" />
        </>
      );
    case 'zw':
      return (
        <>
          {HorizontalStripes([
            '#006400',
            '#FFD200',
            '#D40000',
            '#000000',
            '#D40000',
            '#FFD200',
            '#006400',
          ])}
          <polygon points="0,0 385,300 0,600" fill="#FFFFFF" stroke="#000000" strokeWidth="14" />
          <polygon points={starPoints(145, 300, 90, 35, 5)} fill="#D40000" />
          <circle cx="145" cy="300" r="34" fill="#FFD200" />
        </>
      );
    case 'zm':
      return (
        <>
          <rect width="900" height="600" fill="#198A00" />
          <rect x="600" y="250" width="100" height="350" fill="#DE2010" />
          <rect x="700" y="250" width="100" height="350" fill="#000000" />
          <rect x="800" y="250" width="100" height="350" fill="#EF7D00" />
          <path d="M620,175 L750,125 L880,175 L825,205 L750,175 L675,205 Z" fill="#EF7D00" />
        </>
      );
    case 'mz':
      return (
        <>
          <rect x="0" y="0" width="900" height="190" fill="#007168" />
          <rect x="0" y="190" width="900" height="22" fill="#FFFFFF" />
          <rect x="0" y="212" width="900" height="176" fill="#000000" />
          <rect x="0" y="388" width="900" height="22" fill="#FFFFFF" />
          <rect x="0" y="410" width="900" height="190" fill="#FCE100" />
          <polygon points="0,0 410,300 0,600" fill="#D21034" />
          <polygon points={starPoints(145, 300, 92, 36, 5)} fill="#FCE100" />
          <rect x="108" y="290" width="74" height="44" rx="4" fill="#FFFFFF" />
        </>
      );
    case 'bf':
      return (
        <>
          {HorizontalStripes(['#EF2B2D', '#009E49'])}
          <polygon points={starPoints(450, 300, 98, 38, 5)} fill="#FCD116" />
        </>
      );
    case 'bj':
      return (
        <>
          <rect x="0" y="0" width="360" height="600" fill="#008751" />
          <rect x="360" y="0" width="540" height="300" fill="#FCD116" />
          <rect x="360" y="300" width="540" height="300" fill="#E8112D" />
        </>
      );
    case 'tg':
      return (
        <>
          {HorizontalStripes(['#006A4E', '#FFCE00', '#006A4E', '#FFCE00', '#006A4E'])}
          <rect x="0" y="0" width="360" height="360" fill="#D21034" />
          <polygon points={starPoints(180, 180, 102, 40, 5)} fill="#FFFFFF" />
        </>
      );
    case 'ga':
      return HorizontalStripes(['#009E60', '#FCD116', '#3A75C4']);
    case 'sl':
      return HorizontalStripes(['#1EB53A', '#FFFFFF', '#0072C6']);
    case 'lr':
      return (
        <>
          {HorizontalStripes([
            '#BF0A30',
            '#FFFFFF',
            '#BF0A30',
            '#FFFFFF',
            '#BF0A30',
            '#FFFFFF',
            '#BF0A30',
            '#FFFFFF',
            '#BF0A30',
            '#FFFFFF',
            '#BF0A30',
          ])}
          <rect x="0" y="0" width="275" height="275" fill="#002868" />
          <polygon points={starPoints(138, 138, 84, 33, 5)} fill="#FFFFFF" />
        </>
      );
    case 'gm':
      return (
        <>
          <rect x="0" y="0" width="900" height="200" fill="#CE1126" />
          <rect x="0" y="200" width="900" height="34" fill="#FFFFFF" />
          <rect x="0" y="234" width="900" height="132" fill="#0C1C8C" />
          <rect x="0" y="366" width="900" height="34" fill="#FFFFFF" />
          <rect x="0" y="400" width="900" height="200" fill="#3A7728" />
        </>
      );
    case 'mu':
      return HorizontalStripes(['#EA2839', '#1A206D', '#FFD500', '#00A551']);
    case 'sc':
      return (
        <>
          <rect width="900" height="600" fill="#007A3D" />
          <polygon points="0,600 0,0 300,0" fill="#003D88" />
          <polygon points="0,600 300,0 600,0" fill="#FCD856" />
          <polygon points="0,600 600,0 900,0 900,200" fill="#D62828" />
          <polygon points="0,600 900,200 900,400" fill="#FFFFFF" />
        </>
      );
    case 'er':
      return (
        <>
          <rect width="900" height="600" fill="#4189DD" />
          <rect width="900" height="300" fill="#12AD2B" />
          <polygon points="0,0 900,300 0,600" fill="#EA0437" />
          <circle cx="195" cy="300" r="88" fill="none" stroke="#FFC726" strokeWidth="14" strokeDasharray="18 8" />
          <rect x="188" y="230" width="14" height="140" fill="#FFC726" rx="6" />
        </>
      );
    case 'ss':
      return (
        <>
          <rect x="0" y="0" width="900" height="182" fill="#000000" />
          <rect x="0" y="182" width="900" height="28" fill="#FFFFFF" />
          <rect x="0" y="210" width="900" height="180" fill="#DA121A" />
          <rect x="0" y="390" width="900" height="28" fill="#FFFFFF" />
          <rect x="0" y="418" width="900" height="182" fill="#078930" />
          <polygon points="0,0 420,300 0,600" fill="#0F47AF" />
          <polygon points={starPoints(145, 300, 86, 33, 5, -18)} fill="#FCDD09" />
        </>
      );
    case 'cv':
      return (
        <>
          <rect width="900" height="600" fill="#003893" />
          <rect x="0" y="325" width="900" height="45" fill="#FFFFFF" />
          <rect x="0" y="370" width="900" height="45" fill="#CF2027" />
          <rect x="0" y="415" width="900" height="45" fill="#FFFFFF" />
          {Array.from({ length: 10 }, (_, idx) => {
            const ang = (idx * 36 - 90) * (Math.PI / 180);
            return (
              <polygon
                key={idx}
                points={starPoints(335 + Math.cos(ang) * 145, 392 + Math.sin(ang) * 145, 22, 9, 5)}
                fill="#F7D116"
              />
            );
          })}
        </>
      );
    case 'cr':
      return (
        <>
          <rect x="0" y="0" width="900" height="100" fill="#002B7F" />
          <rect x="0" y="100" width="900" height="100" fill="#FFFFFF" />
          <rect x="0" y="200" width="900" height="200" fill="#CE1126" />
          <rect x="0" y="400" width="900" height="100" fill="#FFFFFF" />
          <rect x="0" y="500" width="900" height="100" fill="#002B7F" />
        </>
      );
    case 'do':
      return (
        <>
          <rect x="0" y="0" width="450" height="300" fill="#002D62" />
          <rect x="450" y="0" width="450" height="300" fill="#CE1126" />
          <rect x="0" y="300" width="450" height="300" fill="#CE1126" />
          <rect x="450" y="300" width="450" height="300" fill="#002D62" />
          <rect x="395" y="0" width="110" height="600" fill="#FFFFFF" />
          <rect x="0" y="245" width="900" height="110" fill="#FFFFFF" />
          <circle cx="450" cy="300" r="42" fill="#007A3D" stroke="#FCD116" strokeWidth="8" />
          <rect x="434" y="284" width="32" height="32" fill="#FFFFFF" />
        </>
      );
    case 'gt':
      return (
        <>
          {VerticalStripes(['#4997D0', '#FFFFFF', '#4997D0'])}
          <circle cx="450" cy="300" r="78" fill="none" stroke="#2D7F3E" strokeWidth="14" strokeDasharray="16 8" />
          <rect x="422" y="274" width="56" height="52" rx="8" fill="#F2C94C" />
        </>
      );
    case 'hn':
      return (
        <>
          {HorizontalStripes(['#00BCE4', '#FFFFFF', '#00BCE4'])}
          {[
            [450, 300],
            [355, 255],
            [545, 255],
            [355, 345],
            [545, 345],
          ].map(([x, y], i) => (
            <polygon key={i} points={starPoints(x, y, 28, 11, 5)} fill="#00BCE4" />
          ))}
        </>
      );
    case 'ni':
      return (
        <>
          {HorizontalStripes(['#0067C6', '#FFFFFF', '#0067C6'])}
          <polygon points="450,228 518,348 382,348" fill="#4997D0" stroke="#D4AF37" strokeWidth="10" />
          <circle cx="450" cy="305" r="78" fill="none" stroke="#D4AF37" strokeWidth="6" />
        </>
      );
    case 'sv':
      return (
        <>
          {HorizontalStripes(['#0F47AF', '#FFFFFF', '#0F47AF'])}
          <circle cx="450" cy="300" r="72" fill="none" stroke="#2E7D32" strokeWidth="12" />
          <polygon points="450,248 498,332 402,332" fill="#D4AF37" />
        </>
      );
    case 'py':
      return (
        <>
          {HorizontalStripes(['#D52B1E', '#FFFFFF', '#0038A8'])}
          <circle cx="450" cy="300" r="68" fill="#FFFFFF" stroke="#0038A8" strokeWidth="8" />
          <polygon points={starPoints(450, 300, 34, 13, 5)} fill="#FCD116" />
        </>
      );
    case 'sr':
      return (
        <>
          <rect x="0" y="0" width="900" height="120" fill="#377E3F" />
          <rect x="0" y="120" width="900" height="60" fill="#FFFFFF" />
          <rect x="0" y="180" width="900" height="240" fill="#B40A2D" />
          <rect x="0" y="420" width="900" height="60" fill="#FFFFFF" />
          <rect x="0" y="480" width="900" height="120" fill="#377E3F" />
          <polygon points={starPoints(450, 300, 102, 40, 5)} fill="#ECC81D" />
        </>
      );
    case 'gy':
      return (
        <>
          <rect width="900" height="600" fill="#009E49" />
          <polygon points="0,0 900,300 0,600" fill="#FFFFFF" />
          <polygon points="0,35 815,300 0,565" fill="#FCD116" />
          <polygon points="0,0 450,300 0,600" fill="#000000" />
          <polygon points="0,42 390,300 0,558" fill="#CE1126" />
        </>
      );
    case 'tt':
      return (
        <>
          <rect width="900" height="600" fill="#DA1A35" />
          <polygon points="0,0 245,0 900,600 655,600" fill="#FFFFFF" />
          <polygon points="48,0 198,0 852,600 702,600" fill="#000000" />
        </>
      );
    case 'bs':
      return (
        <>
          {HorizontalStripes(['#00778B', '#FFC72C', '#00778B'])}
          <polygon points="0,0 420,300 0,600" fill="#000000" />
        </>
      );
    case 'bb':
      return (
        <>
          {VerticalStripes(['#00267F', '#FFC726', '#00267F'])}
          <path
            d="M450,190 L450,410 M385,235 Q395,315 450,320 Q505,315 515,235"
            fill="none"
            stroke="#000000"
            strokeWidth="26"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    case 'pw':
      return (
        <>
          <rect width="900" height="600" fill="#0085CA" />
          <circle cx="395" cy="300" r="165" fill="#FFD100" />
        </>
      );
    case 'fj':
      return (
        <>
          <rect width="900" height="600" fill="#68BFE5" />
          <UnionJackGroup width={450} height={300} />
          <path
            d="M615,175 L765,175 L765,335 C765,405 690,445 690,445 C690,445 615,405 615,335 Z"
            fill="#FFFFFF"
            stroke="#D21034"
            strokeWidth="12"
          />
          <rect x="615" y="175" width="150" height="65" fill="#D21034" />
          <rect x="680" y="240" width="20" height="190" fill="#D21034" />
          <rect x="620" y="315" width="140" height="20" fill="#D21034" />
        </>
      );
    case 'pg':
      return (
        <>
          <rect width="900" height="600" fill="#CE1126" />
          <polygon points="0,0 900,600 0,600" fill="#000000" />
          {[
            [210, 255, 34],
            [210, 495, 34],
            [125, 365, 30],
            [295, 345, 30],
            [255, 415, 20],
          ].map(([x, y, r], i) => (
            <polygon key={i} points={starPoints(x, y, r, r * 0.4, 5)} fill="#FFFFFF" />
          ))}
          <path
            d="M545,250 C600,190 680,145 765,130 C725,190 715,245 735,310 C675,270 615,260 545,250 Z"
            fill="#FCD116"
          />
        </>
      );
    case 'mw':
      return (
        <>
          {HorizontalStripes(['#000000', '#CE1126', '#339E35'])}
          <path d="M315,185 A135,135 0 0,1 585,185 Z" fill="#CE1126" />
          {Array.from({ length: 11 }, (_, i) => {
            const ang = ((-165 + i * 15) * Math.PI) / 180;
            const x1 = 450 + Math.cos(ang) * 145;
            const y1 = 185 + Math.sin(ang) * 145;
            const x2 = 450 + Math.cos(ang) * 172;
            const y2 = 185 + Math.sin(ang) * 172;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#CE1126"
                strokeWidth="10"
                strokeLinecap="round"
              />
            );
          })}
        </>
      );
    case 'sz':
      return (
        <>
          <rect x="0" y="0" width="900" height="115" fill="#3E5EB9" />
          <rect x="0" y="115" width="900" height="35" fill="#FFD900" />
          <rect x="0" y="150" width="900" height="300" fill="#B10C0C" />
          <rect x="0" y="450" width="900" height="35" fill="#FFD900" />
          <rect x="0" y="485" width="900" height="115" fill="#3E5EB9" />
          <line x1="210" y1="300" x2="690" y2="300" stroke="#FFD900" strokeWidth="14" />
          <ellipse cx="450" cy="300" rx="145" ry="74" fill="#FFFFFF" stroke="#000000" strokeWidth="8" />
          <path d="M450,226 A145,74 0 0,0 450,374 Z" fill="#000000" />
          <circle cx="415" cy="300" r="14" fill="#FFFFFF" />
          <circle cx="485" cy="300" r="14" fill="#000000" />
        </>
      );
    case 'ls':
      return (
        <>
          <rect x="0" y="0" width="900" height="180" fill="#00209F" />
          <rect x="0" y="180" width="900" height="240" fill="#FFFFFF" />
          <rect x="0" y="420" width="900" height="180" fill="#009543" />
          <polygon points="450,220 535,365 365,365" fill="#000000" />
          <ellipse cx="450" cy="368" rx="96" ry="18" fill="#000000" />
          <circle cx="450" cy="215" r="22" fill="none" stroke="#000000" strokeWidth="10" />
        </>
      );
    case 'cf':
      return (
        <>
          {HorizontalStripes(['#003082', '#FFFFFF', '#289728', '#FFCE00'])}
          <rect x="375" y="0" width="150" height="600" fill="#D21034" />
          <polygon points={starPoints(145, 76, 54, 21, 5)} fill="#FFCE00" />
        </>
      );
    case 'gq':
      return (
        <>
          {HorizontalStripes(['#3E9A00', '#FFFFFF', '#E32118'])}
          <polygon points="0,0 240,300 0,600" fill="#0073CE" />
          <rect x="412" y="252" width="76" height="92" rx="14" fill="#E5E7EB" stroke="#1F2937" strokeWidth="6" />
          <circle cx="450" cy="285" r="22" fill="#3E9A00" />
          <rect x="444" y="298" width="12" height="32" fill="#78350F" />
        </>
      );
    case 'gw':
      return (
        <>
          <rect x="0" y="0" width="320" height="600" fill="#CE1126" />
          <rect x="320" y="0" width="580" height="300" fill="#FCD116" />
          <rect x="320" y="300" width="580" height="300" fill="#009E49" />
          <polygon points={starPoints(160, 300, 96, 37, 5)} fill="#000000" />
        </>
      );
    case 'st':
      return (
        <>
          <rect x="0" y="0" width="900" height="170" fill="#12AD2B" />
          <rect x="0" y="170" width="900" height="260" fill="#FFCE00" />
          <rect x="0" y="430" width="900" height="170" fill="#12AD2B" />
          <polygon points="0,0 280,300 0,600" fill="#D21034" />
          <polygon points={starPoints(465, 300, 68, 26, 5)} fill="#000000" />
          <polygon points={starPoints(675, 300, 68, 26, 5)} fill="#000000" />
        </>
      );
    case 'ht':
      return (
        <>
          {HorizontalStripes(['#00209F', '#D21034'])}
          <rect x="345" y="220" width="210" height="160" fill="#FFFFFF" />
          <rect x="438" y="245" width="24" height="90" fill="#15803D" />
          <polygon points="375,355 525,355 450,305" fill="#15803D" />
          <circle cx="450" cy="248" r="18" fill="#D21034" />
        </>
      );
    case 'bz':
      return (
        <>
          <rect x="0" y="0" width="900" height="60" fill="#D90F19" />
          <rect x="0" y="60" width="900" height="480" fill="#171696" />
          <rect x="0" y="540" width="900" height="60" fill="#D90F19" />
          <circle cx="450" cy="300" r="165" fill="#FFFFFF" />
          <circle cx="450" cy="300" r="138" fill="none" stroke="#16A34A" strokeWidth="18" strokeDasharray="24 10" />
          <rect x="415" y="255" width="70" height="85" rx="12" fill="#FDE047" stroke="#171696" strokeWidth="8" />
        </>
      );
    case 'lc':
      return (
        <>
          <rect width="900" height="600" fill="#66CCFF" />
          <polygon points="450,70 645,530 255,530" fill="#FFFFFF" />
          <polygon points="450,135 610,530 290,530" fill="#000000" />
          <polygon points="450,310 645,530 255,530" fill="#FCD116" />
        </>
      );
    case 'ag':
      return (
        <>
          <rect width="900" height="600" fill="#CE1126" />
          <polygon points="0,0 900,0 450,600" fill="#000000" />
          <polygon points="180,240 720,240 450,600" fill="#0072C6" />
          <polygon points="285,380 615,380 450,600" fill="#FFFFFF" />
          <polygon points={starPoints(450, 240, 125, 65, 16)} fill="#FCD116" />
          <rect x="180" y="240" width="540" height="140" fill="#0072C6" />
          <polygon points="0,0 0,600 450,600" fill="#CE1126" />
          <polygon points="900,0 900,600 450,600" fill="#CE1126" />
        </>
      );
    case 'gd':
      return (
        <>
          <rect width="900" height="600" fill="#CE1126" />
          <rect x="65" y="65" width="770" height="470" fill="#FCD116" />
          <polygon points="65,65 450,300 65,535" fill="#007A5E" />
          <polygon points="835,65 450,300 835,535" fill="#007A5E" />
          <circle cx="450" cy="300" r="82" fill="#CE1126" />
          <polygon points={starPoints(450, 300, 62, 24, 5)} fill="#FCD116" />
          {[225, 450, 675].map((x) => (
            <g key={x}>
              <polygon points={starPoints(x, 33, 22, 9, 5)} fill="#FCD116" />
              <polygon points={starPoints(x, 567, 22, 9, 5)} fill="#FCD116" />
            </g>
          ))}
        </>
      );
    case 'kn':
      return (
        <>
          <rect width="900" height="600" fill="#CE1126" />
          <polygon points="0,0 900,0 0,600" fill="#009E49" />
          <polygon points="0,445 665,0 900,0 900,155 235,600 0,600" fill="#FCD116" />
          <polygon points="0,485 725,0 900,0 900,115 175,600 0,600" fill="#000000" />
          <polygon points={starPoints(275, 415, 62, 24, 5)} fill="#FFFFFF" />
          <polygon points={starPoints(625, 185, 62, 24, 5)} fill="#FFFFFF" />
        </>
      );
    case 'vc':
      return (
        <>
          <rect x="0" y="0" width="225" height="600" fill="#0072C6" />
          <rect x="225" y="0" width="450" height="600" fill="#FCD116" />
          <rect x="675" y="0" width="225" height="600" fill="#009E60" />
          <polygon points="365,200 415,285 365,370 315,285" fill="#009E60" />
          <polygon points="535,200 585,285 535,370 485,285" fill="#009E60" />
          <polygon points="450,315 500,400 450,485 400,400" fill="#009E60" />
        </>
      );
    case 'dm':
      return (
        <>
          <rect width="900" height="600" fill="#006B3F" />
          <rect x="385" y="0" width="44" height="600" fill="#FCD116" />
          <rect x="429" y="0" width="42" height="600" fill="#000000" />
          <rect x="471" y="0" width="44" height="600" fill="#FFFFFF" />
          <rect x="0" y="235" width="900" height="44" fill="#FCD116" />
          <rect x="0" y="279" width="900" height="42" fill="#000000" />
          <rect x="0" y="321" width="900" height="44" fill="#FFFFFF" />
          <circle cx="450" cy="300" r="135" fill="#D41C30" />
          <ellipse cx="450" cy="305" rx="44" ry="66" fill="#7E22CE" />
          <circle cx="450" cy="252" r="22" fill="#16A34A" />
        </>
      );
    case 'ws':
      return (
        <>
          <rect width="900" height="600" fill="#CE1126" />
          <rect x="0" y="0" width="450" height="300" fill="#002B7F" />
          {[
            [225, 72, 26],
            [225, 232, 30],
            [140, 145, 24],
            [305, 130, 24],
            [268, 178, 16],
          ].map(([x, y, r], i) => (
            <polygon key={i} points={starPoints(x, y, r, r * 0.4, 5)} fill="#FFFFFF" />
          ))}
        </>
      );
    case 'to':
      return (
        <>
          <rect width="900" height="600" fill="#C10000" />
          <rect x="0" y="0" width="405" height="300" fill="#FFFFFF" />
          <rect x="172" y="55" width="60" height="190" fill="#C10000" />
          <rect x="108" y="120" width="190" height="60" fill="#C10000" />
        </>
      );
    case 'vu':
      return (
        <>
          <rect x="0" y="0" width="900" height="300" fill="#D21034" />
          <rect x="0" y="300" width="900" height="300" fill="#009543" />
          <polygon points="0,0 420,300 0,600" fill="#000000" />
          <rect x="320" y="255" width="580" height="90" fill="#000000" />
          <path d="M0,25 L385,300 L0,575" fill="none" stroke="#FDCE12" strokeWidth="26" />
          <rect x="360" y="287" width="540" height="26" fill="#FDCE12" />
          <circle cx="135" cy="300" r="62" fill="none" stroke="#FDCE12" strokeWidth="18" />
        </>
      );
    case 'sb':
      return (
        <>
          <rect width="900" height="600" fill="#215B33" />
          <polygon points="0,0 900,0 0,600" fill="#0051BA" />
          <polygon points="0,530 795,0 900,0 900,70 105,600 0,600" fill="#FCD116" />
          {[
            [110, 95],
            [250, 95],
            [180, 155],
            [110, 215],
            [250, 215],
          ].map(([x, y], i) => (
            <polygon key={i} points={starPoints(x, y, 32, 12, 5)} fill="#FFFFFF" />
          ))}
        </>
      );
    case 'fm':
      return (
        <>
          <rect width="900" height="600" fill="#75B2DD" />
          {[
            [450, 130],
            [450, 470],
            [270, 300],
            [630, 300],
          ].map(([x, y], i) => (
            <polygon key={i} points={starPoints(x, y, 56, 22, 5)} fill="#FFFFFF" />
          ))}
        </>
      );
    case 'nr':
      return (
        <>
          <rect width="900" height="600" fill="#002B7F" />
          <rect x="0" y="275" width="900" height="50" fill="#FFC61E" />
          <polygon points={starPoints(225, 435, 96, 46, 12)} fill="#FFFFFF" />
        </>
      );
    case 'mh':
      return (
        <>
          <rect width="900" height="600" fill="#003893" />
          <polygon points="0,585 900,55 900,190 0,600" fill="#DD7500" />
          <polygon points="0,595 900,190 900,325 0,600" fill="#FFFFFF" />
          <polygon points={starPoints(185, 190, 115, 42, 16)} fill="#FFFFFF" />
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
