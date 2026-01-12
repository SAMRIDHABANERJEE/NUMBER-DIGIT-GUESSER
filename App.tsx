
import React, { useState, useEffect, useRef } from 'react';
import { processVisionGuess, GuessResult } from './services/geminiService';

type InputMode = 'camera' | 'draw';

const GUESS_LIMIT = 100;
const QUOTA_WINDOW = 24 * 60 * 60 * 1000; // 24 hours in ms

const App: React.FC = () => {
  const [target, setTarget] = useState<number>(0);
  const [lastGuess, setLastGuess] = useState<number | null>(null);
  const [message, setMessage] = useState<string>("Choose your method and start guessing!");
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [hasWon, setHasWon] = useState<boolean>(false);
  const [mode, setMode] = useState<InputMode>('draw');
  const [guessesUsed, setGuessesUsed] = useState<number>(0);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawingCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);

  // Initialize Quota
  useEffect(() => {
    const storedCount = localStorage.getItem('guess_quota_count');
    const startTime = localStorage.getItem('guess_quota_start');
    const now = Date.now();

    if (startTime && now - parseInt(startTime) < QUOTA_WINDOW) {
      setGuessesUsed(parseInt(storedCount || '0'));
    } else {
      localStorage.setItem('guess_quota_start', now.toString());
      localStorage.setItem('guess_quota_count', '0');
      setGuessesUsed(0);
    }
  }, []);

  const startNewGame = () => {
    setTarget(Math.floor(Math.random() * 10));
    setLastGuess(null);
    setHasWon(false);
    setMessage(mode === 'camera' ? "Show a digit to the camera!" : "Draw a digit below!");
    clearDrawing();
  };

  useEffect(() => {
    startNewGame();
  }, []);

  useEffect(() => {
    if (mode === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
  }, [mode]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      setMessage("Camera access denied. Switch to Draw mode!");
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  const clearDrawing = () => {
    const canvas = drawingCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  };

  const handleStartDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    isDrawing.current = true;
    draw(e);
  };

  const handleStopDrawing = () => {
    isDrawing.current = false;
    const canvas = drawingCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.beginPath();
    }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing.current) return;
    const canvas = drawingCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : (e as React.MouseEvent).clientX - rect.left;
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : (e as React.MouseEvent).clientY - rect.top;

    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#6366f1';
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const incrementQuota = () => {
    const newCount = guessesUsed + 1;
    setGuessesUsed(newCount);
    localStorage.setItem('guess_quota_count', newCount.toString());
  };

  const captureAndGuess = async () => {
    if (isProcessing || hasWon) return;
    
    // Check quota
    if (guessesUsed >= GUESS_LIMIT) {
      setMessage("Daily limit reached! Come back in 24 hours.");
      return;
    }

    setIsProcessing(true);
    setMessage("AI is thinking...");

    const captureCanvas = captureCanvasRef.current;
    if (!captureCanvas) return;

    const ctx = captureCanvas.getContext('2d');
    let base64 = "";

    captureCanvas.width = 256;
    captureCanvas.height = 256;

    if (mode === 'camera') {
      const video = videoRef.current;
      if (!video) return;
      ctx?.drawImage(video, 0, 0, 256, 256);
      base64 = captureCanvas.toDataURL('image/jpeg', 0.7).split(',')[1];
    } else {
      const drawCanvas = drawingCanvasRef.current;
      if (!drawCanvas) return;
      ctx?.drawImage(drawCanvas, 0, 0, 256, 256);
      base64 = captureCanvas.toDataURL('image/jpeg', 0.7).split(',')[1];
    }
    
    const result: GuessResult = await processVisionGuess(base64, mode === 'draw', target);
    
    if (result.digit === null) {
      setMessage("I couldn't identify the digit. Please try again!");
    } else {
      incrementQuota(); // Only count if a digit was identified
      setLastGuess(result.digit);
      setMessage(result.feedback);
      if (result.isCorrect) {
        setHasWon(true);
      }
    }
    setIsProcessing(false);
  };

  const quotaRemaining = Math.max(0, GUESS_LIMIT - guessesUsed);
  const isQuotaExhausted = guessesUsed >= GUESS_LIMIT;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 font-sans">
      <div className="max-w-md w-full space-y-6 text-center">
        <div>
          <h1 className="text-4xl font-black tracking-tight mb-1 text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-500">
            GESTURE GUESS 2.0
          </h1>
          <div className="flex items-center justify-center gap-2">
            <p className="text-slate-500 text-[10px] uppercase tracking-[0.2em] font-bold">Turbo Edition</p>
            <span className="text-slate-700">|</span>
            <p className={`text-[10px] font-bold uppercase tracking-widest ${quotaRemaining < 10 ? 'text-red-500' : 'text-slate-500'}`}>
              {quotaRemaining} Guesses Left
            </p>
          </div>
        </div>

        <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800 self-center mx-auto w-fit">
          <button 
            onClick={() => setMode('draw')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${mode === 'draw' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
          >
            DRAW
          </button>
          <button 
            onClick={() => setMode('camera')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${mode === 'camera' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
          >
            CAMERA
          </button>
        </div>

        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-3xl blur opacity-20 group-hover:opacity-40 transition duration-1000"></div>
          <div className="relative aspect-square bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl flex items-center justify-center">
            
            {mode === 'camera' ? (
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted 
                className="w-full h-full object-cover grayscale-[0.2]"
              />
            ) : (
              <canvas
                ref={drawingCanvasRef}
                width={400}
                height={400}
                className="w-full h-full cursor-crosshair touch-none"
                onMouseDown={handleStartDrawing}
                onMouseMove={draw}
                onMouseUp={handleStopDrawing}
                onMouseLeave={handleStopDrawing}
                onTouchStart={handleStartDrawing}
                onTouchMove={draw}
                onTouchEnd={handleStopDrawing}
              />
            )}

            {isProcessing && (
              <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center backdrop-blur-sm">
                <div className="flex flex-col items-center space-y-4">
                  <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-indigo-400 text-xs font-bold animate-pulse uppercase tracking-widest">Processing...</span>
                </div>
              </div>
            )}
            
            {hasWon && (
              <div className="absolute inset-0 bg-emerald-500/20 flex flex-col items-center justify-center backdrop-blur-md animate-in fade-in zoom-in duration-500">
                <div className="text-8xl mb-2 drop-shadow-2xl">✨</div>
                <div className="text-white font-black text-2xl">VICTORY!</div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 min-h-[100px] flex flex-col justify-center shadow-xl relative overflow-hidden">
          {lastGuess !== null && (
            <div className="absolute top-2 left-2 text-[10px] font-black text-slate-600 uppercase">Input: {lastGuess}</div>
          )}
          <p className={`text-lg leading-tight ${hasWon ? 'text-emerald-400' : isQuotaExhausted ? 'text-red-400' : 'text-slate-300 italic'}`}>
            "{message}"
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {!hasWon ? (
            <>
              <button
                onClick={captureAndGuess}
                disabled={isProcessing || isQuotaExhausted}
                className={`col-span-2 ${isQuotaExhausted ? 'bg-slate-800 text-slate-600 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-900/40 shadow-lg'} text-white font-black py-4 rounded-xl text-lg transition-all active:scale-[0.98] flex items-center justify-center gap-3`}
              >
                <span>{isQuotaExhausted ? 'LIMIT REACHED' : (mode === 'camera' ? 'SNAP' : 'GUESS')}</span>
                <span className="text-xl">{isQuotaExhausted ? '🔒' : (mode === 'camera' ? '📸' : '✍️')}</span>
              </button>
              {mode === 'draw' && (
                <button 
                  onClick={clearDrawing}
                  disabled={isProcessing}
                  className="col-span-2 text-slate-500 text-xs font-bold uppercase hover:text-red-400 transition-colors py-2 border border-slate-800 rounded-lg"
                >
                  Clear Sketchpad
                </button>
              )}
            </>
          ) : (
            <button
              onClick={startNewGame}
              className="col-span-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-4 rounded-xl text-lg shadow-lg shadow-emerald-900/40 transition-all active:scale-[0.98]"
            >
              PLAY AGAIN
            </button>
          )}
        </div>
      </div>

      <canvas ref={captureCanvasRef} className="hidden" />

      <footer className="mt-8 text-slate-700 text-[10px] tracking-widest uppercase flex items-center gap-2">
        <span className="w-1 h-1 bg-indigo-500 rounded-full"></span>
        Daily Quota Enforced (100 Guesses)
        <span className="w-1 h-1 bg-indigo-500 rounded-full"></span>
      </footer>
    </div>
  );
};

export default App;
