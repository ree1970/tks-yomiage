
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { SpeechStatus } from './types';
import { PlayIcon, PauseIcon, LoadIcon, ResetIcon } from './components/icons';

const Button: React.FC<{ onClick: () => void; disabled?: boolean; children: React.ReactNode; className?: string; }> = ({ onClick, disabled, children, className = '' }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center gap-2 px-4 py-2 font-semibold text-white rounded-lg shadow-md transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
);

const App: React.FC = () => {
  const [text, setText] = useState<string>('');
  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [isSupported, setIsSupported] = useState<boolean>(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const japaneseVoiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      setIsSupported(true);
      const synth = window.speechSynthesis;
      
      const setVoice = () => {
        const voices = synth.getVoices();
        const foundVoice = voices.find(voice => voice.lang === 'ja-JP');
        if (foundVoice) {
          japaneseVoiceRef.current = foundVoice;
        }
      };
      
      setVoice();
      if (synth.onvoiceschanged !== undefined) {
        synth.onvoiceschanged = setVoice;
      }

      // Cleanup on unmount
      return () => {
        synth.cancel();
      };
    }
  }, []);

  useEffect(() => {
      if (notification) {
          const timer = setTimeout(() => {
              setNotification(null);
          }, 3000);
          return () => clearTimeout(timer);
      }
  }, [notification]);
  
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    setText(newText);
    // If user is editing, stop any current speech and reset state.
    if (status !== 'idle' || utteranceRef.current) {
        window.speechSynthesis.cancel();
        setStatus('idle');
        setHighlightIndex(0);
        utteranceRef.current = null;
    }
  };

  const handleLoad = useCallback(() => {
    if (!text.trim()) return;

    window.speechSynthesis.cancel();
    setHighlightIndex(0);

    const newUtterance = new SpeechSynthesisUtterance(text);
    if (japaneseVoiceRef.current) {
        newUtterance.voice = japaneseVoiceRef.current;
    }
    newUtterance.lang = 'ja-JP';
    newUtterance.rate = 1;
    newUtterance.pitch = 1;

    newUtterance.onboundary = (event) => {
        setHighlightIndex(event.charIndex);
    };
    newUtterance.onstart = () => setStatus('playing');
    newUtterance.onpause = () => setStatus('paused');
    newUtterance.onresume = () => setStatus('playing');
    newUtterance.onend = () => {
        setStatus('ready');
        setHighlightIndex(text.length); // Highlight all text when done
    };
    newUtterance.onerror = (e) => {
        console.error('Speech synthesis error:', e);
        setStatus('idle');
        setHighlightIndex(0);
    };

    utteranceRef.current = newUtterance;
    setStatus('ready');
    setNotification('音声データを読み込みました。');
  }, [text]);

  const handlePlayPause = () => {
    if (status === 'playing') {
      window.speechSynthesis.pause();
    } else if (status === 'paused') {
      window.speechSynthesis.resume();
    } else if (status === 'ready' && utteranceRef.current) {
      // If playback is finished, reset highlight to play from the beginning
      if (highlightIndex >= text.length) {
        setHighlightIndex(0);
      }
      window.speechSynthesis.speak(utteranceRef.current);
    }
  };

  const handleReset = () => {
    window.speechSynthesis.cancel();
    setText('');
    utteranceRef.current = null;
    setStatus('idle');
    setHighlightIndex(0);
  };
  

  if (!isSupported) {
    return (
      <div className="flex items-center justify-center min-h-screen text-amber-900">
        <div className="p-8 bg-white rounded-lg shadow-xl">
          <h2 className="text-xl font-bold text-red-500">エラー</h2>
          <p className="mt-2 text-amber-800">お使いのブラウザは音声合成に対応していません。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-amber-900 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-2xl mx-auto">
            <header className="text-center mb-8">
                <h1 className="inline-block border-2 border-amber-400 rounded-lg px-6 py-3 text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-rose-400">
                テキスト読み上げ
                </h1>
                <p className="text-amber-600 mt-4">入力した日本語の文章を滑らかに読み上げます。</p>
            </header>

            <main className="bg-white/80 backdrop-blur-sm border border-amber-200/80 rounded-2xl shadow-xl p-6">
                <div className="relative">
                     <div 
                        aria-hidden="true"
                        className="w-full h-96 p-4 rounded-lg text-lg leading-relaxed absolute top-0 left-0 pointer-events-none text-amber-800"
                        style={{ whiteSpace: 'pre-wrap' }}
                      >
                        <span style={{ backgroundColor: '#ffffdb', color: '#6b463c' }}>{text.substring(0, highlightIndex)}</span>
                        <span>{text.substring(highlightIndex)}</span>
                     </div>
                    <textarea
                    value={text}
                    onChange={handleTextChange}
                    placeholder="ここに読み上げたい日本語の文章を入力..."
                    className="w-full h-96 p-4 bg-transparent border-2 border-amber-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-orange-400 transition duration-300 resize-none text-lg leading-relaxed placeholder-amber-400 text-amber-800"
                    style={{ color: 'transparent', caretColor: '#b45309' }}
                    spellCheck="false"
                    />
                    <div className="absolute bottom-3 right-3 text-xs text-amber-500">
                        {text.length} 文字
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 mt-6">
                    <Button
                        onClick={handleLoad}
                        disabled={!text.trim() || status === 'playing'}
                        className="bg-orange-500 hover:bg-orange-600 focus:ring-orange-500"
                    >
                        <LoadIcon className="w-5 h-5" />
                        読み込み
                    </Button>
                    <Button
                        onClick={handlePlayPause}
                        disabled={status !== 'ready' && status !== 'playing' && status !== 'paused'}
                        className={status === 'playing' 
                            ? "bg-amber-500 hover:bg-amber-600 focus:ring-amber-500" 
                            : "bg-teal-500 hover:bg-teal-600 focus:ring-teal-500"}
                    >
                        {status === 'playing' ? <PauseIcon className="w-5 h-5" /> : <PlayIcon className="w-5 h-5" />}
                        {status === 'playing' ? '停止' : '再生'}
                    </Button>
                    <Button
                        onClick={handleReset}
                        disabled={!text.trim() && status === 'idle'}
                        className="bg-rose-500 hover:bg-rose-600 focus:ring-rose-500"
                    >
                        <ResetIcon className="w-5 h-5" />
                        リセット
                    </Button>
                </div>
                 <div className="h-6 mt-4 text-center">
                    {notification && (
                        <p className="text-teal-700 font-medium transition-opacity duration-300 opacity-100">
                            {notification}
                        </p>
                    )}
                </div>
            </main>
             <footer className="text-center mt-8 text-amber-600 text-sm">
                <p>Web Speech API を利用しています。</p>
            </footer>
        </div>
    </div>
  );
};

export default App;
