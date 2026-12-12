import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEspTask1Financials,
  createInitialEspTask1State,
  createInitialEspTask2State,
  createInitialEspTask3State,
  createInitialEspTask4aState,
  createInitialEspTask4bState,
  evaluateEspTask1,
  evaluateEspTask2,
  evaluateEspTask3,
  evaluateEspTask4a,
  evaluateEspTask4b,
  isFtpAccountDisguised,
  runEspTask2Verification,
} from './espMoseyEngine';
import {
  ESP_TASK1_WORK_ITEMS,
  ESP_TASK2_GROUP_FTP_RIGHTS,
  ESP_TASK2_STAFF_ACCOUNTS,
  ESP_TASK2_SWITCH_PORTS,
  ESP_TASK4A_FIREWALL_RULES,
  ESP_TASK4A_SWITCH_PORTS,
} from './espMoseyData';

describe('Core ESP Practice Suite (Bramwell & Crest Heritage Ltd) Deterministic Engine', () => {
  it('calculates exact 3-year financial forecast and detects apprentice/dependency rules in Task 1', () => {
    const state = createInitialEspTask1State();
    // Spread across all 4 specialists with valid dependency order
    const plan: Record<
      string,
      { staffId: 'claire' | 'tariq' | 'freya' | 'sam'; week: 1 | 2 | 3 | 4 | 5 | 6 | 7 }
    > = {
      't1-net-review': { staffId: 'claire', week: 1 },
      't1-observations': { staffId: 'sam', week: 1 },
      't1-policies': { staffId: 'claire', week: 1 },
      't1-interviews': { staffId: 'freya', week: 1 },
      't1-physical': { staffId: 'sam', week: 2 },
      't1-vuln-test': { staffId: 'tariq', week: 2 },
      't1-review-outcomes': { staffId: 'claire', week: 3 },
      't1-install-sw': { staffId: 'freya', week: 3 },
      't1-minor-measures': { staffId: 'sam', week: 4 },
      't1-major-measures': { staffId: 'claire', week: 4 },
      't1-test-measures': { staffId: 'tariq', week: 5 },
      't1-fix-minor': { staffId: 'sam', week: 6 },
      't1-fix-major': { staffId: 'freya', week: 6 },
      't1-train-staff': { staffId: 'freya', week: 5 },
      't1-sim-attacks': { staffId: 'tariq', week: 7 },
      't1-review-attacks': { staffId: 'claire', week: 7 },
    };
    state.schedule = plan;
    state.rationaleDependencies =
      'Discovery audits, observations, interviews and baseline vulnerability scans run in Weeks 1–2 as prerequisites before Claire consolidates findings in Week 3 and implementation starts in Week 4.';
    state.rationaleStaffAllocation =
      'Claire (£85/h) leads architecture and governance; Tariq (£68/h) executes vulnerability tests and simulated attacks; Freya (£56/h) delivers awareness workshops; apprentice Sam (£16/h, 4 days/28h max) handles observations and minor fixes to control cost.';
    state.rationaleRisksBenefits =
      'Key risk is that this is Claire’s first project with the squad and Sam needs supervision; Option 1 cover plus £300 24/7 SLA limits hardware downtime while building client compliance and trust for regional expansion.';
    state.rationaleTimingCost =
      'Delivered within the 7 weeks (49 days) window. Ongoing £6,450/yr audit and maintenance costs are outweighed by +3.5%, +6.0%, and +11% revenue growth making the investment profitable and affordable over 3 years.';

    const fin = calculateEspTask1Financials(state);
    assert.equal(fin.baselineAnnualProfit, 128300);
    assert.equal(fin.annualOngoingCost, 6450);
    assert.equal(fin.yearlyForecast[0].income, Math.round(482500 * 1.035));
    assert.equal(fin.dependencyViolations.length, 0);
    assert.equal(ESP_TASK1_WORK_ITEMS.length, 16);

    const evalRes = evaluateEspTask1(state);
    assert.ok(evalRes.marks >= 16, `Expected strong Task 1 score >= 16/18, got ${evalRes.marks}`);
    assert.equal(evalRes.band, 3);
  });

  it('verifies all Task 2 Bath security fixes (VLANs, WAP, HTTPS, disguised FTP & RBAC) and Test Log', () => {
    const state = createInitialEspTask2State();
    const initialVerify = runEspTask2Verification(state);
    assert.equal(initialVerify.wapPassed, false);
    assert.equal(initialVerify.webPassed, false);
    assert.equal(initialVerify.ftpDisguisedCount, 0);

    // Fix all VLANs
    for (const p of ESP_TASK2_SWITCH_PORTS) {
      state.portVlans[p.portId] = p.expectedVlanId;
    }
    // Fix WAP & Web
    state.wapSsid = 'BC-Bath-Guides';
    state.wapSecurityMode = 'WPA2-PSK-AES';
    state.wapPassphrase = 'B@thH3ritage#2026!';
    state.httpEnabled = false;
    state.httpsEnabled = true;

    // Disguise all 9 FTP accounts & set exact group RBAC
    const groupCodeMap = {
      Management: 'GRP-A1',
      Bookings: 'GRP-B2',
      'Excursion Guides': 'GRP-C3',
      'Abbey Café': 'GRP-D4',
    } as const;
    ESP_TASK2_STAFF_ACCOUNTS.forEach((acc, idx) => {
      state.ftpAccounts[acc.id] = {
        username: `usr_bc_${201 + idx}`,
        groupCode: groupCodeMap[acc.group],
        perms: { ...ESP_TASK2_GROUP_FTP_RIGHTS[acc.group] },
      };
    });

    assert.equal(isFtpAccountDisguised('PatelR', 'Management', 'PatelR', 'Management'), false);
    assert.equal(isFtpAccountDisguised('PatelR', 'Management', 'usr_bc_201', 'GRP-A1'), true);

    state.testLogRows = [
      {
        id: 'r1',
        description: 'Check switch VLAN port assignments across VLANs 15, 25, 35, and 45',
        expectedOutcome: 'All 6 PCs and tablet WAP isolated into their required departmental VLANs',
        actualOutcome: 'PCs were in VLAN 1 or swapped; fixed all 7 switch access ports and re-tested',
        commentsAndActions: 'Verified VLAN segmentation with show vlan brief — passed re-test.',
      },
      {
        id: 'r2',
        description: 'Inspect Wireless Access Point authentication and encryption settings',
        expectedOutcome: 'WAP enforces WPA2-PSK AES with custom SSID and strong passphrase',
        actualOutcome: 'WAP used Open authentication and Default SSID; hardened to WPA2-PSK AES',
        commentsAndActions: 'Tested tablet reconnection with new passphrase — passed.',
      },
      {
        id: 'r3',
        description: 'Test unencrypted web server HTTP port 80 and HTTPS port 443 services',
        expectedOutcome: 'HTTP disabled and HTTPS enabled for encrypted web access',
        actualOutcome: 'HTTP was enabled and HTTPS disabled; toggled HTTP off and HTTPS on',
        commentsAndActions: 'Confirmed port 80 refuses connections and port 443 serves HTTPS.',
      },
      {
        id: 'r4',
        description: 'Audit all 9 FTP usernames and group labels for identity exposure',
        expectedOutcome: 'All FTP accounts and groups disguised using non-identifying codes',
        actualOutcome: 'Real staff names and role names exposed; renamed to usr_bc_201..209 and GRP-A1..D4',
        commentsAndActions: 'Logged secure mapping in password vault for admin reference.',
      },
      {
        id: 'r5',
        description: 'Test FTP RBAC permissions for Management, Bookings, Excursion Guides, and Abbey Café',
        expectedOutcome: 'Each group matches exact Write, Read, Delete, Rename, List permissions',
        actualOutcome: 'Over-privileged Delete/Write rights found on Excursion Guides and Café; corrected matrix',
        commentsAndActions: 'Verified Excursion Guides Read/List only and Bookings cannot Delete.',
      },
    ];

    const res = evaluateEspTask2(state);
    assert.equal(res.marks, 21);
    assert.equal(res.band, 3);
  });

  it('scores Task 3 Security Plan across internal zones, outside threats, and QoC', () => {
    const state = createInitialEspTask3State();
    state.rows = [
      {
        id: '1',
        areaOfRisk: 'Abbey Terrace QR Ordering Tables (Outdoor courtyard)',
        actionToReduceRisk: 'Install tamper-evident engraved QR plaques and enforce signed HTTPS links',
        furtherDetails:
          'Inspect plaques daily to prevent quishing sticker replacement diverting visitors to fake payment sites; display verified domain signage.',
      },
      {
        id: '2',
        areaOfRisk: 'Self-Service Visitor Info Terminal (Kiosk)',
        actionToReduceRisk: 'Place kiosk in isolated Guest VLAN with kiosk lockdown and disabled USB ports',
        furtherDetails:
          'Configure firewall ACL blocking all kiosk traffic to File Server, Back-up Server and Bookings PCs; disable BIOS/USB ports to stop malware insertion.',
      },
      {
        id: '3',
        areaOfRisk: 'Wireless Access Point & Bookings Tablets 1–2',
        actionToReduceRisk: 'Enforce WPA3/WPA2-Enterprise AES, separate staff SSID, and MDM encryption',
        furtherDetails:
          'Tune AP transmit power to reduce outside signal bleed, enforce MDM remote wipe and biometric lock on tablets, and isolate Abbey Café till on a dedicated PCI-DSS POS VLAN.',
      },
      {
        id: '4',
        areaOfRisk: 'Bookings PCs, File Server & Back-up Server Room',
        actionToReduceRisk: 'Apply BitLocker AES-256, MFA/RBAC least privilege, privacy screens and 3-2-1 off-site backups',
        furtherDetails:
          'Protect UK GDPR Art. 9 accessibility and visitor itinerary data with TLS in transit, keycard server room locks, and immutable cloud backups separated from on-site servers.',
      },
      {
        id: '5',
        areaOfRisk: 'External Perimeter & Outside Building Threats',
        actionToReduceRisk: 'Deploy stateful perimeter firewall, IDS/IPS, rogue AP detection and switch port-security',
        furtherDetails:
          'Prevents wardriving, evil-twin spoofing from outside the building, and unauthorised physical patching into switch ports via 802.1X and CCTV monitoring.',
      },
    ];
    const res = evaluateEspTask3(state);
    assert.ok(res.marks >= 16, `Expected Band 3 Task 3 score >= 16/18, got ${res.marks}`);
    assert.equal(res.hasExternalThreatCoverage, true);
  });

  it('evaluates Task 4a Durham network extension and Task 4b Reflective Evaluation accurately', () => {
    const t4a = createInitialEspTask4aState();
    for (const p of ESP_TASK4A_SWITCH_PORTS) {
      t4a.portAllocations[p.portId] = {
        target: p.expectedTarget,
        portSecurity: p.expectedPortSecurity,
        shutdown: p.expectedShutdown,
      };
    }
    t4a.firewallEnabled = true;
    t4a.selectedFirewallRuleIds = ESP_TASK4A_FIREWALL_RULES.filter((r) => r.isEssential).map(
      (r) => r.id
    );
    t4a.subnetInfoHubStaff = '10.45.55.0/24';
    t4a.subnetInfoPoints = '10.45.65.0/24';
    t4a.subnetRestaurantTablets = '10.45.45.0/24';
    t4a.staticServersConfigured = true;
    t4a.dhcpScopesConfigured = true;
    t4a.scalabilityNote =
      'Each VLAN uses a /24 subnet (254 host headroom) with 19 administratively shut spare ports on DUR-HUB-SW1 and trunk uplinks for easy future expansion.';
    t4a.cliCommandsExecuted = [
      'vlan 55',
      'switchport port-security mac-address sticky',
      'shutdown',
      'write memory',
    ];

    const eval4a = evaluateEspTask4a(t4a);
    assert.equal(eval4a.marks, 23);
    assert.ok(eval4a.readOnlySummary.includes('10.45.55.0/24'));

    const t4b = createInitialEspTask4bState();
    t4b.meetsRequirementsReview =
      'My Durham Task 4a solution fully meets the dedicated switch requirement by connecting DUR-HUB-SW1 via Gi0/1 trunk to the central switch and Gi0/2 to the Visitor Hub switch, isolating 2 Visitor Hub PCs (VLAN 55), 2 Public Visitor Terminals (VLAN 65) and 4 Viaduct Tea Room tablets (VLAN 45). Unauthorised devices are blocked because switchport port-security sticky MAC limits are active on Fa0/1–0/5 while unused ports Fa0/6–0/24 are shut down. The enabled stateful firewall blocks VLAN 65 terminals from internal servers using explicit DENY ANY ANY rules, and RFC 1918 /24 subnets (e.g., 10.45.55.0/24) ensure secure IP addressing and scalability.';
    t4b.furtherDevelopmentReview =
      'Although the solution meets all baseline requirements, a limitation is that WPA2-PSK uses a shared key; therefore, upgrading to 802.1X RADIUS and WPA3-Enterprise would eliminate shared passphrase risk. Furthermore, adding IDS/IPS with centralized SIEM logging would improve threat detection, while dual redundant trunk uplinks with UPS power and immutable 3-2-1 off-site cloud backups would strengthen Durham branch resilience against hardware failure or ransomware.';

    const eval4b = evaluateEspTask4b(t4b);
    assert.equal(eval4b.marks, 9);
    assert.equal(eval4b.band, 3);
  });
});
