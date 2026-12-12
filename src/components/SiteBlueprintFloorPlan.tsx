import { useState } from 'react';
import {
  AlertTriangle,
  DoorOpen,
  GraduationCap,
  MapPin,
  Monitor,
  RotateCcw,
  Server,
  Wifi,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CSDC_BLUEPRINT_HOTSPOTS,
  SiteBlueprintHotspot,
} from '../game/task1DesignEngine';
import { GameMode } from '../game/types';
import { soundFx } from '../game/sound';

const BLUEPRINT_ZOOM_LEVELS = [100, 125, 150, 175, 200] as const;
type BlueprintZoomLevel = (typeof BLUEPRINT_ZOOM_LEVELS)[number];

const ZOOM_WIDTH_CLASS: Record<BlueprintZoomLevel, string> = {
  100: 'w-full',
  125: 'w-[125%]',
  150: 'w-[150%]',
  175: 'w-[175%]',
  200: 'w-[200%]',
};

interface SiteBlueprintFloorPlanProps {
  mode: GameMode;
  compact?: boolean;
  layout?: 'wide' | 'docked';
}

export function SiteBlueprintFloorPlan({
  mode,
  compact = false,
  layout = 'wide',
}: SiteBlueprintFloorPlanProps) {
  const [selectedId, setSelectedId] = useState<string>('bp-box-office');
  const [zoomIndex, setZoomIndex] = useState<number>(0);

  const zoomPercent = BLUEPRINT_ZOOM_LEVELS[zoomIndex];
  const isDocked = layout === 'docked';

  const selectedHotspot: SiteBlueprintHotspot =
    CSDC_BLUEPRINT_HOTSPOTS.find((h) => h.id === selectedId) ??
    CSDC_BLUEPRINT_HOTSPOTS[0];

  const handleSelect = (id: string) => {
    soundFx.playScanSelect();
    setSelectedId(id);
  };

  const handleZoomOut = () => {
    soundFx.playClick();
    setZoomIndex((prev) => Math.max(0, prev - 1));
  };

  const handleZoomIn = () => {
    soundFx.playClick();
    setZoomIndex((prev) => Math.min(BLUEPRINT_ZOOM_LEVELS.length - 1, prev + 1));
  };

  const handleZoomReset = () => {
    soundFx.playClick();
    setZoomIndex(0);
  };

  const isSelected = (id: string) => selectedId === id;

  return (
    <div
      className={
        isDocked
          ? 'flex flex-col gap-3'
          : `grid grid-cols-1 ${
              compact ? 'lg:grid-cols-12 gap-4' : 'xl:grid-cols-12 gap-5'
            } items-start`
      }
      data-testid="site-blueprint-floor-plan"
    >
      {/* Left / Top: Original Interactive Architectural SVG Blueprint */}
      <div
        className={`${
          isDocked ? 'w-full' : compact ? 'lg:col-span-8' : 'xl:col-span-8'
        } rounded-xl border border-slate-800 bg-[#0D1522] overflow-hidden flex flex-col`}
      >
        <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#121D2E] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-display text-xs sm:text-sm font-semibold text-slate-100 truncate">
              {isDocked
                ? 'CSDC Bristol Ground Floor Blueprint'
                : 'Site Blueprint · Proposed CSDC Bristol Harbourside Ground Floor'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden sm:inline font-mono text-[10px] text-slate-400 mr-1">
              Click zone to inspect
            </span>
            <div
              className="inline-flex items-center rounded-md border border-slate-700 bg-[#0B121E] p-0.5"
              role="group"
              aria-label="Blueprint zoom controls"
            >
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoomIndex === 0}
                aria-label="Zoom out blueprint"
                data-testid="blueprint-zoom-out-btn"
                className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span
                className="px-1.5 font-mono text-[11px] font-semibold text-sky-300 tabular-nums select-none"
                data-testid="blueprint-zoom-level"
              >
                {zoomPercent}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoomIndex === BLUEPRINT_ZOOM_LEVELS.length - 1}
                aria-label="Zoom in blueprint"
                data-testid="blueprint-zoom-in-btn"
                className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {zoomIndex > 0 && (
                <button
                  type="button"
                  onClick={handleZoomReset}
                  aria-label="Reset blueprint zoom"
                  data-testid="blueprint-zoom-reset-btn"
                  className="p-1 rounded text-amber-300 hover:text-amber-200 hover:bg-slate-800 cursor-pointer transition-colors border-l border-slate-700/80 ml-0.5 pl-1.5"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div
          className={`p-2.5 bg-[#09101A] overflow-auto ${
            isDocked
              ? 'max-h-[420px]'
              : zoomIndex > 0
                ? 'max-h-[560px]'
                : ''
          }`}
          data-testid="blueprint-svg-viewport"
        >
          <div className={`${ZOOM_WIDTH_CLASS[zoomPercent]} transition-[width] duration-150`}>
            <svg
              viewBox="0 0 920 500"
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Interactive architectural site blueprint of the Caledonia Science and Space Discovery Centre in Bristol"
            >
            <defs>
              <pattern id="csdc-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path
                  d="M 24 0 L 0 0 0 24"
                  fill="none"
                  stroke="#172335"
                  strokeWidth="0.7"
                />
              </pattern>
            </defs>

            {/* Blueprint Canvas */}
            <rect x="0" y="0" width="920" height="500" fill="#09101A" />
            <rect x="34" y="54" width="844" height="404" fill="url(#csdc-grid)" rx="6" />

            {/* North Harbourside Compass Label */}
            <text
              x="345"
              y="22"
              textAnchor="middle"
              fill="#64748B"
              fontSize="10"
              fontFamily="monospace"
            >
              ▲ NORTH PUBLIC HARBOURSIDE FOOTPATH (EXTERIOR RF EXPOSURE)
            </text>

            {/* ================= TOP WING: ZONES A & B (PUBLIC GALLERIES) ================= */}
            <g
              onClick={() => handleSelect('bp-zones-ab')}
              className="cursor-pointer"
              data-testid="bp-zone-ab"
            >
              {/* Discovery Zone A (Top Left) */}
              <rect
                x="66"
                y="74"
                width="268"
                height="172"
                fill={isSelected('bp-zones-ab') ? '#1A2D46' : '#111C2C'}
                stroke={isSelected('bp-zones-ab') ? '#38BDF8' : '#334155'}
                strokeWidth={isSelected('bp-zones-ab') ? '2.2' : '1.4'}
              />
              <text x="200" y="152" textAnchor="middle" fill="#E2E8F0" fontSize="13.5" fontWeight="700">
                Discovery Zone A
              </text>
              <text x="200" y="170" textAnchor="middle" fill="#94A3B8" fontSize="10.5">
                Robotics Lab (Public)
              </text>
              {/* Kiosk A1-A3 */}
              <rect x="82" y="206" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="110" y="222" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk A1
              </text>
              <rect x="172" y="206" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="200" y="222" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk A2
              </text>
              <rect x="262" y="206" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="290" y="222" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk A3
              </text>

              {/* Discovery Zone B (Top Center) */}
              <rect
                x="334"
                y="74"
                width="268"
                height="172"
                fill={isSelected('bp-zones-ab') ? '#1A2D46' : '#111C2C'}
                stroke={isSelected('bp-zones-ab') ? '#38BDF8' : '#334155'}
                strokeWidth={isSelected('bp-zones-ab') ? '2.2' : '1.4'}
              />
              <text x="468" y="152" textAnchor="middle" fill="#E2E8F0" fontSize="13.5" fontWeight="700">
                Discovery Zone B
              </text>
              <text x="468" y="170" textAnchor="middle" fill="#94A3B8" fontSize="10.5">
                Earth Climate Gallery (Public)
              </text>
              <rect x="350" y="206" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="378" y="222" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk B1
              </text>
              <rect x="440" y="206" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="468" y="222" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk B2
              </text>
              <rect x="530" y="206" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="558" y="222" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk B3
              </text>
            </g>

            {/* ================= TOP RIGHT: OUTREACH & DIGITAL MEDIA OFFICE ================= */}
            <g
              onClick={() => handleSelect('bp-outreach')}
              className="cursor-pointer"
              data-testid="bp-zone-outreach"
            >
              <rect
                x="602"
                y="74"
                width="246"
                height="172"
                fill={isSelected('bp-outreach') ? '#1D2C42' : '#121E2F'}
                stroke={isSelected('bp-outreach') ? '#34D399' : '#334155'}
                strokeWidth={isSelected('bp-outreach') ? '2.2' : '1.4'}
              />
              <text x="702" y="148" textAnchor="middle" fill="#E2E8F0" fontSize="13.5" fontWeight="700">
                Digital Media &amp;
              </text>
              <text x="702" y="166" textAnchor="middle" fill="#E2E8F0" fontSize="13.5" fontWeight="700">
                Outreach Office
              </text>
              <text x="702" y="184" textAnchor="middle" fill="#6EE7B7" fontSize="10">
                Staff Only · Internet &amp; Cloud Media
              </text>
              {['PC1', 'PC2', 'PC3', 'PC4'].map((label, idx) => (
                <g key={label}>
                  <rect
                    x={614 + idx * 58}
                    y={86}
                    width="52"
                    height="24"
                    rx="3"
                    fill="#0C352E"
                    stroke="#34D399"
                    strokeWidth="1"
                  />
                  <text
                    x={640 + idx * 58}
                    y={102}
                    textAnchor="middle"
                    fill="#A7F3D0"
                    fontSize="8.8"
                    fontFamily="monospace"
                  >
                    Outr {label}
                  </text>
                </g>
              ))}
            </g>

            {/* ================= BOTTOM LEFT: ADMISSIONS & BOX OFFICE ================= */}
            <g
              onClick={() => handleSelect('bp-box-office')}
              className="cursor-pointer"
              data-testid="bp-zone-box-office"
            >
              <rect
                x="66"
                y="246"
                width="268"
                height="196"
                fill={isSelected('bp-box-office') ? '#262319' : '#161C28'}
                stroke={isSelected('bp-box-office') ? '#F59E0B' : '#475569'}
                strokeWidth={isSelected('bp-box-office') ? '2.4' : '1.4'}
              />
              <text x="200" y="316" textAnchor="middle" fill="#FEF3C7" fontSize="13.5" fontWeight="700">
                Admissions &amp; Box Office
              </text>
              <text x="200" y="334" textAnchor="middle" fill="#FBBF24" fontSize="10">
                Payments &amp; Gift Aid · + 4× Ticketing Tablets
              </text>

              {/* Public Queue Foyer */}
              <rect
                x="104"
                y="264"
                width="192"
                height="30"
                rx="4"
                fill="#1E293B"
                stroke="#475569"
                strokeDasharray="3 2"
              />
              <text x="200" y="283" textAnchor="middle" fill="#94A3B8" fontSize="9.5">
                Public Admissions Queue &amp; Tablet Check-In
              </text>

              {/* BoxOffice PC1 - PC4 along South Window */}
              {['PC1', 'PC2', 'PC3', 'PC4'].map((label, idx) => {
                const bx = 80 + idx * 62;
                return (
                  <g key={label}>
                    <rect
                      x={bx}
                      y={404}
                      width="54"
                      height="24"
                      rx="3"
                      fill="#3B2910"
                      stroke="#F59E0B"
                      strokeWidth="1"
                    />
                    <text
                      x={bx + 27}
                      y={420}
                      textAnchor="middle"
                      fill="#FDE68A"
                      fontSize="8.8"
                      fontFamily="monospace"
                    >
                      Box {label}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* ================= BOTTOM CENTER & RIGHT: ZONES C & D ================= */}
            <g
              onClick={() => handleSelect('bp-zones-cd')}
              className="cursor-pointer"
              data-testid="bp-zone-cd"
            >
              {/* Zone C (Bottom Center) */}
              <rect
                x="334"
                y="246"
                width="206"
                height="196"
                fill={isSelected('bp-zones-cd') ? '#1A2D46' : '#101A29'}
                stroke={isSelected('bp-zones-cd') ? '#38BDF8' : '#334155'}
                strokeWidth={isSelected('bp-zones-cd') ? '2.2' : '1.4'}
              />
              <text x="437" y="330" textAnchor="middle" fill="#E2E8F0" fontSize="13.5" fontWeight="700">
                Discovery Zone C
              </text>
              <text x="437" y="348" textAnchor="middle" fill="#94A3B8" fontSize="10.5">
                Quantum Lab (Public)
              </text>
              <rect x="348" y="262" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="376" y="278" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk C1
              </text>
              <rect x="410" y="262" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="438" y="278" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk C2
              </text>
              <rect x="472" y="262" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="500" y="278" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk C3
              </text>
              <circle cx="364" cy="408" r="14" fill="none" stroke="#F59E0B" strokeDasharray="3 2" strokeWidth="1.3" />
              <text x="364" y="411" textAnchor="middle" fill="#FBBF24" fontSize="8" fontFamily="monospace">
                WAP-C?
              </text>

              {/* Zone D (Bottom Mid-Right) */}
              <rect
                x="540"
                y="246"
                width="206"
                height="196"
                fill={isSelected('bp-zones-cd') ? '#1A2D46' : '#101A29'}
                stroke={isSelected('bp-zones-cd') ? '#38BDF8' : '#334155'}
                strokeWidth={isSelected('bp-zones-cd') ? '2.2' : '1.4'}
              />
              <text x="643" y="330" textAnchor="middle" fill="#E2E8F0" fontSize="13.5" fontWeight="700">
                Discovery Zone D
              </text>
              <text x="643" y="348" textAnchor="middle" fill="#94A3B8" fontSize="10.5">
                Deep Space Hall (Public)
              </text>
              <rect x="554" y="398" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="582" y="414" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk D1
              </text>
              <rect x="616" y="398" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="644" y="414" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk D2
              </text>
              <rect x="678" y="398" width="56" height="24" rx="3" fill="#0C2A45" stroke="#38BDF8" strokeWidth="1" />
              <text x="706" y="414" textAnchor="middle" fill="#BAE6FD" fontSize="9.2" fontFamily="monospace">
                Kiosk D3
              </text>
              <circle cx="574" cy="276" r="14" fill="none" stroke="#F59E0B" strokeDasharray="3 2" strokeWidth="1.3" />
              <text x="574" y="279" textAnchor="middle" fill="#FBBF24" fontSize="8" fontFamily="monospace">
                WAP-D?
              </text>
            </g>

            {/* ================= COMMS & PATCH RACK ALCOVE (FAR BOTTOM RIGHT) ================= */}
            <g
              onClick={() => handleSelect('bp-comms-rack')}
              className="cursor-pointer"
              data-testid="bp-zone-comms"
            >
              <rect
                x="746"
                y="246"
                width="102"
                height="196"
                fill={isSelected('bp-comms-rack') ? '#2C1B38' : '#181426'}
                stroke={isSelected('bp-comms-rack') ? '#C084FC' : '#7E22CE'}
                strokeWidth={isSelected('bp-comms-rack') ? '2.4' : '1.4'}
              />
              <text x="797" y="314" textAnchor="middle" fill="#F3E8FF" fontSize="11" fontWeight="700">
                Comms &amp;
              </text>
              <text x="797" y="329" textAnchor="middle" fill="#F3E8FF" fontSize="11" fontWeight="700">
                Patch Rack
              </text>
              <text x="797" y="344" textAnchor="middle" fill="#D8B4FE" fontSize="9.2">
                Alcove
              </text>
              <rect x="758" y="362" width="78" height="24" rx="3" fill="#2E1065" stroke="#C084FC" strokeWidth="1" />
              <text x="797" y="378" textAnchor="middle" fill="#F3E8FF" fontSize="8.5" fontFamily="monospace">
                CSDC-CORE-SW
              </text>
              <rect x="758" y="394" width="78" height="24" rx="3" fill="#2E1065" stroke="#C084FC" strokeWidth="1" />
              <text x="797" y="410" textAnchor="middle" fill="#F3E8FF" fontSize="8.5" fontFamily="monospace">
                CSDC-GW-RTR
              </text>
            </g>

            {/* ================= WAP-A & WAP-B ON NORTH GLASS PROMENADE ================= */}
            <g
              onClick={() => handleSelect('bp-waps')}
              className="cursor-pointer"
              data-testid="bp-zone-waps"
            >
              {/* RF bleed halo outside North Glass Wall */}
              <ellipse
                cx="334"
                cy="74"
                rx="88"
                ry="34"
                fill={isSelected('bp-waps') ? 'rgba(244,63,94,0.24)' : 'rgba(244,63,94,0.12)'}
                stroke="#F43F5E"
                strokeDasharray="4 3"
                strokeWidth="1.2"
              />
              <rect
                x="270"
                y="86"
                width="52"
                height="26"
                rx="4"
                fill={isSelected('bp-waps') ? '#881337' : '#3F1426'}
                stroke="#FB7185"
                strokeWidth="1.5"
              />
              <text x="296" y="103" textAnchor="middle" fill="#FFE4E6" fontSize="9.5" fontWeight="700" fontFamily="monospace">
                WAP-A
              </text>

              <rect
                x="346"
                y="86"
                width="52"
                height="26"
                rx="4"
                fill={isSelected('bp-waps') ? '#881337' : '#3F1426'}
                stroke="#FB7185"
                strokeWidth="1.5"
              />
              <text x="372" y="103" textAnchor="middle" fill="#FFE4E6" fontSize="9.5" fontWeight="700" fontFamily="monospace">
                WAP-B
              </text>
            </g>

            {/* ================= GLASS WALLS & ENTRANCE DOORS ================= */}
            <g
              onClick={() => handleSelect('bp-perimeter')}
              className="cursor-pointer"
              data-testid="bp-zone-perimeter"
            >
              {/* North Glass Wall 1 */}
              <rect
                x="96"
                y="68"
                width="154"
                height="11"
                rx="2"
                fill={isSelected('bp-perimeter') ? '#38BDF8' : '#0EA5E9'}
                stroke="#E0F2FE"
                strokeWidth="1"
              />
              <text x="173" y="61" textAnchor="middle" fill="#7DD3FC" fontSize="10" fontWeight="600">
                North Glass Wall 1
              </text>

              {/* North Glass Wall 2 */}
              <rect
                x="418"
                y="68"
                width="154"
                height="11"
                rx="2"
                fill={isSelected('bp-perimeter') ? '#38BDF8' : '#0EA5E9'}
                stroke="#E0F2FE"
                strokeWidth="1"
              />
              <text x="495" y="61" textAnchor="middle" fill="#7DD3FC" fontSize="10" fontWeight="600">
                North Glass Wall 2
              </text>

              {/* South Street Window (behind Box Office PCs) */}
              <rect
                x="98"
                y="437"
                width="206"
                height="11"
                rx="2"
                fill={isSelected('bp-perimeter') ? '#38BDF8' : '#0EA5E9'}
                stroke="#E0F2FE"
                strokeWidth="1"
              />
              <text x="201" y="468" textAnchor="middle" fill="#7DD3FC" fontSize="10.5" fontWeight="600">
                South Street Window (Box Office Glazing)
              </text>

              {/* Main Public Entrance (Far West wall of Box Office) */}
              <rect
                x="58"
                y="302"
                width="15"
                height="66"
                rx="2"
                fill={isSelected('bp-perimeter') ? '#F59E0B' : '#D97706'}
                stroke="#FEF3C7"
                strokeWidth="1.2"
              />
              <text x="30" y="325" textAnchor="middle" fill="#FCD34D" fontSize="9.5" fontWeight="700">
                Main
              </text>
              <text x="30" y="338" textAnchor="middle" fill="#FCD34D" fontSize="9.5" fontWeight="700">
                Public
              </text>
              <text x="30" y="351" textAnchor="middle" fill="#FCD34D" fontSize="9.5" fontWeight="700">
                Entry
              </text>

              {/* Staff Side Entry (Far East wall of Outreach) */}
              <rect
                x="841"
                y="134"
                width="15"
                height="50"
                rx="2"
                fill={isSelected('bp-perimeter') ? '#F59E0B' : '#D97706'}
                stroke="#FEF3C7"
                strokeWidth="1.2"
              />
              <text x="886" y="152" textAnchor="middle" fill="#FCD34D" fontSize="9.5" fontWeight="700">
                Staff
              </text>
              <text x="886" y="165" textAnchor="middle" fill="#FCD34D" fontSize="9.5" fontWeight="700">
                Side
              </text>
              <text x="886" y="178" textAnchor="middle" fill="#FCD34D" fontSize="9.5" fontWeight="700">
                Entry
              </text>

              {/* Connecting Staff Door (Outreach <-> Zone D / Comms Corridor) */}
              <rect
                x="634"
                y="239"
                width="56"
                height="13"
                rx="2"
                fill={isSelected('bp-perimeter') ? '#F59E0B' : '#D97706'}
                stroke="#FEF3C7"
                strokeWidth="1.2"
              />
              <text x="662" y="233" textAnchor="middle" fill="#FCD34D" fontSize="9.5" fontWeight="700">
                Connecting Staff Door
              </text>

              {/* Rear Emergency Exit (South wall of Zone C) */}
              <rect
                x="414"
                y="436"
                width="56"
                height="13"
                rx="2"
                fill={isSelected('bp-perimeter') ? '#F59E0B' : '#D97706'}
                stroke="#FEF3C7"
                strokeWidth="1.2"
              />
              <text x="442" y="468" textAnchor="middle" fill="#FCD34D" fontSize="10" fontWeight="700">
                Rear Emergency Exit
              </text>
            </g>
            </svg>
          </div>
        </div>

        {/* Quick-select zone strip */}
        <div className="px-3.5 py-2.5 border-t border-slate-800 bg-[#101826] flex flex-wrap items-center gap-1.5">
          {CSDC_BLUEPRINT_HOTSPOTS.map((h) => {
            const active = h.id === selectedId;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => handleSelect(h.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-[#152031] text-slate-300 hover:text-white border border-slate-700/70'
                }`}
              >
                {h.zone}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right / Bottom: Architectural Inspector Card */}
      <div
        className={`${
          isDocked ? 'w-full' : compact ? 'lg:col-span-4' : 'xl:col-span-4'
        } rounded-xl border border-slate-800 bg-[#121B28] p-4 space-y-3`}
        data-testid="site-blueprint-inspector"
      >
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-800">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-amber-400">
              Site Blueprint Inspector · {selectedHotspot.zone}
            </div>
            <h3 className="mt-0.5 font-display text-base font-semibold text-slate-100 leading-snug">
              {selectedHotspot.label}
            </h3>
          </div>
          {selectedHotspot.kind === 'wap' ? (
            <Wifi className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          ) : selectedHotspot.kind === 'door' ? (
            <DoorOpen className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          ) : selectedHotspot.kind === 'rack' ? (
            <Server className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
          ) : (
            <Monitor className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
          )}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            Assets &amp; Features Present
          </div>
          <div className="flex flex-wrap gap-1.5">
            {selectedHotspot.assetsPresent.map((asset) => (
              <span
                key={asset}
                className="px-2 py-0.5 rounded bg-[#0D1522] border border-slate-700/80 text-xs text-slate-200"
              >
                {asset}
              </span>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[#0D1522] border border-slate-800 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400">
            Task 1 Brief Facts
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{selectedHotspot.briefFact}</p>
        </div>

        <div className="p-3 rounded-lg bg-[#0D1522] border border-slate-800 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Blueprint Observation</span>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">
            {selectedHotspot.blueprintObservation}
          </p>
        </div>

        {mode === 'study' ? (
          <div className="p-3 rounded-lg bg-sky-950/30 border border-sky-700/45 space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Study Mode Risk Prompt</span>
            </div>
            <p className="text-xs text-sky-100 leading-relaxed">{selectedHotspot.studyPrompt}</p>
          </div>
        ) : (
          <div className="p-3 rounded-lg bg-amber-950/20 border border-amber-700/35 text-xs text-amber-200/90 leading-relaxed">
            Timed Mock active — analyse this zone independently using the Brief and Site Blueprint.
          </div>
        )}
      </div>
    </div>
  );
}
