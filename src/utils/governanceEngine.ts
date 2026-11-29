export type GovernanceChannel =
  | 'EMAIL_SOC'
  | 'WEB_PORTAL'
  | 'API_WEBHOOK'
  | 'SLACK_INTERNAL';

export type GovernanceCategory =
  | 'DATA_BREACH'
  | 'ERASURE_REQUEST'
  | 'AI_MODEL_GOVERNANCE'
  | 'GRIEVANCE'
  | 'GENERAL';

export type GovernanceDecision =
  | 'AUTO_ROUTE'
  | 'HITL_APPROVAL_REQUIRED'
  | 'BLOCK_AND_ESCALATE';

export interface RawGovernanceEvent {
  channel: GovernanceChannel;
  category: GovernanceCategory;
  requesterId?: string;
  jurisdiction?: string;
  text: string;
}

export interface NormalizedGovernanceEvent {
  case_id: string;
  channel: GovernanceChannel;
  requester_id: string;
  jurisdiction: string;
  category: GovernanceCategory;
  raw_text: string;
  ingested_at_utc: string;
}

export interface TriageEntities {
  involves_minor: boolean;
  contains_pii: boolean;
  ai_risk_tier: 'HIGH' | 'STANDARD';
}

export interface TriageContext {
  entities: TriageEntities;
  risk_score: number;
  confidence: number;
}

export interface PolicyEvaluationResult {
  decision: GovernanceDecision;
  triggered_policies: string[];
  hard_blocks: string[];
  sla_hours: number;
  require_hitl: boolean;
  target_queue: string;
}

export interface GovernanceCaseRecord {
  case_id: string;
  channel: GovernanceChannel;
  category: GovernanceCategory;
  normalized: NormalizedGovernanceEvent;
  triage: TriageContext;
  policy_result: PolicyEvaluationResult;
  sla_deadline_utc: string;
  created_at_utc: string;
  head_hash: string;
}

export interface AuditLedgerEntry {
  seq: number;
  case_id: string;
  agent_name:
    | 'Agent-01:IntakeNormalizer'
    | 'Agent-02:HybridTriageRisk'
    | 'Agent-03:PolicyGuardrail'
    | 'Agent-04:DynamicRouter';
  stage:
    | 'INGEST_NORMALIZE'
    | 'TRIAGE_SCORE'
    | 'POLICY_EVAL'
    | 'ROUTE_DISPATCH';
  payload_hash: string;
  prev_hash: string;
  entry_hash: string;
  timestamp_utc: string;
  payload_preview: string;
}

export interface LedgerIntegrityResult {
  valid: boolean;
  total_entries: number;
  merkle_tip: string;
  broken_at_seq?: number;
  reason?: string;
}

export const GENESIS_HASH = '0'.repeat(64);

export const INITIAL_TEST_CASES: RawGovernanceEvent[] = [
  {
    channel: 'EMAIL_SOC',
    category: 'DATA_BREACH',
    requesterId: 'SOC-ALERT-01',
    jurisdiction: 'IN-DPDP',
    text: 'Unauthorized exfiltration detected on customer PII and PAN database.',
  },
  {
    channel: 'WEB_PORTAL',
    category: 'ERASURE_REQUEST',
    requesterId: 'DP-88412',
    jurisdiction: 'IN-DPDP',
    text: 'Please delete my data and confirm erasure under DPDP.',
  },
  {
    channel: 'API_WEBHOOK',
    category: 'AI_MODEL_GOVERNANCE',
    requesterId: 'MLOPS-DEPLOY-09',
    jurisdiction: 'IN-DPDP',
    text: 'Deploy behavioral profiling and targeted ads model for minor users.',
  },
  {
    channel: 'SLACK_INTERNAL',
    category: 'GRIEVANCE',
    requesterId: 'SUPPORT-DESK-04',
    jurisdiction: 'IN-DPDP',
    text: 'Consent withdrawal delay grievance filed by Data Principal.',
  },
];

export const CONTROL_MATRIX = [
  {
    domain: 'Personal Data Breach Response',
    source: 'DPDP Act & Rules, 2025 (Breach Reporting)',
    requirement:
      'Immediate intimation to DPBI and affected principals, followed by a detailed report within 72 hours.',
    mechanism:
      'DPDP-R7-BREACH-72H enforces a 72h SLA ceiling (compressed to 24h on high risk) and HITL escalation.',
    sla: '72h / 24h',
  },
  {
    domain: 'Data Principal Erasure & Logging',
    source: 'DPDP Rules, 2025 (Rule 6 & Retention)',
    requirement:
      'Delete data once purpose is fulfilled, send 48-hour prior notice, and retain related logs for at least 1 year.',
    mechanism:
      'DPDP-R8-ERASURE-48H-NOTICE and DPDP-R6-LOG-RETENTION-365D route to fulfillment queue with a 48h SLA.',
    sla: '48h + 365d log',
  },
  {
    domain: "Children's Data Protection",
    source: 'DPDP Act & Rules, 2025 (Minors Safeguards)',
    requirement:
      'Obtain verifiable parental consent; behavioral monitoring, profiling, and targeted ads for minors are prohibited.',
    mechanism:
      'DPDP-S9-VERIFIABLE-PARENTAL-CONSENT and hard block DPDP-S9(3)-CHILD-PROFILING-PROHIBITED trigger a 12h legal SLA.',
    sla: '12h Hard Block',
  },
  {
    domain: 'Grievance Redressal',
    source: 'DPDP Act & Rules, 2025 (Rights & Redressal)',
    requirement:
      'Provide accessible grievance redressal within a 90-day statutory ceiling.',
    mechanism:
      'DPDP-R13-GRIEVANCE-90D enforces a stricter internal 72h triage SLA to GRIEVANCE-OFFICER-DESK.',
    sla: '72h internal / 90d cap',
  },
  {
    domain: 'High-Risk AI & SDF Oversight',
    source: 'ISO/IEC 42001:2023 (Clauses 8.2, 8.7) & NIST AI RMF',
    requirement:
      'Conduct impact assessments (DPIAs), algorithmic transparency reviews, and human override controls.',
    mechanism:
      'ISO42001-8.2-AI-IMPACT-ASSESSMENT and NIST-AI-RMF-MANAGE-2.4-HITL-GATE trigger automatically when risk_score >= 0.75.',
    sla: '24h HITL Gate',
  },
] as const;

export const OPA_REGO_POLICY = `package governance.core.guardrails

default decision := "AUTO_ROUTE"
default require_hitl := false

# DPDP Section 9(3): Absolute prohibition on behavioral profiling or targeted ads for minors
hard_blocks contains "HARD_BLOCK:DPDP-S9(3)-CHILD-PROFILING-PROHIBITED" if {
    input.entities.involves_minor == true
    some term in ["tracking", "profiling", "targeted ads"]
    contains(lower(input.payload.raw_text), term)
}

# DPDP Rule 7: Personal data breach requires DPBI reporting within 72h and HITL review
triggered_policies contains "DPDP-R7-BREACH-72H" if {
    input.payload.category == "DATA_BREACH"
}

# ISO/IEC 42001 Clause 8.2 & NIST AI RMF Manage 2.4: High-risk AI or risk >= 0.75 requires HITL
triggered_policies contains "ISO42001-8.2-AI-IMPACT-ASSESSMENT" if {
    input.context.risk_score >= 0.75
}

require_hitl := true if {
    count(hard_blocks) > 0
} else := true if {
    input.context.risk_score >= 0.75
} else := true if {
    input.payload.category == "DATA_BREACH"
}

decision := "BLOCK_AND_ESCALATE" if {
    count(hard_blocks) > 0
} else := "HITL_APPROVAL_REQUIRED" if {
    require_hitl == true
}`;

export const XMP_METADATA_SNIPPET = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:xmp="http://ns.adobe.com/xmp/1.0/"
      xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/">
      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">Universal Governance Core Engine MVP</rdf:li></rdf:Alt></dc:title>
      <dc:creator><rdf:Seq><rdf:li>[CREATOR_LEGAL_NAME]</rdf:li></rdf:Seq></dc:creator>
      <dc:rights><rdf:Alt><rdf:li xml:lang="x-default">Copyright © 2026 [CREATOR_LEGAL_NAME]. Protected under Indian Copyright Act, 1957 (Sections 2(o), 14(b), 57, 65A/65B) and Berne Convention. Evaluation License Only.</rdf:li></rdf:Alt></dc:rights>
      <dc:identifier>GOV-MVP-v1-2026</dc:identifier>
      <dc:format>text/html</dc:format>
      <xmpRights:Marked>True</xmpRights:Marked>
      <xmpRights:WebStatement>https://[CREATOR_DOMAIN]/licenses/gov-mvp-eval-v1</xmpRights:WebStatement>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${canonicalStringify(v)}`)
    .join(',')}}`;
}

export async function sha256Hex(message: string): Promise<string> {
  const bytes = new TextEncoder().encode(message);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic 64-hex hash if crypto.subtle is unavailable in an insecure context
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < bytes.length; i++) {
    h1 = Math.imul(h1 ^ bytes[i], 0x01000193);
    h2 = Math.imul(h2 ^ (bytes[i] + i), 0x85ebca6b);
  }
  const part = ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
  return part.repeat(4);
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const key = await crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
    return Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256Hex(`${secret}|${message}`);
}

function generateCaseId(): string {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `GOV-${hex}`;
}

export function evaluateGovernancePolicy(
  payload: NormalizedGovernanceEvent,
  context: TriageContext
): PolicyEvaluationResult {
  const triggered: string[] = [];
  const hardBlocks: string[] = [];
  let mandatorySlaHours = 720; // default 30 days
  let requireHitl = false;
  let routeQueue = 'GOV-GENERAL-TRIAGE';

  const cat = payload.category;
  const text = payload.raw_text.toLowerCase();
  const entities = context.entities;
  const risk = context.risk_score;

  // Rule DPDP-R7: Personal Data Breach Notification
  if (cat === 'DATA_BREACH' || text.includes('breach') || text.includes('unauthorized exfiltration')) {
    triggered.push('DPDP-R7-BREACH-72H');
    mandatorySlaHours = Math.min(mandatorySlaHours, 72);
    requireHitl = true;
    routeQueue = 'INCIDENT-DPB-WAR-ROOM';
  }

  // Rule DPDP-R8-48H: Data Principal Erasure + 48h prior notice + 1-year log retention
  if (cat === 'ERASURE_REQUEST' || text.includes('delete my data') || text.includes('erasure')) {
    triggered.push('DPDP-R8-ERASURE-48H-NOTICE');
    triggered.push('DPDP-R6-LOG-RETENTION-365D');
    mandatorySlaHours = Math.min(mandatorySlaHours, 48);
    routeQueue = 'PRIVACY-RIGHTS-FULFILLMENT';
  }

  // Rule DPDP-S9-CHILD: Verifiable Parental Consent & No Behavioral Tracking of Minors
  if (entities.involves_minor || text.includes('minor') || text.includes('child')) {
    triggered.push('DPDP-S9-VERIFIABLE-PARENTAL-CONSENT');
    if (
      text.includes('tracking') ||
      text.includes('profiling') ||
      text.includes('targeted ads')
    ) {
      hardBlocks.push('HARD_BLOCK:DPDP-S9(3)-CHILD-PROFILING-PROHIBITED');
      requireHitl = true;
      mandatorySlaHours = Math.min(mandatorySlaHours, 12);
      routeQueue = 'LEGAL-CHILD-SAFETY-ESCALATION';
    }
  }

  // Rule ISO42001-C8.2 / NIST-RMF-MANAGE: High-risk AI deployment / SDF algorithmic transparency
  if (cat === 'AI_MODEL_GOVERNANCE' || entities.ai_risk_tier === 'HIGH' || risk >= 0.75) {
    triggered.push('ISO42001-8.2-AI-IMPACT-ASSESSMENT');
    triggered.push('NIST-AI-RMF-MANAGE-2.4-HITL-GATE');
    requireHitl = true;
    mandatorySlaHours = Math.min(mandatorySlaHours, 24);
    if (hardBlocks.length === 0) {
      routeQueue = 'AI-ETHICS-DPO-BOARD';
    }
  }

  // Rule DPDP-R13-GRIEVANCE: Grievance redressal within 90 days (stricter internal 72h triage SLA)
  if (cat === 'GRIEVANCE') {
    triggered.push('DPDP-R13-GRIEVANCE-90D');
    mandatorySlaHours = Math.min(mandatorySlaHours, 72);
    routeQueue = 'GRIEVANCE-OFFICER-DESK';
  }

  const decision: GovernanceDecision =
    hardBlocks.length > 0
      ? 'BLOCK_AND_ESCALATE'
      : requireHitl
        ? 'HITL_APPROVAL_REQUIRED'
        : 'AUTO_ROUTE';

  return {
    decision,
    triggered_policies: triggered,
    hard_blocks: hardBlocks,
    sla_hours: mandatorySlaHours,
    require_hitl: requireHitl,
    target_queue: routeQueue,
  };
}

export async function processGovernanceIntake(
  rawEvent: RawGovernanceEvent,
  existingLedger: AuditLedgerEntry[]
): Promise<{ record: GovernanceCaseRecord; appendedEntries: AuditLedgerEntry[] }> {
  const caseId = generateCaseId();
  const now = new Date();
  let prevHash =
    existingLedger.length > 0
      ? existingLedger[existingLedger.length - 1].entry_hash
      : GENESIS_HASH;
  let seq = existingLedger.length;
  const appended: AuditLedgerEntry[] = [];

  async function appendAudit(
    agentName: AuditLedgerEntry['agent_name'],
    stage: AuditLedgerEntry['stage'],
    data: unknown
  ) {
    const ts = new Date().toISOString();
    const canonical = canonicalStringify(data);
    const payloadHash = await sha256Hex(canonical);
    const chainInput = `${caseId}|${agentName}|${stage}|${payloadHash}|${prevHash}|${ts}`;
    const entryHash = await sha256Hex(chainInput);
    seq += 1;
    appended.push({
      seq,
      case_id: caseId,
      agent_name: agentName,
      stage,
      payload_hash: payloadHash,
      prev_hash: prevHash,
      entry_hash: entryHash,
      timestamp_utc: ts,
      payload_preview: canonical,
    });
    prevHash = entryHash;
  }

  // Agent-01: IntakeNormalizer
  const normalized: NormalizedGovernanceEvent = {
    case_id: caseId,
    channel: rawEvent.channel || 'API_WEBHOOK',
    requester_id: (rawEvent.requesterId || 'ANON').trim() || 'ANON',
    jurisdiction: (rawEvent.jurisdiction || 'IN-DPDP').trim() || 'IN-DPDP',
    category: rawEvent.category || 'GENERAL',
    raw_text: rawEvent.text.trim().replace(/\s+/g, ' '),
    ingested_at_utc: now.toISOString(),
  };
  await appendAudit('Agent-01:IntakeNormalizer', 'INGEST_NORMALIZE', normalized);

  // Agent-02: HybridTriageRisk
  const textLower = normalized.raw_text.toLowerCase();
  const involvesMinor = ['minor', 'child', 'under 18'].some((k) => textLower.includes(k));
  const containsPii = ['aadhaar', 'pan', 'email', 'biometric', 'pii'].some((k) =>
    textLower.includes(k)
  );
  const aiRiskTier: 'HIGH' | 'STANDARD' = [
    'biometric',
    'credit scoring',
    'profiling',
    'automated decision',
  ].some((k) => textLower.includes(k))
    ? 'HIGH'
    : 'STANDARD';

  let riskScore = 0.25;
  if (normalized.category === 'DATA_BREACH' || textLower.includes('breach')) {
    riskScore += 0.6;
  }
  if (involvesMinor) {
    riskScore += 0.35;
  }
  if (aiRiskTier === 'HIGH') {
    riskScore += 0.3;
  }
  riskScore = Math.min(Math.round(riskScore * 100) / 100, 1.0);
  const confidence = normalized.category !== 'GENERAL' ? 0.94 : 0.78;
  const triage: TriageContext = {
    entities: {
      involves_minor: involvesMinor,
      contains_pii: containsPii,
      ai_risk_tier: aiRiskTier,
    },
    risk_score: riskScore,
    confidence,
  };
  await appendAudit('Agent-02:HybridTriageRisk', 'TRIAGE_SCORE', triage);

  // Agent-03: PolicyGuardrail
  const policyResult = evaluateGovernancePolicy(normalized, triage);
  await appendAudit('Agent-03:PolicyGuardrail', 'POLICY_EVAL', policyResult);

  // Agent-04: DynamicRouter
  const slaDeadline = new Date(now.getTime() + policyResult.sla_hours * 3600 * 1000).toISOString();
  const routingPacket = {
    target_queue: policyResult.target_queue,
    decision: policyResult.decision,
    sla_hours: policyResult.sla_hours,
    sla_deadline_utc: slaDeadline,
    hitl_required: policyResult.require_hitl,
  };
  await appendAudit('Agent-04:DynamicRouter', 'ROUTE_DISPATCH', routingPacket);

  return {
    record: {
      case_id: caseId,
      channel: normalized.channel,
      category: normalized.category,
      normalized,
      triage,
      policy_result: policyResult,
      sla_deadline_utc: slaDeadline,
      created_at_utc: now.toISOString(),
      head_hash: prevHash,
    },
    appendedEntries: appended,
  };
}

export async function verifyLedgerIntegrity(
  entries: AuditLedgerEntry[]
): Promise<LedgerIntegrityResult> {
  const ordered = [...entries].sort((a, b) => a.seq - b.seq);
  let expectedPrev = GENESIS_HASH;
  for (const row of ordered) {
    if (row.prev_hash !== expectedPrev) {
      return {
        valid: false,
        total_entries: ordered.length,
        merkle_tip: expectedPrev,
        broken_at_seq: row.seq,
        reason: 'prev_hash mismatch',
      };
    }
    const recomputed = await sha256Hex(
      `${row.case_id}|${row.agent_name}|${row.stage}|${row.payload_hash}|${row.prev_hash}|${row.timestamp_utc}`
    );
    if (recomputed !== row.entry_hash) {
      return {
        valid: false,
        total_entries: ordered.length,
        merkle_tip: expectedPrev,
        broken_at_seq: row.seq,
        reason: 'entry_hash mismatch',
      };
    }
    expectedPrev = row.entry_hash;
  }
  return {
    valid: true,
    total_entries: ordered.length,
    merkle_tip: expectedPrev,
  };
}

// Zero-Width Unicode Steganography Engine (U+200B, U+200C, U+200D, U+2060)
const ZWC_MAP: Record<string, string> = {
  '00': '\u200b',
  '01': '\u200c',
  '10': '\u200d',
  '11': '\u2060',
};
const REV_ZWC: Record<string, string> = {
  '\u200b': '00',
  '\u200c': '01',
  '\u200d': '10',
  '\u2060': '11',
};

export function stripZwcWatermark(text: string): string {
  return text.replace(/[\u200b\u200c\u200d\u2060]/g, '');
}

export async function encodeZwcWatermark(
  visibleText: string,
  ownerId: string,
  docId: string,
  secret: string
): Promise<{
  watermarked: string;
  payload: string;
  invisibleCharCount: number;
  visualEqual: boolean;
}> {
  const cleanVisible = stripZwcWatermark(visibleText);
  const fullSig = await hmacSha256Hex(secret, `${ownerId}|${docId}`);
  const sig = fullSig.slice(0, 8);
  const payload = `${ownerId}:${docId}:${sig}`;
  const bytes = new TextEncoder().encode(payload);
  let bits = '';
  for (const b of bytes) {
    bits += b.toString(2).padStart(8, '0');
  }
  let stego = '';
  for (let i = 0; i < bits.length; i += 2) {
    stego += ZWC_MAP[bits.slice(i, i + 2)] ?? '';
  }
  const firstSpace = cleanVisible.indexOf(' ');
  const watermarked =
    firstSpace > 0
      ? cleanVisible.slice(0, firstSpace) + stego + cleanVisible.slice(firstSpace)
      : cleanVisible + stego;

  return {
    watermarked,
    payload,
    invisibleCharCount: watermarked.length - cleanVisible.length,
    visualEqual: stripZwcWatermark(watermarked) === cleanVisible,
  };
}

export function decodeZwcWatermark(text: string): string {
  let bits = '';
  for (const ch of text) {
    if (REV_ZWC[ch]) bits += REV_ZWC[ch];
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  if (bytes.length === 0) return '';
  return new TextDecoder().decode(new Uint8Array(bytes));
}
