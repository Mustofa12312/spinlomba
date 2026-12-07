import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { DEFAULT_LOGO_PATH, WHEEL_PALETTE } from '../../utils/constants.js';
import { secureRandomInt } from '../../utils/random.js';

class WheelErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full max-w-[420px] aspect-square rounded-full border-4 border-emerald-700 bg-emerald-50 flex items-center justify-center p-6 text-center">
          <p className="text-sm font-medium text-emerald-900">
            Tampilan roda Spinner dialihkan ke mode pemulihan hasil.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildWedgePath(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x,
    start.y,
    'A',
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    'Z',
  ].join(' ');
}

function truncateLabel(name, maxLen) {
  if (!name) return '';
  if (name.length <= maxLen) return name;
  return `${name.slice(0, Math.max(4, maxLen - 1))}…`;
}

export default function SpinWheel({
  candidates = [],
  rotationDeg = 0,
  spinDurationMs = 4500,
  isSpinning = false,
  logoSrc = DEFAULT_LOGO_PATH,
  sizeClass = 'max-w-[450px]',
  onAnimationComplete,
  onAnimationFailure,
}) {
  const cx = 250;
  const cy = 250;
  const outerRadius = 216;
  const count = candidates.length;
  const [tickerName, setTickerName] = useState('');

  // Jika kandidat > 90 sehingga label irisan disembunyikan, tampilkan ticker nama acak selama roda berputar
  useEffect(() => {
    if (!isSpinning || count <= 90 || count === 0) {
      setTickerName('');
      return undefined;
    }
    const updateTicker = () => {
      const idx = secureRandomInt(count);
      setTickerName(candidates[idx]?.name || '');
    };
    updateTicker();
    const timer = setInterval(updateTicker, 90);
    return () => clearInterval(timer);
  }, [isSpinning, count, candidates]);

  const fontSize =
    count <= 6
      ? 14
      : count <= 12
        ? 12
        : count <= 24
          ? 10.5
          : count <= 40
            ? 8.5
            : count <= 64
              ? 6.5
              : 5;

  const maxLabelChars = count <= 8 ? 22 : count <= 24 ? 17 : count <= 40 ? 14 : 11;

  // Titik ornamen di bingkai roda
  const rimDots = Array.from({ length: 24 }, (_, idx) => {
    const pos = polarToCartesian(cx, cy, 234, idx * 15);
    return { idx, ...pos };
  });

  return (
    <WheelErrorBoundary onError={onAnimationFailure}>
      <div
        className={`relative w-full ${sizeClass} aspect-square mx-auto select-none flex items-center justify-center`}
      >
        {/* Pointer Statis di Puncak (Posisi 12 Jam) */}
        <div
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 drop-shadow-lg pointer-events-none"
          aria-hidden="true"
        >
          <svg width="42" height="48" viewBox="0 0 42 48" fill="none">
            <defs>
              <linearGradient id="pointerGold" x1="21" y1="0" x2="21" y2="46" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="55%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>
            <path
              d="M21 46 L5 12 C3.5 8 6.5 3 11 3 H31 C35.5 3 38.5 8 37 12 Z"
              fill="url(#pointerGold)"
              stroke="#022C22"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="21" cy="14" r="4.5" fill="#022C22" stroke="#FEF3C7" strokeWidth="1.5" />
          </svg>
        </div>

        {/* Bingkai Luar Statis */}
        <svg viewBox="0 0 500 500" className="w-full h-full drop-shadow-xl">
          <defs>
            <linearGradient id="bezelGrad" x1="0" y1="0" x2="500" y2="500" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#065F46" />
              <stop offset="50%" stopColor="#022C22" />
              <stop offset="100%" stopColor="#064E3B" />
            </linearGradient>
            <linearGradient id="goldTrim" x1="0" y1="0" x2="500" y2="500" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <circle cx={cx} cy={cy} r="245" fill="url(#bezelGrad)" stroke="url(#goldTrim)" strokeWidth="6" />
          <circle cx={cx} cy={cy} r="222" fill="#022C22" stroke="#F59E0B" strokeOpacity="0.4" strokeWidth="2" />
          {rimDots.map((dot) => (
            <circle
              key={dot.idx}
              cx={dot.x}
              cy={dot.y}
              r={dot.idx % 2 === 0 ? 3.5 : 2.2}
              fill={dot.idx % 2 === 0 ? '#FCD34D' : '#6EE7B7'}
              fillOpacity={0.85}
            />
          ))}
        </svg>

        {/* Roda Berputar */}
        <motion.div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          animate={{ rotate: rotationDeg }}
          transition={
            isSpinning
              ? {
                  duration: spinDurationMs / 1000,
                  ease: [0.12, 0.86, 0.2, 1],
                }
              : { duration: 0 }
          }
          onAnimationComplete={onAnimationComplete}
        >
          <svg viewBox="0 0 500 500" className="w-full h-full">
            {count === 0 ? (
              <g>
                <circle cx={cx} cy={cy} r={outerRadius} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="2" />
                <text
                  x={cx}
                  y={cy - 48}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="15"
                  fontWeight="600"
                >
                  Belum Ada Kandidat
                </text>
              </g>
            ) : count === 1 ? (
              <g>
                <circle
                  cx={cx}
                  cy={cy}
                  r={outerRadius}
                  fill={WHEEL_PALETTE[0].bg}
                  stroke="#FDE68A"
                  strokeWidth="3"
                />
                <text
                  x={cx}
                  y={cy - 105}
                  textAnchor="middle"
                  fill={WHEEL_PALETTE[0].text}
                  fontSize="18"
                  fontWeight="700"
                >
                  {truncateLabel(candidates[0].name, 26)}
                </text>
                <text
                  x={cx}
                  y={cy - 80}
                  textAnchor="middle"
                  fill="#FDE68A"
                  fontSize="12"
                  fontWeight="500"
                >
                  {truncateLabel(candidates[0].institution || 'Kandidat Tunggal', 30)}
                </text>
              </g>
            ) : (
              candidates.map((candidate, idx) => {
                const sliceAngle = 360 / count;
                const startDeg = idx * sliceAngle;
                const endDeg = (idx + 1) * sliceAngle;
                const midDeg = startDeg + sliceAngle / 2;

                // Hindari warna irisan terakhir sama persis dengan irisan pertama
                let paletteIdx = idx % WHEEL_PALETTE.length;
                if (count > 2 && idx === count - 1 && paletteIdx === 0) {
                  paletteIdx = 2;
                }
                const palette = WHEEL_PALETTE[paletteIdx];

                // Balik orientasi teks pada separuh kiri roda agar selalu terbaca tegak
                const isLeftHalf = midDeg > 180 && midDeg < 360;
                const textX = isLeftHalf ? cx - outerRadius + 14 : cx + outerRadius - 14;
                const textAnchor = isLeftHalf ? 'start' : 'end';
                const textRotate = isLeftHalf ? midDeg + 90 : midDeg - 90;

                return (
                  <g key={candidate.id}>
                    <path
                      d={buildWedgePath(cx, cy, outerRadius, startDeg, endDeg)}
                      fill={palette.bg}
                      stroke="#FFFFFF"
                      strokeOpacity="0.65"
                      strokeWidth={count > 40 ? '0.75' : '1.5'}
                    />
                    {count <= 90 && (
                      <text
                        x={textX}
                        y={cy}
                        fill={palette.text}
                        fontSize={fontSize}
                        fontWeight="700"
                        textAnchor={textAnchor}
                        dominantBaseline="central"
                        transform={`rotate(${textRotate} ${cx} ${cy})`}
                      >
                        {truncateLabel(candidate.name, maxLabelChars)}
                      </text>
                    )}
                  </g>
                );
              })
            )}
          </svg>
        </motion.div>

        {/* Medali Tengah Roda */}
        <div className="absolute w-[18%] h-[18%] min-w-[68px] min-h-[68px] max-w-[116px] max-h-[116px] rounded-full bg-white border-4 border-gold-400 shadow-lg flex items-center justify-center z-10 pointer-events-none p-2">
          <img
            src={logoSrc || DEFAULT_LOGO_PATH}
            alt="Panyeppen"
            className="w-full h-full object-contain"
          />
        </div>

        {/* Rolling Ticker untuk jumlah peserta sangat besar (>90) */}
        {isSpinning && count > 90 && tickerName && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-emerald-950/90 text-gold-300 border border-gold-400/70 shadow-lg text-xs sm:text-sm font-bold whitespace-nowrap max-w-[88%] truncate pointer-events-none">
            Mengundi ({count} kandidat): {tickerName}
          </div>
        )}
      </div>
    </WheelErrorBoundary>
  );
}
