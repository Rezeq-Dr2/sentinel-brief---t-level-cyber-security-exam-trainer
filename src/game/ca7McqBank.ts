import { McqQuestion } from './mcqTypes';

export interface Ca7PresetQuizPack {
  packId: string;
  title: string;
  description: string;
  topic: string;
  recommendedMinutes: number;
  questions: McqQuestion[];
}

export const CA7_CURATED_MCQ_COUNT = 61;

export const CA7_TOPIC_QUIZ_PRESETS: Ca7PresetQuizPack[] = [
  {
    "packId": "ca7-core-36",
    "title": "CA7 Complete Core Diagnostic (36 Official MCQs)",
    "description": "All 36 curated single-select MCQs across Pearson T-Level Content Area 7 (Topics 7.1–7.6).",
    "topic": "CA7 Digital Environments (7.1–7.6)",
    "recommendedMinutes": 35,
    "questions": [
      {
        "id": "c71-1",
        "prompt": "Why do enterprise servers use ECC RAM instead of standard non-ECC desktop DIMMs?",
        "options": [
          "ECC RAM doubles the CPU clock frequency without any extra motherboard cooling hardware.",
          "ECC RAM keeps stored application data permanently after mains power is disconnected.",
          "ECC RAM detects and corrects single-bit memory errors, preventing silent data corruption.",
          "ECC RAM replaces secondary NVMe or HDD storage by embedding flash blocks on every module."
        ],
        "correctIndex": 2,
        "explanation": "Correct: ECC parity bits fix single-bit flips in flight, preventing silent data corruption and server crashes. ECC RAM prevents silent corruption and unplanned reboots in 24/7 servers by correcting single-bit memory errors.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.1 (7.1.1)",
        "answerDetected": true
      },
      {
        "id": "c71-2",
        "prompt": "A workstation CPU drops from 4.2 GHz to 1.6 GHz after ten minutes of rendering while fan noise spikes. What is the direct hardware cause?",
        "options": [
          "UEFI POST has failed permanently because the CMOS battery voltage dropped during rendering.",
          "Thermal throttling: heat from dust or a failed fan makes the CPU cut its clock speed.",
          "Virtual memory paging has filled the read-only firmware ROM with GPU frame buffers.",
          "The chipset converted the desktop DIMM slots into slower laptop SO-DIMM timing."
        ],
        "correctIndex": 1,
        "explanation": "Correct: When heatsink dust or failed fans push temperatures near TjMax, the CPU reduces clock speed to prevent thermal damage. Thermal throttling lowers CPU clock speed under heat stress; inspect fans, airflow, and thermal paste.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.1)",
        "answerDetected": true
      },
      {
        "id": "c71-3",
        "prompt": "Which maintenance mechanism keeps an NVMe M.2 SSD fast and healthy over time?",
        "options": [
          "Weekly full defragmentation to align the magnetic read heads across platter cylinders.",
          "Formatting the SSD as an optical read-only volume so OS files cannot be modified.",
          "Disabling the L1-L3 CPU cache in UEFI so every write goes straight to the PCIe lane.",
          "TRIM to flag unused blocks for erasure, plus wear levelling to spread writes across cells."
        ],
        "correctIndex": 3,
        "explanation": "Correct: TRIM marks unused NAND blocks for erasure while wear levelling spreads writes evenly across flash cells. Use TRIM and wear levelling for SSDs; reserve defragmentation strictly for mechanical HDDs.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.1 (7.1.2)",
        "answerDetected": true
      },
      {
        "id": "c71-4",
        "prompt": "A 4-drive RAID 10 array (Pair 1: D1/D2, Pair 2: D3/D4) suffers a failure on D1. Which second simultaneous failure would still keep data online?",
        "options": [
          "D3 or D4, because each mirror pair would still have one working drive.",
          "Drive D2, because RAID 10 stores distributed parity across all four drive bays.",
          "Both D3 and D4 together, because Pair 1 still has D2 online to rebuild the stripe.",
          "No second drive can fail, because RAID 10 tolerates only one failure in the chassis."
        ],
        "correctIndex": 0,
        "explanation": "Correct: D3 and D4 are in Pair 2, so both mirror pairs retain one surviving healthy copy. RAID 10 survives up to one failed drive per mirror pair, but losing both drives in the same pair causes total data loss.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.2)",
        "answerDetected": true
      },
      {
        "id": "c71-5",
        "prompt": "A database cluster requires low-latency block-level storage that mounts directly as local disks over Fibre Channel. Which architecture matches?",
        "options": [
          "Network Attached Storage (NAS) sharing SMB file folders over office Wi-Fi.",
          "Read-Only Memory (ROM) on the motherboard chipset storing live customer SQL tables.",
          "Storage Area Network (SAN), exposing block-level volumes over Fibre Channel or iSCSI.",
          "An optical Blu-ray archival jukebox attached through one USB 2.0 hub on reception."
        ],
        "correctIndex": 2,
        "explanation": "Correct: A SAN exposes raw block-level volumes over a dedicated Fibre Channel or iSCSI fabric. SAN delivers block-level storage (FC/iSCSI) for high-IOPS databases and hypervisors; NAS delivers file shares (SMB/NFS).",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.2)",
        "answerDetected": true
      },
      {
        "id": "c72-1",
        "prompt": "An automated car braking controller must trigger valves within 2 milliseconds every single time without fail. Which OS category is required?",
        "options": [
          "Batch Operating System grouping braking sensor readings overnight for morning processing.",
          "Network Operating System enforcing Active Directory Group Policy across office PCs.",
          "Desktop multitasking OS prioritising background antivirus scans and animations over I/O.",
          "Real-Time Operating System (RTOS), guaranteeing execution within strict hard deadlines."
        ],
        "correctIndex": 3,
        "explanation": "Correct: An RTOS guarantees deterministic execution within strict hard deadlines. Choose RTOS whenever deterministic hard deadlines are required for industrial, medical, or automotive control.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.1)",
        "answerDetected": true
      },
      {
        "id": "c72-2",
        "prompt": "How does a Multitasking OS allow one CPU core to appear to run multiple applications concurrently?",
        "options": [
          "Permanently copying every open application binary into UEFI ROM at startup.",
          "The kernel rapidly switches CPU time slices between processes and handles interrupts.",
          "Disabling device drivers so applications talk directly to raw motherboard voltages.",
          "Compressing open windows with lossy video codecs before sending them to the print spooler."
        ],
        "correctIndex": 1,
        "explanation": "Correct: This is time-slicing: the kernel rapidly switches CPU time slices between processes and responds to hardware interrupts. Multitasking kernels share CPU cores via rapid time-slicing and interrupt handling.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.2 (7.2.1)",
        "answerDetected": true
      },
      {
        "id": "c72-3",
        "prompt": "A firm runs a Sunday Full backup and Mon-Thu Differential backups. The server fails on Friday morning. Which backup sets are required to restore?",
        "options": [
          "Sunday Full plus Thursday Differential, which holds every change since that Full.",
          "Sunday Full plus the Monday, Tuesday, Wednesday and Thursday Differentials in order.",
          "Thursday Differential alone, because a Differential contains the whole OS baseline.",
          "Monday and Thursday Differentials combined, with no need for the Sunday Full image."
        ],
        "correctIndex": 0,
        "explanation": "Correct: Each Differential captures all changes since the last Full, so only 2 sets are needed to restore. Differential restore needs 2 sets (last Full + latest Differential); Incremental restore needs Full + every daily set.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.2)",
        "answerDetected": true
      },
      {
        "id": "c72-4",
        "prompt": "Why must medical DICOM scans or legal contracts use lossless compression rather than lossy compression?",
        "options": [
          "Lossy compression encrypts documents with weak keys that fail UK GDPR password rules.",
          "Lossless compression always produces smaller files than lossy on photographs and audio.",
          "Lossless compression rebuilds every original bit exactly, so no detail is discarded.",
          "Operating systems cannot open lossy files without installing a Type 1 hypervisor."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Lossless algorithms (e.g. ZIP/PNG/FLAC) preserve exact original data without discarding detail. Use lossless compression for text, code, contracts, and medical imagery where zero data alteration is permitted.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.2 (7.2.2)",
        "answerDetected": true
      },
      {
        "id": "c72-5",
        "prompt": "Twelve sales staff edit one shared Excel spreadsheet, causing overwritten orders and mismatched customer IDs. Why is a Relational DBMS better?",
        "options": [
          "A Relational DBMS needs no network switches because it stores records in browser cookies.",
          "A Relational DBMS applies record locking and referential integrity (primary/foreign keys).",
          "A Relational DBMS removes the need for regular backups or access control.",
          "Spreadsheets cannot do arithmetic, whereas a DBMS is designed solely for graphic layout."
        ],
        "correctIndex": 1,
        "explanation": "Correct: A Relational DBMS uses primary/foreign keys for integrity and record locking so concurrent edits do not overwrite data. Relational DBMS solves concurrent editing and data inconsistency via record locking, primary/foreign keys, and referential integrity.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.3)",
        "answerDetected": true
      },
      {
        "id": "c73a-1",
        "prompt": "What primary criterion distinguishes a LAN from a WAN in network architecture?",
        "options": [
          "Whether the network has more than fifty desktop users logged into Active Directory.",
          "Whether endpoints use Wi-Fi 6 access points rather than twisted-pair Cat6 copper.",
          "Whether client computers run open-source Linux instead of proprietary Windows editions.",
          "Geographic scope and infrastructure ownership: a LAN is one site on private cabling."
        ],
        "correctIndex": 3,
        "explanation": "Correct: A LAN covers one local site on privately owned cabling; a WAN spans wide geography over leased carrier links. Classify PAN/LAN/MAN/WAN by geographic span and who owns the transmission infrastructure, not user count.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.3a (7.3.2)",
        "answerDetected": true
      },
      {
        "id": "c73a-2",
        "prompt": "A technician must link two workshops 240 metres apart past high-voltage welding machinery. Which transmission medium is required?",
        "options": [
          "Fibre optic cable, which exceeds the 100 m copper limit and is immune to EMI.",
          "Unshielded Cat5e copper patch cable carrying PoE from the ground-floor access switch.",
          "A 2.4 GHz consumer Wi-Fi repeater placed midway inside the steel-framed welding bay.",
          "A Bluetooth PAN adapter paired between the two workshop distribution switches 240 m apart."
        ],
        "correctIndex": 0,
        "explanation": "Correct: Fibre exceeds the 100 m copper limit and uses light pulses, giving complete immunity to electromagnetic interference (EMI). Fibre optic solves both long runs (>100 m) and heavy EMI environments where copper Ethernet fails.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.3)",
        "answerDetected": true
      },
      {
        "id": "c73a-3",
        "prompt": "Why are ceiling-mounted wireless access points normally cabled with Cat6/Cat6A copper rather than fibre optic?",
        "options": [
          "Cat6 copper transmits data faster than single-mode laser fibre over 10 km outdoor runs.",
          "Copper Ethernet is 100% immune to interference from fluorescent lights and motors.",
          "Copper carries data and DC power together over PoE, avoiding costly ceiling mains sockets.",
          "Wi-Fi frames cannot travel over fibre uplinks once converted into Ethernet frames."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Cat6/6A delivers both data and DC electrical power via PoE, avoiding costly ceiling mains sockets. Use copper Cat6/6A (<100 m) when PoE power delivery is needed for WAPs, VoIP phones, or CCTV.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.3)",
        "answerDetected": true
      },
      {
        "id": "c73a-4",
        "prompt": "What does configuring IEEE 802.1Q VLAN 10 (Staff) and VLAN 30 (Guest) on a single managed switch achieve?",
        "options": [
          "Encrypts all guest web traffic with AES-256, so HTTPS or WPA3 is not needed.",
          "Separates Layer 2 broadcast domains, so Staff and Guest ports are isolated on one switch.",
          "Eliminates the physical switch as a single point of failure if its power supply fails.",
          "Doubles the 100 m cable length limit of every connected Cat6 Ethernet port."
        ],
        "correctIndex": 1,
        "explanation": "Correct: VLANs isolate broadcasts and restrict direct Layer 2 reachability between Staff and Guest ports on one switch. IEEE 802.1Q VLANs separate Layer 2 broadcast domains logically on shared hardware, without encrypting traffic.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.4)",
        "answerDetected": true
      },
      {
        "id": "c73a-5",
        "prompt": "Why does a 150-staff accountancy firm choose a Client-Server architecture over Peer-to-Peer (P2P)?",
        "options": [
          "Central Active Directory accounts, consistent Group Policy settings and server backups.",
          "Client-Server removes the need for network switches or server-room cooling.",
          "Client-Server has no upfront server hardware or NOS licence cost compared with P2P.",
          "Client-Server stops any single server from ever suffering downtime, even without redundancy."
        ],
        "correctIndex": 0,
        "explanation": "Correct: Client-Server provides Active Directory accounts, consistent security policies, and central server backups. Client-Server scales cleanly via centralised authentication, policy control, and automated backups.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.5)",
        "answerDetected": true
      },
      {
        "id": "c73a-6",
        "prompt": "Which device forwards frames within a single LAN using MAC addresses, and which forwards packets between different IP subnets?",
        "options": [
          "L2 switch routes WAN IP packets; L3 router forwards local Ethernet frames by MAC.",
          "Both L2 switches and L1 patch panels run NAT and QoS across public BGP routes.",
          "Wireless access points replace routers by assigning public IPv4 addresses via MAC tables.",
          "L2 switch forwards by MAC within a LAN; L3 router forwards by IP between subnets."
        ],
        "correctIndex": 3,
        "explanation": "Correct: Switches learn MAC addresses at Layer 2; Routers use IP routing tables at Layer 3 (and serve as Default Gateway). Remember: Switch = Layer 2 MAC (inside LAN); Router = Layer 3 IP, Default Gateway, NAT, QoS (between networks).",
        "difficulty": "foundation",
        "topicTag": "CA7 7.3a (7.3.6)",
        "answerDetected": true
      },
      {
        "id": "c73b-1",
        "prompt": "Which sequence correctly matches the Protocol Data Units (PDUs) from OSI Layer 4 down to Layer 1?",
        "options": [
          "Packet -> Segment -> Bits -> Frame as data moves downward toward the copper cable.",
          "Segment (L4) -> Packet (L3) -> Frame (L2) -> Bits (L1) as data moves down the stack.",
          "Frame -> Packet -> Segment -> Data during encapsulation toward the NIC transceiver.",
          "Bits -> Frame -> Segment -> Packet across the TCP/IP Application and Transport layers."
        ],
        "correctIndex": 1,
        "explanation": "Correct: L4 Transport creates Segments, L3 Network creates Packets, L2 Data Link creates Frames, L1 sends Bits. Down the stack: Data (L5-7) -> Segment (L4) -> Packet (L3) -> Frame (L2) -> Bits (L1).",
        "difficulty": "foundation",
        "topicTag": "CA7 7.3b (7.3.7, 7.3.8)",
        "answerDetected": true
      },
      {
        "id": "c73b-2",
        "prompt": "During Ethernet transmission, noise flips two bits in a frame. What happens at Layer 2 and Layer 4?",
        "options": [
          "L2 FCS/CRC repairs the flipped bits, so TCP never notices any packet loss.",
          "The L3 IP TTL field rewrites the damaged payload before passing it to the browser.",
          "L2 FCS/CRC detects the corrupt frame and drops it; L4 TCP then retransmits the segment.",
          "L4 UDP automatically holds the stream and negotiates a three-way retransmission handshake."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Ethernet CRC only detects errors and discards corrupt frames; TCP recovers the missing segment. L2 CRC detects and drops corrupt frames; L4 TCP retransmits missing segments; UDP does not retransmit.",
        "difficulty": "challenge",
        "topicTag": "CA7 7.3b (7.3.9)",
        "answerDetected": true
      },
      {
        "id": "c73b-3",
        "prompt": "Which protocol pair secures remote CLI administration and encrypted file transfer over TCP port 22?",
        "options": [
          "SSH for remote command-line administration and SFTP for encrypted file transfer on TCP 22.",
          "FTP and Telnet with plaintext credentials across TCP ports 21 and 23.",
          "SMTP and POP3, used for sending and downloading unencrypted departmental email.",
          "DHCP and DNS operating over UDP ports 67, 68 and 53 for automatic host addressing."
        ],
        "correctIndex": 0,
        "explanation": "Correct: SSH (remote shell) and SFTP (encrypted file transfer) both operate securely over TCP port 22. Replace insecure Telnet/FTP with SSH and SFTP on TCP port 22.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.10)",
        "answerDetected": true
      },
      {
        "id": "c73b-4",
        "prompt": "Running ipconfig /all on PC-14 shows IPv4 Address 169.254.48.12 with no Default Gateway. What is the most likely fault?",
        "options": [
          "A DNS misconfiguration stopping HTTPS certificates resolving public domain names.",
          "CPU thermal throttling reducing the Gigabit Ethernet NIC to 10 Mbps half-duplex mode.",
          "A normal public WAN IPv4 address from the ISP router for direct internet browsing.",
          "DHCP lease failure, so the client self-assigned an APIPA 169.254.x.x address."
        ],
        "correctIndex": 3,
        "explanation": "Correct: 169.254.x.x is an APIPA address self-assigned when the client cannot complete DHCP DORA. 169.254.x.x = APIPA, proving the client failed to receive a DHCP Offer/Acknowledge.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.10)",
        "answerDetected": true
      },
      {
        "id": "c73b-5",
        "prompt": "A branch link is advertised at 100 Mbps, yet real file copies only achieve 76 Mbps with 45 ms delay. Which terms match 100 Mbps, 76 Mbps, and 45 ms?",
        "options": [
          "Throughput, Bandwidth and Jitter, all measured at OSI Layer 7 Application.",
          "Bandwidth (100 Mbps capacity), Throughput (76 Mbps achieved) and Latency (45 ms delay).",
          "Latency, Packet Loss and Attenuation caused by exceeding the 100 m Cat6 cable specification.",
          "Clock Speed, Bus Width and Cache Hit Ratio inside the branch router chipset."
        ],
        "correctIndex": 1,
        "explanation": "Correct: Bandwidth is theoretical capacity (100 Mbps), throughput is real achieved rate (76 Mbps), and latency is delay (45 ms). Bandwidth = theoretical max; Throughput = real achieved rate; Latency = delay in milliseconds.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.11)",
        "answerDetected": true
      },
      {
        "id": "c74-1",
        "prompt": "Why do production data centres deploy Type 1 (bare-metal) hypervisors rather than Type 2 (hosted) hypervisors?",
        "options": [
          "Type 1 hypervisors run without Intel VT-x or AMD-V CPU instructions enabled in UEFI.",
          "Type 2 hypervisors cannot create virtual network switches or connect guest VMs via NAT mode.",
          "Running on the hardware with no Host OS layer cuts CPU/RAM overhead and security surface.",
          "Type 1 hypervisors remove the need for server RAM by storing active VMs in cloud DNS."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Type 1 hypervisors (ESXi, Hyper-V, KVM) run directly on hardware without a Host OS layer consuming CPU/RAM. Type 1 bare-metal hypervisors cut Host OS overhead and security surface for production servers.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.4 (7.4.1)",
        "answerDetected": true
      },
      {
        "id": "c74-2",
        "prompt": "A cyber lab student wants an isolated malware-analysis VM that can talk to the host machine only, with zero access to the college LAN or internet. Which vNIC mode is safest?",
        "options": [
          "Host-Only networking, a private virtual network shared only between the VM and the host.",
          "Bridged mode, so the VM gets its own DHCP lease on the college production LAN.",
          "NAT mode, so the malware VM can reach external command-and-control servers via the host IP.",
          "Direct PCIe passthrough, connecting the college core router trunk port to the guest OS."
        ],
        "correctIndex": 0,
        "explanation": "Correct: Host-Only isolates the VM to a private virtual network shared strictly with the host. Bridged = joins LAN; NAT = outbound via host IP; Host-Only = isolated private host-to-VM segment.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.1)",
        "answerDetected": true
      },
      {
        "id": "c74-3",
        "prompt": "How does Resource Aggregation differ from Resource Sharing in a virtualised cluster?",
        "options": [
          "Sharing combines four physical SAN arrays; Aggregation disables RAM allocation per VM.",
          "Aggregation works only on Type 2 laptop hypervisors; Sharing needs public SaaS.",
          "Sharing and Aggregation are identical terms for how a vSwitch tags 802.1Q frames.",
          "Aggregation pools many hosts into one cluster capacity; Sharing splits one host across VMs."
        ],
        "correctIndex": 3,
        "explanation": "Correct: Sharing divides 1 physical server across many VMs; Aggregation pools multiple hosts into one combined cluster capacity. Sharing = 1 host -> many VMs; Aggregation = many hosts -> 1 unified cluster pool.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.2)",
        "answerDetected": true
      },
      {
        "id": "c74-4",
        "prompt": "Which virtualisation feature packages a VM into VHDX/VMDK files so it can be live-migrated between clustered hosts during maintenance?",
        "options": [
          "Hypervisor escape, letting a guest process rewrite the physical UEFI firmware chip.",
          "Encapsulation: the VM's virtual hardware and disk are stored as portable VHDX/VMDK files.",
          "Noisy neighbour contention, forcing every co-hosted virtual machine to share one CPU thread.",
          "Disk defragmentation, reorganising magnetic platters across remote WAN routers."
        ],
        "correctIndex": 1,
        "explanation": "Correct: Encapsulation stores virtual hardware config and disk state as portable files, enabling live migration and rapid recovery. VM Encapsulation (VHDX/VMDK) enables hardware independence, cloning, and zero-downtime live migration.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.2, 7.4.3)",
        "answerDetected": true
      },
      {
        "id": "c74-5",
        "prompt": "A payroll VM slows down drastically every hour when a co-hosted analytics VM runs heavy reports on the same physical server. What drawback is occurring?",
        "options": [
          "Automatic APIPA lease renewal forcing the payroll VM onto a public cloud SaaS subscription.",
          "Lossless compression shrinking the physical RAM DIMMs inside the server motherboard.",
          "Noisy neighbour: the analytics VM saturates shared CPU, RAM or disk IOPS on the host.",
          "Ethernet CRC dropping every payroll database transaction because of cable EMI."
        ],
        "correctIndex": 2,
        "explanation": "Correct: One workload saturating shared CPU, RAM, or disk IOPS starves neighbouring VMs on the same host. Mitigate noisy neighbour contention using resource reservations, limits, or dedicated hosts.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.4)",
        "answerDetected": true
      },
      {
        "id": "c75-1",
        "prompt": "Under the NIST cloud definition, what makes a cloud deployment a Private Cloud?",
        "options": [
          "Exclusive use by a single organisation, whether run on-site or hosted by a provider.",
          "It must sit in the organisation's own basement and never connect to fibre broadband.",
          "It shares multi-tenant hypervisor hosts with competing firms to minimise monthly OpEx.",
          "It automatically exempts the organisation from UK GDPR and access control duties."
        ],
        "correctIndex": 0,
        "explanation": "Correct: Private cloud means single-tenant exclusive use, whether run on-premises or hosted by a third party. Private Cloud = exclusive single-organisation use (either on-premises or provider-hosted).",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.1)",
        "answerDetected": true
      },
      {
        "id": "c75-2",
        "prompt": "In the 7-Layer Cloud Shared Responsibility Matrix, which two top layers remain Customer-owned even under SaaS?",
        "options": [
          "Physical Hardware and Virtualisation hypervisor patching inside the provider data centre.",
          "Runtime libraries and System Software (Middleware & OS) security updates and patches.",
          "Application Software code patching and redundant data centre cooling generators.",
          "User Accounts & MFA, and Organisational Data, which the customer always owns."
        ],
        "correctIndex": 3,
        "explanation": "Correct: Row 1 (User Accounts & MFA) and Row 2 (Organisational Data) are always owned by the customer. Row 1 (User Accounts & MFA) and Row 2 (Organisational Data) NEVER transfer to the cloud provider.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.3)",
        "answerDetected": true
      },
      {
        "id": "c75-3",
        "prompt": "A software team wants to deploy a Python web app without patching Linux OS security updates or managing runtimes. Which cloud model fits best?",
        "options": [
          "Infrastructure as a Service (IaaS), where the team patches every guest OS manually.",
          "Platform as a Service (PaaS): provider manages the OS and runtime, the team deploys code.",
          "Software as a Service (SaaS), a fixed off-the-shelf payroll portal with no custom code.",
          "On-premises bare-metal Type 1 cluster where the team manages PSUs, hypervisors and OS."
        ],
        "correctIndex": 1,
        "explanation": "Correct: PaaS hands OS and Runtime management to the provider while the team deploys and owns its application code. IaaS = customer manages OS+; PaaS = customer manages App+ only; SaaS = customer manages Accounts & Data.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.3)",
        "answerDetected": true
      },
      {
        "id": "c75-4",
        "prompt": "An online retailer sees 10x traffic during Black Friday week and normal load all year. Which cloud benefit most directly avoids paying for idle peak servers?",
        "options": [
          "High egress charges billed per gigabyte whenever backups leave the provider region.",
          "Vendor lock-in through proprietary APIs that stops workloads moving to another cloud.",
          "Elasticity: compute scales up for peak demand and back down, with pay-as-you-go OpEx.",
          "Upfront CapEx on twelve bare-metal racks that are sized permanently for Black Friday peaks."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Elasticity automatically scales compute up for peak demand and back down afterward, avoiding idle CapEx. Elasticity aligns cost to fluctuating demand, though budget alerts are needed to prevent runaway scaling bills.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.2)",
        "answerDetected": true
      },
      {
        "id": "c75-5",
        "prompt": "A UK law firm selects a US-region cloud bucket with no transfer safeguards in place because it is 15% cheaper. What compliance risk does this introduce?",
        "options": [
          "An unlawful transfer of UK personal data outside approved jurisdictions.",
          "Layer 2 Ethernet FCS/CRC frames will exceed 100 m and lose Power over Ethernet voltage.",
          "The firm's local workstations will stop running POST checks during UEFI startup.",
          "The provider will convert the firm's SaaS subscription into bare-metal RAID 0."
        ],
        "correctIndex": 0,
        "explanation": "Correct: UK GDPR data sovereignty means personal data must not be transferred outside approved jurisdictions without verified contractual safeguards. With none in place, the US bucket breaches UK GDPR. Pick a UK region (such as UK South or London) for UK personal data, or verify contractual safeguards before data leaves the UK.",
        "difficulty": "challenge",
        "topicTag": "CA7 7.5 (7.5.1)",
        "answerDetected": true
      },
      {
        "id": "c76-1",
        "prompt": "When a hospital booking portal suffers an unplanned outage and data exposure, what does \"dual impact\" refer to?",
        "options": [
          "Running two identical Cat6 cables through one ceiling conduit for PoE switches.",
          "Installing both a Type 1 and a Type 2 hypervisor on the same database server.",
          "Using lossless and lossy compression together on nightly incremental backup archive sets.",
          "Harm to the organisation (revenue, ICO fines) and to its clients (delay, exposed data)."
        ],
        "correctIndex": 3,
        "explanation": "Correct: The organisation suffers revenue loss, SLA breaches, and ICO fines, while clients face delayed care and exposed personal data. Always analyse incident impact on BOTH the organisation (revenue, reputation, ICO fines) and its clients (disruption, privacy harm).",
        "difficulty": "foundation",
        "topicTag": "CA7 7.6 (7.6.1)",
        "answerDetected": true
      },
      {
        "id": "c76-2",
        "prompt": "Twenty retired office SSDs containing UK customer payroll records are due for disposal. Which procedure is compliant?",
        "options": [
          "Run Quick Format on each drive and place them in the general office refuse bin.",
          "NIST 800-88 cryptographic erasure or shredding, then WEEE-compliant recycling.",
          "Delete the shortcuts, rename the partition to Archive and sell the drives online.",
          "Run HDD defragmentation twice to overwrite the magnetic platters inside the SSDs."
        ],
        "correctIndex": 1,
        "explanation": "Correct: Certified sanitisation or physical destruction meets UK GDPR before environmentally compliant WEEE recycling. Never quick-format retired drives: apply NIST 800-88/crypto-erase/shredding (UK GDPR) + WEEE disposal.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      },
      {
        "id": "c76-3",
        "prompt": "A server room has surge-protected power strips but no UPS or generator. What happens during a 20-minute mains blackout?",
        "options": [
          "The surge strips switch onto internal lithium batteries for up to forty-five minutes.",
          "ECC RAM stores enough charge to keep the NVMe RAID 5 array serving database queries.",
          "Servers power off at once, risking corruption, because a surge strip has no battery.",
          "Dual PSUs generate replacement AC mains voltage whenever street power drops."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Surge strips only suppress voltage spikes and contain no battery; a UPS is needed to bridge blackouts. Surge strip = voltage spikes only; UPS = short battery bridge; Generator = multi-hour power continuity.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      },
      {
        "id": "c76-4",
        "prompt": "A financial trading desk sets RTO = 15 minutes and RPO = 5 minutes. Which Disaster Recovery site meets these targets?",
        "options": [
          "Hot site with live mirrored servers and near-real-time data replication.",
          "Cold site with empty racks, mains power and air conditioning awaiting hardware delivery.",
          "Weekly Sunday Full backups on magnetic tape stored inside the same server rack.",
          "Warm site restored manually from nightly off-site backups taken at 23:00 each evening."
        ],
        "correctIndex": 0,
        "explanation": "Correct: A Hot site keeps live mirrored servers and near-real-time data sync to achieve minute-level RTO and RPO. Match DR site to RTO/RPO: Cold (days, low cost), Warm (hours, mid cost), Hot (minutes, highest cost).",
        "difficulty": "challenge",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      },
      {
        "id": "c76-5",
        "prompt": "How should a planned firmware upgrade differ from an emergency zero-day CVE patch?",
        "options": [
          "Planned upgrades are pushed live during peak Monday trading with no testing or rollback.",
          "Emergency CVE patches must always wait six months for the annual hardware refresh cycle.",
          "Both planned upgrades and emergency patches skip SOPs to save technician time.",
          "Planned: sandbox test, off-peak window, rollback; emergency: expedited, risk-assessed patch."
        ],
        "correctIndex": 3,
        "explanation": "Correct: Planned upgrades undergo sandbox testing, off-peak scheduling, and verified rollback; critical CVEs use expedited emergency change control with a documented rollback. Planned upgrades: sandbox test -> off-peak window -> rollback plan; Emergency CVE: expedited risk-controlled patch.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      }
    ]
  },
  {
    "packId": "ca7-misconceptions-18",
    "title": "CA7 Two-Tier Misconception & Reasoning Challenge (18 MCQs)",
    "description": "18 synthesis questions converted from CBL two-tier diagnostics testing BOTH correct verdict and mechanism.",
    "topic": "CA7 Misconceptions & Exam Reasoning (7.1–7.6)",
    "recommendedMinutes": 25,
    "questions": [
      {
        "id": "tt71-1",
        "prompt": "A technician claims RAID 10 protects an office server against ransomware. Which verdict and technical reason are right?",
        "options": [
          "True: RAID 10 keeps the second mirror disk write-protected until nightly verification.",
          "False: RAID protects only against physical disk loss; encrypted blocks mirror to both disks instantly.",
          "True: RAID 10 parity calculates a clean rollback snapshot at the end of every working day.",
          "False: RAID only strips malware signatures across odd bays without storing user files."
        ],
        "correctIndex": 1,
        "explanation": "RAID provides hardware availability, not backup. Ransomware writes are mirrored immediately to every healthy pair; use immutable 3-2-1 backups.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.2)",
        "answerDetected": true
      },
      {
        "id": "tt71-2",
        "prompt": "A colleague schedules weekly mechanical defragmentation on new M.2 NVMe SSDs. Should you approve or block this, and why?",
        "options": [
          "Approve: defragmentation aligns magnetic read/write heads on NVMe platters for faster seek times.",
          "Approve: NAND cells require weekly sector moves to unlock higher PCIe clock speeds.",
          "Block: SSDs gain no seek speed from defragmenting and waste finite flash write cycles (use TRIM).",
          "Block: Windows forbids any maintenance utility from touching PCIe solid-state drives."
        ],
        "correctIndex": 2,
        "explanation": "SSDs have no moving read heads, so defragmentation gives zero speed boost while burning finite NAND P/E cycles. Enable TRIM instead.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.1 (7.1.2)",
        "answerDetected": true
      },
      {
        "id": "tt71-3",
        "prompt": "When editing 4K video fills physical RAM, speed collapses despite 500 GB free SSD space. Why?",
        "options": [
          "ROM firmware ran out of executable space while running GPU shaders directly.",
          "Virtual memory paging swaps active pages to much slower SSD storage, stalling the CPU.",
          "UEFI POST restarts continuously whenever system DRAM utilisation exceeds 80%.",
          "Multitasking CPU cores switch permanently into read-only batch mode until reboot."
        ],
        "correctIndex": 1,
        "explanation": "Virtual memory thrashing swaps working pages onto secondary storage, which has far higher latency than DRAM.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.1)",
        "answerDetected": true
      },
      {
        "id": "tt72-1",
        "prompt": "A server uses Sunday Full + Mon-Thu Incremental backups. Wednesday tape fails. Can you restore all Thursday files on Friday?",
        "options": [
          "Yes: Thursday Incremental stores every change made since the Sunday Full baseline.",
          "No: Thursday Incremental stores only deltas since Wednesday, so Wednesday loss breaks the chain.",
          "Yes: Sunday Full plus Monday and Tuesday tapes automatically skip missing midweek links.",
          "No: Incremental backups can only restore single files, never complete server volumes."
        ],
        "correctIndex": 1,
        "explanation": "Incremental chains are strictly sequential from the last Full. Only Differential sets capture all changes since Sunday Full.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.2)",
        "answerDetected": true
      },
      {
        "id": "tt72-2",
        "prompt": "A director claims moving 200 staff to open-source Linux and LibreOffice cuts software TCO to £0. Why is this misleading?",
        "options": [
          "Accurate: £0 licence fees always produce £0 Total Cost of Ownership over 5 years.",
          "False: Open-source software always demands twice as much physical RAM on desktops.",
          "False: While licences drop to £0, training, file/macro migration, and paid support SLAs still cost money.",
          "Accurate: Support SLAs are legally banned for all open-source office distributions."
        ],
        "correctIndex": 2,
        "explanation": "TCO includes licences plus training, migration compatibility, and commercial support contracts.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.3)",
        "answerDetected": true
      },
      {
        "id": "tt72-3",
        "prompt": "A hospital infusion pump needs sub-millisecond deadlines. Why is a desktop Multitasking OS unsuitable even on fast hardware?",
        "options": [
          "Desktop multi-core CPUs cannot read floating-point medical sensor voltages.",
          "Background updates, paging, or scheduler contention can delay response unpredictably; use an RTOS.",
          "Desktop OS kernels can only run one driver thread per minute on embedded buses.",
          "Multitasking OS editions forbid network telemetry logging by hospital devices."
        ],
        "correctIndex": 1,
        "explanation": "Fast average speed does not guarantee deterministic deadlines; safety-critical timing requires a Real-Time OS (RTOS).",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.1)",
        "answerDetected": true
      },
      {
        "id": "tt73a-1",
        "prompt": "An apprentice claims VLAN 10 and VLAN 30 encrypt Staff traffic across the switch trunk. Which correction is accurate?",
        "options": [
          "Correct: 802.1Q tags encrypt every frame payload using a 4-byte symmetric cipher.",
          "Correct: VLAN trunk ports automatically enforce TLS 1.3 between switch closets.",
          "Incorrect: 802.1Q VLANs separate Layer 2 broadcast domains logically, so encryption still needs TLS/IPsec/WPA3.",
          "Incorrect: VLAN tags act as a Layer 3 router so devices across VLANs stay merged on one subnet."
        ],
        "correctIndex": 2,
        "explanation": "802.1Q VLAN headers carry plaintext VLAN IDs to isolate Layer 2 broadcast domains; use TLS, IPsec, or WPA3 for confidentiality.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.4)",
        "answerDetected": true
      },
      {
        "id": "tt73a-2",
        "prompt": "A plan specifies single-mode fibre optic cable to power ceiling Wi-Fi WAPs via PoE 60 m away. Will it work?",
        "options": [
          "Yes: laser light over single-mode fibre powers PoE access points past 1 km.",
          "Yes: adding a fibre PoE injector sends 48 V DC safely down glass cores.",
          "No: fibre carries light pulses, not electrical power; use Cat6A copper (<= 100 m) to a PoE switch.",
          "No: Wi-Fi access points require coaxial TV cable instead of twisted-pair Ethernet."
        ],
        "correctIndex": 2,
        "explanation": "Glass fibre transmits light only and cannot deliver PoE current; Cat6A copper (100 m limit) carries both 10G data and PoE.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.3)",
        "answerDetected": true
      },
      {
        "id": "tt73a-3",
        "prompt": "PCs on 192.168.10.0/24 print to 192.168.10.50 locally, yet cannot reach server 192.168.20.10. What explains both observations?",
        "options": [
          "An unmanaged L2 switch routes across subnets only when printer drivers are updated.",
          "Same-subnet traffic uses Layer 2 ARP/MAC forwarding, while inter-subnet traffic requires a Layer 3 router.",
          "Default gateways handle local printers, whereas switches route different IP ranges directly.",
          "Subnet masks block TCP port 443 whenever Ethernet patch leads exceed 10 metres."
        ],
        "correctIndex": 1,
        "explanation": "Local same-subnet traffic uses ARP + Layer 2 MAC forwarding; moving between 192.168.10.0/24 and .20.0/24 requires a Layer 3 Default Gateway.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.6)",
        "answerDetected": true
      },
      {
        "id": "tt73b-1",
        "prompt": "A student writes: \"Ethernet Layer 2 CRC repairs corrupted bits before passing frames to IP.\" What really happens?",
        "options": [
          "True: Layer 2 parity bits reconstruct damaged Ethernet frames just like ECC RAM.",
          "False: Layer 2 CRC detects errors and drops the frame; Layer 4 TCP requests retransmission.",
          "False: Layer 3 IP detects CRC errors and edits corrupted payloads in router buffers.",
          "True: Ethernet FCS buffers bad frames at Layer 1 until cable interference stops."
        ],
        "correctIndex": 1,
        "explanation": "Ethernet FCS/CRC only detects corruption and discards damaged frames; TCP (Layer 4) handles reliable retransmission.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.9)",
        "answerDetected": true
      },
      {
        "id": "tt73b-2",
        "prompt": "Running ping on intranet.firm.co.uk times out, yet the site opens over HTTPS. Why might a firewall drop ping?",
        "options": [
          "The browser must be loading cached spoofed pages because timeout proves server failure.",
          "ICMP Echo delivers executable ransomware payloads unless disabled at NIC firmware level.",
          "Hardened firewalls often drop ICMP Echo to limit host-discovery scans while allowing TCP port 443.",
          "HTTPS runs inside ICMP packets whenever Layer 3 routing tables lack DNS records."
        ],
        "correctIndex": 2,
        "explanation": "ICMP (ping) and TCP/443 (HTTPS) are filtered independently; default-deny rules often block ICMP while allowing HTTPS.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.11)",
        "answerDetected": true
      },
      {
        "id": "tt73b-3",
        "prompt": "A student computes upload time for a 200 MB file at 100 Mbps as 200 / 100 = 2 seconds. What is the exact fix?",
        "options": [
          "Correct: MB and Mbps cancel directly because networking treats 1 Byte as 1 bit.",
          "Divide by 8 instead: (200 MB / 8) / 100 Mbps plus latency in milliseconds.",
          "Convert MB to bits (x8): (200 x 8) / 100 = 16 s, plus link latency converted to seconds.",
          "Multiply 200 x 100 and divide by 1,000 ms latency for total RTT upload speed."
        ],
        "correctIndex": 2,
        "explanation": "1 Byte = 8 bits, so 200 MB = 1,600 Mb (16 s at 100 Mbps) plus latency in seconds (ms / 1,000).",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.11)",
        "answerDetected": true
      },
      {
        "id": "tt74-1",
        "prompt": "An admin skips nightly off-site VM backups because they take daily local hypervisor snapshots. Why is this unsafe?",
        "options": [
          "Local snapshots replicate automatically to cloud storage only once a month.",
          "Snapshots capture only RAM state, never virtual disk blocks, leaving files unsaved.",
          "Snapshots are delta files tied to the parent VHDX/VMDK on the same datastore, so host/datastore failure destroys both.",
          "Type 1 hypervisors forbid restoring more than one snapshot per guest VM per year."
        ],
        "correctIndex": 2,
        "explanation": "VM snapshots are short-term rollback states dependent on the local parent disk, never an off-site immutable 3-2-1 backup.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.4)",
        "answerDetected": true
      },
      {
        "id": "tt74-2",
        "prompt": "VirtualBox shows \"VT-x is disabled in the BIOS\" booting a 64-bit Linux VM. What solves it and why?",
        "options": [
          "Buy a server motherboard, because Type 2 hypervisors never support 64-bit guest OSes.",
          "Enable Intel VT-x / AMD-V in UEFI firmware to unlock hardware-assisted CPU virtualisation.",
          "Disable UEFI Secure Boot and format the NVMe drive under FAT32 first.",
          "Switch the VM network adapter from NAT to Bridged so VT-x packets pass over LAN."
        ],
        "correctIndex": 1,
        "explanation": "Modern CPUs include VT-x/AMD-V hardware extensions disabled by default on some firmware; enabling them lets guest kernels execute cleanly.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.1)",
        "answerDetected": true
      },
      {
        "id": "tt75-1",
        "prompt": "A manager assumes the SaaS vendor is solely liable if a forgotten leaver account leaks records. Which ownership split applies?",
        "options": [
          "Vendor owns all 7 layers in SaaS, including customer staff onboarding and data hygiene.",
          "Vendor owns only physical rack hardware, leaving OS and runtime updates on the client.",
          "Even in SaaS, User Accounts/MFA and Organisational Data stay Client responsibility while Provider owns App to Hardware.",
          "Cloud Shared Responsibility applies strictly to IaaS servers, never SaaS platforms."
        ],
        "correctIndex": 2,
        "explanation": "In the 7-layer model, Rows 1-2 (User Accounts & Data) remain Customer responsibility across IaaS, PaaS, and SaaS.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.3)",
        "answerDetected": true
      },
      {
        "id": "tt75-2",
        "prompt": "A firm relies on desktop cloud folder sync (OneDrive/Dropbox) as its sole ransomware protection. What is missing?",
        "options": [
          "Nothing: cloud sync automatically air-gaps deleted files against local encryption.",
          "Adding a second desktop sync target guarantees unencrypted offline history forever.",
          "Sync replicates encrypted files instantly; resilience requires immutable write-once 3-2-1 backups plus test restores.",
          "Switching from SaaS sync to RAID 5 NAS blocks credential-based ransomware writes."
        ],
        "correctIndex": 2,
        "explanation": "Desktop sync mirrors ransomware overwrites automatically. True recovery requires immutable versioned off-site backups isolated from user credentials.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.3)",
        "answerDetected": true
      },
      {
        "id": "tt76-1",
        "prompt": "A tech runs Windows Quick Format on 15 finance laptops before charity donation. Why does this risk a UK GDPR breach?",
        "options": [
          "Quick Format randomly encrypts sectors, breaking charity environmental WEEE licences.",
          "Quick Format resets file pointers without overwriting underlying data; apply NIST 800-88 / shredding + WEEE disposal.",
          "Removing AD accounts alongside Quick Format is enough, provided BitLocker keys sit on USB.",
          "Quick Format wears out optical drives before charitable hardware reuse can begin."
        ],
        "correctIndex": 1,
        "explanation": "Quick Format leaves data recoverable. UK GDPR + environmental compliance require NIST 800-88 sanitisation, crypto-erasure, or shredding plus WEEE.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      },
      {
        "id": "tt76-2",
        "prompt": "A manager fits £40 surge-protected extension blocks on server racks to survive winter blackouts. What happens when power cuts?",
        "options": [
          "Servers stay online for 30 minutes per surge strip while dual PSUs share battery load.",
          "Servers crash instantly: surge strips contain no battery, requiring an Online UPS + standby generator.",
          "Plugging each dual PSU into separate wall surge blocks bridges multi-hour grid blackouts.",
          "ECC RAM stores residual grid AC to write active database transactions cleanly."
        ],
        "correctIndex": 1,
        "explanation": "Surge blocks suppress voltage spikes only; battery-backed Online UPS covers immediate transfer to a generator for prolonged outages.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      }
    ]
  },
  {
    "packId": "ca7-71-hardware",
    "title": "CA7 7.1 Hardware & Physical Infrastructure (9 MCQs)",
    "description": "ECC RAM, thermal throttling, NVMe SSD/TRIM, RAID 10, SAN vs NAS, SPOFs, and virtual memory paging.",
    "topic": "CA7 7.1 Hardware & Physical Computers",
    "recommendedMinutes": 12,
    "questions": [
      {
        "id": "c71-1",
        "prompt": "Why do enterprise servers use ECC RAM instead of standard non-ECC desktop DIMMs?",
        "options": [
          "ECC RAM doubles the CPU clock frequency without any extra motherboard cooling hardware.",
          "ECC RAM keeps stored application data permanently after mains power is disconnected.",
          "ECC RAM detects and corrects single-bit memory errors, preventing silent data corruption.",
          "ECC RAM replaces secondary NVMe or HDD storage by embedding flash blocks on every module."
        ],
        "correctIndex": 2,
        "explanation": "Correct: ECC parity bits fix single-bit flips in flight, preventing silent data corruption and server crashes. ECC RAM prevents silent corruption and unplanned reboots in 24/7 servers by correcting single-bit memory errors.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.1 (7.1.1)",
        "answerDetected": true
      },
      {
        "id": "c71-2",
        "prompt": "A workstation CPU drops from 4.2 GHz to 1.6 GHz after ten minutes of rendering while fan noise spikes. What is the direct hardware cause?",
        "options": [
          "UEFI POST has failed permanently because the CMOS battery voltage dropped during rendering.",
          "Thermal throttling: heat from dust or a failed fan makes the CPU cut its clock speed.",
          "Virtual memory paging has filled the read-only firmware ROM with GPU frame buffers.",
          "The chipset converted the desktop DIMM slots into slower laptop SO-DIMM timing."
        ],
        "correctIndex": 1,
        "explanation": "Correct: When heatsink dust or failed fans push temperatures near TjMax, the CPU reduces clock speed to prevent thermal damage. Thermal throttling lowers CPU clock speed under heat stress; inspect fans, airflow, and thermal paste.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.1)",
        "answerDetected": true
      },
      {
        "id": "c71-3",
        "prompt": "Which maintenance mechanism keeps an NVMe M.2 SSD fast and healthy over time?",
        "options": [
          "Weekly full defragmentation to align the magnetic read heads across platter cylinders.",
          "Formatting the SSD as an optical read-only volume so OS files cannot be modified.",
          "Disabling the L1-L3 CPU cache in UEFI so every write goes straight to the PCIe lane.",
          "TRIM to flag unused blocks for erasure, plus wear levelling to spread writes across cells."
        ],
        "correctIndex": 3,
        "explanation": "Correct: TRIM marks unused NAND blocks for erasure while wear levelling spreads writes evenly across flash cells. Use TRIM and wear levelling for SSDs; reserve defragmentation strictly for mechanical HDDs.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.1 (7.1.2)",
        "answerDetected": true
      },
      {
        "id": "c71-4",
        "prompt": "A 4-drive RAID 10 array (Pair 1: D1/D2, Pair 2: D3/D4) suffers a failure on D1. Which second simultaneous failure would still keep data online?",
        "options": [
          "D3 or D4, because each mirror pair would still have one working drive.",
          "Drive D2, because RAID 10 stores distributed parity across all four drive bays.",
          "Both D3 and D4 together, because Pair 1 still has D2 online to rebuild the stripe.",
          "No second drive can fail, because RAID 10 tolerates only one failure in the chassis."
        ],
        "correctIndex": 0,
        "explanation": "Correct: D3 and D4 are in Pair 2, so both mirror pairs retain one surviving healthy copy. RAID 10 survives up to one failed drive per mirror pair, but losing both drives in the same pair causes total data loss.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.2)",
        "answerDetected": true
      },
      {
        "id": "c71-5",
        "prompt": "A database cluster requires low-latency block-level storage that mounts directly as local disks over Fibre Channel. Which architecture matches?",
        "options": [
          "Network Attached Storage (NAS) sharing SMB file folders over office Wi-Fi.",
          "Read-Only Memory (ROM) on the motherboard chipset storing live customer SQL tables.",
          "Storage Area Network (SAN), exposing block-level volumes over Fibre Channel or iSCSI.",
          "An optical Blu-ray archival jukebox attached through one USB 2.0 hub on reception."
        ],
        "correctIndex": 2,
        "explanation": "Correct: A SAN exposes raw block-level volumes over a dedicated Fibre Channel or iSCSI fabric. SAN delivers block-level storage (FC/iSCSI) for high-IOPS databases and hypervisors; NAS delivers file shares (SMB/NFS).",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.2)",
        "answerDetected": true
      },
      {
        "id": "c71-6",
        "prompt": "Which enterprise server feature directly removes a physical single point of failure (SPOF) during 24/7 operation?",
        "options": [
          "RGB LED tempered-glass side panel for visual inspection of rack internals.",
          "RAID 0 striping across two consumer HDDs for doubled sequential write speed.",
          "Dual hot-swap power supply units (PSUs) connected to separate power circuits.",
          "Single non-ECC desktop DIMM stick to simplify firmware memory timing."
        ],
        "correctIndex": 2,
        "explanation": "Dual hot-swap PSUs allow a failed unit to be swapped online without downtime. Together with ECC RAM and RAID 10/5, they eliminate physical SPOFs.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.1, 7.1.2)",
        "answerDetected": true
      },
      {
        "id": "tt71-1",
        "prompt": "A technician claims RAID 10 protects an office server against ransomware. Which verdict and technical reason are right?",
        "options": [
          "True: RAID 10 keeps the second mirror disk write-protected until nightly verification.",
          "False: RAID protects only against physical disk loss; encrypted blocks mirror to both disks instantly.",
          "True: RAID 10 parity calculates a clean rollback snapshot at the end of every working day.",
          "False: RAID only strips malware signatures across odd bays without storing user files."
        ],
        "correctIndex": 1,
        "explanation": "RAID provides hardware availability, not backup. Ransomware writes are mirrored immediately to every healthy pair; use immutable 3-2-1 backups.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.2)",
        "answerDetected": true
      },
      {
        "id": "tt71-2",
        "prompt": "A colleague schedules weekly mechanical defragmentation on new M.2 NVMe SSDs. Should you approve or block this, and why?",
        "options": [
          "Approve: defragmentation aligns magnetic read/write heads on NVMe platters for faster seek times.",
          "Approve: NAND cells require weekly sector moves to unlock higher PCIe clock speeds.",
          "Block: SSDs gain no seek speed from defragmenting and waste finite flash write cycles (use TRIM).",
          "Block: Windows forbids any maintenance utility from touching PCIe solid-state drives."
        ],
        "correctIndex": 2,
        "explanation": "SSDs have no moving read heads, so defragmentation gives zero speed boost while burning finite NAND P/E cycles. Enable TRIM instead.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.1 (7.1.2)",
        "answerDetected": true
      },
      {
        "id": "tt71-3",
        "prompt": "When editing 4K video fills physical RAM, speed collapses despite 500 GB free SSD space. Why?",
        "options": [
          "ROM firmware ran out of executable space while running GPU shaders directly.",
          "Virtual memory paging swaps active pages to much slower SSD storage, stalling the CPU.",
          "UEFI POST restarts continuously whenever system DRAM utilisation exceeds 80%.",
          "Multitasking CPU cores switch permanently into read-only batch mode until reboot."
        ],
        "correctIndex": 1,
        "explanation": "Virtual memory thrashing swaps working pages onto secondary storage, which has far higher latency than DRAM.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.1 (7.1.1)",
        "answerDetected": true
      }
    ]
  },
  {
    "packId": "ca7-72-software",
    "title": "CA7 7.2 Operating Systems, Utilities & Software (9 MCQs)",
    "description": "RTOS vs Multitasking time-slicing, Full/Incremental/Differential backups, lossless compression, RDBMS, and Open-Source TCO.",
    "topic": "CA7 7.2 Operating Systems & Utilities",
    "recommendedMinutes": 12,
    "questions": [
      {
        "id": "c72-1",
        "prompt": "An automated car braking controller must trigger valves within 2 milliseconds every single time without fail. Which OS category is required?",
        "options": [
          "Batch Operating System grouping braking sensor readings overnight for morning processing.",
          "Network Operating System enforcing Active Directory Group Policy across office PCs.",
          "Desktop multitasking OS prioritising background antivirus scans and animations over I/O.",
          "Real-Time Operating System (RTOS), guaranteeing execution within strict hard deadlines."
        ],
        "correctIndex": 3,
        "explanation": "Correct: An RTOS guarantees deterministic execution within strict hard deadlines. Choose RTOS whenever deterministic hard deadlines are required for industrial, medical, or automotive control.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.1)",
        "answerDetected": true
      },
      {
        "id": "c72-2",
        "prompt": "How does a Multitasking OS allow one CPU core to appear to run multiple applications concurrently?",
        "options": [
          "Permanently copying every open application binary into UEFI ROM at startup.",
          "The kernel rapidly switches CPU time slices between processes and handles interrupts.",
          "Disabling device drivers so applications talk directly to raw motherboard voltages.",
          "Compressing open windows with lossy video codecs before sending them to the print spooler."
        ],
        "correctIndex": 1,
        "explanation": "Correct: This is time-slicing: the kernel rapidly switches CPU time slices between processes and responds to hardware interrupts. Multitasking kernels share CPU cores via rapid time-slicing and interrupt handling.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.2 (7.2.1)",
        "answerDetected": true
      },
      {
        "id": "c72-3",
        "prompt": "A firm runs a Sunday Full backup and Mon-Thu Differential backups. The server fails on Friday morning. Which backup sets are required to restore?",
        "options": [
          "Sunday Full plus Thursday Differential, which holds every change since that Full.",
          "Sunday Full plus the Monday, Tuesday, Wednesday and Thursday Differentials in order.",
          "Thursday Differential alone, because a Differential contains the whole OS baseline.",
          "Monday and Thursday Differentials combined, with no need for the Sunday Full image."
        ],
        "correctIndex": 0,
        "explanation": "Correct: Each Differential captures all changes since the last Full, so only 2 sets are needed to restore. Differential restore needs 2 sets (last Full + latest Differential); Incremental restore needs Full + every daily set.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.2)",
        "answerDetected": true
      },
      {
        "id": "c72-4",
        "prompt": "Why must medical DICOM scans or legal contracts use lossless compression rather than lossy compression?",
        "options": [
          "Lossy compression encrypts documents with weak keys that fail UK GDPR password rules.",
          "Lossless compression always produces smaller files than lossy on photographs and audio.",
          "Lossless compression rebuilds every original bit exactly, so no detail is discarded.",
          "Operating systems cannot open lossy files without installing a Type 1 hypervisor."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Lossless algorithms (e.g. ZIP/PNG/FLAC) preserve exact original data without discarding detail. Use lossless compression for text, code, contracts, and medical imagery where zero data alteration is permitted.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.2 (7.2.2)",
        "answerDetected": true
      },
      {
        "id": "c72-5",
        "prompt": "Twelve sales staff edit one shared Excel spreadsheet, causing overwritten orders and mismatched customer IDs. Why is a Relational DBMS better?",
        "options": [
          "A Relational DBMS needs no network switches because it stores records in browser cookies.",
          "A Relational DBMS applies record locking and referential integrity (primary/foreign keys).",
          "A Relational DBMS removes the need for regular backups or access control.",
          "Spreadsheets cannot do arithmetic, whereas a DBMS is designed solely for graphic layout."
        ],
        "correctIndex": 1,
        "explanation": "Correct: A Relational DBMS uses primary/foreign keys for integrity and record locking so concurrent edits do not overwrite data. Relational DBMS solves concurrent editing and data inconsistency via record locking, primary/foreign keys, and referential integrity.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.3)",
        "answerDetected": true
      },
      {
        "id": "c72-6",
        "prompt": "When comparing Open-Source vs Proprietary software on 5-year Total Cost of Ownership (TCO), which statement is accurate?",
        "options": [
          "Open-source software guarantees £0 total lifecycle cost across every deployment.",
          "Open-source removes per-seat licence fees but still incurs training and support SLA costs.",
          "Proprietary code can be edited freely by any local technician to fix zero-day bugs.",
          "Proprietary suites require zero ongoing subscription or maintenance fees."
        ],
        "correctIndex": 1,
        "explanation": "Zero licence fee does not mean £0 TCO: include training, migration, and support SLAs alongside commercial licence models.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.3)",
        "answerDetected": true
      },
      {
        "id": "tt72-1",
        "prompt": "A server uses Sunday Full + Mon-Thu Incremental backups. Wednesday tape fails. Can you restore all Thursday files on Friday?",
        "options": [
          "Yes: Thursday Incremental stores every change made since the Sunday Full baseline.",
          "No: Thursday Incremental stores only deltas since Wednesday, so Wednesday loss breaks the chain.",
          "Yes: Sunday Full plus Monday and Tuesday tapes automatically skip missing midweek links.",
          "No: Incremental backups can only restore single files, never complete server volumes."
        ],
        "correctIndex": 1,
        "explanation": "Incremental chains are strictly sequential from the last Full. Only Differential sets capture all changes since Sunday Full.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.2)",
        "answerDetected": true
      },
      {
        "id": "tt72-2",
        "prompt": "A director claims moving 200 staff to open-source Linux and LibreOffice cuts software TCO to £0. Why is this misleading?",
        "options": [
          "Accurate: £0 licence fees always produce £0 Total Cost of Ownership over 5 years.",
          "False: Open-source software always demands twice as much physical RAM on desktops.",
          "False: While licences drop to £0, training, file/macro migration, and paid support SLAs still cost money.",
          "Accurate: Support SLAs are legally banned for all open-source office distributions."
        ],
        "correctIndex": 2,
        "explanation": "TCO includes licences plus training, migration compatibility, and commercial support contracts.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.3)",
        "answerDetected": true
      },
      {
        "id": "tt72-3",
        "prompt": "A hospital infusion pump needs sub-millisecond deadlines. Why is a desktop Multitasking OS unsuitable even on fast hardware?",
        "options": [
          "Desktop multi-core CPUs cannot read floating-point medical sensor voltages.",
          "Background updates, paging, or scheduler contention can delay response unpredictably; use an RTOS.",
          "Desktop OS kernels can only run one driver thread per minute on embedded buses.",
          "Multitasking OS editions forbid network telemetry logging by hospital devices."
        ],
        "correctIndex": 1,
        "explanation": "Fast average speed does not guarantee deterministic deadlines; safety-critical timing requires a Real-Time OS (RTOS).",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.2 (7.2.1)",
        "answerDetected": true
      }
    ]
  },
  {
    "packId": "ca7-73-networks",
    "title": "CA7 7.3 Networks, Topologies, OSI & Protocols (19 MCQs)",
    "description": "PAN/LAN/MAN/WAN, Cat6A PoE vs fibre, 802.1Q VLANs, Layer 3 gateways, OSI/TCP-IP encapsulation, CRC vs TCP, DNS/ping & transfer time.",
    "topic": "CA7 7.3 Networks, OSI & Protocols",
    "recommendedMinutes": 25,
    "questions": [
      {
        "id": "c73a-1",
        "prompt": "What primary criterion distinguishes a LAN from a WAN in network architecture?",
        "options": [
          "Whether the network has more than fifty desktop users logged into Active Directory.",
          "Whether endpoints use Wi-Fi 6 access points rather than twisted-pair Cat6 copper.",
          "Whether client computers run open-source Linux instead of proprietary Windows editions.",
          "Geographic scope and infrastructure ownership: a LAN is one site on private cabling."
        ],
        "correctIndex": 3,
        "explanation": "Correct: A LAN covers one local site on privately owned cabling; a WAN spans wide geography over leased carrier links. Classify PAN/LAN/MAN/WAN by geographic span and who owns the transmission infrastructure, not user count.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.3a (7.3.2)",
        "answerDetected": true
      },
      {
        "id": "c73a-2",
        "prompt": "A technician must link two workshops 240 metres apart past high-voltage welding machinery. Which transmission medium is required?",
        "options": [
          "Fibre optic cable, which exceeds the 100 m copper limit and is immune to EMI.",
          "Unshielded Cat5e copper patch cable carrying PoE from the ground-floor access switch.",
          "A 2.4 GHz consumer Wi-Fi repeater placed midway inside the steel-framed welding bay.",
          "A Bluetooth PAN adapter paired between the two workshop distribution switches 240 m apart."
        ],
        "correctIndex": 0,
        "explanation": "Correct: Fibre exceeds the 100 m copper limit and uses light pulses, giving complete immunity to electromagnetic interference (EMI). Fibre optic solves both long runs (>100 m) and heavy EMI environments where copper Ethernet fails.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.3)",
        "answerDetected": true
      },
      {
        "id": "c73a-3",
        "prompt": "Why are ceiling-mounted wireless access points normally cabled with Cat6/Cat6A copper rather than fibre optic?",
        "options": [
          "Cat6 copper transmits data faster than single-mode laser fibre over 10 km outdoor runs.",
          "Copper Ethernet is 100% immune to interference from fluorescent lights and motors.",
          "Copper carries data and DC power together over PoE, avoiding costly ceiling mains sockets.",
          "Wi-Fi frames cannot travel over fibre uplinks once converted into Ethernet frames."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Cat6/6A delivers both data and DC electrical power via PoE, avoiding costly ceiling mains sockets. Use copper Cat6/6A (<100 m) when PoE power delivery is needed for WAPs, VoIP phones, or CCTV.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.3)",
        "answerDetected": true
      },
      {
        "id": "c73a-4",
        "prompt": "What does configuring IEEE 802.1Q VLAN 10 (Staff) and VLAN 30 (Guest) on a single managed switch achieve?",
        "options": [
          "Encrypts all guest web traffic with AES-256, so HTTPS or WPA3 is not needed.",
          "Separates Layer 2 broadcast domains, so Staff and Guest ports are isolated on one switch.",
          "Eliminates the physical switch as a single point of failure if its power supply fails.",
          "Doubles the 100 m cable length limit of every connected Cat6 Ethernet port."
        ],
        "correctIndex": 1,
        "explanation": "Correct: VLANs isolate broadcasts and restrict direct Layer 2 reachability between Staff and Guest ports on one switch. IEEE 802.1Q VLANs separate Layer 2 broadcast domains logically on shared hardware, without encrypting traffic.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.4)",
        "answerDetected": true
      },
      {
        "id": "c73a-5",
        "prompt": "Why does a 150-staff accountancy firm choose a Client-Server architecture over Peer-to-Peer (P2P)?",
        "options": [
          "Central Active Directory accounts, consistent Group Policy settings and server backups.",
          "Client-Server removes the need for network switches or server-room cooling.",
          "Client-Server has no upfront server hardware or NOS licence cost compared with P2P.",
          "Client-Server stops any single server from ever suffering downtime, even without redundancy."
        ],
        "correctIndex": 0,
        "explanation": "Correct: Client-Server provides Active Directory accounts, consistent security policies, and central server backups. Client-Server scales cleanly via centralised authentication, policy control, and automated backups.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.5)",
        "answerDetected": true
      },
      {
        "id": "c73a-6",
        "prompt": "Which device forwards frames within a single LAN using MAC addresses, and which forwards packets between different IP subnets?",
        "options": [
          "L2 switch routes WAN IP packets; L3 router forwards local Ethernet frames by MAC.",
          "Both L2 switches and L1 patch panels run NAT and QoS across public BGP routes.",
          "Wireless access points replace routers by assigning public IPv4 addresses via MAC tables.",
          "L2 switch forwards by MAC within a LAN; L3 router forwards by IP between subnets."
        ],
        "correctIndex": 3,
        "explanation": "Correct: Switches learn MAC addresses at Layer 2; Routers use IP routing tables at Layer 3 (and serve as Default Gateway). Remember: Switch = Layer 2 MAC (inside LAN); Router = Layer 3 IP, Default Gateway, NAT, QoS (between networks).",
        "difficulty": "foundation",
        "topicTag": "CA7 7.3a (7.3.6)",
        "answerDetected": true
      },
      {
        "id": "c73b-1",
        "prompt": "Which sequence correctly matches the Protocol Data Units (PDUs) from OSI Layer 4 down to Layer 1?",
        "options": [
          "Packet -> Segment -> Bits -> Frame as data moves downward toward the copper cable.",
          "Segment (L4) -> Packet (L3) -> Frame (L2) -> Bits (L1) as data moves down the stack.",
          "Frame -> Packet -> Segment -> Data during encapsulation toward the NIC transceiver.",
          "Bits -> Frame -> Segment -> Packet across the TCP/IP Application and Transport layers."
        ],
        "correctIndex": 1,
        "explanation": "Correct: L4 Transport creates Segments, L3 Network creates Packets, L2 Data Link creates Frames, L1 sends Bits. Down the stack: Data (L5-7) -> Segment (L4) -> Packet (L3) -> Frame (L2) -> Bits (L1).",
        "difficulty": "foundation",
        "topicTag": "CA7 7.3b (7.3.7, 7.3.8)",
        "answerDetected": true
      },
      {
        "id": "c73b-2",
        "prompt": "During Ethernet transmission, noise flips two bits in a frame. What happens at Layer 2 and Layer 4?",
        "options": [
          "L2 FCS/CRC repairs the flipped bits, so TCP never notices any packet loss.",
          "The L3 IP TTL field rewrites the damaged payload before passing it to the browser.",
          "L2 FCS/CRC detects the corrupt frame and drops it; L4 TCP then retransmits the segment.",
          "L4 UDP automatically holds the stream and negotiates a three-way retransmission handshake."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Ethernet CRC only detects errors and discards corrupt frames; TCP recovers the missing segment. L2 CRC detects and drops corrupt frames; L4 TCP retransmits missing segments; UDP does not retransmit.",
        "difficulty": "challenge",
        "topicTag": "CA7 7.3b (7.3.9)",
        "answerDetected": true
      },
      {
        "id": "c73b-3",
        "prompt": "Which protocol pair secures remote CLI administration and encrypted file transfer over TCP port 22?",
        "options": [
          "SSH for remote command-line administration and SFTP for encrypted file transfer on TCP 22.",
          "FTP and Telnet with plaintext credentials across TCP ports 21 and 23.",
          "SMTP and POP3, used for sending and downloading unencrypted departmental email.",
          "DHCP and DNS operating over UDP ports 67, 68 and 53 for automatic host addressing."
        ],
        "correctIndex": 0,
        "explanation": "Correct: SSH (remote shell) and SFTP (encrypted file transfer) both operate securely over TCP port 22. Replace insecure Telnet/FTP with SSH and SFTP on TCP port 22.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.10)",
        "answerDetected": true
      },
      {
        "id": "c73b-4",
        "prompt": "Running ipconfig /all on PC-14 shows IPv4 Address 169.254.48.12 with no Default Gateway. What is the most likely fault?",
        "options": [
          "A DNS misconfiguration stopping HTTPS certificates resolving public domain names.",
          "CPU thermal throttling reducing the Gigabit Ethernet NIC to 10 Mbps half-duplex mode.",
          "A normal public WAN IPv4 address from the ISP router for direct internet browsing.",
          "DHCP lease failure, so the client self-assigned an APIPA 169.254.x.x address."
        ],
        "correctIndex": 3,
        "explanation": "Correct: 169.254.x.x is an APIPA address self-assigned when the client cannot complete DHCP DORA. 169.254.x.x = APIPA, proving the client failed to receive a DHCP Offer/Acknowledge.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.10)",
        "answerDetected": true
      },
      {
        "id": "c73b-5",
        "prompt": "A branch link is advertised at 100 Mbps, yet real file copies only achieve 76 Mbps with 45 ms delay. Which terms match 100 Mbps, 76 Mbps, and 45 ms?",
        "options": [
          "Throughput, Bandwidth and Jitter, all measured at OSI Layer 7 Application.",
          "Bandwidth (100 Mbps capacity), Throughput (76 Mbps achieved) and Latency (45 ms delay).",
          "Latency, Packet Loss and Attenuation caused by exceeding the 100 m Cat6 cable specification.",
          "Clock Speed, Bus Width and Cache Hit Ratio inside the branch router chipset."
        ],
        "correctIndex": 1,
        "explanation": "Correct: Bandwidth is theoretical capacity (100 Mbps), throughput is real achieved rate (76 Mbps), and latency is delay (45 ms). Bandwidth = theoretical max; Throughput = real achieved rate; Latency = delay in milliseconds.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.11)",
        "answerDetected": true
      },
      {
        "id": "c73a-7",
        "prompt": "A 40-person firm replaces standalone PCs with one switched office LAN. Which is a genuine benefit of this move?",
        "options": [
          "Adding users never slows a shared link because switch backplanes have infinite WAN capacity.",
          "If the single core switch fails, only one workstation disconnects while others stay online.",
          "Connected hosts become immune to lateral malware spread across shared network shares.",
          "Staff can share printers, NAS storage, and one internet gateway instead of duplicating hardware."
        ],
        "correctIndex": 3,
        "explanation": "Networking enables centralised sharing (printers, NAS, gateway) and admin, while introducing congestion, SPOFs, and lateral malware risks.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.1)",
        "answerDetected": true
      },
      {
        "id": "c73b-6",
        "prompt": "PC-09 pings 8.8.8.8 cleanly, yet cannot open https://intranet.college.ac.uk. Which next diagnostic step targets the most likely cause?",
        "options": [
          "Replace the Cat6 Ethernet patch cable immediately because Layer 1 has failed.",
          "Reinstall the Windows operating system from UEFI ROM to rebuild DHCP DORA.",
          "Run nslookup to test whether Layer 7 DNS name resolution is failing.",
          "Swap the edge router into Layer 2 switch-only mode so MAC frames skip IP routing."
        ],
        "correctIndex": 2,
        "explanation": "Successful ping to 8.8.8.8 confirms Layers 1-3 work; run nslookup next to inspect Layer 7 DNS (port 53).",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.10, 7.3.11)",
        "answerDetected": true
      },
      {
        "id": "tt73a-1",
        "prompt": "An apprentice claims VLAN 10 and VLAN 30 encrypt Staff traffic across the switch trunk. Which correction is accurate?",
        "options": [
          "Correct: 802.1Q tags encrypt every frame payload using a 4-byte symmetric cipher.",
          "Correct: VLAN trunk ports automatically enforce TLS 1.3 between switch closets.",
          "Incorrect: 802.1Q VLANs separate Layer 2 broadcast domains logically, so encryption still needs TLS/IPsec/WPA3.",
          "Incorrect: VLAN tags act as a Layer 3 router so devices across VLANs stay merged on one subnet."
        ],
        "correctIndex": 2,
        "explanation": "802.1Q VLAN headers carry plaintext VLAN IDs to isolate Layer 2 broadcast domains; use TLS, IPsec, or WPA3 for confidentiality.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.4)",
        "answerDetected": true
      },
      {
        "id": "tt73a-2",
        "prompt": "A plan specifies single-mode fibre optic cable to power ceiling Wi-Fi WAPs via PoE 60 m away. Will it work?",
        "options": [
          "Yes: laser light over single-mode fibre powers PoE access points past 1 km.",
          "Yes: adding a fibre PoE injector sends 48 V DC safely down glass cores.",
          "No: fibre carries light pulses, not electrical power; use Cat6A copper (<= 100 m) to a PoE switch.",
          "No: Wi-Fi access points require coaxial TV cable instead of twisted-pair Ethernet."
        ],
        "correctIndex": 2,
        "explanation": "Glass fibre transmits light only and cannot deliver PoE current; Cat6A copper (100 m limit) carries both 10G data and PoE.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.3)",
        "answerDetected": true
      },
      {
        "id": "tt73a-3",
        "prompt": "PCs on 192.168.10.0/24 print to 192.168.10.50 locally, yet cannot reach server 192.168.20.10. What explains both observations?",
        "options": [
          "An unmanaged L2 switch routes across subnets only when printer drivers are updated.",
          "Same-subnet traffic uses Layer 2 ARP/MAC forwarding, while inter-subnet traffic requires a Layer 3 router.",
          "Default gateways handle local printers, whereas switches route different IP ranges directly.",
          "Subnet masks block TCP port 443 whenever Ethernet patch leads exceed 10 metres."
        ],
        "correctIndex": 1,
        "explanation": "Local same-subnet traffic uses ARP + Layer 2 MAC forwarding; moving between 192.168.10.0/24 and .20.0/24 requires a Layer 3 Default Gateway.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3a (7.3.6)",
        "answerDetected": true
      },
      {
        "id": "tt73b-1",
        "prompt": "A student writes: \"Ethernet Layer 2 CRC repairs corrupted bits before passing frames to IP.\" What really happens?",
        "options": [
          "True: Layer 2 parity bits reconstruct damaged Ethernet frames just like ECC RAM.",
          "False: Layer 2 CRC detects errors and drops the frame; Layer 4 TCP requests retransmission.",
          "False: Layer 3 IP detects CRC errors and edits corrupted payloads in router buffers.",
          "True: Ethernet FCS buffers bad frames at Layer 1 until cable interference stops."
        ],
        "correctIndex": 1,
        "explanation": "Ethernet FCS/CRC only detects corruption and discards damaged frames; TCP (Layer 4) handles reliable retransmission.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.9)",
        "answerDetected": true
      },
      {
        "id": "tt73b-2",
        "prompt": "Running ping on intranet.firm.co.uk times out, yet the site opens over HTTPS. Why might a firewall drop ping?",
        "options": [
          "The browser must be loading cached spoofed pages because timeout proves server failure.",
          "ICMP Echo delivers executable ransomware payloads unless disabled at NIC firmware level.",
          "Hardened firewalls often drop ICMP Echo to limit host-discovery scans while allowing TCP port 443.",
          "HTTPS runs inside ICMP packets whenever Layer 3 routing tables lack DNS records."
        ],
        "correctIndex": 2,
        "explanation": "ICMP (ping) and TCP/443 (HTTPS) are filtered independently; default-deny rules often block ICMP while allowing HTTPS.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.11)",
        "answerDetected": true
      },
      {
        "id": "tt73b-3",
        "prompt": "A student computes upload time for a 200 MB file at 100 Mbps as 200 / 100 = 2 seconds. What is the exact fix?",
        "options": [
          "Correct: MB and Mbps cancel directly because networking treats 1 Byte as 1 bit.",
          "Divide by 8 instead: (200 MB / 8) / 100 Mbps plus latency in milliseconds.",
          "Convert MB to bits (x8): (200 x 8) / 100 = 16 s, plus link latency converted to seconds.",
          "Multiply 200 x 100 and divide by 1,000 ms latency for total RTT upload speed."
        ],
        "correctIndex": 2,
        "explanation": "1 Byte = 8 bits, so 200 MB = 1,600 Mb (16 s at 100 Mbps) plus latency in seconds (ms / 1,000).",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.3b (7.3.11)",
        "answerDetected": true
      }
    ]
  },
  {
    "packId": "ca7-74-virtual",
    "title": "CA7 7.4 Virtual Environments & Hypervisors (8 MCQs)",
    "description": "Type 1 vs Type 2 hypervisors, VT-x/AMD-V, vSwitch modes, server consolidation risks, VM sprawl, and snapshots vs backups.",
    "topic": "CA7 7.4 Virtual Environments & Hypervisors",
    "recommendedMinutes": 12,
    "questions": [
      {
        "id": "c74-1",
        "prompt": "Why do production data centres deploy Type 1 (bare-metal) hypervisors rather than Type 2 (hosted) hypervisors?",
        "options": [
          "Type 1 hypervisors run without Intel VT-x or AMD-V CPU instructions enabled in UEFI.",
          "Type 2 hypervisors cannot create virtual network switches or connect guest VMs via NAT mode.",
          "Running on the hardware with no Host OS layer cuts CPU/RAM overhead and security surface.",
          "Type 1 hypervisors remove the need for server RAM by storing active VMs in cloud DNS."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Type 1 hypervisors (ESXi, Hyper-V, KVM) run directly on hardware without a Host OS layer consuming CPU/RAM. Type 1 bare-metal hypervisors cut Host OS overhead and security surface for production servers.",
        "difficulty": "foundation",
        "topicTag": "CA7 7.4 (7.4.1)",
        "answerDetected": true
      },
      {
        "id": "c74-2",
        "prompt": "A cyber lab student wants an isolated malware-analysis VM that can talk to the host machine only, with zero access to the college LAN or internet. Which vNIC mode is safest?",
        "options": [
          "Host-Only networking, a private virtual network shared only between the VM and the host.",
          "Bridged mode, so the VM gets its own DHCP lease on the college production LAN.",
          "NAT mode, so the malware VM can reach external command-and-control servers via the host IP.",
          "Direct PCIe passthrough, connecting the college core router trunk port to the guest OS."
        ],
        "correctIndex": 0,
        "explanation": "Correct: Host-Only isolates the VM to a private virtual network shared strictly with the host. Bridged = joins LAN; NAT = outbound via host IP; Host-Only = isolated private host-to-VM segment.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.1)",
        "answerDetected": true
      },
      {
        "id": "c74-3",
        "prompt": "How does Resource Aggregation differ from Resource Sharing in a virtualised cluster?",
        "options": [
          "Sharing combines four physical SAN arrays; Aggregation disables RAM allocation per VM.",
          "Aggregation works only on Type 2 laptop hypervisors; Sharing needs public SaaS.",
          "Sharing and Aggregation are identical terms for how a vSwitch tags 802.1Q frames.",
          "Aggregation pools many hosts into one cluster capacity; Sharing splits one host across VMs."
        ],
        "correctIndex": 3,
        "explanation": "Correct: Sharing divides 1 physical server across many VMs; Aggregation pools multiple hosts into one combined cluster capacity. Sharing = 1 host -> many VMs; Aggregation = many hosts -> 1 unified cluster pool.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.2)",
        "answerDetected": true
      },
      {
        "id": "c74-4",
        "prompt": "Which virtualisation feature packages a VM into VHDX/VMDK files so it can be live-migrated between clustered hosts during maintenance?",
        "options": [
          "Hypervisor escape, letting a guest process rewrite the physical UEFI firmware chip.",
          "Encapsulation: the VM's virtual hardware and disk are stored as portable VHDX/VMDK files.",
          "Noisy neighbour contention, forcing every co-hosted virtual machine to share one CPU thread.",
          "Disk defragmentation, reorganising magnetic platters across remote WAN routers."
        ],
        "correctIndex": 1,
        "explanation": "Correct: Encapsulation stores virtual hardware config and disk state as portable files, enabling live migration and rapid recovery. VM Encapsulation (VHDX/VMDK) enables hardware independence, cloning, and zero-downtime live migration.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.2, 7.4.3)",
        "answerDetected": true
      },
      {
        "id": "c74-5",
        "prompt": "A payroll VM slows down drastically every hour when a co-hosted analytics VM runs heavy reports on the same physical server. What drawback is occurring?",
        "options": [
          "Automatic APIPA lease renewal forcing the payroll VM onto a public cloud SaaS subscription.",
          "Lossless compression shrinking the physical RAM DIMMs inside the server motherboard.",
          "Noisy neighbour: the analytics VM saturates shared CPU, RAM or disk IOPS on the host.",
          "Ethernet CRC dropping every payroll database transaction because of cable EMI."
        ],
        "correctIndex": 2,
        "explanation": "Correct: One workload saturating shared CPU, RAM, or disk IOPS starves neighbouring VMs on the same host. Mitigate noisy neighbour contention using resource reservations, limits, or dedicated hosts.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.4)",
        "answerDetected": true
      },
      {
        "id": "c74-6",
        "prompt": "Which statement about consolidating six physical servers onto one Type 1 hypervisor host is INCORRECT?",
        "options": [
          "Single-host SPOF: if the physical motherboard fails, all six virtual servers go offline together.",
          "Physical rack electricity and cooling consumption will always increase six-fold after consolidation.",
          "VM sprawl can consume datastore space and unpatched OS licences without strong lifecycle governance.",
          "Relying solely on local VM snapshots risks total data loss if the shared datastore fails."
        ],
        "correctIndex": 1,
        "explanation": "Consolidation cuts power and cooling compared to six separate under-utilised servers, while introducing host SPOF, VM sprawl, and snapshot risks.",
        "difficulty": "challenge",
        "topicTag": "CA7 7.4 (7.4.3, 7.4.4)",
        "answerDetected": true
      },
      {
        "id": "tt74-1",
        "prompt": "An admin skips nightly off-site VM backups because they take daily local hypervisor snapshots. Why is this unsafe?",
        "options": [
          "Local snapshots replicate automatically to cloud storage only once a month.",
          "Snapshots capture only RAM state, never virtual disk blocks, leaving files unsaved.",
          "Snapshots are delta files tied to the parent VHDX/VMDK on the same datastore, so host/datastore failure destroys both.",
          "Type 1 hypervisors forbid restoring more than one snapshot per guest VM per year."
        ],
        "correctIndex": 2,
        "explanation": "VM snapshots are short-term rollback states dependent on the local parent disk, never an off-site immutable 3-2-1 backup.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.4)",
        "answerDetected": true
      },
      {
        "id": "tt74-2",
        "prompt": "VirtualBox shows \"VT-x is disabled in the BIOS\" booting a 64-bit Linux VM. What solves it and why?",
        "options": [
          "Buy a server motherboard, because Type 2 hypervisors never support 64-bit guest OSes.",
          "Enable Intel VT-x / AMD-V in UEFI firmware to unlock hardware-assisted CPU virtualisation.",
          "Disable UEFI Secure Boot and format the NVMe drive under FAT32 first.",
          "Switch the VM network adapter from NAT to Bridged so VT-x packets pass over LAN."
        ],
        "correctIndex": 1,
        "explanation": "Modern CPUs include VT-x/AMD-V hardware extensions disabled by default on some firmware; enabling them lets guest kernels execute cleanly.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.4 (7.4.1)",
        "answerDetected": true
      }
    ]
  },
  {
    "packId": "ca7-75-cloud",
    "title": "CA7 7.5 Cloud Environments & Shared Responsibility (8 MCQs)",
    "description": "Public/Private cloud, NIST characteristics, egress/scaling risk, IaaS/PaaS/SaaS 7-layer responsibility, and folder sync traps.",
    "topic": "CA7 7.5 Cloud Environments & Shared Responsibility",
    "recommendedMinutes": 12,
    "questions": [
      {
        "id": "c75-1",
        "prompt": "Under the NIST cloud definition, what makes a cloud deployment a Private Cloud?",
        "options": [
          "Exclusive use by a single organisation, whether run on-site or hosted by a provider.",
          "It must sit in the organisation's own basement and never connect to fibre broadband.",
          "It shares multi-tenant hypervisor hosts with competing firms to minimise monthly OpEx.",
          "It automatically exempts the organisation from UK GDPR and access control duties."
        ],
        "correctIndex": 0,
        "explanation": "Correct: Private cloud means single-tenant exclusive use, whether run on-premises or hosted by a third party. Private Cloud = exclusive single-organisation use (either on-premises or provider-hosted).",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.1)",
        "answerDetected": true
      },
      {
        "id": "c75-2",
        "prompt": "In the 7-Layer Cloud Shared Responsibility Matrix, which two top layers remain Customer-owned even under SaaS?",
        "options": [
          "Physical Hardware and Virtualisation hypervisor patching inside the provider data centre.",
          "Runtime libraries and System Software (Middleware & OS) security updates and patches.",
          "Application Software code patching and redundant data centre cooling generators.",
          "User Accounts & MFA, and Organisational Data, which the customer always owns."
        ],
        "correctIndex": 3,
        "explanation": "Correct: Row 1 (User Accounts & MFA) and Row 2 (Organisational Data) are always owned by the customer. Row 1 (User Accounts & MFA) and Row 2 (Organisational Data) NEVER transfer to the cloud provider.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.3)",
        "answerDetected": true
      },
      {
        "id": "c75-3",
        "prompt": "A software team wants to deploy a Python web app without patching Linux OS security updates or managing runtimes. Which cloud model fits best?",
        "options": [
          "Infrastructure as a Service (IaaS), where the team patches every guest OS manually.",
          "Platform as a Service (PaaS): provider manages the OS and runtime, the team deploys code.",
          "Software as a Service (SaaS), a fixed off-the-shelf payroll portal with no custom code.",
          "On-premises bare-metal Type 1 cluster where the team manages PSUs, hypervisors and OS."
        ],
        "correctIndex": 1,
        "explanation": "Correct: PaaS hands OS and Runtime management to the provider while the team deploys and owns its application code. IaaS = customer manages OS+; PaaS = customer manages App+ only; SaaS = customer manages Accounts & Data.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.3)",
        "answerDetected": true
      },
      {
        "id": "c75-4",
        "prompt": "An online retailer sees 10x traffic during Black Friday week and normal load all year. Which cloud benefit most directly avoids paying for idle peak servers?",
        "options": [
          "High egress charges billed per gigabyte whenever backups leave the provider region.",
          "Vendor lock-in through proprietary APIs that stops workloads moving to another cloud.",
          "Elasticity: compute scales up for peak demand and back down, with pay-as-you-go OpEx.",
          "Upfront CapEx on twelve bare-metal racks that are sized permanently for Black Friday peaks."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Elasticity automatically scales compute up for peak demand and back down afterward, avoiding idle CapEx. Elasticity aligns cost to fluctuating demand, though budget alerts are needed to prevent runaway scaling bills.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.2)",
        "answerDetected": true
      },
      {
        "id": "c75-5",
        "prompt": "A UK law firm selects a US-region cloud bucket with no transfer safeguards in place because it is 15% cheaper. What compliance risk does this introduce?",
        "options": [
          "An unlawful transfer of UK personal data outside approved jurisdictions.",
          "Layer 2 Ethernet FCS/CRC frames will exceed 100 m and lose Power over Ethernet voltage.",
          "The firm's local workstations will stop running POST checks during UEFI startup.",
          "The provider will convert the firm's SaaS subscription into bare-metal RAID 0."
        ],
        "correctIndex": 0,
        "explanation": "Correct: UK GDPR data sovereignty means personal data must not be transferred outside approved jurisdictions without verified contractual safeguards. With none in place, the US bucket breaches UK GDPR. Pick a UK region (such as UK South or London) for UK personal data, or verify contractual safeguards before data leaves the UK.",
        "difficulty": "challenge",
        "topicTag": "CA7 7.5 (7.5.1)",
        "answerDetected": true
      },
      {
        "id": "c75-6",
        "prompt": "Which genuine operational risk must a college control when adopting Public Cloud services?",
        "options": [
          "Runaway auto-scaling compute bills and unexpected outbound data egress fees.",
          "Mandatory loss of multi-factor authentication on public cloud identity portals.",
          "Automatic hardware cooling failures inside the college own classroom ceiling.",
          "Inability to adjust virtual capacity upward during enrolment traffic peaks."
        ],
        "correctIndex": 0,
        "explanation": "Public cloud demands spend/egress caps, resilient failover WAN links, MFA, and immutable backups (not just folder sync).",
        "difficulty": "challenge",
        "topicTag": "CA7 7.5 (7.5.3)",
        "answerDetected": true
      },
      {
        "id": "tt75-1",
        "prompt": "A manager assumes the SaaS vendor is solely liable if a forgotten leaver account leaks records. Which ownership split applies?",
        "options": [
          "Vendor owns all 7 layers in SaaS, including customer staff onboarding and data hygiene.",
          "Vendor owns only physical rack hardware, leaving OS and runtime updates on the client.",
          "Even in SaaS, User Accounts/MFA and Organisational Data stay Client responsibility while Provider owns App to Hardware.",
          "Cloud Shared Responsibility applies strictly to IaaS servers, never SaaS platforms."
        ],
        "correctIndex": 2,
        "explanation": "In the 7-layer model, Rows 1-2 (User Accounts & Data) remain Customer responsibility across IaaS, PaaS, and SaaS.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.3)",
        "answerDetected": true
      },
      {
        "id": "tt75-2",
        "prompt": "A firm relies on desktop cloud folder sync (OneDrive/Dropbox) as its sole ransomware protection. What is missing?",
        "options": [
          "Nothing: cloud sync automatically air-gaps deleted files against local encryption.",
          "Adding a second desktop sync target guarantees unencrypted offline history forever.",
          "Sync replicates encrypted files instantly; resilience requires immutable write-once 3-2-1 backups plus test restores.",
          "Switching from SaaS sync to RAID 5 NAS blocks credential-based ransomware writes."
        ],
        "correctIndex": 2,
        "explanation": "Desktop sync mirrors ransomware overwrites automatically. True recovery requires immutable versioned off-site backups isolated from user credentials.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.5 (7.5.3)",
        "answerDetected": true
      }
    ]
  },
  {
    "packId": "ca7-76-resilience",
    "title": "CA7 7.6 Resilient Digital Environments & DR (8 MCQs)",
    "description": "Online UPS vs surge strip + generators, Cold/Warm/Hot sites (RTO/RPO), NIST 800-88/WEEE disposal, change control & hardening.",
    "topic": "CA7 7.6 Resilient Digital Environments & DR",
    "recommendedMinutes": 12,
    "questions": [
      {
        "id": "c76-1",
        "prompt": "When a hospital booking portal suffers an unplanned outage and data exposure, what does \"dual impact\" refer to?",
        "options": [
          "Running two identical Cat6 cables through one ceiling conduit for PoE switches.",
          "Installing both a Type 1 and a Type 2 hypervisor on the same database server.",
          "Using lossless and lossy compression together on nightly incremental backup archive sets.",
          "Harm to the organisation (revenue, ICO fines) and to its clients (delay, exposed data)."
        ],
        "correctIndex": 3,
        "explanation": "Correct: The organisation suffers revenue loss, SLA breaches, and ICO fines, while clients face delayed care and exposed personal data. Always analyse incident impact on BOTH the organisation (revenue, reputation, ICO fines) and its clients (disruption, privacy harm).",
        "difficulty": "foundation",
        "topicTag": "CA7 7.6 (7.6.1)",
        "answerDetected": true
      },
      {
        "id": "c76-2",
        "prompt": "Twenty retired office SSDs containing UK customer payroll records are due for disposal. Which procedure is compliant?",
        "options": [
          "Run Quick Format on each drive and place them in the general office refuse bin.",
          "NIST 800-88 cryptographic erasure or shredding, then WEEE-compliant recycling.",
          "Delete the shortcuts, rename the partition to Archive and sell the drives online.",
          "Run HDD defragmentation twice to overwrite the magnetic platters inside the SSDs."
        ],
        "correctIndex": 1,
        "explanation": "Correct: Certified sanitisation or physical destruction meets UK GDPR before environmentally compliant WEEE recycling. Never quick-format retired drives: apply NIST 800-88/crypto-erase/shredding (UK GDPR) + WEEE disposal.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      },
      {
        "id": "c76-3",
        "prompt": "A server room has surge-protected power strips but no UPS or generator. What happens during a 20-minute mains blackout?",
        "options": [
          "The surge strips switch onto internal lithium batteries for up to forty-five minutes.",
          "ECC RAM stores enough charge to keep the NVMe RAID 5 array serving database queries.",
          "Servers power off at once, risking corruption, because a surge strip has no battery.",
          "Dual PSUs generate replacement AC mains voltage whenever street power drops."
        ],
        "correctIndex": 2,
        "explanation": "Correct: Surge strips only suppress voltage spikes and contain no battery; a UPS is needed to bridge blackouts. Surge strip = voltage spikes only; UPS = short battery bridge; Generator = multi-hour power continuity.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      },
      {
        "id": "c76-4",
        "prompt": "A financial trading desk sets RTO = 15 minutes and RPO = 5 minutes. Which Disaster Recovery site meets these targets?",
        "options": [
          "Hot site with live mirrored servers and near-real-time data replication.",
          "Cold site with empty racks, mains power and air conditioning awaiting hardware delivery.",
          "Weekly Sunday Full backups on magnetic tape stored inside the same server rack.",
          "Warm site restored manually from nightly off-site backups taken at 23:00 each evening."
        ],
        "correctIndex": 0,
        "explanation": "Correct: A Hot site keeps live mirrored servers and near-real-time data sync to achieve minute-level RTO and RPO. Match DR site to RTO/RPO: Cold (days, low cost), Warm (hours, mid cost), Hot (minutes, highest cost).",
        "difficulty": "challenge",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      },
      {
        "id": "c76-5",
        "prompt": "How should a planned firmware upgrade differ from an emergency zero-day CVE patch?",
        "options": [
          "Planned upgrades are pushed live during peak Monday trading with no testing or rollback.",
          "Emergency CVE patches must always wait six months for the annual hardware refresh cycle.",
          "Both planned upgrades and emergency patches skip SOPs to save technician time.",
          "Planned: sandbox test, off-peak window, rollback; emergency: expedited, risk-assessed patch."
        ],
        "correctIndex": 3,
        "explanation": "Correct: Planned upgrades undergo sandbox testing, off-peak scheduling, and verified rollback; critical CVEs use expedited emergency change control with a documented rollback. Planned upgrades: sandbox test -> off-peak window -> rollback plan; Emergency CVE: expedited risk-controlled patch.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      },
      {
        "id": "c76-6",
        "prompt": "Which action would WEAKEN system hardening on a college server and switch estate?",
        "options": [
          "Disabling unused switch wall ports and assigning them to an isolated blackhole VLAN.",
          "Purging leaver/default accounts while enforcing MFA, RBAC, and Least Privilege.",
          "Replacing plaintext Telnet and FTP with encrypted SSH, SFTP, and TLS 1.3.",
          "Granting every student domain administrator rights so technicians handle fewer tickets."
        ],
        "correctIndex": 3,
        "explanation": "Broad admin rights violate Principle of Least Privilege; combine port lockdown, encrypted protocols, and MFA/RBAC.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      },
      {
        "id": "tt76-1",
        "prompt": "A tech runs Windows Quick Format on 15 finance laptops before charity donation. Why does this risk a UK GDPR breach?",
        "options": [
          "Quick Format randomly encrypts sectors, breaking charity environmental WEEE licences.",
          "Quick Format resets file pointers without overwriting underlying data; apply NIST 800-88 / shredding + WEEE disposal.",
          "Removing AD accounts alongside Quick Format is enough, provided BitLocker keys sit on USB.",
          "Quick Format wears out optical drives before charitable hardware reuse can begin."
        ],
        "correctIndex": 1,
        "explanation": "Quick Format leaves data recoverable. UK GDPR + environmental compliance require NIST 800-88 sanitisation, crypto-erasure, or shredding plus WEEE.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      },
      {
        "id": "tt76-2",
        "prompt": "A manager fits £40 surge-protected extension blocks on server racks to survive winter blackouts. What happens when power cuts?",
        "options": [
          "Servers stay online for 30 minutes per surge strip while dual PSUs share battery load.",
          "Servers crash instantly: surge strips contain no battery, requiring an Online UPS + standby generator.",
          "Plugging each dual PSU into separate wall surge blocks bridges multi-hour grid blackouts.",
          "ECC RAM stores residual grid AC to write active database transactions cleanly."
        ],
        "correctIndex": 1,
        "explanation": "Surge blocks suppress voltage spikes only; battery-backed Online UPS covers immediate transfer to a generator for prolonged outages.",
        "difficulty": "intermediate",
        "topicTag": "CA7 7.6 (7.6.2)",
        "answerDetected": true
      }
    ]
  }
];

export function formatCa7PackAsImportText(pack: Ca7PresetQuizPack): string {
  const letters = ['A', 'B', 'C', 'D'] as const;
  const lines: string[] = [pack.title, ''];
  const answers: string[] = ['', 'Answer Key'];
  pack.questions.forEach((q, idx) => {
    const num = idx + 1;
    lines.push(`${num}. ${q.prompt}`);
    q.options.forEach((opt, optIdx) => {
      lines.push(`${letters[optIdx]}) ${opt}`);
    });
    lines.push('');
    const ci = q.correctIndex;
    const letter =
      ci === 0 || ci === 1 || ci === 2 || ci === 3 ? letters[ci] : '?';
    answers.push(`${num}. ${letter} - ${q.explanation}`);
  });
  return [...lines, ...answers].join('\n');
}
