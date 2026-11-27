import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Download,
  FileAudio,
  Film,
  Loader2,
  Mic,
  Pause,
  Play,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { Language, UserRole, WageAgreement } from '../types/vaada';
import { formatINR } from '../utils/wageEngine';

interface AiStudioSuiteProps {
  language: Language;
  role: UserRole;
  agreements: WageAgreement[];
  onPrefillAgreementFromTranscript: (transcript: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  model?: string;
}

type StudioSubTab = 'chat' | 'transcribe' | 'storyboard';

export const AiStudioSuite: React.FC<AiStudioSuiteProps> = ({
  language,
  role,
  agreements,
  onPrefillAgreementFromTranscript,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTab>('chat');

  // ---------------------------------------------------------------------------
  // 1. Multi-Turn Chatbot State
  // ---------------------------------------------------------------------------
  const [chatModel, setChatModel] = useState<'gemini-4-hydrogen' | 'gemini-3.1-flash-lite'>(
    'gemini-4-hydrogen'
  );
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'model',
      text:
        language === 'hi'
          ? 'नमस्ते! मैं वादा AI सहायक हूँ। आप मुझसे मज़दूरी के नियम, उचित भुगतान समय-सारणी, या विवाद पत्र तैयार करने में मदद ले सकते हैं।'
          : language === 'kn'
          ? 'ನಮಸ್ಕಾರ! ನಾನು ವಾದ AI ಸಹಾಯಕ. ಕೂಲಿ ದರ, ಪಾವತಿ ವೇಳಾಪಟ್ಟಿ ಅಥವಾ ದೂರು ಪತ್ರದ ಬಗ್ಗೆ ನನ್ನನ್ನು ಕೇಳಿ.'
          : 'Namaste! I am VAADA’s Wage Clarity Advisor. Ask me to review wage terms, draft fair weekly payout schedules, or explain worker documentation steps in English, Hindi, or Kannada.',
    },
  ]);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendChatMessage = async (overrideText?: string) => {
    const content = (overrideText ?? chatInput).trim();
    if (!content || chatBusy) return;
    if (!overrideText) setChatInput('');
    setChatError(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: content,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setChatBusy(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: chatModel,
          language,
          role,
          messages: nextHistory
            .filter((m) => m.id !== 'welcome-msg')
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Chat request failed.');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.text || '(No response text)',
          model: data.model,
        },
      ]);
    } catch (err: unknown) {
      setChatError(err instanceof Error ? err.message : 'Failed to contact assistant.');
    } finally {
      setChatBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 2. Audio Transcriber (gemini-3.5-transcribe)
  // ---------------------------------------------------------------------------
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [transcribeError, setTranscribeError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const sendBlobForTranscription = async (blob: Blob) => {
    setTranscribing(true);
    setTranscribeError(null);
    try {
      const reader = new FileReader();
      const base64: string = await new Promise((resolve, reject) => {
        reader.onload = () => {
          const res = String(reader.result || '');
          const comma = res.indexOf(',');
          resolve(comma >= 0 ? res.slice(comma + 1) : res);
        };
        reader.onerror = () => reject(new Error('Failed to read audio file.'));
        reader.readAsDataURL(blob);
      });

      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: blob.type || 'audio/webm',
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Audio transcription failed.');
      }
      setTranscript(data.transcript || '');
    } catch (err: unknown) {
      setTranscribeError(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setTranscribing(false);
    }
  };

  const startRecording = async () => {
    setTranscribeError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        void sendBlobForTranscription(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setTranscribeError(
        'Microphone access was denied or unavailable in this browser. You can upload an audio clip instead.'
      );
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  // ---------------------------------------------------------------------------
  // 3. Visual Agreement Video Storyboard Exporter (Zero-Cost Client Canvas)
  // ---------------------------------------------------------------------------
  const [storyAgreementId, setStoryAgreementId] = useState(agreements[0]?.id || '');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [playingStory, setPlayingStory] = useState(true);
  const [recordingVideo, setRecordingVideo] = useState(false);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectedStoryAg =
    agreements.find((a) => a.id === storyAgreementId) || agreements[0] || null;

  useEffect(() => {
    if (subTab !== 'storyboard') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const startMs = performance.now();

    const draw = (now: number) => {
      const elapsed = playingStory ? (now - startMs) / 1000 : 2.2;
      const w = aspectRatio === '16:9' ? 960 : 540;
      const h = aspectRatio === '16:9' ? 540 : 960;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      // Background gradient
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.55, '#1e3a8a');
      grad.addColorStop(1, '#0f2854');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Animated subtle grid arcs
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 2;
      const offset = (elapsed * 24) % 80;
      for (let r = 80; r < Math.max(w, h); r += 80) {
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.48, r + offset, 0, Math.PI * 2);
        ctx.stroke();
      }

      const code = selectedStoryAg?.agreementCode || 'VDA-2026-SAMPLE';
      const worker = selectedStoryAg?.workerName || 'Ramesh Kumar';
      const employer = selectedStoryAg?.employerName || 'Suresh Constructions';
      const total = selectedStoryAg
        ? formatINR(selectedStoryAg.wageAmount * selectedStoryAg.workingUnits)
        : '₹3,600';
      const rate = selectedStoryAg
        ? `${formatINR(selectedStoryAg.wageAmount)} / ${selectedStoryAg.wageType}`
        : '₹600 / daily';
      const schedule = selectedStoryAg
        ? `${selectedStoryAg.workingUnits} units · Due ${selectedStoryAg.paymentDueDate}`
        : '6 days · Due Saturday';

      // Top brand badge
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`VAADA VERIFIED SUMMARY · ${code}`, w / 2, h * 0.14);

      // Card plate
      const cardW = w * 0.84;
      const cardH = h * 0.58;
      const cardX = (w - cardW) / 2;
      const cardY = h * 0.22;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 24);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(`${worker} ↔ ${employer}`, w / 2, cardY + cardH * 0.24);

      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'bold 58px sans-serif';
      ctx.fillText(total, w / 2, cardY + cardH * 0.52);

      ctx.fillStyle = '#334155';
      ctx.font = '600 24px sans-serif';
      ctx.fillText(`${rate} · ${schedule}`, w / 2, cardY + cardH * 0.72);

      // Progress seal bar
      const pct = ((Math.sin(elapsed * 1.4) + 1) / 2) * 0.2 + 0.8;
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.roundRect(cardX + 40, cardY + cardH * 0.84, (cardW - 80) * pct, 12, 6);
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 18px sans-serif';
      ctx.fillText('Turning Spoken Promises into Trusted Proof', w / 2, h * 0.9);

      if (playingStory) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [subTab, aspectRatio, playingStory, selectedStoryAg]);

  const handleSpeakSummary = () => {
    if (!selectedStoryAg || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const text = `Vaada agreement ${selectedStoryAg.agreementCode}. ${selectedStoryAg.workerName} and ${selectedStoryAg.employerName}. Total expected wages ${selectedStoryAg.wageAmount * selectedStoryAg.workingUnits} rupees for ${selectedStoryAg.workingUnits} ${selectedStoryAg.wageType} units.`;
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = language === 'hi' ? 'hi-IN' : language === 'kn' ? 'kn-IN' : 'en-IN';
    window.speechSynthesis.speak(utt);
  };

  const handleExportStoryboardVideo = () => {
    const canvas = canvasRef.current;
    if (!canvas || !('captureStream' in canvas)) return;
    setExportedVideoUrl(null);
    setPlayingStory(true);
    setRecordingVideo(true);

    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      setExportedVideoUrl(url);
      setRecordingVideo(false);
    };
    recorder.start();
    window.setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop();
    }, 4500);
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 flex items-center gap-2">
            <Sparkles className="w-7 h-7 text-blue-900" />
            <span>VAADA AI & Storyboard Studio</span>
          </h1>
          <p className="text-sm text-slate-600">
            Multilingual wage advisor, audio voice-note transcription, and downloadable agreement summary videos.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-slate-200/70 p-1 rounded-xl">
          {[
            { id: 'chat' as const, label: 'Wage Advisor Chat', icon: Bot },
            { id: 'transcribe' as const, label: 'Audio Transcriber', icon: FileAudio },
            { id: 'storyboard' as const, label: 'Video Summary', icon: Film },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  active ? 'bg-white text-blue-900 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Multi-Turn Gemini Chatbot */}
      {subTab === 'chat' && (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-blue-900" />
              <span className="text-sm font-semibold text-slate-900">
                Multi-Turn Wage & Rights Advisor
              </span>
            </div>
            <select
              aria-label="Select Gemini Model"
              value={chatModel}
              onChange={(e) =>
                setChatModel(
                  e.target.value as 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite'
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
            >
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Balanced)</option>
              <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite (Fast)</option>
            </select>
          </div>

          <div
            ref={chatScrollRef}
            className="h-[340px] overflow-y-auto p-4 space-y-3 bg-slate-50/50"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-blue-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-800 shadow-xs'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {chatBusy && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-2.5 bg-white border border-slate-200 text-slate-600 text-xs inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Thinking…</span>
                </div>
              </div>
            )}
          </div>

          {chatError && (
            <div className="mx-4 mt-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              {chatError}
            </div>
          )}

          <div className="p-4 border-t border-slate-200 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {[
                'Help me write a clear 6-day masonry agreement at ₹750/day via UPI.',
                'Write a polite Hindi reminder for ₹2,400 overdue wages.',
                'What proof should a domestic worker keep before starting work?',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendChatMessage(prompt)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 text-left"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendChatMessage();
                  }
                }}
                placeholder="Ask about wage calculations, payment terms, or dispute steps…"
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
              />
              <button
                type="button"
                disabled={chatBusy || !chatInput.trim()}
                onClick={() => sendChatMessage()}
                className="min-h-[44px] px-4 rounded-xl bg-blue-900 hover:bg-blue-950 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Audio Transcriber (gemini-3.5-transcribe) */}
      {subTab === 'transcribe' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-sm">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-950">
              Spoken Agreement Audio Transcriber
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Record a live spoken wage agreement in English, Hindi, or Kannada (or upload a voice note) and transcribe it using Gemini 3.5 Transcribe.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!recording ? (
              <button
                type="button"
                disabled={transcribing}
                onClick={startRecording}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <Mic className="w-4 h-4" />
                <span>Record Spoken Agreement</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <Square className="w-4 h-4" />
                <span>Stop & Transcribe ({recordSeconds}s)</span>
              </button>
            )}

            <label className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
              <FileAudio className="w-4 h-4" />
              <span>Upload Audio (.mp3 / .wav / .webm)</span>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void sendBlobForTranscription(file);
                }}
              />
            </label>
          </div>

          {transcribing && (
            <div className="flex items-center gap-2 text-sm text-blue-900 font-medium">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Transcribing audio…</span>
            </div>
          )}

          {transcribeError && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              {transcribeError}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="transcript-box" className="text-xs font-semibold text-slate-700">
              Transcribed Wage Terms
            </label>
            <textarea
              id="transcript-box"
              rows={4}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Transcribed spoken terms will appear here…"
              className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900"
            />
            {transcript.trim() && (
              <button
                type="button"
                onClick={() => onPrefillAgreementFromTranscript(transcript.trim())}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold"
              >
                Convert Transcript into Wage Agreement →
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Interactive Storyboard Video Summary (16:9 / 9:16) */}
      {subTab === 'storyboard' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-950">
                Visual Agreement Explainer Video
              </h2>
              <p className="text-xs text-slate-600">
                Generate a zero-cost animated summary clip (16:9 or 9:16 mobile reel) from your stored agreement terms.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {agreements.length > 0 && (
                <select
                  aria-label="Choose agreement for storyboard"
                  value={selectedStoryAg?.id || ''}
                  onChange={(e) => setStoryAgreementId(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800"
                >
                  {agreements.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.agreementCode} · {ag.workerName}
                    </option>
                  ))}
                </select>
              )}

              <div className="inline-flex rounded-xl border border-slate-300 overflow-hidden text-xs font-semibold">
                {(['16:9', '9:16'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`px-3 py-1.5 ${
                      aspectRatio === ratio
                        ? 'bg-blue-900 text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-center bg-slate-950 rounded-2xl p-4 overflow-hidden">
            <canvas
              ref={canvasRef}
              className={`rounded-xl shadow-lg ${
                aspectRatio === '16:9'
                  ? 'w-full max-w-2xl aspect-video'
                  : 'h-[420px] aspect-[9/16]'
              }`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPlayingStory((v) => !v)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
              >
                {playingStory ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{playingStory ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={handleSpeakSummary}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" />
                <span>Speak Voiceover</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={recordingVideo}
                onClick={handleExportStoryboardVideo}
                className="px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
              >
                {recordingVideo ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Rendering 4.5s Clip…</span>
                  </>
                ) : (
                  <>
                    <Film className="w-4 h-4" />
                    <span>Render WebM Video Clip</span>
                  </>
                )}
              </button>

              {exportedVideoUrl && (
                <a
                  href={exportedVideoUrl}
                  download={`vaada-${selectedStoryAg?.agreementCode || 'summary'}.webm`}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Video</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
