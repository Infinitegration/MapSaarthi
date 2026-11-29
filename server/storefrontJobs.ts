import crypto from 'crypto';
import {
  generateStorefront3DTile,
  type StorefrontLighting,
  type StorefrontPipelineStageId,
  type StorefrontTileInput,
  type StorefrontTileResult,
} from './storefrontTile.ts';
import { GmpQuotaError } from './placesStorefront.ts';

export type StageStatus = 'pending' | 'active' | 'completed' | 'failed';

export interface StorefrontStageRecord {
  id: StorefrontPipelineStageId;
  labelEn: string;
  labelHi: string;
  status: StageStatus;
  detailEn: string;
  detailHi: string;
  startedAt?: number;
  completedAt?: number;
}

export interface StorefrontPipelineJob {
  jobId: string;
  businessName: string;
  lighting: StorefrontLighting;
  status: 'queued' | 'running' | 'completed' | 'failed';
  currentStage: StorefrontPipelineStageId;
  progressPercent: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  stages: StorefrontStageRecord[];
  result?: StorefrontTileResult;
  error?: string;
  errorCode?: string;
}

const STAGE_ORDER: StorefrontPipelineStageId[] = [
  'fetching_photos',
  'nano_banana_isolation',
  'mesh_generation',
  'optimization',
];

const JOB_TTL_MS = 30 * 60 * 1000;
const MAX_STORED_JOBS = 60;

const jobsStore = new Map<string, StorefrontPipelineJob>();

function buildInitialStages(): StorefrontStageRecord[] {
  return [
    {
      id: 'fetching_photos',
      labelEn: 'Fetching photos',
      labelHi: 'फ़ोटो और मैप संकेत लाना',
      status: 'active',
      detailEn: 'Connecting to Google Places & Search grounding for storefront references...',
      detailHi: 'दुकान की संदर्भ फ़ोटो और मैप्स संकेतों के लिए Google Places से जुड़ रहा है...',
      startedAt: Date.now(),
    },
    {
      id: 'nano_banana_isolation',
      labelEn: 'Nano Banana isolation',
      labelHi: 'Nano Banana बिल्डिंग आइसोलेशन',
      status: 'pending',
      detailEn: 'Waiting to isolate hero storefront facade from street clutter.',
      detailHi: 'सड़क की भीड़ से मुख्य दुकान की इमारत अलग करने की प्रतीक्षा में।',
    },
    {
      id: 'mesh_generation',
      labelEn: 'Mesh generation',
      labelHi: '3D मेश निर्माण',
      status: 'pending',
      detailEn: 'Waiting to reconstruct high-poly architectural geometry & isometric tile.',
      detailHi: 'हाई-पॉली 3D वास्तुकला और आइसोमेट्रिक टाइल निर्माण की प्रतीक्षा में।',
    },
    {
      id: 'optimization',
      labelEn: 'Optimization',
      labelHi: 'ऑप्टिमाइज़ेशन',
      status: 'pending',
      detailEn: 'Waiting to optimize textures, mobile LOD tiers, and SynthID provenance.',
      detailHi: 'टेक्सचर, मोबाइल LOD टियर और SynthID प्रामाणिकता ऑप्टिमाइज़ करने की प्रतीक्षा में।',
    },
  ];
}

function pruneExpiredJobs() {
  const now = Date.now();
  for (const [id, job] of jobsStore.entries()) {
    if (now - job.updatedAt > JOB_TTL_MS) {
      jobsStore.delete(id);
    }
  }
  while (jobsStore.size > MAX_STORED_JOBS) {
    const oldestKey = jobsStore.keys().next().value;
    if (!oldestKey) break;
    jobsStore.delete(oldestKey);
  }
}

function advanceJobToStage(
  job: StorefrontPipelineJob,
  nextStage: StorefrontPipelineStageId,
  progressPercent: number,
  detailEn: string,
  detailHi: string
) {
  const now = Date.now();
  const targetIdx = STAGE_ORDER.indexOf(nextStage);
  if (targetIdx === -1) return;

  job.status = 'running';
  job.currentStage = nextStage;
  job.progressPercent = Math.max(job.progressPercent, Math.min(98, progressPercent));
  job.updatedAt = now;

  for (let i = 0; i < job.stages.length; i++) {
    const st = job.stages[i];
    if (i < targetIdx) {
      if (st.status !== 'completed') {
        st.status = 'completed';
        st.startedAt = st.startedAt ?? job.createdAt;
        st.completedAt = now;
      }
    } else if (i === targetIdx) {
      st.status = 'active';
      st.startedAt = st.startedAt ?? now;
      st.detailEn = detailEn;
      st.detailHi = detailHi;
    } else {
      st.status = 'pending';
    }
  }
}

function formatErrorForJob(error: unknown): {
  messageEn: string;
  messageHi: string;
  code: string;
} {
  if (error instanceof GmpQuotaError) {
    return {
      messageEn: error.message,
      messageHi: 'Google Maps Platform की कोटा सीमा पूरी हो गई है। कृपया बाद में पुनः प्रयास करें।',
      code: error.code,
    };
  }
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      code: 'MISSING_API_KEY',
      messageEn: 'Gemini API key is not set in Settings > Secrets yet.',
      messageHi: 'Settings > Secrets में Gemini API कुंजी अभी सेट नहीं की गई है।',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      code: 'API_KEY_ERROR',
      messageEn:
        'Please check your Gemini API key in Settings > Secrets. Image models require a billing-enabled key.',
      messageHi:
        'कृपया Settings > Secrets में अपनी Gemini API कुंजी जाँचें। इमेज मॉडल के लिए बिलिंग-सक्षम कुंजी चाहिए।',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      code: 'QUOTA_EXHAUSTED',
      messageEn:
        'Gemini quota reached. Select a billing-enabled key in Settings > Secrets to continue.',
      messageHi:
        'Gemini की कोटा सीमा पूरी हो गई है। जारी रखने के लिए Settings > Secrets में बिलिंग-सक्षम कुंजी चुनें।',
    };
  }
  return {
    code: 'PIPELINE_ERROR',
    messageEn: raw,
    messageHi: `3D पाइपलाइन में समस्या आई: ${raw.slice(0, 140)}`,
  };
}

/**
 * Starts an asynchronous building-to-3D pipeline job and immediately returns the tracked job snapshot.
 * Clients poll GET /api/ai/3d-jobs/:jobId to follow each real stage transition.
 */
export function startStorefrontPipelineJob(
  input: Omit<StorefrontTileInput, 'onProgress'>
): StorefrontPipelineJob {
  pruneExpiredJobs();

  const now = Date.now();
  const jobId = `job3d_${now}_${crypto.randomBytes(4).toString('hex')}`;
  const lighting: StorefrontLighting = input.lighting === 'evening' ? 'evening' : 'daylight';
  const businessName = String(
    input.placeMetadata?.displayName || input.business.name || 'Local Business'
  )
    .trim()
    .slice(0, 100);

  const job: StorefrontPipelineJob = {
    jobId,
    businessName,
    lighting,
    status: 'running',
    currentStage: 'fetching_photos',
    progressPercent: 8,
    createdAt: now,
    updatedAt: now,
    stages: buildInitialStages(),
  };

  jobsStore.set(jobId, job);

  // Execute building-to-3D pipeline asynchronously while updating job stages in real time
  void (async () => {
    try {
      const result = await generateStorefront3DTile({
        ...input,
        lighting,
        onProgress: (ev) => {
          advanceJobToStage(job, ev.stage, ev.progressPercent, ev.detailEn, ev.detailHi);
        },
      });

      // Brief optimization settle so clients polling at ~700ms always observe the Optimization step cleanly
      advanceJobToStage(
        job,
        'optimization',
        96,
        'Finalizing compressed PBR textures, WebGL LOD sync & SynthID metadata...',
        'कम्प्रेस्ड PBR टेक्सचर, WebGL LOD सिंक और SynthID मेटाडेटा पूरा हो रहा है...'
      );
      await new Promise((resolve) => setTimeout(resolve, 450));

      const doneAt = Date.now();
      for (const st of job.stages) {
        st.status = 'completed';
        st.startedAt = st.startedAt ?? job.createdAt;
        st.completedAt = st.completedAt ?? doneAt;
      }
      job.status = 'completed';
      job.currentStage = 'optimization';
      job.progressPercent = 100;
      job.updatedAt = doneAt;
      job.completedAt = doneAt;
      job.result = result;
    } catch (err) {
      const failedAt = Date.now();
      const formatted = formatErrorForJob(err);
      const activeIdx = STAGE_ORDER.indexOf(job.currentStage);
      if (activeIdx >= 0 && job.stages[activeIdx]) {
        job.stages[activeIdx].status = 'failed';
        job.stages[activeIdx].completedAt = failedAt;
        job.stages[activeIdx].detailEn = formatted.messageEn;
        job.stages[activeIdx].detailHi = formatted.messageHi;
      }
      job.status = 'failed';
      job.error = input.language === 'hi' ? formatted.messageHi : formatted.messageEn;
      job.errorCode = formatted.code;
      job.updatedAt = failedAt;
      job.completedAt = failedAt;
    }
  })();

  return job;
}

export function getStorefrontPipelineJob(jobId: string): StorefrontPipelineJob | null {
  pruneExpiredJobs();
  return jobsStore.get(jobId) ?? null;
}
