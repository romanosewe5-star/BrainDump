import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Camera,
  Eraser,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  X,
} from 'lucide-react';
import { SAMPLE_DUMPS } from '../data/sampleDumps';
import type { AttachedImage } from '../types/braindump';
import { countWords } from '../utils/braindumpHelpers';
import { prepareImageAttachment } from '../utils/imageAttachment';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface CaptureViewProps {
  mode: 'morning' | 'night';
  text: string;
  onChangeText: (value: string) => void;
  attachedImage: AttachedImage | null;
  onChangeImage: (image: AttachedImage | null) => void;
  onOrganize: () => void;
  isOrganizing: boolean;
  errorMessage: string | null;
}

export function CaptureView({
  mode,
  text,
  onChangeText,
  attachedImage,
  onChangeImage,
  onOrganize,
  isOrganizing,
  errorMessage,
}: CaptureViewProps) {
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechSupported] = useState(() => getSpeechRecognitionCtor() !== null);
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseTextRef = useRef<string>(text);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isListening) {
      baseTextRef.current = text;
    }
  }, [text, isListening]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setIsListening(false);
    setInterimTranscript('');
  };

  const toggleMicrophone = () => {
    if (isOrganizing) return;

    if (isListening) {
      stopListening();
      return;
    }

    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      setMicNotice(
        'Voice dictation is not supported in this browser. You can type or tap a sample dump below.'
      );
      textareaRef.current?.focus();
      return;
    }

    setMicNotice(null);

    try {
      const recognition = new SpeechCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      baseTextRef.current = text;
      let committedFromSession = '';

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalChunk += transcript;
          } else {
            interimChunk += transcript;
          }
        }

        if (finalChunk) {
          committedFromSession = `${committedFromSession} ${finalChunk}`.trim();
          const separator =
            baseTextRef.current.trim().length > 0 && committedFromSession.length > 0
              ? ' '
              : '';
          onChangeText(`${baseTextRef.current.trim()}${separator}${committedFromSession}`);
        }
        setInterimTranscript(interimChunk.trim());
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicNotice(
            'Microphone access was blocked. Allow mic permission in your browser or type your thoughts below.'
          );
        } else if (event.error === 'audio-capture') {
          setMicNotice(
            'No microphone was detected on this device. You can type freely below or try a sample dump.'
          );
        } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
          setMicNotice(
            'Voice capture encountered an issue. You can keep typing directly in the box below.'
          );
        }
        setIsListening(false);
        setInterimTranscript('');
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setMicNotice(
        'Could not start voice dictation on this device. Please type your thoughts below.'
      );
      setIsListening(false);
    }
  };

  const handleSelectSample = (sampleText: string) => {
    if (isListening) {
      stopListening();
    }
    setMicNotice(null);
    onChangeText(sampleText);
  };

  const handleImageFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setImageNotice(null);
    setIsProcessingImage(true);
    try {
      const prepared = await prepareImageAttachment(file);
      onChangeImage(prepared);
    } catch (err: unknown) {
      setImageNotice(
        err instanceof Error
          ? err.message
          : 'Could not process that image. Please try another photo or screenshot.'
      );
    } finally {
      setIsProcessingImage(false);
    }
  };

  const wordCount = countWords(text);
  const displayValue =
    isListening && interimTranscript
      ? `${text}${text.trim() ? ' ' : ''}${interimTranscript}`
      : text;

  const isNight = mode === 'night';

  return (
    <section
      aria-labelledby="capture-heading"
      className="mx-auto w-full max-w-3xl px-4 pb-12 pt-4 sm:px-6 sm:pb-16 sm:pt-7"
    >
      {/* Hero Copy */}
      <div className="mx-auto max-w-2xl text-center">
        <h1
          id="capture-heading"
          className="font-display text-3xl font-bold tracking-tight text-slate-50 sm:text-5xl sm:leading-[1.12] [text-wrap:balance]"
        >
          {isNight ? 'Unwind your mind before sleep.' : 'Clear your mind in 15 seconds.'}
        </h1>
        <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-slate-300 sm:mt-3.5 sm:text-lg">
          {isNight
            ? "Pour out everything still spinning. We'll validate your day and park what can wait until tomorrow."
            : "Speak or type everything stressing you out. We'll organize the chaos."}
        </p>
      </div>

      {/* Primary Voice Trigger + Snap & Dump Image Trigger */}
      <div className="mt-5 flex flex-col items-center sm:mt-7">
        <div className="flex items-center justify-center gap-6 sm:gap-8">
          <div className="flex flex-col items-center">
            <div className="relative flex items-center justify-center">
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 rounded-full blur-md transition-colors duration-300 ${
                  isListening
                    ? 'animate-mic-listen bg-emerald-400/35'
                    : 'animate-mic-breathe bg-gradient-to-tr from-emerald-400/25 to-violet-400/25'
                }`}
              />
              <button
                type="button"
                onClick={toggleMicrophone}
                disabled={isOrganizing}
                aria-pressed={isListening}
                aria-label={isListening ? 'Stop voice dictation' : 'Tap to Speak'}
                className={`relative flex h-20 w-20 flex-col items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-400 active:scale-[0.97] disabled:opacity-60 sm:h-26 sm:w-26 ${
                  isListening
                    ? 'border-emerald-300/70 bg-gradient-to-b from-emerald-500 to-emerald-600 text-slate-950 shadow-[0_0_40px_rgba(16,185,129,0.45)]'
                    : 'border-emerald-400/35 bg-gradient-to-b from-[#16213B] to-[#10172B] text-emerald-300 shadow-[0_0_32px_rgba(16,185,129,0.18)] hover:border-emerald-400/60 hover:text-emerald-200'
                }`}
              >
                {isListening ? (
                  <MicOff className="h-7 w-7 sm:h-9 sm:w-9" aria-hidden="true" />
                ) : (
                  <Mic className="h-7 w-7 sm:h-9 sm:w-9" aria-hidden="true" />
                )}
              </button>
            </div>

            <span className="mt-2.5 text-sm font-medium tracking-wide text-slate-200">
              {isListening ? 'Listening… Tap to Stop' : 'Tap to Speak'}
            </span>
          </div>

          <div className="flex flex-col items-center">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageFileChange}
              aria-label="Upload photo or screenshot for Snap and Dump"
              className="sr-only"
            />
            <div className="flex h-20 items-center justify-center sm:h-26">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isOrganizing || isProcessingImage}
                aria-label="Snap & Dump: upload a photo or screenshot"
                className={`flex h-16 w-16 flex-col items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-400 active:scale-[0.97] disabled:opacity-60 sm:h-20 sm:w-20 ${
                  attachedImage
                    ? 'border-violet-400/70 bg-violet-500/20 text-violet-200 shadow-[0_0_24px_rgba(167,139,250,0.28)]'
                    : 'border-slate-700/90 bg-[#12192D] text-violet-300 hover:border-violet-400/50 hover:bg-[#17203B] hover:text-violet-200'
                }`}
              >
                {isProcessingImage ? (
                  <Loader2 className="h-6 w-6 animate-spin sm:h-7 sm:w-7" aria-hidden="true" />
                ) : (
                  <Camera className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
                )}
              </button>
            </div>

            <span className="mt-2.5 text-sm font-medium tracking-wide text-slate-300">
              {attachedImage ? '📷 Photo Ready' : '📷 Snap & Dump'}
            </span>
          </div>
        </div>

        {!speechSupported && (
          <p className="mt-2 max-w-md text-center text-xs text-slate-400">
            Voice input isn&apos;t supported in this browser — type freely below, snap a photo, or test a sample dump.
          </p>
        )}

        {micNotice && (
          <p
            role="status"
            className="mt-2.5 max-w-md rounded-xl border border-violet-400/25 bg-violet-950/30 px-3.5 py-2 text-center text-xs text-violet-200"
          >
            {micNotice}
          </p>
        )}

        {imageNotice && (
          <p
            role="alert"
            className="mt-2.5 max-w-md rounded-xl border border-rose-500/35 bg-rose-950/40 px-3.5 py-2 text-center text-xs text-rose-200"
          >
            {imageNotice}
          </p>
        )}
      </div>

      {/* Messy Thought Input Card */}
      <div className="mt-5 rounded-2xl border border-slate-800/90 bg-[#12192D]/90 p-3.5 shadow-xl shadow-black/25 sm:mt-6 sm:p-5">
        <label htmlFor="braindump-input" className="sr-only">
          Your messy thoughts, tasks, reminders, and messages
        </label>
        <textarea
          ref={textareaRef}
          id="braindump-input"
          rows={4}
          value={displayValue}
          onChange={(e) => {
            if (isListening) {
              stopListening();
            }
            onChangeText(e.target.value);
          }}
          disabled={isOrganizing}
          placeholder="Example: Exam Thursday, need to email Prof Lee sorry for missing class, buy coffee and cat food, text landlord about the sink, dentist appointment..."
          className="w-full resize-y rounded-xl border border-slate-800 bg-[#0B1020]/75 p-4 text-base leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60"
        />

        {attachedImage && (
          <div
            data-testid="attached-image-preview"
            className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-violet-400/30 bg-[#0D1428] p-2.5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <img
                src={attachedImage.previewUrl}
                alt={`Attached preview: ${attachedImage.name}`}
                className="h-12 w-12 shrink-0 rounded-lg border border-slate-700 object-cover"
              />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-violet-200">
                  <ImageIcon className="h-3.5 w-3.5 shrink-0 text-violet-300" aria-hidden="true" />
                  <span className="truncate">{attachedImage.name}</span>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Attached photo — tasks &amp; replies will be extracted automatically
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onChangeImage(null)}
              disabled={isOrganizing}
              aria-label="Remove attached photo"
              className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-violet-400"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="font-mono tabular-nums">
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
              {attachedImage ? ' · 1 image' : ''}
            </span>
            {(text.trim().length > 0 || attachedImage !== null) && (
              <button
                type="button"
                onClick={() => {
                  if (isListening) stopListening();
                  onChangeText('');
                  onChangeImage(null);
                }}
                disabled={isOrganizing}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-emerald-400"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (isListening) stopListening();
              onOrganize();
            }}
            disabled={isOrganizing}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/15 transition-all hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto"
          >
            {isOrganizing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Organizing your brain…</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Organize My Brain ✨</span>
              </>
            )}
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/40 px-3.5 py-2.5 text-sm text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* 3 Clickable Sample Dump Chips */}
      <div className="mt-6">
        <p className="text-center text-xs font-medium text-slate-400">
          Try a Sample Dump
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {SAMPLE_DUMPS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleSelectSample(sample.text)}
              disabled={isOrganizing}
              className="flex min-h-[48px] flex-col items-start justify-center rounded-xl border border-slate-800 bg-[#12192D]/70 px-4 py-2.5 text-left transition-colors hover:border-violet-400/45 hover:bg-[#17203A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 disabled:opacity-50"
            >
              <span className="text-sm font-medium text-slate-100">
                {sample.label}
              </span>
              <span className="mt-0.5 text-xs text-slate-400">
                {sample.subtitle}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
