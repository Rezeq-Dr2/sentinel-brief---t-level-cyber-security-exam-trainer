import { useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Plus } from 'lucide-react';
import { ESP_TASK3_NETWORK_ZONES, EspTask3ZoneSpec } from '../game/espMoseyData';

interface EspWarwickNetworkPlanProps {
  studyMode: boolean;
  coveredZoneIds: string[];
  onAddZoneRow?: (zone: EspTask3ZoneSpec) => void;
}

/**
 * Interactive SVG Network Plan for the original Core ESP Practice Mock (Series A · Task 3):
 * Bath Branch — Core Switch, Visitor Information Hub (Bookings PC 1, Bookings PC 2, WAP),
 * Server Room (File Server, Back-up Server), Abbey Terrace Café Covered Outdoor Courtyard
 * (5 QR Ordering Tables, Self-Service Visitor Info Terminal, Bookings Tablets 1 & 2,
 * Abbey Café POS Till), Kitchen & Prep area, and External Perimeter.
 */
export function EspWarwickNetworkPlan({
  studyMode,
  coveredZoneIds,
  onAddZoneRow,
}: EspWarwickNetworkPlanProps) {
  const [selectedZoneId, setSelectedZoneId] = useState<string>('qr-codes');
  const [zoom, setZoom] = useState<number>(1);

  const selectedZone =
    ESP_TASK3_NETWORK_ZONES.find((z) => z.id === selectedZoneId) ??
    ESP_TASK3_NETWORK_ZONES[0];

  const isCovered = (id: string) => coveredZoneIds.includes(id);

  const zoneFill = (id: string, defaultFill: string) => {
    if (selectedZoneId === id) return 'rgba(56, 189, 248, 0.20)';
    if (isCovered(id)) return 'rgba(16, 185, 129, 0.12)';
    return defaultFill;
  };

  const zoneStroke = (id: string, defaultStroke: string) => {
    if (selectedZoneId === id) return '#38bdf8';
    if (isCovered(id)) return '#34d399';
    return defaultStroke;
  };

  return (
    <div
      data-testid="esp-warwick-network-plan"
      className="rounded-xl border border-slate-800 bg-[#0D1522] overflow-hidden flex flex-col"
    >
      {/* Diagram Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-800 bg-[#101A2B] flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-mono uppercase tracking-wider text-sky-300">
            Practice Network Plan · Bath Branch (ESP-M3)
          </div>
          <div className="text-[11px] text-slate-400">
            Click any zone to inspect assets &amp; threat context · Solid lines = wired, dashed = wireless
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.9, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out network plan"
            className="p-1.5 rounded-md border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono text-slate-300 w-10 text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in network plan"
            className="p-1.5 rounded-md border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Reset zoom"
            className="p-1.5 rounded-md border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Zoomable SVG Floor Plan */}
      <div className="overflow-auto bg-[#0A101A] p-3 max-h-[540px]">
        <div
          style={{
            width: `${Math.round(760 * zoom)}px`,
            minWidth: '100%',
            transition: 'width 150ms ease',
          }}
        >
          <svg
            viewBox="0 0 760 410"
            className="w-full h-auto select-none"
            role="img"
            aria-label="Bath Visitor Information Hub and Abbey Terrace Café Network Plan"
          >
            {/* External Perimeter Boundary */}
            <rect
              x="8"
              y="8"
              width="744"
              height="394"
              rx="10"
              fill="none"
              stroke={zoneStroke('external-perimeter', '#475569')}
              strokeWidth="1.5"
              strokeDasharray="6 4"
              className="cursor-pointer"
              onClick={() => setSelectedZoneId('external-perimeter')}
            />
            <text
              x="22"
              y="26"
              fill={selectedZoneId === 'external-perimeter' ? '#38bdf8' : '#94a3b8'}
              fontSize="10.5"
              fontFamily="monospace"
              className="cursor-pointer"
              onClick={() => setSelectedZoneId('external-perimeter')}
            >
              OUTSIDE BUILDING PERIMETER (Click to inspect external threats: Wi-Fi bleed, rogue AP, tailgating)
            </text>

            {/* Left Spine: Branch WAN + Core Switch */}
            <g
              className="cursor-pointer"
              onClick={() => setSelectedZoneId('external-perimeter')}
            >
              <line x1="20" y1="215" x2="72" y2="215" stroke="#64748b" strokeWidth="2.5" />
              <text x="20" y="205" fill="#94a3b8" fontSize="10" fontFamily="sans-serif">
                Branch
              </text>
              <text x="20" y="232" fill="#94a3b8" fontSize="10" fontFamily="sans-serif">
                uplink
              </text>
              <rect
                x="72"
                y="196"
                width="68"
                height="38"
                rx="6"
                fill="#162336"
                stroke="#38bdf8"
                strokeWidth="1.5"
              />
              <text x="106" y="219" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="600">
                Core SW
              </text>
            </g>

            {/* Wired connections from Core Switch to Visitor Hub & Server Room */}
            <polyline points="106,196 106,85 162,85" fill="none" stroke="#64748b" strokeWidth="1.8" />
            <polyline points="106,196 106,142 162,142" fill="none" stroke="#64748b" strokeWidth="1.8" />
            <polyline points="106,196 106,190 282,190 282,126" fill="none" stroke="#64748b" strokeWidth="1.8" />
            <polyline points="106,234 106,305 190,305" fill="none" stroke="#64748b" strokeWidth="1.8" />
            <polyline points="106,234 106,355 292,355 292,332" fill="none" stroke="#64748b" strokeWidth="1.8" />

            {/* ROOM 1: VISITOR INFORMATION HUB (Top Left) */}
            <rect
              x="148"
              y="44"
              width="252"
              height="180"
              rx="8"
              fill={zoneFill('sales-pcs', 'rgba(15, 23, 42, 0.72)')}
              stroke={zoneStroke('sales-pcs', '#334155')}
              strokeWidth="1.5"
              className="cursor-pointer"
              onClick={() => setSelectedZoneId('sales-pcs')}
            />
            <text x="162" y="64" fill="#e2e8f0" fontSize="12" fontWeight="700">
              Visitor Information Hub
            </text>

            {/* Bookings PC 1 & Bookings PC 2 */}
            <g className="cursor-pointer" onClick={() => setSelectedZoneId('sales-pcs')}>
              <rect x="162" y="76" width="84" height="44" rx="5" fill="#132133" stroke="#60a5fa" strokeWidth="1.2" />
              <text x="204" y="102" textAnchor="middle" fill="#f1f5f9" fontSize="10.5" fontWeight="600">
                Bookings PC 1
              </text>
              <rect x="162" y="132" width="84" height="44" rx="5" fill="#132133" stroke="#60a5fa" strokeWidth="1.2" />
              <text x="204" y="158" textAnchor="middle" fill="#f1f5f9" fontSize="10.5" fontWeight="600">
                Bookings PC 2
              </text>
            </g>

            {/* Wireless Access Point (Inside Hub) */}
            <g className="cursor-pointer" onClick={() => setSelectedZoneId('tablets-wap')}>
              <rect
                x="266"
                y="74"
                width="118"
                height="54"
                rx="6"
                fill={zoneFill('tablets-wap', '#172334')}
                stroke={zoneStroke('tablets-wap', '#fbbf24')}
                strokeWidth="1.5"
              />
              <text x="325" y="97" textAnchor="middle" fill="#fde68a" fontSize="11" fontWeight="700">
                Branch Wireless
              </text>
              <text x="325" y="113" textAnchor="middle" fill="#fde68a" fontSize="11" fontWeight="700">
                Access Point
              </text>
            </g>

            {/* ROOM 2: SERVER ROOM (Bottom Left) */}
            <rect
              x="148"
              y="238"
              width="252"
              height="148"
              rx="8"
              fill={zoneFill('servers', 'rgba(15, 23, 42, 0.72)')}
              stroke={zoneStroke('servers', '#334155')}
              strokeWidth="1.5"
              className="cursor-pointer"
              onClick={() => setSelectedZoneId('servers')}
            />
            <text x="162" y="258" fill="#e2e8f0" fontSize="12" fontWeight="700">
              Server Room (File &amp; Back-up)
            </text>
            <g className="cursor-pointer" onClick={() => setSelectedZoneId('servers')}>
              <rect x="168" y="274" width="96" height="58" rx="5" fill="#171E2E" stroke="#a78bfa" strokeWidth="1.3" />
              <text x="216" y="301" textAnchor="middle" fill="#ede9fe" fontSize="11" fontWeight="600">
                File Server
              </text>
              <text x="216" y="317" textAnchor="middle" fill="#94a3b8" fontSize="9.5">
                Visitor PII
              </text>

              <rect x="282" y="274" width="102" height="58" rx="5" fill="#171E2E" stroke="#a78bfa" strokeWidth="1.3" />
              <text x="333" y="301" textAnchor="middle" fill="#ede9fe" fontSize="11" fontWeight="600">
                Back-up Server
              </text>
              <text x="333" y="317" textAnchor="middle" fill="#94a3b8" fontSize="9.5">
                Co-located!
              </text>
            </g>

            {/* ROOM 3: ABBEY TERRACE CAFÉ OUTDOOR COURTYARD (Right Top) */}
            <rect
              x="414"
              y="44"
              width="324"
              height="236"
              rx="8"
              fill={zoneFill('qr-codes', 'rgba(15, 23, 42, 0.60)')}
              stroke={zoneStroke('qr-codes', '#334155')}
              strokeWidth="1.5"
              className="cursor-pointer"
              onClick={() => setSelectedZoneId('qr-codes')}
            />
            <text x="428" y="64" fill="#e2e8f0" fontSize="12" fontWeight="700">
              Abbey Terrace Café — Covered Outdoor Courtyard
            </text>

            {/* Dashed Wireless Links from WAP */}
            <line x1="384" y1="92" x2="612" y2="96" stroke="#fbbf24" strokeWidth="1.4" strokeDasharray="4 4" />
            <line x1="384" y1="104" x2="444" y2="174" stroke="#fbbf24" strokeWidth="1.4" strokeDasharray="4 4" />
            <line x1="384" y1="112" x2="444" y2="232" stroke="#fbbf24" strokeWidth="1.4" strokeDasharray="4 4" />
            <line x1="384" y1="118" x2="548" y2="302" stroke="#fbbf24" strokeWidth="1.4" strokeDasharray="4 4" />

            {/* 5 QR Ordering Tables */}
            <g className="cursor-pointer" onClick={() => setSelectedZoneId('qr-codes')}>
              {[
                { x: 432, y: 80, label: 'QR T1' },
                { x: 500, y: 80, label: 'QR T2' },
                { x: 554, y: 146, label: 'QR T3' },
                { x: 642, y: 146, label: 'QR T4' },
                { x: 598, y: 214, label: 'QR T5' },
              ].map((t) => (
                <g key={t.label}>
                  <rect
                    x={t.x}
                    y={t.y}
                    width="54"
                    height="36"
                    rx="4"
                    fill="#14232C"
                    stroke={zoneStroke('qr-codes', '#2dd4bf')}
                    strokeWidth="1.2"
                  />
                  <text
                    x={t.x + 27}
                    y={t.y + 22}
                    textAnchor="middle"
                    fill="#99f6e4"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="600"
                  >
                    {t.label}
                  </text>
                </g>
              ))}
            </g>

            {/* Self-Service Visitor Info Terminal */}
            <g className="cursor-pointer" onClick={() => setSelectedZoneId('info-point')}>
              <rect
                x="612"
                y="76"
                width="112"
                height="48"
                rx="6"
                fill={zoneFill('info-point', '#1E1B2E')}
                stroke={zoneStroke('info-point', '#f472b6')}
                strokeWidth="1.5"
              />
              <text x="668" y="97" textAnchor="middle" fill="#fbcfe8" fontSize="10.5" fontWeight="700">
                Visitor Info
              </text>
              <text x="668" y="112" textAnchor="middle" fill="#fbcfe8" fontSize="10.5" fontWeight="700">
                Terminal (Kiosk)
              </text>
            </g>

            {/* Bookings Tablets 1 & 2 */}
            <g className="cursor-pointer" onClick={() => setSelectedZoneId('tablets-wap')}>
              <rect
                x="432"
                y="156"
                width="104"
                height="40"
                rx="5"
                fill={zoneFill('tablets-wap', '#172334')}
                stroke={zoneStroke('tablets-wap', '#fbbf24')}
                strokeWidth="1.2"
              />
              <text x="484" y="180" textAnchor="middle" fill="#fef3c7" fontSize="10" fontWeight="600">
                Bookings Tablet 1
              </text>
              <rect
                x="432"
                y="214"
                width="104"
                height="40"
                rx="5"
                fill={zoneFill('tablets-wap', '#172334')}
                stroke={zoneStroke('tablets-wap', '#fbbf24')}
                strokeWidth="1.2"
              />
              <text x="484" y="238" textAnchor="middle" fill="#fef3c7" fontSize="10" fontWeight="600">
                Bookings Tablet 2
              </text>
            </g>

            {/* ROOM 4: ABBEY CAFÉ TILL & KITCHEN AREA (Right Bottom) */}
            <rect
              x="414"
              y="292"
              width="324"
              height="94"
              rx="8"
              fill={zoneFill('cafe-till', 'rgba(15, 23, 42, 0.72)')}
              stroke={zoneStroke('cafe-till', '#334155')}
              strokeWidth="1.5"
              className="cursor-pointer"
              onClick={() => setSelectedZoneId('cafe-till')}
            />
            <g className="cursor-pointer" onClick={() => setSelectedZoneId('cafe-till')}>
              <rect
                x="432"
                y="310"
                width="140"
                height="58"
                rx="6"
                fill="#1D1D2B"
                stroke={zoneStroke('cafe-till', '#fb923c')}
                strokeWidth="1.5"
              />
              <text x="502" y="336" textAnchor="middle" fill="#fed7aa" fontSize="11.5" fontWeight="700">
                Abbey Café Till
              </text>
              <text x="502" y="352" textAnchor="middle" fill="#94a3b8" fontSize="9.5">
                Payments &amp; Orders (POS)
              </text>
              <text x="655" y="338" textAnchor="middle" fill="#94a3b8" fontSize="11.5" fontWeight="600">
                Abbey Café
              </text>
              <text x="655" y="354" textAnchor="middle" fill="#64748b" fontSize="10.5">
                Kitchen &amp; prep
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* Selected Zone Inspector Footer */}
      <div className="p-4 border-t border-slate-800 bg-[#101927] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-sky-300">
              {selectedZone.perimeter === 'external' ? 'Outside Building Threat Zone' : 'Internal Network Zone'}
            </span>
            <h4 className="font-display text-sm font-semibold text-slate-100">
              {selectedZone.name}
            </h4>
          </div>
          {onAddZoneRow && (
            <button
              type="button"
              onClick={() => onAddZoneRow(selectedZone)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/40 hover:bg-sky-500 hover:text-slate-950 text-sky-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Area to Security Plan</span>
            </button>
          )}
        </div>
        <div className="text-xs text-slate-400">
          Assets: <span className="text-slate-200">{selectedZone.devices.join(' · ')}</span>
        </div>
        {studyMode ? (
          <div className="text-xs text-slate-300 leading-relaxed space-y-1">
            <p>{selectedZone.riskContext}</p>
            <p className="text-emerald-300/90">
              Study cue: {selectedZone.keyControlsToConsider.join(' · ')}
            </p>
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            Timed Mock active: identify the specific threats for this zone and detail third-party
            controls in your Security Plan table.
          </p>
        )}
      </div>
    </div>
  );
}
