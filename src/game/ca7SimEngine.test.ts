import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateBackupAndPower,
  evaluateOsiEncapsulation,
  evaluatePacketJourney,
  evaluateVirtualLab,
  runPacketProbe,
} from './ca7SimEngine';

test('Packet Journey Simulator accurately reproduces APIPA, Gateway failure, DNS failure, and healthy DORA', () => {
  const dhcpOff = evaluatePacketJourney({
    dhcpEnabled: false,
    gatewayEnabled: true,
    dnsEnabled: true,
    firewallHttpsAllowed: true,
  });
  assert.equal(dhcpOff.isApipa, true);
  assert.ok(dhcpOff.assignedIp.startsWith('169.254.'));
  assert.equal(dhcpOff.failingStage, 'dhcp');

  const gwOff = evaluatePacketJourney({
    dhcpEnabled: true,
    gatewayEnabled: false,
    dnsEnabled: true,
    firewallHttpsAllowed: true,
  });
  assert.equal(gwOff.localPrinterReachable, true);
  assert.equal(gwOff.wanIpReachable, false);
  assert.equal(gwOff.failingStage, 'gateway');

  const dnsOff = evaluatePacketJourney({
    dhcpEnabled: true,
    gatewayEnabled: true,
    dnsEnabled: false,
    firewallHttpsAllowed: true,
  });
  assert.equal(dnsOff.wanIpReachable, true);
  assert.equal(dnsOff.httpsReachable, false);
  assert.equal(dnsOff.failingStage, 'dns');

  const pingWan = runPacketProbe('ping 8.8.8.8', {
    dhcpEnabled: true,
    gatewayEnabled: true,
    dnsEnabled: false,
    firewallHttpsAllowed: true,
  });
  const nslookup = runPacketProbe('nslookup portal.college.ac.uk', {
    dhcpEnabled: true,
    gatewayEnabled: true,
    dnsEnabled: false,
    firewallHttpsAllowed: true,
  });
  assert.equal(pingWan.ok, true);
  assert.equal(nslookup.ok, false);
});

test('OSI Encapsulation models L2 CRC drop (never repairs) and contrasts TCP retransmission vs UDP loss', () => {
  const tcpCorrupt = evaluateOsiEncapsulation({
    protocol: 'TCP',
    bitFlipInjected: true,
    activeStep: 4,
  });
  assert.equal(tcpCorrupt.frameDroppedBySwitch, true);
  assert.equal(tcpCorrupt.retransmissionTriggered, true);
  assert.equal(tcpCorrupt.finalDeliveryStatus, 'retransmitted_then_delivered');

  const udpCorrupt = evaluateOsiEncapsulation({
    protocol: 'UDP',
    bitFlipInjected: true,
    activeStep: 4,
  });
  assert.equal(udpCorrupt.frameDroppedBySwitch, true);
  assert.equal(udpCorrupt.retransmissionTriggered, false);
  assert.equal(udpCorrupt.finalDeliveryStatus, 'lost_in_transit');
});

test('Backup & Power Simulator exposes broken Incremental chain vs 2-set Differential and surge strip blackout loss', () => {
  const brokenInc = evaluateBackupAndPower({
    strategy: 'incremental',
    wednesdayCorrupted: true,
    onlyLocalPartitionOrSync: false,
    powerStack: 'surge_strip',
    outageMinutes: 240,
    drSite: 'cold',
    targetRtoMinutes: 30,
    targetRpoMinutes: 15,
  });
  assert.equal(brokenInc.restorableUpTo, 'Tuesday');
  assert.equal(brokenInc.setsNeeded, 3);
  assert.equal(brokenInc.serversStayedOnline, false);
  assert.equal(brokenInc.drSlaMet, false);

  const solidDiff = evaluateBackupAndPower({
    strategy: 'differential',
    wednesdayCorrupted: true,
    onlyLocalPartitionOrSync: false,
    powerStack: 'ups_plus_generator',
    outageMinutes: 240,
    drSite: 'hot',
    targetRtoMinutes: 30,
    targetRpoMinutes: 15,
  });
  assert.equal(solidDiff.restorableUpTo, 'Thursday');
  assert.equal(solidDiff.setsNeeded, 2);
  assert.equal(solidDiff.serversStayedOnline, true);
  assert.equal(solidDiff.drSlaMet, true);
});

test('Virtualisation Simulator enforces vSwitch isolation, shared SAN live migration, and snapshot loss trap', () => {
  const hostOnly = evaluateVirtualLab({
    vSwitchMode: 'host_only',
    sharedSanCluster: false,
    hostAMaintenance: true,
    noisyNeighbourPct: 20,
    localSnapshotsOnly: true,
    datastoreRansomwareOrLoss: true,
  });
  assert.equal(hostOnly.canReachPhysicalLanPeers, false);
  assert.equal(hostOnly.canReachInternet, false);
  assert.equal(hostOnly.vmUptimeOutcome, 'all_vms_offline_spof');
  assert.equal(hostOnly.dataSurvivesIncident, false);

  const clustered = evaluateVirtualLab({
    vSwitchMode: 'bridged',
    sharedSanCluster: true,
    hostAMaintenance: true,
    noisyNeighbourPct: 85,
    localSnapshotsOnly: false,
    datastoreRansomwareOrLoss: true,
  });
  assert.equal(clustered.canReachPhysicalLanPeers, true);
  assert.equal(clustered.vmUptimeOutcome, 'live_migrated_zero_downtime');
  assert.ok(clustered.effectiveVmLatencyMs > 50);
  assert.equal(clustered.dataSurvivesIncident, true);
});
