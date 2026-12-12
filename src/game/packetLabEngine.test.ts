import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cloneLabDevices,
  evaluateObjectiveGuidedSteps,
  evaluatePacketLab,
  executeCliCommand,
  getCliModeHelperLabel,
  LabDeviceState,
} from './packetLabEngine';
import { getPacketLabBlueprint } from './packetLabScenarios';

function runCommands(device: LabDeviceState, commands: string[]): LabDeviceState {
  return commands.reduce((acc, cmd) => executeCliCommand(acc, cmd), device);
}

test('Pennine MedTech lab starts vulnerable (RDP exposed, Telnet active) and passes 100% after Cisco IOS hardening', () => {
  const bp = getPacketLabBlueprint('pennine-medtech');
  const devices = cloneLabDevices(bp.devices);

  const initial = evaluatePacketLab(bp, devices);
  assert.equal(initial.objectivesMetCount, 0);
  assert.equal(initial.pointsEarned, 0);
  const rdpBefore = initial.probes.find((p) => p.probeId === 'p-pm-rdp');
  assert.equal(rdpBefore?.passed, false);
  assert.equal(rdpBefore?.actualOutcome, 'PERMITTED');

  // Anti-cheat: blocking ALL traffic without permitting HTTPS/443 must fail continuity
  devices['pm-fw'] = runCommands(devices['pm-fw'], [
    'en',
    'conf t',
    'ip access-list extended WAN-IN',
    'deny ip any any',
    'int gi0/0',
    'ip access-group WAN-IN in',
  ]);
  const overblocked = evaluatePacketLab(bp, devices);
  assert.equal(overblocked.objectives.find((o) => o.id === 'obj-pm-rdp')?.met, false);
  assert.equal(overblocked.probes.find((p) => p.probeId === 'p-pm-https')?.passed, false);

  // Proper proportionate ACL + SSHv2 + switch port-security & shutdown
  const freshDevices = cloneLabDevices(bp.devices);
  freshDevices['pm-fw'] = runCommands(freshDevices['pm-fw'], [
    'en',
    'conf t',
    'ip access-list extended WAN-IN',
    'deny tcp any any eq rdp',
    'permit tcp any any eq https',
    'int gi0/0',
    'ip access-group WAN-IN in',
    'exit',
    'ip ssh version 2',
    'line vty 0 4',
    'transport input ssh',
    'end',
    'wr',
  ]);

  freshDevices['pm-sw'] = runCommands(freshDevices['pm-sw'], [
    'enable',
    'conf t',
    'int fa0/1',
    'switchport port-security',
    'int fa0/24',
    'shutdown',
    'end',
    'copy run start',
  ]);

  const finalEval = evaluatePacketLab(bp, freshDevices);
  assert.equal(finalEval.objectivesMetCount, 3);
  assert.equal(finalEval.probesPassedCount, finalEval.totalProbes);
  assert.equal(finalEval.pointsEarned, 40);
  assert.equal(finalEval.band, 3);
});

test('Meridian Diagnostics Full Exam-Scale lab verifies all 5 objectives & 5 probes across 3 devices', () => {
  const bp = getPacketLabBlueprint('meridian-healthcare');
  const devices = cloneLabDevices(bp.devices);

  const initial = evaluatePacketLab(bp, devices);
  assert.equal(initial.totalObjectives, 5);
  assert.equal(initial.maxPoints, 60);
  assert.equal(initial.objectivesMetCount, 0);

  // 1. Switch: VLAN 20/30 segmentation + Fa0/1 port-security + Fa0/24 shutdown
  devices['mdg-sw'] = runCommands(devices['mdg-sw'], [
    'en',
    'conf t',
    'vlan 20',
    'name Clinical-OT',
    'vlan 30',
    'name Guest-WiFi',
    'int fa0/1',
    'switchport mode access',
    'switchport access vlan 20',
    'switchport port-security',
    'int fa0/2',
    'switchport mode access',
    'switchport access vlan 30',
    'int fa0/24',
    'shutdown',
    'do show vlan brief',
    'end',
    'wr',
  ]);

  // 2. Edge Router: SSHv2 + password encryption + WAN-IN ACL blocking 23 & 445, permitting 443
  devices['mdg-rtr'] = runCommands(devices['mdg-rtr'], [
    'en',
    'conf t',
    'service password-encryption',
    'ip ssh version 2',
    'line vty 0 4',
    'transport input ssh',
    'ip access-list extended WAN-IN',
    'deny tcp any any eq 23',
    'deny tcp any any eq 445',
    'permit tcp any any eq 443',
    'int gi0/0',
    'ip access-group WAN-IN in',
    'end',
    'wr',
  ]);

  // 3. Backup Vault Firewall: Block SMB 445, permit 443, and save config
  devices['mdg-bkp'] = runCommands(devices['mdg-bkp'], [
    'en',
    'conf t',
    'ip access-list extended BKP-IN',
    'deny tcp any any eq smb',
    'permit tcp any any eq https',
    'int gi0/1',
    'ip access-group BKP-IN in',
    'end',
    'wr',
  ]);

  const finalEval = evaluatePacketLab(bp, devices);
  assert.equal(finalEval.objectivesMetCount, 5);
  assert.equal(finalEval.probesPassedCount, 5);
  assert.equal(finalEval.pointsEarned, 60);
  assert.equal(finalEval.band, 3);
  assert.ok(finalEval.commandTranscript.length === 3);
});

test('Severn Logistics & Calder FinServe labs complete cleanly with full marks', () => {
  // Severn Logistics
  const slBp = getPacketLabBlueprint('severn-logistics');
  const slDev = cloneLabDevices(slBp.devices);
  slDev['sl-sw'] = runCommands(slDev['sl-sw'], [
    'en',
    'conf t',
    'vlan 20',
    'name OT-Scanners',
    'vlan 30',
    'name Guest-WiFi',
    'int fa0/1',
    'sw access vlan 20',
    'int fa0/2',
    'sw access vlan 30',
    'exit',
    'ip ssh version 2',
    'line vty 0 4',
    'transport input ssh',
    'end',
    'wr',
  ]);
  slDev['sl-rtr'] = runCommands(slDev['sl-rtr'], [
    'en',
    'conf t',
    'ip access-list extended LAN-BKP-IN',
    'deny tcp any any eq 445',
    'permit tcp any any eq 443',
    'int gi0/1',
    'ip access-group LAN-BKP-IN in',
  ]);
  const slEval = evaluatePacketLab(slBp, slDev);
  assert.equal(slEval.objectivesMetCount, 3);
  assert.equal(slEval.probesPassedCount, 3);
  assert.equal(slEval.pointsEarned, 40);

  // Calder FinServe
  const cfBp = getPacketLabBlueprint('calder-finserve');
  const cfDev = cloneLabDevices(cfBp.devices);
  cfDev['cf-fw'] = runCommands(cfDev['cf-fw'], [
    'en',
    'conf t',
    'ip access-list extended WAN-IN',
    'deny tcp any any eq 23',
    'deny tcp any any eq 3389',
    'permit tcp any any eq 443',
    'int gi0/0',
    'ip access-group WAN-IN in',
    'exit',
    'logging host 10.40.1.30',
    'ntp server 10.40.1.30',
  ]);
  cfDev['cf-sw'] = runCommands(cfDev['cf-sw'], [
    'en',
    'conf t',
    'ip ssh version 2',
    'line vty 0 4',
    'transport input ssh',
    'int fa0/1',
    'switchport port-security',
    'end',
    'wr',
  ]);
  const cfEval = evaluatePacketLab(cfBp, cfDev);
  assert.equal(cfEval.objectivesMetCount, 3);
  assert.equal(cfEval.probesPassedCount, 3);
  assert.equal(cfEval.pointsEarned, 40);
});

test('Cisco IOS show commands and context help output live state without crashing', () => {
  const bp = getPacketLabBlueprint('meridian-healthcare');
  const devices = cloneLabDevices(bp.devices);
  const sw = runCommands(devices['mdg-sw'], [
    '?',
    'en',
    'sh run',
    'sh vlan br',
    'sh ip int br',
    'sh port-security',
    'sh ip ssh',
    'sh access-lists',
    'ping 10.20.1.1',
  ]);
  const allOutput = sw.terminalLines.map((l) => l.text).join('\n');
  assert.match(allOutput, /hostname MDG-LAB-SW1/);
  assert.match(allOutput, /Corp-Flat-LAN/);
  assert.match(allOutput, /Port-Security/);
  assert.match(allOutput, /Success rate is 100 percent/);
});

test('All 4 scenarios guided walkthroughs achieve 100% objectives and probes when followed step-by-step', () => {
  const scenarioIds = [
    'meridian-healthcare',
    'pennine-medtech',
    'severn-logistics',
    'calder-finserve',
  ];

  for (const scenarioId of scenarioIds) {
    const bp = getPacketLabBlueprint(scenarioId);
    const devices = cloneLabDevices(bp.devices);

    for (const obj of bp.objectives) {
      assert.ok(
        obj.guidedSteps && obj.guidedSteps.length > 0,
        `Objective ${obj.id} in ${scenarioId} must define guidedSteps`
      );

      // Simulate a beginner strictly following the live guided walkthrough (including modeFixHint)
      for (let guard = 0; guard < 25; guard++) {
        const res = obj.check(devices);
        if (res.met) break;
        const progress = evaluateObjectiveGuidedSteps(obj, devices[obj.deviceId], res.met);
        const cmdToRun = progress.modeFixHint?.command ?? progress.nextStep?.command;
        assert.ok(cmdToRun, `Expected a next guided command for ${obj.id} in ${scenarioId}`);
        devices[obj.deviceId] = executeCliCommand(devices[obj.deviceId], cmdToRun);
      }

      const finalObjCheck = obj.check(devices);
      assert.equal(
        finalObjCheck.met,
        true,
        `Guided steps failed to complete ${obj.id} in ${scenarioId}: ${finalObjCheck.detail}`
      );
    }

    const evalResult = evaluatePacketLab(bp, devices);
    assert.equal(evalResult.objectivesMetCount, evalResult.totalObjectives, scenarioId);
    assert.equal(evalResult.probesPassedCount, evalResult.totalProbes, scenarioId);
    assert.equal(evalResult.pointsEarned, evalResult.maxPoints, scenarioId);
    assert.equal(evalResult.band, 3, scenarioId);
  }
});

test('Guided progress tracks modeFixHint when moving from interface sub-mode to global-config objective', () => {
  const bp = getPacketLabBlueprint('pennine-medtech');
  const devices = cloneLabDevices(bp.devices);

  // Complete objective 1 (ends in interface Gi0/0 mode on PM-EDGE-FW)
  devices['pm-fw'] = runCommands(devices['pm-fw'], [
    'enable',
    'conf t',
    'ip access-list extended WAN-IN',
    'deny tcp any any eq 3389',
    'permit tcp any any eq 443',
    'int gi0/0',
    'ip access-group WAN-IN in',
  ]);
  assert.equal(devices['pm-fw'].mode, 'interface');

  // Objective 2 on PM-EDGE-FW starts with global-config `ip ssh version 2`
  const obj2 = bp.objectives.find((o) => o.id === 'obj-pm-ssh')!;
  const progress = evaluateObjectiveGuidedSteps(obj2, devices['pm-fw'], false);
  assert.equal(progress.nextStep?.command, 'ip ssh version 2');
  assert.equal(progress.modeFixHint?.command, 'exit');
  assert.match(getCliModeHelperLabel(devices['pm-fw']), /Interface Gi0\/0/);
});

test('Smart mode-aware CLI coaching guides beginners when typing commands in the wrong IOS mode', () => {
  const bp = getPacketLabBlueprint('pennine-medtech');
  const devices = cloneLabDevices(bp.devices);

  // Typing config command in User EXEC (>)
  let fw = executeCliCommand(devices['pm-fw'], 'ip ssh version 2');
  assert.match(fw.terminalLines[fw.terminalLines.length - 1].text, /Coach Tip:.*enable.*conf t/);

  // Typing config command in Privileged EXEC (#)
  fw = executeCliCommand(fw, 'enable');
  fw = executeCliCommand(fw, 'ip ssh version 2');
  assert.match(fw.terminalLines[fw.terminalLines.length - 1].text, /Coach Tip:.*conf t/);

  // Typing ACL rule in Global Config (config)#
  fw = executeCliCommand(fw, 'conf t');
  fw = executeCliCommand(fw, 'deny tcp any any eq 3389');
  assert.match(fw.terminalLines[fw.terminalLines.length - 1].text, /Coach Tip:.*ip access-list extended/);

  // Typing wr inside Global Config
  fw = executeCliCommand(fw, 'wr');
  assert.match(fw.terminalLines[fw.terminalLines.length - 1].text, /Coach Tip:.*end.*wr.*do wr/);
});

test('Cisco IOS standard prefix abbreviations (config t, ena, sho, inte, swi, line cons 0) work with explicit confirmation feedback', () => {
  const bp = getPacketLabBlueprint('meridian-healthcare');
  const devices = cloneLabDevices(bp.devices);
  let sw = devices['mdg-sw'];

  // `ena` enters privileged EXEC with explicit confirmation line
  sw = executeCliCommand(sw, 'ena');
  assert.equal(sw.mode, 'privileged');
  assert.equal(sw.terminalLines[sw.terminalLines.length - 1].kind, 'success');
  assert.match(sw.terminalLines[sw.terminalLines.length - 1].text, /Privileged EXEC/);

  // `config t` (valid Cisco IOS abbreviation) enters Global Config with explicit confirmation
  sw = executeCliCommand(sw, 'config t');
  assert.equal(sw.mode, 'global-config');
  assert.equal(sw.terminalLines[sw.terminalLines.length - 1].kind, 'success');
  assert.match(sw.terminalLines[sw.terminalLines.length - 1].text, /Global Config mode/);

  // Repeating `config t` while already in Global Config gives clear informational feedback
  sw = executeCliCommand(sw, 'config t');
  assert.equal(sw.mode, 'global-config');
  assert.equal(sw.terminalLines[sw.terminalLines.length - 1].kind, 'info');
  assert.match(sw.terminalLines[sw.terminalLines.length - 1].text, /Already in Global Config/);

  // `vlan 20`, `inte fa0/1`, `swi mode acc`, `swi acc vl 20`, `line cons 0`, `pass`, `no shu`, `end`, `wri`
  sw = executeCliCommand(sw, 'vlan 20');
  assert.equal(sw.mode, 'vlan');
  assert.match(sw.terminalLines[sw.terminalLines.length - 1].text, /Created VLAN 20/);

  sw = executeCliCommand(sw, 'inte fa0/1');
  assert.equal(sw.mode, 'interface');
  assert.match(sw.terminalLines[sw.terminalLines.length - 1].text, /Entered Interface Config/);
  const ifaceKey = sw.selectedInterface!;

  sw = executeCliCommand(sw, 'swi mode acc');
  assert.equal(sw.interfaces[ifaceKey].switchportMode, 'access');

  sw = executeCliCommand(sw, 'swi acc vl 20');
  assert.equal(sw.interfaces[ifaceKey].accessVlan, 20);

  sw = executeCliCommand(sw, 'no shu');
  assert.equal(sw.interfaces[ifaceKey].shutdown, false);

  sw = executeCliCommand(sw, 'line cons 0');
  assert.equal(sw.mode, 'line-console');
  assert.match(sw.terminalLines[sw.terminalLines.length - 1].text, /Entered Console Line 0/);

  sw = executeCliCommand(sw, 'pass RackLock26');
  assert.equal(sw.consolePasswordSet, true);

  sw = executeCliCommand(sw, 'end');
  assert.equal(sw.mode, 'privileged');
  assert.match(sw.terminalLines[sw.terminalLines.length - 1].text, /Configured from console/);

  sw = executeCliCommand(sw, 'wri');
  assert.equal(sw.configSaved, true);
});

test('Incomplete commands and show-in-config-mode give clear actionable feedback instead of vague errors', () => {
  const bp = getPacketLabBlueprint('pennine-medtech');
  let fw = cloneLabDevices(bp.devices)['pm-fw'];

  fw = executeCliCommand(fw, 'enable');
  fw = executeCliCommand(fw, 'config term');
  assert.equal(fw.mode, 'global-config');

  // Incomplete `vlan`
  fw = executeCliCommand(fw, 'vlan');
  assert.match(fw.terminalLines[fw.terminalLines.length - 1].text, /Incomplete command.*VLAN ID/);

  // Incomplete `enable secret`
  fw = executeCliCommand(fw, 'enable secret');
  assert.match(fw.terminalLines[fw.terminalLines.length - 1].text, /Incomplete command.*enable secret/);

  // Running `show run` inside config mode guides student to `do show run`
  fw = executeCliCommand(fw, 'show run');
  assert.match(fw.terminalLines[fw.terminalLines.length - 1].text, /do show run/);

  // Incomplete `ip access-group` in interface mode
  fw = executeCliCommand(fw, 'int gi0/0');
  fw = executeCliCommand(fw, 'ip access-group WAN-IN');
  assert.match(fw.terminalLines[fw.terminalLines.length - 1].text, /Incomplete command.*ip access-group/);
});


