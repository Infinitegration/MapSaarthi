import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileText,
  Fingerprint,
  Lock,
  Play,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { Language } from '../types/ratha';
import {
  AuditLedgerEntry,
  CONTROL_MATRIX,
  GovernanceCaseRecord,
  GovernanceCategory,
  GovernanceChannel,
  INITIAL_TEST_CASES,
  LedgerIntegrityResult,
  OPA_REGO_POLICY,
  XMP_METADATA_SNIPPET,
  decodeZwcWatermark,
  encodeZwcWatermark,
  processGovernanceIntake,
  verifyLedgerIntegrity,
} from '../utils/governanceEngine';
import { Governance3DCanvas } from './Governance3DCanvas';

interface GovernanceTabProps {
  language: Language;
  onBack?: () => void;
  backLabel?: string;
}

type GovernanceSubTab = 'simulator' | 'ledger_policy' | 'watermark_ip' | 'spec_doc';

const ATTACHED_SPEC_PATH = '/assets/aistudio/Universal_Intake___Triage___Routing__aabe055d.txt';

const PRESET_SCENARIOS: Array<{
  label: string;
  channel: GovernanceChannel;
  category: GovernanceCategory;
  requesterId: string;
  text: string;
}> = [
  {
    label: 'Child Profiling Hard Block (12h)',
    channel: 'API_WEBHOOK',
    category: 'AI_MODEL_GOVERNANCE',
    requesterId: 'ADTECH-BOT-02',
    text: 'Launch targeted ads and behavioral profiling pipeline for minor school students under 18.',
  },
  {
    label: 'PAN / Aadhaar Breach (24h HITL)',
    channel: 'EMAIL_SOC',
    category: 'DATA_BREACH',
    requesterId: 'SOC-SIEM-77',
    text: 'Unauthorized exfiltration alert involving Aadhaar and PAN KYC export bucket.',
  },
  {
    label: 'Erasure Request (48h Auto)',
    channel: 'WEB_PORTAL',
    category: 'ERASURE_REQUEST',
    requesterId: 'USER-5092',
    text: 'Please delete my data from marketing CRM and confirm erasure under DPDP Rules.',
  },
  {
    label: 'Grievance Filing (72h Auto)',
    channel: 'SLACK_INTERNAL',
    category: 'GRIEVANCE',
    requesterId: 'CX-ESCALATION-11',
    text: 'Data Principal reported delayed consent withdrawal processing on WhatsApp channel.',
  },
];

function extractCodeFence(markdown: string, lang: string): string {
  const regex = new RegExp(`\`\`\`${lang}\\n([\\s\\S]*?)\\n\`\`\``, 'i');
  const match = markdown.match(regex);
  return match ? match[1].trim() : '';
}

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function GovernanceTab({ language, onBack, backLabel }: GovernanceTabProps) {
  const isHi = language === 'hi';
  const [subTab, setSubTab] = useState<GovernanceSubTab>('simulator');

  // Live Core Engine State
  const [cases, setCases] = useState<GovernanceCaseRecord[]>([]);
  const [ledger, setLedger] = useState<AuditLedgerEntry[]>([]);
  const [integrity, setIntegrity] = useState<LedgerIntegrityResult>({
    valid: true,
    total_entries: 0,
    merkle_tip: '0'.repeat(64),
  });
  const [tamperedEntryBackup, setTamperedEntryBackup] = useState<{
    seq: number;
    originalPayloadHash: string;
  } | null>(null);
  const [processing, setProcessing] = useState(false);

  // New Event Form State
  const [channel, setChannel] = useState<GovernanceChannel>('API_WEBHOOK');
  const [category, setCategory] = useState<GovernanceCategory>('AI_MODEL_GOVERNANCE');
  const [requesterId, setRequesterId] = useState('OWNER-CONSOLE-01');
  const [eventText, setEventText] = useState(
    'Deploy automated decision scoring model using customer biometric check for clinic intake.'
  );
  const [ledgerCaseFilter, setLedgerCaseFilter] = useState<string>('ALL');

  // Watermark Lab State
  const [wmVisible, setWmVisible] = useState(
    'Universal Governance Intake, Triage, and Routing Engine MVP Specification'
  );
  const [wmOwner, setWmOwner] = useState('CREATOR-IN-2026');
  const [wmDocId, setWmDocId] = useState('GOV-MVP-v1');
  const [wmSecret, setWmSecret] = useState('my-signing-key');
  const [wmOutput, setWmOutput] = useState<{
    watermarked: string;
    payload: string;
    invisibleCharCount: number;
    visualEqual: boolean;
  } | null>(null);
  const [decodeInput, setDecodeInput] = useState('');
  const [decodedResult, setDecodedResult] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Pre-Submission Checklist State
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({
    1: false,
    2: true,
    3: true,
    4: false,
    5: false,
  });

  // Attached Spec Document State
  const [specText, setSpecText] = useState<string>('');
  const [specLoading, setSpecLoading] = useState(false);
  const [specError, setSpecError] = useState<string | null>(null);
  const [specSearch, setSpecSearch] = useState('');

  // Seed the 4 verified MVP test cases (16 ledger entries) on mount
  useEffect(() => {
    let cancelled = false;

    async function seedEngine() {
      let runningLedger: AuditLedgerEntry[] = [];
      const seededCases: GovernanceCaseRecord[] = [];
      for (const tc of INITIAL_TEST_CASES) {
        const { record, appendedEntries } = await processGovernanceIntake(tc, runningLedger);
        runningLedger = [...runningLedger, ...appendedEntries];
        seededCases.push(record);
      }
      const check = await verifyLedgerIntegrity(runningLedger);
      if (!cancelled) {
        setCases(seededCases);
        setLedger(runningLedger);
        setIntegrity(check);
      }
    }

    seedEngine();
    return () => {
      cancelled = true;
    };
  }, []);

  // Run initial watermark generation
  useEffect(() => {
    let cancelled = false;
    encodeZwcWatermark(wmVisible, wmOwner, wmDocId, wmSecret).then((res) => {
      if (!cancelled) {
        setWmOutput(res);
        setDecodeInput(res.watermarked);
        setDecodedResult(decodeZwcWatermark(res.watermarked));
      }
    });
    return () => {
      cancelled = true;
    };
    // Run once for initial populated state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load attached specification file from /public/assets/aistudio/...
  useEffect(() => {
    let cancelled = false;
    setSpecLoading(true);
    setSpecError(null);
    fetch(ATTACHED_SPEC_PATH)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (!cancelled) {
          setSpecText(text);
          setSpecLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSpecError(
            err instanceof Error ? err.message : 'Could not load attached specification file.'
          );
          setSpecLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const extractedPython = useMemo(() => extractCodeFence(specText, 'python'), [specText]);
  const extractedHtml = useMemo(() => extractCodeFence(specText, 'html'), [specText]);

  const blockedCount = useMemo(
    () => cases.filter((c) => c.policy_result.decision === 'BLOCK_AND_ESCALATE').length,
    [cases]
  );
  const hitlCount = useMemo(
    () => cases.filter((c) => c.policy_result.decision === 'HITL_APPROVAL_REQUIRED').length,
    [cases]
  );
  const autoCount = useMemo(
    () => cases.filter((c) => c.policy_result.decision === 'AUTO_ROUTE').length,
    [cases]
  );

  const filteredLedger = useMemo(() => {
    const list =
      ledgerCaseFilter === 'ALL'
        ? ledger
        : ledger.filter((entry) => entry.case_id === ledgerCaseFilter);
    return [...list].reverse();
  }, [ledger, ledgerCaseFilter]);

  const filteredSpecLines = useMemo(() => {
    if (!specText) return [];
    const q = specSearch.trim().toLowerCase();
    if (!q) return specText.split('\n');
    return specText
      .split('\n')
      .filter((line) => line.toLowerCase().includes(q));
  }, [specText, specSearch]);

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleRunIntake(e: React.FormEvent) {
    e.preventDefault();
    if (!eventText.trim() || processing) return;
    setProcessing(true);
    try {
      // If tampered, restore before appending a new valid case
      let workingLedger = ledger;
      if (tamperedEntryBackup) {
        workingLedger = ledger.map((row) =>
          row.seq === tamperedEntryBackup.seq
            ? { ...row, payload_hash: tamperedEntryBackup.originalPayloadHash }
            : row
        );
        setTamperedEntryBackup(null);
      }

      const { record, appendedEntries } = await processGovernanceIntake(
        {
          channel,
          category,
          requesterId,
          jurisdiction: 'IN-DPDP',
          text: eventText,
        },
        workingLedger
      );
      const nextLedger = [...workingLedger, ...appendedEntries];
      const nextIntegrity = await verifyLedgerIntegrity(nextLedger);
      setCases((prev) => [record, ...prev]);
      setLedger(nextLedger);
      setIntegrity(nextIntegrity);
    } finally {
      setProcessing(false);
    }
  }

  async function handleVerifyLedger() {
    const res = await verifyLedgerIntegrity(ledger);
    setIntegrity(res);
  }

  async function handleToggleTamperDemo() {
    if (ledger.length === 0) return;
    if (tamperedEntryBackup) {
      const restored = ledger.map((row) =>
        row.seq === tamperedEntryBackup.seq
          ? { ...row, payload_hash: tamperedEntryBackup.originalPayloadHash }
          : row
      );
      setLedger(restored);
      setTamperedEntryBackup(null);
      const res = await verifyLedgerIntegrity(restored);
      setIntegrity(res);
      return;
    }

    const targetIdx = Math.min(2, ledger.length - 1);
    const target = ledger[targetIdx];
    const tampered = ledger.map((row, idx) =>
      idx === targetIdx
        ? {
            ...row,
            payload_hash: 'deadbeef'.repeat(8),
          }
        : row
    );
    setTamperedEntryBackup({
      seq: target.seq,
      originalPayloadHash: target.payload_hash,
    });
    setLedger(tampered);
    const res = await verifyLedgerIntegrity(tampered);
    setIntegrity(res);
  }

  async function handleEncodeWatermark(e: React.FormEvent) {
    e.preventDefault();
    const res = await encodeZwcWatermark(wmVisible, wmOwner, wmDocId, wmSecret);
    setWmOutput(res);
    setDecodeInput(res.watermarked);
    setDecodedResult(decodeZwcWatermark(res.watermarked));
  }

  function decisionLabel(decision: GovernanceCaseRecord['policy_result']['decision']) {
    if (decision === 'BLOCK_AND_ESCALATE') {
      return {
        text: 'BLOCK_AND_ESCALATE',
        colorClass: 'text-[#A63824]',
        icon: ShieldAlert,
      };
    }
    if (decision === 'HITL_APPROVAL_REQUIRED') {
      return {
        text: 'HITL_APPROVAL_REQUIRED',
        colorClass: 'text-[#A84906]',
        icon: AlertTriangle,
      };
    }
    return {
      text: 'AUTO_ROUTE',
      colorClass: 'text-[#0D665F]',
      icon: CheckCircle2,
    };
  }

  const checklistItems = [
    {
      id: 1,
      text: 'Replace [CREATOR_LEGAL_NAME], [CREATOR_DOMAIN], [CITY, STATE], and the default secret_key across governance_core_mvp.py and governance_mvp_submission.html.',
    },
    {
      id: 2,
      text: 'Confirm LEDGER_INTEGRITY outputs valid=true across all 16 seeded audit ledger entries and WATERMARK_VISUAL_EQUAL=true.',
    },
    {
      id: 3,
      text: 'Inspect the Three.js 3D interactive pipeline and click at least two 3D nodes to confirm live governance telemetry updates.',
    },
    {
      id: 4,
      text: 'Generate a SHA-256 digest of finalized .py and .html files (sha256sum) and archive alongside timestamped submission records.',
    },
    {
      id: 5,
      text: 'Retain all demonstration audit logs and provenance records for at least 365 days in line with DPDP Rules, 2025 Rule 6.',
    },
  ];

  const latestCase = cases[0];

  return (
    <div className="space-y-6">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FCF9F4] border border-[#E4DAC9] text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#A84906]" aria-hidden="true" />
          <span>{backLabel || (isHi ? 'वापस जाएँ' : 'Back')}</span>
        </button>
      )}

      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-semibold text-[#A84906]">
            {isHi
              ? 'यूनिवर्सल गवर्नेंस कोर इंजन MVP · DPDP Rules 2025 · ISO/IEC 42001 · NIST AI RMF'
              : 'Universal Governance Core Engine MVP · DPDP Rules 2025 · ISO/IEC 42001:2023 · NIST AI RMF'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541] text-balance">
            {isHi
              ? 'इनटेक, ट्राइएज, पॉलिसी-ऐज़-कोड और SHA-256 ऑडिट लेजर'
              : 'Universal Intake, Triage, Policy-as-Code & Audit Ledger'}
          </h1>
          <p className="text-sm sm:text-base text-[#384466] leading-relaxed">
            {isHi
              ? 'चार इनबिल्ट गवर्नेंस एजेंट, लाइव 3D टोपोलॉजी, टैम्पर-एविडेंट SHA-256 लेजर, OPA Rego नियम और ज़ीरो-विड्थ वॉटरमार्क सत्यापन — संलग्न स्पेसिफिकेशन के अनुसार लाइव।'
              : 'Run the live four-agent governance pipeline, inspect the interactive 3D architecture topology, test SHA-256 ledger tamper detection, verify zero-width IP watermarks, or download the attached specification package.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={ATTACHED_SPEC_PATH}
            download="Universal_Intake_Triage_Routing_Governance_MVP.txt"
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1C2541] text-[#FCF9F4] text-xs sm:text-sm font-semibold hover:bg-[#151C33] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isHi ? 'मूल फ़ाइल डाउनलोड करें' : 'Download attached spec'}</span>
          </a>
          <button
            type="button"
            onClick={() => setSubTab('spec_doc')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FCF9F4] border border-[#E4DAC9] text-[#1C2541] text-xs sm:text-sm font-semibold hover:bg-[#EFE8DA] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#A84906] shrink-0" aria-hidden="true" />
            <span>{isHi ? 'पूरा दस्तावेज़ पढ़ें' : 'Read full spec'}</span>
          </button>
        </div>
      </header>

      {/* Summary KPI Strip (unboxed clean dividers, tabular numerals) */}
      <section
        aria-label={isHi ? 'गवर्नेंस सारांश' : 'Governance summary metrics'}
        className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-[#46506B]">
            {isHi ? 'संसाधित मामले' : 'Governance Cases'}
          </p>
          <p className="font-display text-2xl font-bold text-[#1C2541] tabular-nums">
            {cases.length}
          </p>
          <p className="text-xs text-[#46506B] tabular-nums">
            {autoCount} auto · {hitlCount} HITL · {blockedCount} blocked
          </p>
        </div>

        <div className="space-y-0.5">
          <p className="text-xs font-medium text-[#46506B]">
            {isHi ? 'SHA-256 ऑडिट लेजर' : 'Audit Ledger Chain'}
          </p>
          <p className="font-display text-2xl font-bold text-[#1C2541] tabular-nums">
            {ledger.length}
          </p>
          <p
            className={`text-xs font-semibold ${
              integrity.valid ? 'text-[#0D665F]' : 'text-[#A63824]'
            }`}
          >
            {integrity.valid
              ? isHi
                ? 'सत्यापित (Valid)'
                : 'Integrity Verified'
              : `Tamper at seq #${integrity.broken_at_seq}`}
          </p>
        </div>

        <div className="space-y-0.5">
          <p className="text-xs font-medium text-[#46506B]">
            {isHi ? 'सक्रिय इनबिल्ट एजेंट' : 'Inbuilt Pipeline Agents'}
          </p>
          <p className="font-display text-2xl font-bold text-[#1C2541] tabular-nums">4</p>
          <p className="text-xs text-[#46506B]">Normalizer · Triage · Policy · Router</p>
        </div>

        <div className="space-y-0.5">
          <p className="text-xs font-medium text-[#46506B]">
            {isHi ? 'मर्कल टिप हैश' : 'Current Merkle Tip'}
          </p>
          <p className="font-mono text-sm font-semibold text-[#1C2541] truncate pt-1">
            {integrity.merkle_tip.slice(0, 18)}...
          </p>
          <p className="text-xs text-[#46506B]">Genesis 0*64 · SHA-256</p>
        </div>
      </section>

      {/* Workspace Sub-Navigation */}
      <div
        role="tablist"
        aria-label={isHi ? 'गवर्नेंस अनुभाग' : 'Governance workspace sections'}
        className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EFE8DA] rounded-xl border border-[#E4DAC9]"
      >
        {[
          {
            id: 'simulator' as const,
            label: isHi ? '3D टोपोलॉजी और सिम्युलेटर' : '3D Topology & Live Simulator',
            icon: Play,
          },
          {
            id: 'ledger_policy' as const,
            label: isHi ? 'ऑडिट लेजर और OPA Rego' : 'Audit Ledger & Policy-as-Code',
            icon: Scale,
          },
          {
            id: 'watermark_ip' as const,
            label: isHi ? 'वॉटरमार्क और IP लाइसेंस' : 'Watermark & IP Package',
            icon: Fingerprint,
          },
          {
            id: 'spec_doc' as const,
            label: isHi ? 'संलग्न दस्तावेज़ (.txt)' : 'Attached Spec & Artifacts',
            icon: FileCode2,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#FCF9F4] text-[#1C2541] shadow-xs'
                  : 'text-[#384466] hover:text-[#1C2541]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${active ? 'text-[#A84906]' : 'text-[#46506B]'}`}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: 3D Topology & Live 4-Agent Intake Simulator */}
      {subTab === 'simulator' && (
        <div className="space-y-6">
          <Governance3DCanvas
            language={language}
            totalCases={cases.length}
            totalLedgerEntries={ledger.length}
            ledgerValid={integrity.valid}
            blockedCount={blockedCount}
            hitlCount={hitlCount}
            autoCount={autoCount}
            lastDecision={
              latestCase
                ? `${latestCase.case_id} → ${latestCase.policy_result.decision} (${latestCase.policy_result.sla_hours}h)`
                : undefined
            }
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Live Intake Form */}
            <form
              onSubmit={handleRunIntake}
              className="lg:col-span-5 bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-4"
            >
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#1C2541]">
                  {isHi ? 'नया गवर्नेंस इवेंट चलाएँ' : 'Run live 4-agent intake'}
                </h2>
                <p className="text-xs text-[#46506B] leading-relaxed">
                  {isHi
                    ? 'कोई घटना दर्ज करें — एजेंट 01 से 04 जोखिम स्कोर, DPDP/ISO नियम, SLA और 4 SHA-256 लेजर ब्लॉक तैयार करेंगे।'
                    : 'Submit an inbound governance event. Agents 01–04 normalize, score risk, enforce DPDP/ISO 42001/NIST guardrails, and seal 4 SHA-256 ledger rows.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {PRESET_SCENARIOS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setChannel(preset.channel);
                      setCategory(preset.category);
                      setRequesterId(preset.requesterId);
                      setEventText(preset.text);
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-[11px] font-semibold text-[#384466] hover:bg-[#EFE8DA] hover:text-[#1C2541] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#384466]">Channel</span>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as GovernanceChannel)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#E4DAC9] text-sm text-[#1C2541]"
                  >
                    <option value="EMAIL_SOC">EMAIL_SOC</option>
                    <option value="WEB_PORTAL">WEB_PORTAL</option>
                    <option value="API_WEBHOOK">API_WEBHOOK</option>
                    <option value="SLACK_INTERNAL">SLACK_INTERNAL</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#384466]">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GovernanceCategory)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#E4DAC9] text-sm text-[#1C2541]"
                  >
                    <option value="DATA_BREACH">DATA_BREACH</option>
                    <option value="ERASURE_REQUEST">ERASURE_REQUEST</option>
                    <option value="AI_MODEL_GOVERNANCE">AI_MODEL_GOVERNANCE</option>
                    <option value="GRIEVANCE">GRIEVANCE</option>
                    <option value="GENERAL">GENERAL</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#384466]">Requester ID</span>
                <input
                  type="text"
                  value={requesterId}
                  onChange={(e) => setRequesterId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#E4DAC9] text-sm font-mono text-[#1C2541]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#384466]">
                  {isHi ? 'घटना का विवरण (इवेंट टेक्स्ट)' : 'Inbound Event Text'}
                </span>
                <textarea
                  rows={3}
                  value={eventText}
                  onChange={(e) => setEventText(e.target.value)}
                  placeholder="Describe a breach, erasure request, minor profiling model, or grievance..."
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E4DAC9] text-sm text-[#1C2541] leading-relaxed"
                />
              </label>

              <button
                type="submit"
                disabled={processing || !eventText.trim()}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#A84906] text-white text-sm font-semibold hover:bg-[#873A04] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {processing
                    ? isHi
                      ? '4 एजेंट चल रहे हैं...'
                      : 'Running 4-agent pipeline...'
                    : isHi
                      ? 'इनटेक चलाएँ और लेजर सील करें'
                      : 'Run 4-Agent Pipeline & Seal Ledger'}
                </span>
              </button>
            </form>

            {/* Processed Cases Table */}
            <section className="lg:col-span-7 bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#1C2541]">
                    {isHi ? 'सत्यापित गवर्नेंस मामले' : 'Governance Cases & Routing Decisions'}
                  </h2>
                  <p className="text-xs text-[#46506B]">
                    {isHi
                      ? 'प्रत्येक मामला 4 क्रमिक एजेंट ऑडिट हैश बनाता है।'
                      : 'Pre-seeded with all 4 MVP verification cases plus any live events you run.'}
                  </p>
                </div>
                <span className="text-xs font-mono text-[#46506B] tabular-nums">
                  {cases.length} cases · {ledger.length} ledger rows
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E4DAC9] text-[#46506B]">
                      <th className="py-2 pr-3 font-semibold">Case ID</th>
                      <th className="py-2 pr-3 font-semibold">Channel / Category</th>
                      <th className="py-2 pr-3 font-semibold text-right">Risk</th>
                      <th className="py-2 pr-3 font-semibold">Decision & Queue</th>
                      <th className="py-2 font-semibold text-right">SLA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DA]">
                    {cases.map((c) => {
                      const d = decisionLabel(c.policy_result.decision);
                      const StatusIcon = d.icon;
                      return (
                        <tr key={c.case_id} className="align-top hover:bg-[#F6F1E7]/60">
                          <td className="py-3 pr-3 font-mono font-semibold text-[#1C2541] whitespace-nowrap">
                            <div>{c.case_id}</div>
                            <button
                              type="button"
                              onClick={() => {
                                setLedgerCaseFilter(c.case_id);
                                setSubTab('ledger_policy');
                              }}
                              className="text-[11px] font-sans font-medium text-[#A84906] hover:underline cursor-pointer"
                            >
                              {isHi ? 'लेजर देखें' : 'Inspect 4 hashes'}
                            </button>
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-[#1C2541]">{c.category}</p>
                            <p className="text-[11px] text-[#46506B]">{c.channel}</p>
                            <p className="text-[11px] text-[#384466] mt-1 max-w-xs line-clamp-2">
                              {c.normalized.raw_text}
                            </p>
                          </td>
                          <td className="py-3 pr-3 text-right font-mono tabular-nums whitespace-nowrap">
                            <span className="font-bold text-[#1C2541]">
                              {c.triage.risk_score.toFixed(2)}
                            </span>
                            <div className="text-[11px] text-[#46506B]">
                              conf {c.triage.confidence.toFixed(2)}
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <div
                              className={`inline-flex items-center gap-1 font-semibold ${d.colorClass}`}
                            >
                              <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{d.text}</span>
                            </div>
                            <p className="font-mono text-[11px] text-[#384466] mt-0.5">
                              {c.policy_result.target_queue}
                            </p>
                            <p className="text-[11px] text-[#46506B] mt-1">
                              {[
                                ...c.policy_result.hard_blocks,
                                ...c.policy_result.triggered_policies,
                              ].join(' · ') || 'No policy flags'}
                            </p>
                          </td>
                          <td className="py-3 text-right font-mono font-semibold text-[#1C2541] tabular-nums whitespace-nowrap">
                            {c.policy_result.sla_hours}h
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: Audit Ledger & Multi-Framework Policy-as-Code */}
      {subTab === 'ledger_policy' && (
        <div className="space-y-6">
          {/* Tamper-Evident Audit Ledger */}
          <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#1C2541]">
                  {isHi ? 'SHA-256 हैश-चेन्ड ऑडिट लेजर' : 'Tamper-Evident SHA-256 Audit Ledger'}
                </h2>
                <p className="text-xs text-[#46506B]">
                  entry_hash = SHA256(case_id | agent_name | stage | payload_hash | prev_hash |
                  timestamp_utc)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter ledger by case ID"
                  value={ledgerCaseFilter}
                  onChange={(e) => setLedgerCaseFilter(e.target.value)}
                  className="min-h-[38px] px-3 rounded-xl bg-white border border-[#E4DAC9] text-xs font-mono text-[#1C2541]"
                >
                  <option value="ALL">All Cases ({ledger.length} entries)</option>
                  {cases.map((c) => (
                    <option key={c.case_id} value={c.case_id}>
                      {c.case_id} ({c.category})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleVerifyLedger}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0D665F] text-white text-xs font-semibold hover:bg-[#094D47] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isHi ? 'लेजर सत्यापित करें' : 'Verify integrity'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleTamperDemo}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    tamperedEntryBackup
                      ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                      : 'bg-[#FBECE8] text-[#A63824] border-[#A63824]/30 hover:bg-[#F7DCD4]'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {tamperedEntryBackup
                      ? isHi
                        ? 'मूल हैश बहाल करें'
                        : 'Restore valid chain'
                      : isHi
                        ? 'टैम्पर टेस्ट चलाएँ'
                        : 'Simulate tamper test'}
                  </span>
                </button>
              </div>
            </div>

            <div
              role="status"
              className={`rounded-xl border p-3.5 text-xs font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                integrity.valid
                  ? 'bg-[#E6F4F1] border-[#0D665F]/25 text-[#0D665F]'
                  : 'bg-[#FBECE8] border-[#A63824]/30 text-[#A63824]'
              }`}
            >
              <div>
                <strong>LEDGER_INTEGRITY:</strong> valid={String(integrity.valid)} | total_entries=
                {integrity.total_entries}
                {integrity.broken_at_seq !== undefined
                  ? ` | broken_at_seq=${integrity.broken_at_seq} (${integrity.reason})`
                  : ''}
              </div>
              <div className="truncate">
                <strong>MERKLE_TIP:</strong> {integrity.merkle_tip.slice(0, 28)}...
              </div>
            </div>

            <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#FCF9F4]">
                  <tr className="border-b border-[#E4DAC9] text-[#46506B]">
                    <th className="py-2 pr-3 font-semibold">Seq</th>
                    <th className="py-2 pr-3 font-semibold">Case ID</th>
                    <th className="py-2 pr-3 font-semibold">Agent & Stage</th>
                    <th className="py-2 pr-3 font-semibold">Payload Hash</th>
                    <th className="py-2 font-semibold">Entry Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DA] font-mono">
                  {filteredLedger.map((row) => {
                    const isBrokenRow = integrity.broken_at_seq === row.seq;
                    return (
                      <tr
                        key={row.seq}
                        className={isBrokenRow ? 'bg-[#FBECE8] text-[#A63824]' : 'hover:bg-[#F6F1E7]/70'}
                      >
                        <td className="py-2.5 pr-3 tabular-nums font-semibold">#{row.seq}</td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{row.case_id}</td>
                        <td className="py-2.5 pr-3 font-sans">
                          <div className="font-semibold text-[#1C2541]">{row.agent_name}</div>
                          <div className="text-[11px] font-mono text-[#46506B]">{row.stage}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-[11px] text-[#384466]">
                          {row.payload_hash.slice(0, 16)}...
                        </td>
                        <td className="py-2.5 text-[11px] text-[#1C2541]">
                          {row.entry_hash.slice(0, 18)}...
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Multi-Framework Control Matrix + OPA Rego */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#1C2541]">
                  {isHi
                    ? 'मल्टी-फ़्रेमवर्क गवर्नेंस कंट्रोल मैट्रिक्स'
                    : 'Multi-Framework Governance Control Matrix'}
                </h2>
                <p className="text-xs text-[#46506B]">
                  Unifies DPDP Act 2023 & Rules 2025 with ISO/IEC 42001:2023 and NIST AI RMF.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E4DAC9] text-[#46506B]">
                      <th className="py-2 pr-3 font-semibold">Control Domain</th>
                      <th className="py-2 pr-3 font-semibold">Statutory / Standard Source</th>
                      <th className="py-2 font-semibold">MVP Engine Rule & SLA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DA]">
                    {CONTROL_MATRIX.map((row) => (
                      <tr key={row.domain} className="align-top">
                        <td className="py-3 pr-3 font-semibold text-[#1C2541]">{row.domain}</td>
                        <td className="py-3 pr-3 text-[#384466]">
                          <div className="font-medium text-[#1C2541]">{row.source}</div>
                          <p className="text-[11px] text-[#46506B] mt-0.5 leading-relaxed">
                            {row.requirement}
                          </p>
                        </td>
                        <td className="py-3 text-[#384466]">
                          <div className="font-mono font-semibold text-[#A84906]">{row.sla}</div>
                          <p className="text-[11px] text-[#46506B] mt-0.5 leading-relaxed">
                            {row.mechanism}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="lg:col-span-5 bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#1C2541]">
                    OPA Rego Guardrails
                  </h2>
                  <p className="text-xs text-[#46506B]">
                    Portable to Gatekeeper, Conftest & AI tool proxies
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy('rego', OPA_REGO_POLICY)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'rego' ? (
                      <Check className="w-3.5 h-3.5 text-[#0D665F]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedId === 'rego' ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile('governance_guardrails.rego', OPA_REGO_POLICY)
                    }
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1C2541] text-[#FCF9F4] text-xs font-semibold hover:bg-[#151C33] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>.rego</span>
                  </button>
                </div>
              </div>
              <pre className="rounded-xl bg-[#0F172A] text-[#E2E8F0] p-4 text-[11px] leading-relaxed font-mono overflow-x-auto">
                {OPA_REGO_POLICY}
              </pre>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: Invisible Zero-Width Unicode Watermark Lab & IP Protection */}
      {subTab === 'watermark_ip' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Encoder & Decoder */}
            <section className="lg:col-span-7 bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#1C2541]">
                  {isHi
                    ? 'अदृश्य ज़ीरो-विड्थ यूनिकोड वॉटरमार्क इंजन'
                    : 'Zero-Width Unicode Steganography Watermark Engine'}
                </h2>
                <p className="text-xs text-[#46506B] leading-relaxed">
                  Encodes an HMAC-SHA256 signed provenance payload inside plain UTF-8 text using
                  U+200B, U+200C, U+200D, and U+2060 while keeping visible text identical.
                </p>
              </div>

              <form onSubmit={handleEncodeWatermark} className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#384466]">Visible Title / Text</span>
                  <input
                    type="text"
                    value={wmVisible}
                    onChange={(e) => setWmVisible(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#E4DAC9] text-sm text-[#1C2541]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#384466]">Owner ID</span>
                    <input
                      type="text"
                      value={wmOwner}
                      onChange={(e) => setWmOwner(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-[#E4DAC9] text-xs font-mono text-[#1C2541]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#384466]">Doc ID</span>
                    <input
                      type="text"
                      value={wmDocId}
                      onChange={(e) => setWmDocId(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-[#E4DAC9] text-xs font-mono text-[#1C2541]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#384466]">Signing Key</span>
                    <input
                      type="text"
                      value={wmSecret}
                      onChange={(e) => setWmSecret(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-[#E4DAC9] text-xs font-mono text-[#1C2541]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#A84906] text-white text-xs sm:text-sm font-semibold hover:bg-[#873A04] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Fingerprint className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{isHi ? 'वॉटरमार्क एन्कोड करें' : 'Encode & Sign Watermark'}</span>
                  </button>
                  {wmOutput && (
                    <button
                      type="button"
                      onClick={() => handleCopy('wm_text', wmOutput.watermarked)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs sm:text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-2 cursor-pointer"
                    >
                      {copiedId === 'wm_text' ? (
                        <Check className="w-4 h-4 text-[#0D665F]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {copiedId === 'wm_text'
                          ? 'Copied watermarked text'
                          : 'Copy watermarked text'}
                      </span>
                    </button>
                  )}
                </div>
              </form>

              {wmOutput && (
                <pre className="rounded-xl bg-[#0F172A] text-[#A5F3FC] p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
{`WATERMARK_VISUAL_EQUAL: ${wmOutput.visualEqual}
INVISIBLE_CHARS_INJECTED: ${wmOutput.invisibleCharCount}
SIGNED_PAYLOAD: ${wmOutput.payload}`}
                </pre>
              )}

              <div className="pt-3 border-t border-[#EFE8DA] space-y-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#384466]">
                    Live Decoder (paste any watermarked text to extract hidden payload)
                  </span>
                  <textarea
                    rows={2}
                    value={decodeInput}
                    onChange={(e) => {
                      setDecodeInput(e.target.value);
                      setDecodedResult(decodeZwcWatermark(e.target.value));
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E4DAC9] text-xs text-[#1C2541]"
                  />
                </label>
                <p className="text-xs font-mono text-[#0D665F]">
                  DECODED_PAYLOAD:{' '}
                  <span className="font-bold">
                    {decodedResult || '(no zero-width watermark characters detected)'}
                  </span>
                </p>
              </div>
            </section>

            {/* XMP Metadata & Indian Copyright License */}
            <section className="lg:col-span-5 bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#A84906]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-semibold text-[#1C2541]">
                    IP & Provenance Framework
                  </h2>
                </div>
                <p className="text-xs text-[#46506B] leading-relaxed">
                  Indian Copyright Act, 1957 (Sections 2(o), 14(b), 57, 65A & 65B), Berne
                  Convention, and ISO 16684-1:2019 XMP / Dublin Core metadata.
                </p>
              </div>

              <div className="rounded-xl bg-[#FFF7ED] border border-[#A84906]/25 p-3.5 text-xs text-[#384466] space-y-1.5 leading-relaxed">
                <p className="font-semibold text-[#1C2541]">
                  Proprietary Evaluation License · GOV-MVP-v1-2026
                </p>
                <p>
                  Limited non-exclusive, revocable evaluation grant for technical assessment and
                  procurement review. Prohibits unauthorized redistribution, sublicensing, ML
                  training, or stripping of zero-width watermarks and XMP rights metadata.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#384466]">
                    ISO 16684-1:2019 XMP / Dublin Core RDF
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('xmp', XMP_METADATA_SNIPPET)}
                    className="text-xs font-semibold text-[#A84906] hover:underline cursor-pointer"
                  >
                    {copiedId === 'xmp' ? 'Copied' : 'Copy RDF'}
                  </button>
                </div>
                <pre className="rounded-xl bg-[#0F172A] text-[#CBD5E1] p-3 text-[11px] font-mono overflow-x-auto max-h-48">
                  {XMP_METADATA_SNIPPET}
                </pre>
              </div>
            </section>
          </div>

          {/* Pre-Submission Verification Checklist */}
          <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#1C2541]">
                {isHi ? 'प्री-सबमिशन सत्यापन चेकलिस्ट' : 'Pre-Submission Verification Checklist'}
              </h2>
              <span className="text-xs font-mono text-[#46506B] tabular-nums">
                {Object.values(checkedSteps).filter(Boolean).length} / {checklistItems.length}{' '}
                completed
              </span>
            </div>
            <ul className="divide-y divide-[#EFE8DA]">
              {checklistItems.map((item) => {
                const checked = Boolean(checkedSteps[item.id]);
                return (
                  <li key={item.id} className="py-2.5">
                    <label className="flex items-start gap-3 cursor-pointer text-xs sm:text-sm text-[#384466]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCheckedSteps((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        className="mt-0.5 w-4 h-4 accent-[#A84906] rounded cursor-pointer shrink-0"
                      />
                      <span className={checked ? 'line-through text-[#64748B]' : 'text-[#1C2541]'}>
                        {item.id}. {item.text}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}

      {/* TAB 4: Attached Source Specification & Downloadable MVP Artifacts */}
      {subTab === 'spec_doc' && (
        <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-[#1C2541]">
                {isHi
                  ? 'संलग्न स्पेसिफिकेशन और डाउनलोड योग्य पैकेज'
                  : 'Attached Specification & Ready-to-Submit Artifacts'}
              </h2>
              <p className="text-xs text-[#46506B] font-mono">{ATTACHED_SPEC_PATH}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {extractedPython && (
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile('governance_core_mvp.py', extractedPython, 'text/x-python')
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#A84906]" aria-hidden="true" />
                  <span>governance_core_mvp.py</span>
                </button>
              )}
              {extractedHtml && (
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      'governance_mvp_submission.html',
                      extractedHtml,
                      'text/html;charset=utf-8'
                    )
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#A84906]" aria-hidden="true" />
                  <span>governance_mvp_submission.html</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleCopy('full_spec', specText)}
                disabled={!specText}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1C2541] text-[#FCF9F4] text-xs font-semibold hover:bg-[#151C33] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {copiedId === 'full_spec' ? (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedId === 'full_spec' ? 'Copied' : 'Copy full text'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={specSearch}
              onChange={(e) => setSpecSearch(e.target.value)}
              placeholder={
                isHi
                  ? 'दस्तावेज़ में खोजें (जैसे: DPDP, Rego, SHA-256, XMP)...'
                  : 'Filter lines in attached document (e.g., DPDP, Rego, SHA-256, XMP)...'
              }
              className="flex-1 min-w-[240px] min-h-[40px] px-3.5 rounded-xl bg-white border border-[#E4DAC9] text-sm text-[#1C2541]"
            />
            <span className="text-xs font-mono text-[#46506B] tabular-nums">
              {filteredSpecLines.length} lines
            </span>
          </div>

          {specLoading && (
            <p className="text-sm text-[#46506B] py-6">Loading attached specification...</p>
          )}
          {specError && (
            <div className="rounded-xl bg-[#FBECE8] border border-[#A63824]/30 p-4 text-sm text-[#A63824]">
              Could not load attached document ({specError}).
            </div>
          )}
          {!specLoading && !specError && (
            <pre className="rounded-xl bg-[#0F172A] text-[#E2E8F0] p-4 text-xs font-mono leading-relaxed overflow-auto max-h-[560px] whitespace-pre-wrap break-words">
              {filteredSpecLines.join('\n')}
            </pre>
          )}
        </section>
      )}
    </div>
  );
}
