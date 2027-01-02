import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Send,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { BrainConfig, ChatMessage, DeviceNetworkState } from '../types/os';
import { IntentPrediction, normalizeSpeechTranscript } from '../utils/intentNeuralEngine';

interface UltronChatBoxProps {
  variant: 'embedded' | 'drawer';
  messages: ChatMessage[];
  brain: BrainConfig;
  deviceNet: DeviceNetworkState;
  sending: boolean;
  halted: boolean;
  predictedNext?: string[];
  onPredictInput?: (text: string) => IntentPrediction | null;
  onSendDirection: (text: string) => void;
  onClearChat?: () => void;
  onClose?: () => void;
  onExpandDrawer?: () => void;
}

const QUICK_DIRECTIONS = [
  'Clear completed tasks',
  'Shift Cipher to YT Thumbs',
  'Have Pixel help Vibe files',
  'Search 2026 trending Etsy gifts',
  'Generate neon survival thumbnail',
];

export const UltronChatBox: React.FC<UltronChatBoxProps> = ({
  variant,
  messages,
  brain,
  deviceNet,
  sending,
  halted,
  predictedNext,
  onPredictInput,
  onSendDirection,
  onClearChat,
  onClose,
  onExpandDrawer,
}) => {
  const [draft, setDraft] = useState('');
  const [minimized, setMinimized] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, sending, minimized]);

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const toggleVoiceListening = () => {
    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNotice('Voice recognition is unavailable in this browser. Try Chrome or Edge, or type your command below.');
      return;
    }
    setVoiceNotice(null);

    const rec = new SpeechRec();
    recognitionRef.current = rec;
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = 'en-US';

    rec.onstart = () => setListening(true);
    rec.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setDraft(transcript);
      if (event.results[event.results.length - 1].isFinal) {
        setListening(false);
        const spokenRaw = transcript.trim();
        const spoken = normalizeSpeechTranscript(spokenRaw);
        if (spoken) {
          setDraft('');
          onSendDirection(spokenRaw);
          speakText(`Acknowledged: ${spoken}`);
        }
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setDraft('');
    onSendDirection(trimmed);
    speakText(`Processing direction.`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const trimmed = draft.trim();
      if (!trimmed || sending) return;
      setDraft('');
      onSendDirection(trimmed);
    }
  };

  const linkBadge =
    brain.linkMode === 'server-ai' && brain.connected
      ? 'SERVER AI'
      : brain.linkMode === 'open-source' && brain.connected
        ? 'OSS AI'
        : 'LOCAL KERNEL';

  if (variant === 'drawer' && minimized) {
    return (
      <div className="fixed bottom-14 right-4 z-40 border border-[#22FF7A] bg-[#06120A] shadow-[0_0_24px_rgba(34,255,122,0.2)]">
        <div className="flex items-center gap-2 px-3 py-2 text-xs font-mono-tabular">
          <MessageSquare className="w-3.5 h-3.5 text-[#22FF7A]" />
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="font-bold text-[#D8FBE4] hover:text-[#22FF7A] cursor-pointer"
          >
            ULTRON VOICE &amp; DIRECTION CHAT ({messages.length})
          </button>
          <button
            type="button"
            onClick={() => setMinimized(false)}
            aria-label="Restore chatbox"
            className="text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chatbox"
              className="text-[#6FA883] hover:text-[#F43F5E] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  const containerClass =
    variant === 'drawer'
      ? 'fixed bottom-16 right-2 left-2 sm:left-auto sm:right-4 z-40 sm:w-[440px] max-h-[78dvh] flex flex-col border border-[#22FF7A] bg-[#051009] shadow-[0_0_32px_rgba(34,255,122,0.22)]'
      : 'p-3.5 flex flex-col gap-2 bg-[#040B06]';

  const feedClass =
    variant === 'drawer'
      ? 'flex-1 min-h-[200px] max-h-[42dvh] sm:max-h-[360px] overflow-y-auto p-3 space-y-2.5 bg-[#030906]'
      : 'max-h-44 overflow-y-auto space-y-2 p-2 border border-[#123721] bg-[#030805]';

  return (
    <section aria-label="Ultron Voice and Direction Chatbox" className={containerClass}>
      {/* Header */}
      <div
        className={`flex items-center justify-between gap-1.5 text-[10px] font-mono-tabular ${
          variant === 'drawer' ? 'px-2.5 sm:px-3 py-2 border-b border-[#164429] bg-[#06140B]' : ''
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <MessageSquare className="w-3.5 h-3.5 text-[#22FF7A] shrink-0" />
          <span className="font-bold tracking-wider text-[#D8FBE4] whitespace-nowrap">
            <span className="sm:hidden">ULTRON</span>
            <span className="hidden sm:inline">ULTRON VOICE &amp; CHAT</span>
          </span>
          <span
            className={`px-1.5 py-0.5 text-[9px] border shrink-0 whitespace-nowrap ${
              brain.connected
                ? 'border-[#38BDF8]/60 bg-[#38BDF8]/12 text-[#38BDF8]'
                : 'border-[#164429] text-[#6FA883]'
            }`}
          >
            {linkBadge}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleVoiceListening}
            title={listening ? 'Listening to voice...' : 'Tap to talk directly to Ultron'}
            className={`px-2 py-1 text-[9.5px] font-mono-tabular border flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
              listening
                ? 'border-[#22FF7A] bg-[#22FF7A] text-[#041008] font-bold animate-pulse'
                : 'border-[#22FF7A]/60 bg-[#22FF7A]/10 text-[#22FF7A] hover:bg-[#22FF7A]/20'
            }`}
          >
            {listening ? <Mic className="w-3 h-3 animate-bounce" /> : <MicOff className="w-3 h-3" />}
            <span className="sm:hidden">{listening ? 'LIVE' : 'TALK'}</span>
            <span className="hidden sm:inline">{listening ? 'LISTENING...' : 'TALK TO ULTRON'}</span>
          </button>

          {onClearChat && messages.length > 1 && (
            <button
              type="button"
              onClick={onClearChat}
              title="Clear chat history"
              aria-label="Clear chat history"
              className="p-1 text-[#5C9270] hover:text-[#F59E0B] cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
          {variant === 'embedded' && onExpandDrawer && (
            <button
              type="button"
              onClick={onExpandDrawer}
              title="Pop out full chatbox"
              aria-label="Pop out full chatbox"
              className="p-1 text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          )}
          {variant === 'drawer' && (
            <>
              <button
                type="button"
                onClick={() => setMinimized(true)}
                aria-label="Minimize chatbox"
                className="p-1 text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close chatbox"
                  className="p-1 text-[#6FA883] hover:text-[#F43F5E] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Scrollable Conversation Thread */}
      <div ref={scrollRef} className={feedClass}>
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`border p-2 text-[11px] leading-relaxed ${
                isUser
                  ? 'border-[#22FF7A]/50 bg-[#082012] ml-4'
                  : 'border-[#164429] bg-[#06120B] mr-2'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono-tabular mb-0.5">
                <span className={isUser ? 'font-bold text-[#22FF7A]' : 'font-bold text-[#38BDF8]'}>
                  {msg.sender}
                  {msg.via ? ` · ${msg.via}` : ''}
                </span>
                <div className="flex items-center gap-2">
                  {!isUser && (
                    <button
                      type="button"
                      onClick={() => speakText(msg.text)}
                      title="Speak aloud"
                      className="text-[#38BDF8] hover:text-[#22FF7A] cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" />
                    </button>
                  )}
                  <span className="text-[#5C9270]">{msg.timestamp}</span>
                </div>
              </div>

              <p className="text-[#D8FBE4] font-sans whitespace-pre-wrap break-words">
                {msg.text}
              </p>

              {msg.actionsTaken && msg.actionsTaken.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {msg.actionsTaken.map((act, idx) => (
                    <span
                      key={`${msg.id}-act-${idx}`}
                      className="px-1.5 py-0.5 border border-[#22FF7A]/40 bg-[#22FF7A]/10 text-[9px] font-mono-tabular text-[#22FF7A]"
                    >
                      {act}
                    </span>
                  ))}
                </div>
              )}

              {msg.sources && msg.sources.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {msg.sources.slice(0, 3).map((src, idx) => (
                    <a
                      key={`${msg.id}-src-${idx}`}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[9px] font-mono-tabular text-[#38BDF8] hover:bg-[#38BDF8]/20 max-w-[185px] truncate"
                    >
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{src.title || src.url}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {sending && (
          <div className="border border-[#38BDF8]/40 bg-[#051219] p-2 mr-2 flex items-center gap-2 text-[11px] font-mono-tabular text-[#38BDF8]">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>ULTRON routing voice direction...</span>
          </div>
        )}
      </div>

      {/* Live Neural Intent Readout */}
      {draft.trim().length >= 3 && onPredictInput && (() => {
        const pred = onPredictInput(draft);
        if (!pred) return null;
        return (
          <div
            className={`flex items-center justify-between gap-2 text-[9.5px] font-mono-tabular text-[#38BDF8] ${
              variant === 'drawer' ? 'px-3 pt-1.5' : 'pt-1'
            }`}
          >
            <span className="truncate">
              NN INTENT: <strong className="text-[#22FF7A]">{pred.label}</strong>
            </span>
            <span className="shrink-0 opacity-85">{pred.confidence}% conf</span>
          </div>
        );
      })()}

      {/* Adaptive Predicted Next Commands */}
      <div
        className={`flex gap-1 overflow-x-auto pb-0.5 ${
          variant === 'drawer' ? 'px-3 pt-2' : ''
        }`}
      >
        {(predictedNext && predictedNext.length > 0 ? predictedNext : QUICK_DIRECTIONS).map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={sending}
            onClick={() => {
              setDraft('');
              onSendDirection(prompt);
              speakText(`Executing ${prompt}`);
            }}
            className="px-2 py-0.5 border border-[#164429] bg-[#07150C] text-[9.5px] font-mono-tabular text-[#87BA98] hover:border-[#22FF7A] hover:text-[#22FF7A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Non-blocking voice notice */}
      {voiceNotice && (
        <div
          className={`flex items-center justify-between gap-2 text-[10px] font-mono-tabular text-[#F59E0B] bg-[#1F1504] border border-[#F59E0B]/40 px-2.5 py-1.5 ${
            variant === 'drawer' ? 'mx-3 mt-1' : ''
          }`}
        >
          <span>{voiceNotice}</span>
          <button
            type="button"
            onClick={() => setVoiceNotice(null)}
            aria-label="Dismiss voice notice"
            className="text-[#F59E0B] hover:text-[#FDE68A] cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Direction Input Box */}
      <form
        onSubmit={handleSubmit}
        className={`flex items-end gap-2 ${
          variant === 'drawer' ? 'p-3 pt-1.5 border-t border-[#123721] bg-[#06120A]' : ''
        }`}
      >
        <div className="relative flex-1">
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              listening
                ? 'Listening...'
                : 'Type or tap mic to direct Ultron...'
            }
            className={`w-full resize-none bg-[#030805] border px-2.5 py-2 text-xs font-sans text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none leading-snug ${
              listening ? 'border-[#22FF7A] bg-[#051A0E]' : 'border-[#164429] focus:border-[#22FF7A]'
            }`}
          />
        </div>
        <button
          type="button"
          onClick={toggleVoiceListening}
          title="Toggle microphone voice input"
          className={`h-10 px-2.5 border flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
            listening
              ? 'border-[#22FF7A] bg-[#22FF7A] text-[#041008] animate-pulse'
              : 'border-[#164429] bg-[#07150C] text-[#22FF7A] hover:border-[#22FF7A]'
          }`}
        >
          {listening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
        </button>
        <button
          type="submit"
          disabled={!draft.trim() || sending}
          aria-label="Send direction"
          className="h-10 px-3 border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 disabled:opacity-40 flex items-center gap-1.5 text-xs font-mono-tabular font-semibold cursor-pointer shrink-0"
        >
          {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>SEND</span>
        </button>
      </form>
    </section>
  );
};
