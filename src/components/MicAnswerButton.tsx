import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { Language } from '../types/ratha';
import { AiErrorBanner } from './AiErrorBanner';

interface MicAnswerButtonProps {
  language: Language;
  questionContext: string;
  onTranscript: (text: string) => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

export function MicAnswerButton({
  language,
  questionContext,
  onTranscript,
}: MicAnswerButtonProps) {
  const [state, setState] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [lastHeard, setLastHeard] = useState<string | null>(null);
  const [canRetryTranscribe, setCanRetryTranscribe] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const lastAudioRef = useRef<{ blob: Blob; mimeType: string } | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  function stopTracks() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }

  async function transcribeRecordedAudio(blob: Blob, mimeType: string) {
    setState('transcribing');
    setError(null);
    try {
      const audioBase64 = await blobToBase64(blob);
      const response = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          language,
          questionContext,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Transcription failed.');
      }
      const text = String(data.transcript || '').trim();
      if (text) {
        setLastHeard(text);
        setCanRetryTranscribe(false);
        onTranscript(text);
      }
    } catch (err) {
      setCanRetryTranscribe(true);
      setError(
        err instanceof Error
          ? err.message
          : language === 'hi'
          ? 'आवाज़ को लिखने में समस्या आई। कृपया फिर से कोशिश करें।'
          : 'Could not transcribe audio. Please try again or type your answer.'
      );
    } finally {
      setState('idle');
    }
  }

  async function startRecording() {
    setError(null);
    setLastHeard(null);
    setCanRetryTranscribe(false);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(
        language === 'hi'
          ? 'इस ब्राउज़र में माइक रिकॉर्डिंग उपलब्ध नहीं है। कृपया टाइप करके जवाब दें।'
          : 'Voice recording is not supported in this browser. Please type your answer below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const candidateTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenType = candidateTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';

      const recorder = chosenType
        ? new MediaRecorder(stream, { mimeType: chosenType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || chosenType || 'audio/webm';
        stopTracks();
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];

        if (blob.size < 400) {
          setState('idle');
          setError(
            language === 'hi'
              ? 'रिकॉर्डिंग बहुत छोटी थी। कृपया बोलने के बाद रोकें दबाएँ।'
              : 'Recording was too short. Tap the mic, speak clearly, then tap stop.'
          );
          return;
        }

        lastAudioRef.current = { blob, mimeType };
        await transcribeRecordedAudio(blob, mimeType);
      };

      mediaRecorderRef.current = recorder;
      setElapsedSec(0);
      setState('recording');
      recorder.start();

      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => {
          if (prev >= 59) {
            recorder.stop();
            return 60;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      stopTracks();
      setState('idle');
      setError(
        language === 'hi'
          ? 'माइक की अनुमति नहीं मिली। ब्राउज़र में माइक अनुमति दें या नीचे टाइप करें।'
          : 'Microphone access was blocked. Allow microphone permission in your browser or type below.'
      );
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }

  const formattedTime = `0:${String(elapsedSec).padStart(2, '0')}`;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-3">
        {state === 'idle' && (
          <button
            type="button"
            onClick={startRecording}
            aria-label={
              language === 'hi'
                ? 'माइक से बोलकर जवाब रिकॉर्ड करें'
                : 'Record your answer using microphone'
            }
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#EFE8DA] border border-[#CFC1AA] text-[#1C2541] text-sm font-semibold hover:bg-[#E4DAC9] active:scale-[0.99] transition-all inline-flex items-center gap-2.5 cursor-pointer"
          >
            <Mic className="w-4 h-4 text-[#A84906] shrink-0" aria-hidden="true" />
            <span>
              {language === 'hi' ? 'बोलकर जवाब दें (हिंदी या अंग्रेज़ी)' : 'Speak your answer (English or Hindi)'}
            </span>
          </button>
        )}

        {state === 'recording' && (
          <button
            type="button"
            onClick={stopRecording}
            aria-label={language === 'hi' ? 'रिकॉर्डिंग रोकें' : 'Stop voice recording'}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#A63824] text-white text-sm font-semibold hover:bg-[#862B1A] active:scale-[0.99] transition-all inline-flex items-center gap-2.5 cursor-pointer"
          >
            <Square className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
            <span className="tabular-nums">
              {language === 'hi'
                ? `रिकॉर्डिंग चल रही है (${formattedTime}) — रोकने के लिए टैप करें`
                : `Listening (${formattedTime}) — tap to stop`}
            </span>
          </button>
        )}

        {state === 'transcribing' && (
          <div
            role="status"
            aria-live="polite"
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#EFE8DA] border border-[#E4DAC9] text-[#384466] text-sm font-semibold inline-flex items-center gap-2.5"
          >
            <Loader2 className="w-4 h-4 text-[#A84906] animate-spin shrink-0" aria-hidden="true" />
            <span>
              {language === 'hi' ? 'आपकी आवाज़ लिखी जा रही है...' : 'Transcribing your voice...'}
            </span>
          </div>
        )}
      </div>

      {lastHeard && state === 'idle' && (
        <p className="text-xs text-[#0D665F] leading-relaxed">
          <span className="font-semibold">
            {language === 'hi' ? 'सुना गया:' : 'Heard:'}{' '}
          </span>
          “{lastHeard}”
        </p>
      )}

      {error && (
        <AiErrorBanner
          language={language}
          whatFailed={
            language === 'hi' ? 'आवाज़ से लिखना विफल रहा' : 'Voice transcription failed'
          }
          detail={error}
          onRetry={
            canRetryTranscribe && lastAudioRef.current
              ? () => {
                  if (lastAudioRef.current) {
                    transcribeRecordedAudio(
                      lastAudioRef.current.blob,
                      lastAudioRef.current.mimeType
                    );
                  }
                }
              : startRecording
          }
          retrying={state === 'transcribing'}
        />
      )}
    </div>
  );
}
