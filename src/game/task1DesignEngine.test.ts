import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateObjectiveGuidedSteps,
  executeCliCommand,
} from './packetLabEngine';
import {
  buildTask1DesignFinalReport,
  createInitialSiteDevices,
  createInitialSiteWaps,
  CSDC_PACKET_BLUEPRINT,
  evaluateActivityC,
  evaluateRequirementRowChecklist,
  evaluateRiskRowChecklist,
  evaluateTask1Design,
  INTERNAL_STAFF_SSID,
  isWapHardened,
  RiskAssessmentRow,
  SecurityRequirementRow,
} from './task1DesignEngine';
import {
  buildPrintableRequirementsHtml,
  buildPrintableRiskAssessmentHtml,
  buildTask1PlainTextDossier,
  buildTask1SubmissionFileNames,
} from './task1DesignExport';

test('CSDC-CORE-SW CLI supports line console 0, enable secret, and running-config visibility', () => {
  let sw = createInitialSiteDevices()['csdc-sw'];
  sw = executeCliCommand(sw, 'enable');
  sw = executeCliCommand(sw, 'conf t');
  sw = executeCliCommand(sw, 'enable secret CsdcAdmin26');
  sw = executeCliCommand(sw, 'line console 0');
  assert.equal(sw.mode, 'line-console');
  sw = executeCliCommand(sw, 'password RackLock26');
  sw = executeCliCommand(sw, 'login');
  assert.equal(sw.consolePasswordSet, true);
  assert.equal(sw.consoleLoginEnabled, true);

  sw = executeCliCommand(sw, 'end');
  sw = executeCliCommand(sw, 'wr');
  sw = executeCliCommand(sw, 'show running-config');
  const lastOut = sw.terminalLines[sw.terminalLines.length - 1]?.text ?? '';
  assert.match(lastOut, /line console 0/);
  assert.match(lastOut, /login/);
});

test('CSDC-GW-RTR Extended ACL VISITOR-ISOLATE blocks Visitor Wi-Fi -> Box Office/Outreach while keeping Internet open', () => {
  let rtr = createInitialSiteDevices()['csdc-rtr'];
  const commands = [
    'enable',
    'conf t',
    'ip access-list extended VISITOR-ISOLATE',
    'deny ip 10.40.40.0 0.0.0.255 10.40.10.0 0.0.0.255',
    'deny ip 10.40.40.0 0.0.0.255 10.40.20.0 0.0.0.255',
    'permit ip any any',
    'int gi0/1',
    'ip access-group VISITOR-ISOLATE in',
  ];
  for (const cmd of commands) {
    rtr = executeCliCommand(rtr, cmd);
  }
  const devices = {
    ...createInitialSiteDevices(),
    'csdc-rtr': rtr,
  };
  const aclObj = CSDC_PACKET_BLUEPRINT.objectives.find((o) => o.id === 'csdc-obj-acl');
  assert.ok(aclObj);
  const res = aclObj.check(devices);
  assert.equal(res.met, true, res.detail);
});

test('Following every CSDC Activity C guided step plus WAP-A to WAP-D hardening earns 9/9 marks and 4/4 probes', () => {
  const devices = createInitialSiteDevices();

  for (const obj of CSDC_PACKET_BLUEPRINT.objectives) {
    let safety = 0;
    while (!obj.check(devices).met && safety < 35) {
      safety++;
      const current = devices[obj.deviceId];
      const guided = evaluateObjectiveGuidedSteps(obj, current, false);
      const nextCmd = guided.modeFixHint?.command ?? guided.nextStep?.command;
      assert.ok(
        nextCmd,
        `Expected guided command for ${obj.id} on ${obj.deviceHostname}, detail: ${obj.check(devices).detail}`
      );
      devices[obj.deviceId] = executeCliCommand(current, nextCmd);
    }
    assert.equal(
      obj.check(devices).met,
      true,
      `Objective ${obj.id} did not complete via guided steps: ${obj.check(devices).detail}`
    );
  }

  // Initially WAPs are unhardened -> rejects default & staff SSID reuse
  const waps = createInitialSiteWaps();
  assert.equal(isWapHardened(waps[0]).ok, false);
  assert.equal(
    isWapHardened({
      ...waps[0],
      ssid: INTERNAL_STAFF_SSID,
      securityMode: 'WPA2-PSK',
      passphrase: 'HarbourSpace2026!',
      assignedVlan: 40,
    }).ok,
    false
  );

  // Harden all Discovery Zone WAP groups
  const hardenedWaps = waps.map((w) => ({
    ...w,
    ssid: 'CSDC-Visitor-FreeWiFi',
    securityMode: 'WPA2-PSK' as const,
    passphrase: 'HarbourSpace2026!',
    assignedVlan: 40,
    txPower: 'Low' as const,
  }));

  const evalC = evaluateActivityC(devices, hardenedWaps);
  assert.equal(evalC.marks, 9);
  assert.equal(evalC.probesPassedCount, 4);
  assert.equal(evalC.objectivesMetCount, evalC.totalObjectives);
});

test('Empty CSDC Task 1 submission scores 0 marks across Activities A, B, and QoC', () => {
  const evalEmpty = evaluateTask1Design({
    risks: [],
    requirements: [],
    devices: createInitialSiteDevices(),
    waps: createInitialSiteWaps(),
  });
  assert.equal(evalEmpty.activityA.marks, 0);
  assert.equal(evalEmpty.activityB.marks, 0);
  assert.equal(evalEmpty.qoc.marks, 0);
  assert.equal(evalEmpty.grade, 'Working Towards Pass');
});

test('Comprehensive CSDC Task 1 submission achieves 51/51 Distinction and builds copyright-safe exports', () => {
  const risks: RiskAssessmentRow[] = [
    {
      id: 'r1',
      domainTag: 'wireless',
      threat: 'Visitor Wi-Fi lateral movement and Evil Twin eavesdropping',
      likelihood: 'High',
      likelihoodReason:
        'High daily visitor volume in Discovery Zones A–D and WAP-A & WAP-B mounted directly against North Glass Walls 1–2 bleeding RF onto the harbour footpath.',
      vulnerability:
        'Flat network without VLAN isolation, open default SSIDs, no WPA2-PSK encryption, high TX power signal bleed, and omitted WAP-C/WAP-D coverage.',
      assets: 'BoxOffice PC1–PC4, 4 Handheld Ticketing Tablets, Outreach PC1–PC4, card payment & Gift Aid data',
      impact: 'UK GDPR & PCI-DSS fines, card data theft, reputational damage, and loss of visitor trust.',
      additionalInfo: 'Site Blueprint shows WAP-A & WAP-B on North Glass Promenade and omits WAP-C & WAP-D.',
    },
    {
      id: 'r2',
      domainTag: 'physical',
      threat: 'Tailgating through staff entrances and physical Comms Rack console tampering',
      likelihood: 'Medium',
      likelihoodReason:
        'Public visitors pass Main Public Entrance near Admissions and roam Discovery Zone D right beside the Comms & Patch Rack Alcove.',
      vulnerability:
        'No RFID card reader on Staff Side Entry or Connecting Staff Door, unalarmed Rear Emergency Exit, and unlocked switch/router console ports.',
      assets: 'CSDC-CORE-SW, CSDC-GW-RTR, Outreach PC1–PC4, BoxOffice PC1–PC4',
      impact: 'Hardware theft, unauthorised CLI takeover of routing/VLANs, and site-wide network downtime.',
      additionalInfo: 'Covers Staff Side Entry, Connecting Staff Door, Rear Emergency Exit & Comms Alcove.',
    },
    {
      id: 'r3',
      domainTag: 'data',
      threat: 'Shoulder surfing and handheld ticketing tablet theft at Admissions & Box Office',
      likelihood: 'High',
      likelihoodReason:
        'BoxOffice PC1–PC4 face the South Street Window and public queue, while 4 portable wireless tablets circulate during busy school holidays.',
      vulnerability:
        'No privacy screen filters, unencrypted tablets without MDM remote wipe, and shared flat Wi-Fi with visitors.',
      assets: 'BoxOffice PC1–PC4, 4 Handheld Ticketing Tablets, customer payment & personal data',
      impact: 'PCI-DSS non-compliance, ICO breach investigation, financial fraud, and loss of confidentiality.',
      additionalInfo: 'South Street Window sits directly behind BoxOffice PC1–PC4.',
    },
    {
      id: 'r4',
      domainTag: 'kiosk',
      threat: 'USB malware injection and kiosk OS breakout in Discovery Zones A–D',
      likelihood: 'High',
      likelihoodReason:
        'Twelve unattended public touch-kiosks (Kiosk A1–D3) across Robotics, Climate, Quantum, and Deep Space zones are handled continuously by visitors.',
      vulnerability:
        'Active USB ports, non-hardened kiosk OS accounts, and lack of port security or VLAN 30 isolation on CSDC-CORE-SW.',
      assets: 'Kiosk A1–D3, CSDC-CORE-SW switchports, internal CSDC LAN availability',
      impact: 'Malware infection, defacement of STEM exhibits, and potential DoS or pivot across the network.',
      additionalInfo: 'Three public kiosks per Discovery Zone (12 total).',
    },
    {
      id: 'r5',
      domainTag: 'network',
      threat: 'Phishing malware & lateral spread from Digital Media & Outreach workstations',
      likelihood: 'Medium',
      likelihoodReason:
        'Outreach PC1–PC4 require constant internet access for cloud STEM resources, social media, and event livestreams.',
      vulnerability:
        'Absence of inter-VLAN firewall/ACL filtering, missing endpoint authentication and web filtering between Outreach and Box Office.',
      assets: 'Outreach PC1–PC4, BoxOffice PC1–PC4, CSDC corporate accounts and media files',
      impact: 'Ransomware encryption across departments, operational disruption, and loss of integrity and availability.',
      additionalInfo: 'Outreach Office requires filtered internet separated from payment VLAN 10.',
    },
    {
      id: 'r6',
      domainTag: 'physical',
      threat: 'Opportunistic break-in and visual eavesdropping across harbourside glass walls',
      likelihood: 'Medium',
      likelihoodReason:
        'Ground-floor perimeter features three wide glazed stretches: North Glass Walls 1–2 and South Street Window.',
      vulnerability:
        'No laminated security glazing, missing CCTV/intrusion sensors, and visible monitor screens near South Street Window.',
      assets: 'Discovery Zone kiosks, Box Office payment terminals, visitor personal records',
      impact: 'Physical theft of equipment, disclosure of confidential visitor details, and financial repair costs.',
      additionalInfo: 'Site Blueprint perimeter glazing.',
    },
  ];

  const requirements: SecurityRequirementRow[] = [
    {
      id: 'req1',
      category: 'Technical',
      linkedRiskId: 'r1',
      measureName: 'Department VLAN Segmentation & Router VISITOR-ISOLATE ACL',
      howUsed:
        'Create VLAN 10 (BoxOffice), VLAN 20 (Outreach), VLAN 30 (DiscoveryKiosks), and VLAN 40 (Visitor-WiFi) on CSDC-CORE-SW, and apply Extended ACL VISITOR-ISOLATE inbound on CSDC-GW-RTR Gi0/1.',
      locationOrDevice: 'CSDC-CORE-SW & CSDC-GW-RTR (Comms & Patch Rack Alcove)',
      securityImpact:
        'Enforces network segmentation and least privilege so compromised Visitor Wi-Fi devices cannot reach Box Office payment systems or Outreach PCs, protecting Confidentiality and Integrity.',
    },
    {
      id: 'req2',
      category: 'Technical',
      linkedRiskId: 'r1',
      measureName: 'WPA2-PSK Encryption, Distinct Guest SSIDs & TX Power Containment',
      howUsed:
        'Configure WPA2-PSK (AES) with strong passphrases and a dedicated Guest SSID distinct from internal staff Wi-Fi across WAP-A, WAP-B, WAP-C, and WAP-D on VLAN 40, reducing TX power near North Glass Walls 1–2.',
      locationOrDevice: 'WAP-A, WAP-B, WAP-C & WAP-D (Discovery Zones A–D)',
      securityImpact:
        'Stops passive wireless eavesdropping, prevents street-level signal bleed on Bristol Harbourside, and closes dead-zone rogue AP risks.',
    },
    {
      id: 'req3',
      category: 'Physical',
      linkedRiskId: 'r2',
      measureName: 'Locked Comms Rack Cabinet, RFID Staff Doors & Console Password Lockout',
      howUsed:
        'Install a lockable steel rack cabinet around the Comms Alcove, fit RFID keycard access on Staff Side Entry and Connecting Staff Door, alarm the Rear Emergency Exit, and enforce line console 0 passwords + enable secret.',
      locationOrDevice: 'Comms Alcove, Staff Side Entry, Connecting Staff Door, Rear Emergency Exit',
      securityImpact:
        'Prevents tailgating into staff offices and blocks physical console hijacking of core switching and routing infrastructure.',
    },
    {
      id: 'req4',
      category: 'Physical',
      linkedRiskId: 'r3',
      measureName: 'Privacy Screen Filters, CCTV Coverage & Locked Tablet Charging Dock',
      howUsed:
        'Fit angled privacy filters on BoxOffice PC1–PC4 facing South Street Window, install CCTV covering Admissions and entrances, and store the 4 Ticketing Tablets in a locked cabinet overnight with MDM remote-wipe.',
      locationOrDevice: 'Admissions & Box Office, South Street Window & Main Public Entrance',
      securityImpact:
        'Eliminates shoulder surfing of card payment and Gift Aid personal data and protects portable tablets against physical theft.',
    },
    {
      id: 'req5',
      category: 'Administrative',
      linkedRiskId: 'r4',
      measureName: 'Kiosk Hardening Policy, Acceptable Use Policy (AUP) & USB Port Lockout Procedure',
      howUsed:
        'Enforce a documented kiosk build standard disabling USB storage, locking OS shells, enabling switch port security, and requiring visitors to accept a Wi-Fi AUP before connecting.',
      locationOrDevice: 'Kiosk A1–D3 (Discovery Zones A–D) & Visitor Wi-Fi Portal',
      securityImpact:
        'Reduces malware introduction, prevents unauthorised hardware connections, and maintains continuous Availability of interactive STEM exhibits.',
    },
    {
      id: 'req6',
      category: 'Administrative',
      linkedRiskId: 'r5',
      measureName: 'Staff Security Awareness Training, UK GDPR / PCI-DSS Compliance & Incident Response Plan',
      howUsed:
        'Deliver mandatory phishing and data-handling training for Admissions and Outreach staff, maintain a 72-hour ICO incident response playbook, and audit firewall/access logs monthly.',
      locationOrDevice: 'Admissions & Box Office and Digital Media & Outreach Office Staff',
      securityImpact:
        'Minimises human-error phishing compromise, ensures regulatory compliance with UK GDPR and PCI-DSS, and accelerates containment during security incidents.',
    },
  ];

  // Solve Activity C completely
  const devices = createInitialSiteDevices();
  for (const obj of CSDC_PACKET_BLUEPRINT.objectives) {
    let safety = 0;
    while (!obj.check(devices).met && safety < 35) {
      safety++;
      const current = devices[obj.deviceId];
      const guided = evaluateObjectiveGuidedSteps(obj, current, false);
      const nextCmd = guided.modeFixHint?.command ?? guided.nextStep?.command;
      assert.ok(nextCmd);
      devices[obj.deviceId] = executeCliCommand(current, nextCmd);
    }
  }
  const waps = createInitialSiteWaps().map((w) => ({
    ...w,
    ssid: 'CSDC-Visitor-FreeWiFi',
    securityMode: 'WPA2-PSK' as const,
    passphrase: 'HarbourSpace2026!',
    assignedVlan: 40,
    txPower: 'Low' as const,
  }));

  const evalFull = evaluateTask1Design({ risks, requirements, devices, waps });
  assert.equal(evalFull.activityA.marks, 18);
  assert.equal(evalFull.activityB.marks, 18);
  assert.equal(evalFull.activityC.marks, 9);
  assert.equal(evalFull.qoc.marks, 6);
  assert.equal(evalFull.totalMarks, 51);
  assert.equal(evalFull.grade, 'Distinction');

  const report = buildTask1DesignFinalReport(evalFull, 'study', 1800);
  assert.equal(report.totalPoints, 51);
  assert.equal(report.maxPoints, 51);
  assert.equal(report.overallPercent, 100);
  assert.equal(report.grade, 'Distinction');

  const identity = { regNumber: 'CAND402', surname: 'Patel', firstInitial: 'R' };
  const names = buildTask1SubmissionFileNames(identity);
  assert.equal(names.riskAssessment, 'Task1_Risk_Assessment_CAND402_Patel_R.html');
  assert.equal(names.securityRequirements, 'Task1_Security_Requirements_CAND402_Patel_R.html');
  assert.equal(names.networkSimulation, 'Task1_Network_Simulation_CAND402_Patel_R.pkt');

  const dossier = buildTask1PlainTextDossier({
    identity,
    risks,
    requirements,
    waps,
    evaluation: evalFull,
  });
  assert.match(dossier, /TOTAL SCORE: 51 \/ 51/);
  assert.match(dossier, /Caledonia Science & Space Discovery Centre/);

  const riskHtml = buildPrintableRiskAssessmentHtml({ identity, risks, evaluation: evalFull });
  assert.match(riskHtml, /Activity A – Risk Assessment/);
  const reqHtml = buildPrintableRequirementsHtml({
    identity,
    risks,
    requirements,
    evaluation: evalFull,
  });
  assert.match(reqHtml, /Activity B – Security Requirements/);
});

test('Per-row Study Mode coaching helpers guide incomplete entries and confirm Band-3 readiness', () => {
  const emptyRisk: RiskAssessmentRow = {
    id: 'r-empty',
    domainTag: 'wireless',
    threat: '',
    likelihood: 'High',
    likelihoodReason: '',
    vulnerability: '',
    assets: '',
    impact: '',
    additionalInfo: '',
  };
  const emptyRiskCheck = evaluateRiskRowChecklist(emptyRisk);
  assert.equal(emptyRiskCheck.readyForBand3, false);
  assert.equal(emptyRiskCheck.metCount, 0);
  assert.equal(emptyRiskCheck.totalCount, 6);
  assert.match(emptyRiskCheck.nextTip, /specific threat/i);

  const band3Risk: RiskAssessmentRow = {
    id: 'r-rich',
    domainTag: 'wireless',
    threat: 'Visitor Wi-Fi lateral movement and Evil Twin eavesdropping',
    likelihood: 'High',
    likelihoodReason: 'High footfall across Discovery Zones A–D beside North Glass Walls 1–2.',
    vulnerability: 'Flat network without VLAN isolation and open default WAP-A/WAP-B SSIDs.',
    assets: 'BoxOffice PC1–PC4 and 4 Handheld Ticketing Tablets',
    impact: 'PCI-DSS and UK GDPR fines, card theft, and loss of visitor trust.',
    additionalInfo: 'Site Blueprint shows WAP-A and WAP-B on North Glass Promenade.',
  };
  const richRiskCheck = evaluateRiskRowChecklist(band3Risk);
  assert.equal(richRiskCheck.readyForBand3, true);
  assert.equal(richRiskCheck.metCount, richRiskCheck.totalCount);

  const validRiskIds = new Set(['r-rich']);
  const unlinkedReq: SecurityRequirementRow = {
    id: 'req-weak',
    category: 'Technical',
    linkedRiskId: '',
    measureName: 'WiFi',
    howUsed: 'Turn on wifi.',
    locationOrDevice: 'Rooms',
    securityImpact: 'Better security.',
  };
  const weakReqCheck = evaluateRequirementRowChecklist(unlinkedReq, validRiskIds);
  assert.equal(weakReqCheck.readyForBand3, false);
  assert.equal(weakReqCheck.metCount, 0);
  assert.match(weakReqCheck.nextTip, /Activity A Risk/i);

  const band3Req: SecurityRequirementRow = {
    id: 'req-rich',
    category: 'Technical',
    linkedRiskId: 'r-rich',
    measureName: 'VLAN Segmentation & Extended Router ACLs',
    howUsed:
      'Segment Box Office, Outreach, Kiosks, and Visitor Wi-Fi on CSDC-CORE-SW and apply VISITOR-ISOLATE inbound on CSDC-GW-RTR Gi0/1.',
    locationOrDevice: 'CSDC-CORE-SW & CSDC-GW-RTR (Comms Alcove)',
    securityImpact:
      'Enforces network segmentation and Confidentiality so Visitor Wi-Fi devices cannot pivot into Box Office VLAN 10.',
  };
  const richReqCheck = evaluateRequirementRowChecklist(band3Req, validRiskIds);
  assert.equal(richReqCheck.readyForBand3, true);
  assert.equal(richReqCheck.metCount, richReqCheck.totalCount);
});

