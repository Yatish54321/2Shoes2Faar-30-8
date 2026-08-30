import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Volume2, 
  VolumeX, 
  Volume1,
  Play, 
  Pause, 
  Sliders,
  X,
  Headphones,
  SlidersHorizontal
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ExpeditionSoundtrackPlayerProps {
  videoId?: string;
  audioUrl?: string;
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  className?: string;
}

export const ExpeditionSoundtrackPlayer: React.FC<ExpeditionSoundtrackPlayerProps> = ({
  videoId = 's4g-5cxORbk',
  audioUrl,
  isPlaying: controlledIsPlaying,
  onTogglePlay,
  className = '',
}) => {
  const [internalPlaying, setInternalPlaying] = useState<boolean>(true);
  const isPlaying = controlledIsPlaying !== undefined ? controlledIsPlaying : internalPlaying;
  
  // Default calm ambient volume (35% - soft, professional, non-intrusive)
  const [volume, setVolume] = useState<number>(35);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [showPlayerPopup, setShowPlayerPopup] = useState<boolean>(false);
  const [volumeHud, setVolumeHud] = useState<{ text: string; icon: 'vol' | 'mute' | 'play' | 'pause' } | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hudTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Get current origin safely for YouTube JS API security
  const pageOrigin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : '';

  // Trigger quick HUD notification
  const showHud = useCallback((text: string, icon: 'vol' | 'mute' | 'play' | 'pause') => {
    setVolumeHud({ text, icon });
    if (hudTimeoutRef.current) clearTimeout(hudTimeoutRef.current);
    hudTimeoutRef.current = setTimeout(() => {
      setVolumeHud(null);
    }, 1600);
  }, []);

  // Send command to YouTube iframe safely with standard JSON RPC
  const sendYouTubeCommand = useCallback((func: string, args: any[] = []) => {
    try {
      if (iframeRef.current && iframeRef.current.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({
            event: 'command',
            func: func,
            args: args,
          }),
          '*'
        );
      }
    } catch (err) {
      console.warn('YouTube postMessage error:', err);
    }
  }, []);

  // When iframe loads, register listening and set initial calm volume
  const handleIframeLoad = useCallback(() => {
    try {
      if (iframeRef.current && iframeRef.current.contentWindow) {
        iframeRef.current.contentWindow.postMessage(JSON.stringify({ event: 'listening' }), '*');
        const targetVol = isMuted ? 0 : volume;
        sendYouTubeCommand('setVolume', [targetVol]);
        if (isMuted) {
          sendYouTubeCommand('mute');
        } else {
          sendYouTubeCommand('unMute');
        }
        if (isPlaying) {
          setTimeout(() => {
            sendYouTubeCommand('playVideo');
          }, 300);
        }
      }
    } catch (err) {
      console.warn('Iframe initial handshake error:', err);
    }
  }, [isMuted, volume, isPlaying, sendYouTubeCommand]);

  // Sync Volume whenever volume or mute state changes
  useEffect(() => {
    const targetVolume = isMuted ? 0 : volume;

    // 1. HTML5 audio element
    if (audioElementRef.current) {
      audioElementRef.current.volume = Math.max(0, Math.min(1, targetVolume / 100));
      audioElementRef.current.muted = isMuted;
    }

    // 2. YouTube Iframe player
    if (isMuted || targetVolume === 0) {
      sendYouTubeCommand('mute');
      sendYouTubeCommand('setVolume', [0]);
    } else {
      sendYouTubeCommand('unMute');
      sendYouTubeCommand('setVolume', [targetVolume]);
    }
  }, [volume, isMuted, sendYouTubeCommand]);

  // Sync Play / Pause state & MediaSession playbackState
  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    }

    if (isPlaying) {
      if (audioUrl && audioElementRef.current) {
        audioElementRef.current.play().catch(() => {});
      } else {
        const targetVol = isMuted ? 0 : volume;
        sendYouTubeCommand('setVolume', [targetVol]);
        sendYouTubeCommand('playVideo');
      }
    } else {
      if (audioUrl && audioElementRef.current) {
        audioElementRef.current.pause();
      } else {
        sendYouTubeCommand('pauseVideo');
      }
    }
  }, [isPlaying, audioUrl, isMuted, volume, sendYouTubeCommand]);

  const handleTogglePlay = useCallback(() => {
    if (onTogglePlay) {
      onTogglePlay();
    } else {
      setInternalPlaying((prev) => !prev);
    }
    showHud(isPlaying ? 'Audio Paused' : 'Audio Playing', isPlaying ? 'pause' : 'play');
  }, [onTogglePlay, isPlaying, showHud]);

  const handleToggleMute = useCallback((e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsMuted((prev) => {
      const nextMuted = !prev;
      showHud(nextMuted ? 'Muted' : `Volume: ${volume}%`, nextMuted ? 'mute' : 'vol');
      return nextMuted;
    });
  }, [volume, showHud]);

  const handleVolumeChange = useCallback((newVol: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(newVol)));
    setVolume(clamped);
    if (isMuted && clamped > 0) {
      setIsMuted(false);
    }
    showHud(`Volume: ${clamped}%`, clamped === 0 ? 'mute' : 'vol');
  }, [isMuted, showHud]);

  // Register with Browser & System MediaSession API (Controls laptop/phone physical media keys, headphone buttons)
  useEffect(() => {
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: 'Expedition Audio Soundtrack',
          artist: '28-State Solo Indian Odyssey',
          album: 'Travel Chronicles',
        });

        navigator.mediaSession.setActionHandler('play', () => {
          if (onTogglePlay) onTogglePlay();
          else setInternalPlaying(true);
          showHud('Audio Playing', 'play');
        });

        navigator.mediaSession.setActionHandler('pause', () => {
          if (onTogglePlay) onTogglePlay();
          else setInternalPlaying(false);
          showHud('Audio Paused', 'pause');
        });

        navigator.mediaSession.setActionHandler('stop', () => {
          if (onTogglePlay) onTogglePlay();
          else setInternalPlaying(false);
          showHud('Audio Stopped', 'pause');
        });
      } catch {
        // Ignore unsupported handlers
      }
    }
  }, [onTogglePlay, showHud]);

  // Global Device / Keyboard shortcuts for direct audio control (Mute, Volume Up/Down, Play/Pause)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts when user is typing in form inputs, textareas, or search boxes
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      // 'M' or 'm' key -> Toggle Mute
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      // '[' or '-' or Alt+ArrowDown or Shift+ArrowDown -> Volume Down 5%
      if (
        e.key === '[' ||
        e.key === '-' ||
        ((e.altKey || e.shiftKey) && e.key === 'ArrowDown')
      ) {
        e.preventDefault();
        handleVolumeChange(volume - 5);
        return;
      }

      // ']' or '+' or '=' or Alt+ArrowUp or Shift+ArrowUp -> Volume Up 5%
      if (
        e.key === ']' ||
        e.key === '+' ||
        e.key === '=' ||
        ((e.altKey || e.shiftKey) && e.key === 'ArrowUp')
      ) {
        e.preventDefault();
        handleVolumeChange(volume + 5);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleToggleMute, handleVolumeChange, volume]);

  // Mouse wheel volume scrolling over container
  const handleWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    const delta = e.deltaY < 0 ? 5 : -5;
    handleVolumeChange(volume + delta);
  };

  // Click outside to close popup
  useEffect(() => {
    if (!showPlayerPopup) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowPlayerPopup(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showPlayerPopup]);

  return (
    <div 
      ref={containerRef} 
      onWheel={handleWheel}
      className={`relative inline-flex items-center ${className}`}
    >
      {/* 1. HTML5 Audio Stream Element (If audioUrl is provided) */}
      {audioUrl ? (
        <audio
          ref={audioElementRef}
          src={audioUrl}
          loop
          preload="auto"
          className="hidden"
        />
      ) : (
        /* 2. Embedded YouTube Background Stream */
        <div className="absolute opacity-0 pointer-events-none -z-50 w-1 h-1 overflow-hidden">
          <iframe
            ref={iframeRef}
            id="expedition-youtube-audio-iframe"
            title="Expedition Travel Soundtrack"
            width="200"
            height="200"
            onLoad={handleIframeLoad}
            src={`https://www.youtube-nocookie.com/embed/${videoId}?enablejsapi=1&version=3&playerapiid=ytplayer&loop=1&playlist=${videoId}&autoplay=0&playsinline=1${pageOrigin ? `&origin=${encodeURIComponent(pageOrigin)}` : ''}`}
            allow="autoplay; encrypted-media"
          />
        </div>
      )}

      {/* Main High-Contrast Controller Pill */}
      <div className="flex items-center gap-1 bg-stone-900 dark:bg-stone-900 p-1 rounded-2xl border border-stone-700 shadow-md">
        {/* Play/Pause Button */}
        <button
          type="button"
          onClick={handleTogglePlay}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none ${
            isPlaying
              ? 'bg-[#C2410C] text-white shadow-xs hover:bg-[#9A3412]'
              : 'bg-stone-800 text-stone-200 hover:bg-stone-700 hover:text-amber-300'
          }`}
          title={isPlaying ? 'Pause Soundtrack (Space / Headphone button)' : 'Play Soundtrack (Space / Headphone button)'}
        >
          {isPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5 fill-current text-white" />
              <span className="text-white tracking-wide font-bold">Sound</span>
              {/* Equalizer Waves */}
              <div className="flex items-end gap-0.5 h-3 ml-0.5">
                <span className="w-0.5 bg-amber-200 rounded-full animate-[bounce_0.8s_infinite]" />
                <span className="w-0.5 bg-amber-200 rounded-full animate-[bounce_1.2s_infinite_0.2s]" />
                <span className="w-0.5 bg-amber-200 rounded-full animate-[bounce_0.6s_infinite_0.4s]" />
                <span className="w-0.5 bg-amber-200 rounded-full animate-[bounce_1s_infinite_0.1s]" />
              </div>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current text-amber-400" />
              <span className="text-stone-200 tracking-wide font-bold">Sound</span>
            </>
          )}
        </button>

        {/* Quick Mute / Unmute Button (Press 'M' anywhere on device) */}
        <button
          type="button"
          onClick={handleToggleMute}
          className="p-1.5 rounded-xl text-stone-300 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
          title={isMuted ? "Unmute Audio (Press 'M')" : `Volume: ${volume}% (Click or press 'M' to mute)`}
        >
          {isMuted || volume === 0 ? (
            <VolumeX className="w-4 h-4 text-red-400" />
          ) : volume < 35 ? (
            <Volume1 className="w-4 h-4 text-amber-300" />
          ) : (
            <Volume2 className="w-4 h-4 text-amber-400" />
          )}
        </button>

        {/* Inline Quick Slider (Always accessible directly on hover/screen without opening modal) */}
        <div 
          className="hidden md:flex items-center gap-1.5 px-1 py-0.5"
          title="Direct device volume control (Scroll mouse or use [ / ] keys)"
        >
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={isMuted ? 0 : volume}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            className="w-14 sm:w-20 h-1.5 bg-stone-700 rounded-lg appearance-none cursor-pointer accent-[#C2410C]"
          />
          <span className="text-[10px] font-mono font-bold text-stone-400 min-w-[24px]">
            {isMuted ? '0%' : `${volume}%`}
          </span>
        </div>

        {/* Settings & Volume Popover Toggle */}
        <button
          type="button"
          onClick={() => setShowPlayerPopup((prev) => !prev)}
          className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
            showPlayerPopup 
              ? 'bg-stone-800 text-amber-300' 
              : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
          }`}
          title="Sound Control Panel"
        >
          <Sliders className="w-4 h-4" />
        </button>
      </div>

      {/* DEVICE ON-SCREEN HUD FEEDBACK TOAST (Shows instantaneous feedback on keyboard/mouse/device adjustments) */}
      <AnimatePresence>
        {volumeHud && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.9 }}
            className="absolute top-full left-1/2 -translate-x-1/2 mt-2 z-[999999] pointer-events-none px-3 py-1.5 rounded-xl bg-black/90 text-white border border-amber-500/40 shadow-xl backdrop-blur-md flex items-center gap-2 text-xs font-bold whitespace-nowrap"
          >
            {volumeHud.icon === 'mute' && <VolumeX className="w-3.5 h-3.5 text-red-400" />}
            {volumeHud.icon === 'vol' && <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
            {volumeHud.icon === 'play' && <Play className="w-3.5 h-3.5 text-emerald-400 fill-current" />}
            {volumeHud.icon === 'pause' && <Pause className="w-3.5 h-3.5 text-amber-400 fill-current" />}
            <span>{volumeHud.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* POPUP SOUND CONTROLS (PANEL WITH PRESETS & DEVICE SHORTCUT HINTS) */}
      <AnimatePresence>
        {showPlayerPopup && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            className="fixed left-3 right-3 sm:absolute sm:left-0 sm:right-auto top-auto sm:top-full mt-2 z-[99999] w-auto sm:w-72 max-w-[calc(100vw-24px)] p-4 rounded-2xl bg-stone-900/98 backdrop-blur-xl border border-stone-700 shadow-2xl text-stone-100 space-y-3"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 uppercase tracking-wider">
                <Headphones className="w-3.5 h-3.5 text-[#C2410C]" />
                <span>Sound Control</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPlayerPopup(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Responsive Volume Controller */}
            <div className="space-y-2.5 bg-stone-950/60 p-3 rounded-xl border border-stone-800">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-300">
                <span className="text-stone-300 font-medium">Volume</span>
                <span className="font-mono text-amber-300 font-bold">
                  {isMuted ? 'Muted (0%)' : `${volume}%`}
                </span>
              </div>

              {/* Slider */}
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                className="w-full h-2 bg-stone-700 rounded-lg appearance-none cursor-pointer accent-[#C2410C]"
              />

              {/* 4 Instant Volume Presets */}
              <div className="grid grid-cols-4 gap-1 pt-1">
                {[
                  { label: 'Soft 25%', val: 25 },
                  { label: 'Med 50%', val: 50 },
                  { label: 'High 75%', val: 75 },
                  { label: 'Max 100%', val: 100 },
                ].map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() => handleVolumeChange(preset.val)}
                    className={`py-1 rounded-lg text-[10px] font-bold text-center transition-all cursor-pointer ${
                      volume === preset.val && !isMuted
                        ? 'bg-[#C2410C] text-white shadow-xs'
                        : 'bg-stone-800 text-stone-400 hover:text-stone-200 hover:bg-stone-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Actions (Play/Pause and Mute) */}
            <div className="pt-1 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1.5 cursor-pointer py-1"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>{isPlaying ? 'Pause Audio' : 'Play Audio'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                className="text-[11px] text-stone-300 hover:text-white flex items-center gap-1 cursor-pointer py-1 px-2.5 rounded-lg bg-stone-800 hover:bg-stone-750"
              >
                {isMuted ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5 text-red-400" />}
                <span>{isMuted ? 'Unmute' : 'Mute'}</span>
              </button>
            </div>

            {/* Device & Hardware Shortcut Tips */}
            <div className="pt-2 border-t border-stone-800 text-[10px] text-stone-400 space-y-1">
              <div className="flex items-center justify-between">
                <span>Device/Keys:</span>
                <span className="font-mono text-stone-300">M (Mute) • [ / ] (Vol ±)</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Earphone / BT:</span>
                <span className="font-mono text-stone-300">Play/Pause button supported</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

