import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  GraduationCap,
  Lock,
  Shield,
  Terminal,
  X,
} from 'lucide-react';
import { GameMode } from '../game/types';
import { soundFx } from '../game/sound';

interface CiscoIosPrimerModalProps {
  open: boolean;
  mode: GameMode;
  onClose: () => void;
  onStartGuidedWalkthrough?: () => void;
}

export function CiscoIosPrimerModal({
  open,
  mode,
  onClose,
  onStartGuidedWalkthrough,
}: CiscoIosPrimerModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cisco-ios-primer-title"
      data-testid="cisco-ios-primer-modal"
    >
      <div className="w-full max-w-4xl max-h-[88vh] bg-[#121B28] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#152030] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-500/40 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <h2
                id="cisco-ios-primer-title"
                className="font-display text-lg font-bold text-slate-100 leading-tight"
              >
                Cisco IOS Quick Primer · Packet Tracer CLI Basics
              </h2>
              <p className="text-xs text-slate-400">
                Never used Packet Tracer CLI before? Learn the 3 prompt modes and core hardening commands in 60 seconds.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            aria-label="Close Cisco IOS Primer"
            className="w-9 h-9 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-slate-300 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Section 1: The 3 Prompt Levels (Always visible, even in Timed Mock) */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Terminal className="w-4 h-4 text-amber-400" />
              <span>1. How Cisco Prompts Work (Think of Them Like Folders)</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-[#0E1623] border border-slate-800 space-y-1.5">
                <div className="font-mono text-xs font-bold text-amber-300">
                  1. Device&gt;
                </div>
                <div className="text-xs font-semibold text-slate-100">User EXEC (Read-Only)</div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Starting screen. You can inspect basic status, but you cannot change any security settings yet.
                </p>
                <div className="pt-1 font-mono text-[11px] text-sky-300">
                  Next: type <strong>enable</strong>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0E1623] border border-slate-800 space-y-1.5">
                <div className="font-mono text-xs font-bold text-sky-300">
                  2. Device#
                </div>
                <div className="text-xs font-semibold text-slate-100">Privileged EXEC (Admin View)</div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Run <code className="font-mono text-slate-100">show running-config</code> to inspect settings or{' '}
                  <code className="font-mono text-emerald-300">wr</code> to save your finished work.
                </p>
                <div className="pt-1 font-mono text-[11px] text-sky-300">
                  Next: type <strong>conf t</strong>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0E1623] border border-slate-800 space-y-1.5">
                <div className="font-mono text-xs font-bold text-emerald-300">
                  3. Device(config)#
                </div>
                <div className="text-xs font-semibold text-slate-100">Global Config (Edit Mode)</div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Create VLANs, firewall ACLs, SSH settings, or enter a port like{' '}
                  <code className="font-mono text-slate-100">int gi0/0</code>.
                </p>
                <div className="pt-1 font-mono text-[11px] text-slate-300">
                  Leave: <strong>exit</strong> (up 1 level) · <strong>end</strong> (back to #)
                </div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800 text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
              <span className="text-slate-400">Useful shortcuts:</span>
              <span><strong className="text-amber-300">?</strong> = show commands for your current prompt</span>
              <span><strong className="text-amber-300">Tab</strong> = auto-complete</span>
              <span><strong className="text-amber-300">↑ / ↓</strong> = repeat previous command</span>
            </div>
          </div>

          {/* Section 2: Core T-Level Exam Patterns (Study Mode open, Timed Mock locked) */}
          {mode === 'study' ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <BookOpen className="w-4 h-4 text-sky-400" />
                <span>2. The 4 Essential Hardening Patterns (Copyable Examples)</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* Pattern A: Extended ACL */}
                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span>A. Firewall ACL (Block Attack Port + Allow HTTPS)</span>
                  </div>
                  <pre className="p-2.5 rounded-lg bg-[#070B12] border border-slate-800 font-mono text-[11px] text-slate-200 leading-relaxed overflow-x-auto">{`enable
conf t
ip access-list extended WAN-IN
deny tcp any any eq 3389
permit tcp any any eq 443
int gi0/0
ip access-group WAN-IN in`}</pre>
                  <div className="flex items-start gap-1.5 text-[11px] text-amber-200/90 leading-snug">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>Exam Trap:</strong> Every Cisco ACL ends with a hidden{' '}
                      <code className="font-mono">deny ip any any</code>. Always add{' '}
                      <code className="font-mono text-emerald-300">permit tcp any any eq 443</code> so you don&apos;t break legitimate HTTPS/VPN!
                    </span>
                  </div>
                </div>

                {/* Pattern B: SSHv2 */}
                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span>B. Replace Cleartext Telnet with SSHv2</span>
                  </div>
                  <pre className="p-2.5 rounded-lg bg-[#070B12] border border-slate-800 font-mono text-[11px] text-slate-200 leading-relaxed overflow-x-auto">{`enable
conf t
ip ssh version 2
service password-encryption
line vty 0 4
transport input ssh`}</pre>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    <code className="font-mono text-slate-100">line vty 0 4</code> selects the 5 remote admin sessions;{' '}
                    <code className="font-mono text-emerald-300">transport input ssh</code> turns off insecure Telnet.
                  </p>
                </div>

                {/* Pattern C: VLANs */}
                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span>C. Segment Devices into Separate VLANs</span>
                  </div>
                  <pre className="p-2.5 rounded-lg bg-[#070B12] border border-slate-800 font-mono text-[11px] text-slate-200 leading-relaxed overflow-x-auto">{`enable
conf t
vlan 20
name Clinical-OT
int fa0/1
switchport mode access
switchport access vlan 20`}</pre>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    First create and name the VLAN, then enter the switchport (<code className="font-mono text-slate-100">int fa0/1</code>) and assign it.
                  </p>
                </div>

                {/* Pattern D: Port-Security & Save */}
                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span>D. Lock Switchports, Shut Unused Ports &amp; Save</span>
                  </div>
                  <pre className="p-2.5 rounded-lg bg-[#070B12] border border-slate-800 font-mono text-[11px] text-slate-200 leading-relaxed overflow-x-auto">{`int fa0/1
switchport port-security
int fa0/24
shutdown
end
wr`}</pre>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Always leave config mode with <code className="font-mono text-slate-100">end</code> before saving with{' '}
                    <code className="font-mono text-emerald-300">wr</code> (or run <code className="font-mono text-emerald-300">do wr</code> from anywhere).
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#0E1623] border border-amber-700/40 flex items-start gap-3 text-xs text-slate-300 leading-relaxed">
              <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-amber-300 block mb-0.5">
                  Command Recipes Locked in Timed Mock Mode
                </strong>
                To match controlled T-Level exam conditions, copyable command templates and
                step-by-step walkthroughs are only unlocked in <strong>Study Mode</strong>. In Timed
                Mock, type <code className="font-mono text-slate-100">?</code> at any prompt inside
                the terminal for realistic Cisco IOS context help.
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-[#101824] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            className="px-4 py-2 rounded-lg border border-slate-700 bg-[#152030] hover:border-slate-500 text-slate-200 hover:text-white text-xs font-medium transition-colors cursor-pointer"
          >
            Back to Lab
          </button>

          {mode === 'study' && onStartGuidedWalkthrough && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onStartGuidedWalkthrough();
              }}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Open Step-by-Step Walkthrough</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
