import { PoolClient } from 'pg';

interface NoteSeed {
  examSlug: string;
  title: string;
  noteType: 'notes' | 'revision' | 'formulas';
  summary: string;
  body: string;
  accessType?: 'free' | 'premium';
}

const BRANCH_NOTES: NoteSeed[] = [
  // GATE EC
  {
    examSlug: 'gate-ec',
    title: '[DEMO] GATE EC — Complete Formula Sheet (All Subjects PDF)',
    noteType: 'formulas',
    summary: 'Quick-revision formulas for Networks, Signals, EDC, Analog, Digital, Control, Communications & EMT.',
    body: `# 1. Network Theory
* Ohm's Law: V = I * R  |  KCL: Sum of currents at node = 0  |  KVL: Sum of voltages in loop = 0
* Thevenin / Norton: V_th = I_N * R_th  |  Max Power Transfer: R_L = R_th, P_max = V_th^2 / (4 R_th)
* Series RLC Resonance: w_0 = 1 / sqrt(LC)  |  Q = (1/R) sqrt(L/C)  |  BW = R/L
* Two-Port ABCD Reciprocity: AD - BC = 1  |  Symmetry: A = D

# 2. Signals & Systems
* Sampling Theorem: f_s >= 2 * f_max (Nyquist Rate)
* Laplace Final Value Theorem: lim(t->inf) x(t) = lim(s->0) s X(s) (poles in LHP)
* Parseval Energy Theorem: Integral |x(t)|^2 dt = (1/2pi) Integral |X(w)|^2 dw
* LTI Stability: BIBO stable iff impulse response h(t) is absolutely integrable

# 3. Electronic Devices & Analog
* PN Junction Current: I = I_0 (e^(V / n V_T) - 1), V_T = 26 mV at 300 K
* BJT Relation: I_C = beta * I_B  |  alpha = beta / (1 + beta)
* MOSFET Saturation Drain Current: I_D = (1/2) mu_n C_ox (W/L) (V_GS - V_th)^2
* Inverting Op-Amp Gain: A_v = -R_f / R_in  |  Non-inverting: 1 + R_f / R_in
* CMRR (dB) = 20 log10(|A_d / A_c|)

# 4. Digital Circuits & Control
* De Morgan's Laws: (A + B)' = A' * B'  |  (A * B)' = A' + B'
* Flip-Flop Characteristic Equations: D: Q+ = D | JK: Q+ = JQ' + K'Q | T: Q+ = T xor Q
* Steady-State Error: e_ss = lim(s->0) s R(s) / (1 + G(s)H(s))
* Damping Factor: zeta < 1 underdamped | zeta = 1 critical | Mp = e^(-pi*zeta/sqrt(1-zeta^2))

# 5. Communications & EMT
* AM Power: P_t = P_c (1 + mu^2 / 2)  |  FM Bandwidth (Carson): BW = 2 (Delta_f + f_m)
* Shannon Capacity: C = B log2(1 + SNR) bps
* Intrinsic Impedance (Free Space): eta_0 = 120 * pi = 377 Ohm
* Skin Depth: delta = 1 / sqrt(pi * f * mu * sigma)`,
  },
  {
    examSlug: 'gate-ec',
    title: '[DEMO] GATE EC — Digital & Signals Short Revision Notes PDF',
    noteType: 'revision',
    summary: 'High-yield revision notes for Boolean algebra, K-maps, counters, Fourier & Z-transforms.',
    body: `# Digital Electronics Key Points
* Universal Gates: NAND and NOR can implement any Boolean expression.
* K-Map Simplification: Group adjacent 1s in powers of 2 (1, 2, 4, 8, 16).
* Half Adder: S = A xor B, C = A*B. Full Adder uses 2 Half Adders + 1 OR gate.
* Synchronous vs Asynchronous Counters: Synchronous counters avoid cumulative ripple delay.
* Nyquist & ADC: Resolution of n-bit ADC = V_FS / (2^n - 1); Quantization noise power = Delta^2 / 12.

# Signals & Systems Quick Revision
* Time shifting x(t - t0) multiplies Fourier Transform by e^(-j w t0).
* Convolution in time domain equals multiplication in frequency domain.
* Z-transform ROC never contains poles; causal LTI systems have ROC outside outermost pole.`,
  },

  // GATE CS
  {
    examSlug: 'gate-cs',
    title: '[DEMO] GATE CS — Complete Formula Sheet (All Subjects PDF)',
    noteType: 'formulas',
    summary: 'Big-O complexities, OS formulas, DBMS normalization, CN subnetting, COA & Discrete Math.',
    body: `# 1. Algorithms & Data Structures
* Master Theorem: T(n) = a T(n/b) + f(n) comparing f(n) vs n^(log_b a)
* Merge Sort: O(n log n) always | Quick Sort: O(n log n) avg, O(n^2) worst | Heap Sort: O(n log n)
* Dijkstra (Binary Heap): O((V + E) log V) | Bellman-Ford: O(VE) | Floyd-Warshall: O(V^3)
* Binary Tree Max Nodes at height h: 2^(h+1) - 1 | Complete tree height: floor(log2 n)

# 2. Operating Systems
* Effective Access Time (Paging + TLB): h(t + m) + (1 - h)(t + 2m)
* Turnaround Time = Completion - Arrival | Waiting Time = Turnaround - Burst
* Banker's Algorithm avoids deadlocks by checking safe sequence before allocation.
* Belady's Anomaly occurs in FIFO page replacement, NOT in LRU or Optimal.

# 3. DBMS & Computer Networks
* Normal Forms: 1NF (atomic) -> 2NF (no partial dep) -> 3NF (no transitive dep) -> BCNF (LHS superkey)
* ACID: Atomicity, Consistency, Isolation, Durability | Conflict Serializability via precedence graph
* Usable Hosts in /n Subnet: 2^(32 - n) - 2
* Efficiency (Stop-and-Wait): 1 / (1 + 2a), where a = T_prop / T_trans
* Sliding Window Optimal Size: 1 + 2a | Nyquist Bitrate: 2 B log2(L)

# 4. TOC, Compiler & COA
* Chomsky Hierarchy: Regular (DFA/NFA) < Context-Free (PDA) < Context-Sensitive (LBA) < RE (TM)
* Pipeline Speedup (k stages, n tasks): (k * n) / (k + n - 1)
* AMAT (Cache): Hit Time + Miss Rate * Miss Penalty`,
  },

  // GATE EE
  {
    examSlug: 'gate-ee',
    title: '[DEMO] GATE EE — Electrical Formula Sheet PDF (Machines, Power & PE)',
    noteType: 'formulas',
    summary: 'Complete revision sheet for Networks, Transformers, Machines, Power Systems, Control & Power Electronics.',
    body: `# 1. Transformers & Electrical Machines
* Transformer EMF: E = 4.44 * f * N * Phi_m | Max Efficiency when Iron Loss = Copper Loss
* Voltage Regulation: (E_2 - V_2) / V_2 * 100%
* Synchronous Speed: N_s = 120 * f / P (RPM) | Slip: s = (N_s - N_r) / N_s
* Induction Motor Rotor Frequency: f_r = s * f | Starting Torque proportional to V^2

# 2. Power Systems
* Per-Unit Impedance: Z_pu = Z_actual * (MVA_base / kV_base^2)
* Surge Impedance Loading: SIL = V_LL^2 / Z_c, where Z_c = sqrt(L / C)
* Ferranti Effect: Receiving end voltage > Sending end voltage under no-load / light load
* Symmetrical Fault Current: I_f = E / Z_1 | Equal Area Criterion governs transient stability

# 3. Power Electronics & Measurements
* 1-ph Full Converter Avg Output: V_o = (2 V_m / pi) cos(alpha)
* Buck Converter: V_o = D * V_in | Boost Converter: V_o = V_in / (1 - D)
* Two-Wattmeter Method (3-ph): P = W_1 + W_2, tan(phi) = sqrt(3) (W_1 - W_2) / (W_1 + W_2)
* Wheatstone Bridge Balance: R_1 * R_4 = R_2 * R_3`,
  },

  // GATE CE
  {
    examSlug: 'gate-ce',
    title: '[DEMO] GATE CE — Civil Engineering Formula Sheet PDF',
    noteType: 'formulas',
    summary: 'SOM, Structural Analysis, RCC, Geotechnical, Fluid Mechanics, Hydrology & Transportation.',
    body: `# 1. Strength of Materials & Structures
* Flexure Formula: M / I = sigma / y = E / R | Torsion: T / J = tau / r = G theta / L
* Euler Buckling Load: P_cr = pi^2 * E * I / L_eff^2
* Mohr's Circle Center: (sigma_x + sigma_y) / 2 | Radius: sqrt(((sigma_x - sigma_y)/2)^2 + tau_xy^2)
* Degree of Static Indeterminacy (2D Frame): D_s = 3m + r - 3j

# 2. RCC & Geotechnical Engineering
* IS 456 Limiting Depth of NA: Fe415 -> 0.48 d | Fe500 -> 0.46 d | Fe250 -> 0.53 d
* Soil Phase Relations: e = V_v / V_s | n = e / (1 + e) | S * e = w * G
* Terzaghi Ultimate Bearing Capacity (Strip): q_u = c N_c + q N_q + 0.5 gamma B N_gamma
* Darcy's Law: v = k * i | Time Factor: T_v = C_v * t / d^2

# 3. Fluid Mechanics & Environmental
* Bernoulli Equation: P / (rho g) + v^2 / (2g) + z = Constant
* Manning's Formula: v = (1/n) * R^(2/3) * S^(1/2)
* Reynolds Number: Re = rho * v * D / mu (Pipe laminar Re < 2000)
* BOD_t = L_0 (1 - e^(-k t)) | Chlorine demand = Applied - Residual`,
  },

  // GATE ME
  {
    examSlug: 'gate-me',
    title: '[DEMO] GATE ME — Mechanical Engineering Formula Sheet PDF',
    noteType: 'formulas',
    summary: 'Thermodynamics, Fluid, Heat Transfer, SOM, Theory of Machines, Design & Manufacturing.',
    body: `# 1. Thermodynamics & IC Engines
* First Law: delta_Q = dU + delta_W | Carnot Efficiency: eta = 1 - T_L / T_H
* Otto Cycle: eta = 1 - 1 / r^(gamma - 1) | Diesel includes cut-off ratio rho
* Entropy Change (Ideal Gas): dS = C_p ln(T_2/T_1) - R ln(P_2/P_1)
* COP (Refrigerator) = T_L / (T_H - T_L) | COP (Heat Pump) = COP_R + 1

# 2. Heat Transfer & Fluid Mechanics
* Conduction (Fourier): Q = -k A dT/dx | Convection (Newton): Q = h A (T_s - T_inf)
* Radiation (Stefan-Boltzmann): E = epsilon * sigma * T^4 (sigma = 5.67 x 10^-8 W/m^2K^4)
* Nusselt Number: Nu = h L / k | Biot Number: Bi = h L_c / k (lumped if Bi < 0.1)
* Continuity: A_1 V_1 = A_2 V_2 | Critical Radius (Cylinder): r_c = k / h

# 3. TOM, Machine Design & Manufacturing
* Degrees of Freedom (Grubler): F = 3(n - 1) - 2j - h
* Gear Module: m = D / Z | Natural Frequency: w_n = sqrt(k / m)
* Merchant Circle Equation: 2 phi + beta - alpha = 90 deg
* Taylor Tool Life: V * T^n = C | Casting Solidification (Chvorinov): t = B (V / A)^2`,
  },

  // GATE IN (uses 'gate' parent slug if 'gate-in' doesn't exist, handled below)
  {
    examSlug: 'gate',
    title: '[DEMO] GATE IN — Instrumentation Engineering Formula Sheet PDF',
    noteType: 'formulas',
    summary: 'Sensors, Transducers, Process Control, Analog/Digital, Optical & Industrial Instrumentation.',
    body: `# 1. Sensors & Transducers
* Strain Gauge Factor: GF = (Delta R / R) / epsilon = 1 + 2 nu + piezosensitivity
* RTD Resistance: R_T = R_0 (1 + alpha * Delta T) (Pt100 -> 100 Ohm at 0 deg C)
* Thermocouple Seebeck EMF: E = a T + b T^2 (Types J, K, T, S)
* LVDT Output: Linearly proportional to core displacement; phase reverses across null

# 2. Process Control & Biomedical
* PID Controller Output: u(t) = K_p e(t) + K_i int e(t) dt + K_d de/dt
* Orifice Flow Meter: Q proportional to sqrt(Delta P)
* Wheatstone Bridge Sensitivity: Maximum when all arms are equal
* ECG Normal Heart Rate: 60-100 BPM; CMRR of Instrumentation Amplifier >= 100 dB`,
  },

  // SSC JE Branches
  {
    examSlug: 'ssc-je',
    title: '[DEMO] SSC JE Civil Engineering — High-Yield Revision Notes PDF',
    noteType: 'notes',
    summary: 'Building Materials, Surveying, Soil Mechanics, RCC, Hydraulics & Estimation key facts.',
    body: `# Building Materials & Concrete
* OPC Initial Setting Time >= 30 min | Final Setting Time <= 10 hours
* M20 Concrete Nominal Mix: 1 : 1.5 : 3 | M25: 1 : 1 : 2
* Water-Cement Ratio (Abrams Law): Strength inversely proportional to w/c ratio
* Standard Brick Size (Modular): 19 x 9 x 9 cm (With mortar: 20 x 10 x 10 cm)

# Surveying & Soil Mechanics
* True Bearing = Magnetic Bearing +/- Declination (East +, West -)
* Sum of interior angles of closed traverse: (2n - 4) x 90 deg
* Proctor Compaction: Max Dry Density at Optimum Moisture Content (OMC)
* Atterberg Limits: Plasticity Index PI = LL - PL`,
  },
  {
    examSlug: 'ssc-je',
    title: '[DEMO] SSC JE Mechanical Engineering — Key Notes & Formulas PDF',
    noteType: 'formulas',
    summary: 'Thermodynamics, Boilers, IC Engines, Pumps, Turbines, Welding & SOM quick revision.',
    body: `# Boilers, Turbines & Fluid
* Fire-tube boilers: Cochran, Lancashire, Locomotive | Water-tube: Babcock-Wilcox, Stirling
* Pelton Wheel: Impulse (high head, low discharge) | Kaplan: Reaction axial (low head, high discharge)
* Specific Speed of Turbine: N_s = N sqrt(P) / H^(5/4)
* Viscosity Unit: 1 Poise = 0.1 Pa*s | 1 Stokes = 10^-4 m^2/s

# Production & SOM
* Factor of Safety = Ultimate (or Yield) Stress / Working Stress
* Brazing (>450 deg C) vs Soldering (<450 deg C)
* Lathe operations: Facing reduces length, Turning reduces diameter`,
  },
  {
    examSlug: 'ssc-je',
    title: '[DEMO] SSC JE Electrical Engineering — Core Notes & Formulas PDF',
    noteType: 'formulas',
    summary: 'AC Circuits, Transformers, Machines, Illumination, Earthing & Measurements.',
    body: `# Basic Electrical & AC Circuits
* Star-Delta Conversion: R_Delta = 3 R_Star (for equal impedances)
* 3-Phase Balanced Power: P = sqrt(3) V_L I_L cos(phi) | Q = sqrt(3) V_L I_L sin(phi)
* Power Factor Correction: Use shunt capacitor banks to reduce reactive power Q

# Illumination & Utilization
* Luminous Flux: Lumen | Illumination: Lux (Lumen/m^2) | Intensity: Candela
* Inverse Square Law: E = I / d^2 | Lambert's Cosine Law: E = (I / d^2) cos(theta)
* Pipe / Plate Earthing: Standard earth resistance < 1 Ohm (substation) to 5 Ohm (domestic)`,
  },

  // SSC CGL / CHSL / MTS / GD
  {
    examSlug: 'ssc-cgl',
    title: '[DEMO] SSC CGL — Quantitative Aptitude Formula Book PDF',
    noteType: 'formulas',
    summary: 'Arithmetic, Algebra, Geometry, Mensuration & Trigonometry shortcut formulas.',
    body: `# Arithmetic Shortcuts
* CI - SI (2 Years) = P * (R / 100)^2
* Average Speed (equal distance) = 2xy / (x + y)
* Profit % = (SP - CP) / CP * 100 | Successive Discount = A + B - AB/100

# Algebra & Trigonometry
* (a + b)^2 = a^2 + 2ab + b^2 | a^3 + b^3 = (a + b)(a^2 - ab + b^2)
* If x + 1/x = k then x^2 + 1/x^2 = k^2 - 2 and x^3 + 1/x^3 = k^3 - 3k
* sin^2(x) + cos^2(x) = 1 | sec^2(x) - tan^2(x) = 1 | cosec^2(x) - cot^2(x) = 1

# Mensuration
* Sphere Volume = (4/3) pi r^3 | Cylinder Volume = pi r^2 h | Cone Volume = (1/3) pi r^2 h
* Equilateral Triangle Area = (sqrt(3)/4) a^2 | Height = (sqrt(3)/2) a`,
  },
  {
    examSlug: 'ssc-cgl',
    title: '[DEMO] SSC CGL — English Grammar Rules & Static GK Capsule PDF',
    noteType: 'revision',
    summary: 'Golden grammar rules, error spotting tips, Indian Polity Articles & Geography quick notes.',
    body: `# Golden English Grammar Rules
* Neither/Nor & Either/Or: Verb agrees with the nearest subject.
* Each, Every, Everyone, Someone always take a singular verb.
* Use 'since' for point of time (since 2020) and 'for' for duration (for 3 years).
* 'No sooner... than' | 'Hardly/Scarcely... when' | 'Lest... should'.

# Indian Polity Quick Articles
* Article 14: Equality before law | Article 17: Abolition of untouchability | Article 21: Life & liberty
* Article 32: Constitutional Remedies (Heart & Soul of Constitution)
* Article 44: Uniform Civil Code | Article 51A: Fundamental Duties | Article 368: Amendments`,
  },

  // RRB JE
  {
    examSlug: 'rrb-je',
    title: '[DEMO] RRB JE — CBT 1 & CBT 2 Complete Revision Notes PDF',
    noteType: 'notes',
    summary: 'General Science, Basic Computers, Environment & Pollution Control, Math & Reasoning.',
    body: `# Physics, Chemistry & Biology (CBT 1)
* SI Units: Force = Newton | Work/Energy = Joule | Power = Watt | Frequency = Hertz
* pH Scale: <7 Acidic | 7 Neutral | >7 Basic | Human Blood pH ~ 7.35 - 7.45
* Powerhouse of Cell: Mitochondria | Protein Synthesis: Ribosomes

# Basics of Computers & Applications (CBT 2)
* CPU = ALU + CU + Registers | RAM (Volatile) vs ROM (Non-volatile)
* OSI 7 Layers: Physical, Data Link, Network, Transport, Session, Presentation, Application
* Protocols: HTTP (80), HTTPS (443), FTP (21), SMTP (25), DNS (53)

# Environment & Pollution Control
* Greenhouse Gases: CO2, CH4, N2O, CFCs, Water Vapour
* Air Quality Index (AQI) tracks PM2.5, PM10, NO2, SO2, CO, O3, NH3, Pb
* Kyoto Protocol (1997) -> GHG reduction | Montreal Protocol (1987) -> Ozone layer`,
  },

  // SSC CHSL / Banking / Teaching / UPSC / NEET / JEE
  {
    examSlug: 'ssc-chsl',
    title: '[DEMO] SSC CHSL — Reasoning & General Awareness Notes PDF',
    noteType: 'revision',
    summary: 'Syllogism, Coding-Decoding, Static GK & Indian History timeline capsule.',
    body: `# Reasoning Quick Tricks
* Opposite Alphabet Pairs: A-Z, B-Y, C-X, D-W, E-V, F-U, G-T, H-S, I-R, J-Q, K-P, L-O, M-N.
* Clock Angle Formula: |30H - (11/2)M| degrees.
* Dice opposite rule: Sum = 7 for standard dice; rotate adjacent common face for general dice.

# Modern History Timeline
* 1857: First War of Independence | 1885: INC Founded | 1905: Partition of Bengal
* 1919: Jallianwala Bagh | 1930: Dandi March | 1942: Quit India Movement | 1947: Independence`,
  },
  {
    examSlug: 'ibps-po',
    title: '[DEMO] Banking (IBPS PO / SBI) — Banking Awareness Capsule PDF',
    noteType: 'notes',
    summary: 'RBI monetary policy tools, Repo/Reverse Repo, CRR, SLR, Basel Norms & NEFT/RTGS.',
    body: `# RBI Monetary Policy Instruments
* Repo Rate: Rate at which banks borrow short-term funds from RBI against securities.
* CRR (Cash Reserve Ratio): Cash held with RBI (no interest).
* SLR (Statutory Liquidity Ratio): Liquid assets kept by banks themselves.
* Open Market Operations (OMO): Buying/selling Govt securities to control liquidity.

# Payment Systems
* NEFT: 24x7 half-hourly batches, no min/max limit.
* RTGS: Real-time gross settlement, minimum Rs 2 Lakh.
* IMPS: Instant 24x7 transfer up to Rs 5 Lakh.
* UPI: Instant mobile-to-mobile bank payment interface by NPCI.`,
  },
  {
    examSlug: 'ctet',
    title: '[DEMO] Teaching (CTET) — Child Development & Pedagogy Notes PDF',
    noteType: 'notes',
    summary: 'Piaget, Vygotsky, Kohlberg stages, Inclusive Education & NCF / NEP 2020 highlights.',
    body: `# Key Educational Theorists
* Jean Piaget (Cognitive Development): Sensorimotor (0-2), Pre-operational (2-7), Concrete (7-11), Formal (11+).
* Lev Vygotsky (Sociocultural): Zone of Proximal Development (ZPD) & Scaffolding.
* Lawrence Kohlberg (Moral Development): Pre-conventional, Conventional, Post-conventional.
* Howard Gardner: Theory of Multiple Intelligences.

# NEP 2020 Structure
* New School Structure: 5 + 3 + 3 + 4 (Foundational, Preparatory, Middle, Secondary).
* Emphasis on mother tongue/regional language instruction up to Grade 5.`,
  },
  {
    examSlug: 'upsc-cse',
    title: '[DEMO] UPSC CSE — Indian Polity & Economy Summary PDF',
    noteType: 'revision',
    summary: 'Constitutional bodies, Preamble keywords, GDP/Inflation concepts & Monetary Policy.',
    body: `# Indian Polity Core Concepts
* Preamble: Sovereign, Socialist, Secular, Democratic, Republic; Justice, Liberty, Equality, Fraternity.
* Constitutional Bodies: Election Commission (Art 324), CAG (Art 148), UPSC (Art 315), Finance Commission (Art 280).
* Basic Structure Doctrine: Kesavananda Bharati Case (1973).

# Indian Economy Quick Notes
* GDP (Nominal vs Real): Real GDP adjusts for inflation using base year prices.
* Fiscal Deficit = Total Expenditure - Total Non-Debt Receipts.
* CPI measures retail inflation (RBI target: 4% +/- 2%).`,
  },
  {
    examSlug: 'neet-ug',
    title: '[DEMO] NEET / AIIMS — Biology, Physics & Chemistry Quick PDF',
    noteType: 'formulas',
    summary: 'High-yield NCERT Biology facts, Physics formulas & Chemistry equilibrium shortcuts.',
    body: `# Biology High-Yield Points
* Mitosis: Equational division (2n -> 2n) | Meiosis: Reductional (2n -> n, 4 gametes).
* Heart Chambers: 4 (2 atria, 2 ventricles) | Pacemaker: SA Node.
* Photosynthesis Light Reaction: Thylakoids | Dark Reaction (Calvin Cycle): Stroma.

# Physics & Chemistry Quick Formulas
* Kinematics: v = u + at | s = ut + (1/2)at^2 | v^2 = u^2 + 2as
* Ideal Gas Law: PV = nRT | Henderson-Hasselbalch: pH = pK_a + log([Salt]/[Acid])
* Gibbs Free Energy: Delta G = Delta H - T Delta S (Spontaneous when Delta G < 0)`,
  },
];

export async function seedStudyNotesPdfs(client: PoolClient, adminId: string) {
  // Fetch all active exams keyed by slug so every exam gets at least 1 real downloadable PDF note!
  const { rows: exams } = await client.query<{ id: string; slug: string; name: string; short_name: string }>(
    `SELECT id, slug, name, short_name FROM exams WHERE status = 'active' AND deleted_at IS NULL`,
  );
  const examBySlug = new Map(exams.map((e) => [e.slug.toLowerCase(), e]));

  const insertIfMissing = async (examId: string, n: NoteSeed) => {
    const existing = await client.query(
      `SELECT id FROM study_notes WHERE exam_id = $1 AND title = $2 AND deleted_at IS NULL LIMIT 1`,
      [examId, n.title],
    );
    if (existing.rows[0]) return;
    await client.query(
      `INSERT INTO study_notes (exam_id, title, note_type, language, summary, body, access_type, status, author_id)
       VALUES ($1,$2,$3,'en',$4,$5,$6,'published',$7)`,
      [examId, n.title, n.noteType, n.summary, n.body, n.accessType || 'free', adminId],
    );
  };

  // 1. Seed rich branch/subject-specific curated notes
  for (const note of BRANCH_NOTES) {
    const exam = examBySlug.get(note.examSlug.toLowerCase());
    if (!exam) continue;
    await insertIfMissing(exam.id, note);
  }

  // 2. Guarantee EVERY active exam (RRB ALP/Tech/NTPC, PSU, State AE/JE, Defence, Police, Nursing, Judiciary, ITI, etc.) has a downloadable Formula/Revision PDF note
  for (const exam of exams) {
    const { rows: cntRows } = await client.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM study_notes WHERE exam_id = $1 AND deleted_at IS NULL`,
      [exam.id],
    );
    if (Number(cntRows[0]?.n || 0) >= 1) continue;
    const label = exam.short_name || exam.name;
    await insertIfMissing(exam.id, {
      examSlug: exam.slug,
      title: `[DEMO] ${label} — Quick Revision Notes & Formula Sheet PDF`,
      noteType: 'revision',
      summary: `Printable sample revision handbook covering exam strategy, core concepts, and key checkpoints for ${exam.name}.`,
      body: `# ${exam.name} — Revision Checklist
* Revise core syllabus topics and mark weak chapters inside EngineersGuru Smart Revision.
* Attempt chapter-wise practice sets daily and review wrong answers immediately.
* Maintain a personal formula & current affairs notebook for last-week revision.

# Exam-Day Accuracy Strategy
* Round 1: Solve high-confidence questions quickly without overthinking.
* Round 2: Revisit marked-for-review numerical or calculation questions.
* Respect negative marking: avoid blind guessing when options cannot be eliminated.

# Next Steps on EngineersGuru
* Open Practice -> ${label} to attempt 5 sample sets (100 questions with solutions).
* Track accuracy & weak topics under Analytics (/analytics) and Study Planner (/study-planner).
* Note: Clearly labelled [DEMO] sample revision PDF; admins can upload full official PDF notes anytime in Notes & Books CMS.`,
      accessType: 'free',
    });
  }
}
