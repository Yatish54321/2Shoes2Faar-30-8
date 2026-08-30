import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  ChevronLeft, 
  ChevronRight, 
  ZoomIn, 
  ZoomOut, 
  MapPin, 
  ChevronUp, 
  ChevronDown, 
  ArrowLeft, 
  ArrowRight,
  Quote
} from 'lucide-react';
import { JourneyState, StateCityExperience } from '../types';
import { DEFAULT_STATE_FALLBACK_IMAGE } from '../data/journeyStates';

interface PhotoLightboxModalProps {
  isOpen: boolean;
  photos: string[];
  initialIndex?: number;
  state: JourneyState;
  cityExperience?: StateCityExperience | null;
  onClose: () => void;
  onPrevState?: () => void;
  onNextState?: () => void;
  prevStateName?: string;
  nextStateName?: string;
}

export const PhotoLightboxModal: React.FC<PhotoLightboxModalProps> = ({
  isOpen,
  photos,
  initialIndex = 0,
  state,
  cityExperience,
  onClose,
  onPrevState,
  onNextState,
  prevStateName,
  nextStateName,
}) => {
  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [showQuoteText, setShowQuoteText] = useState<boolean>(true);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const panStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Sync index when initialIndex changes or modal opens or state changes
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(Math.max(0, Math.min(initialIndex, (photos.length || 1) - 1)));
      setZoomLevel(1);
      setPanOffset({ x: 0, y: 0 });
    }
  }, [isOpen, initialIndex, state.id, photos.length]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const validPhotos = photos.length > 0 ? photos : [state.coverImage || DEFAULT_STATE_FALLBACK_IMAGE];

  // Derive the active city name dynamically based on selected photo tile index
  const activeCityName = useMemo(() => {
    if (state.cityExperiences && state.cityExperiences[currentIndex]?.cityName) {
      return state.cityExperiences[currentIndex].cityName;
    }
    if (state.citiesExplored && state.citiesExplored[currentIndex]) {
      return state.citiesExplored[currentIndex];
    }
    if (cityExperience?.cityName && currentIndex === 0) {
      return cityExperience.cityName;
    }
    return state.city || state.capital || state.name;
  }, [state, currentIndex, cityExperience]);

  // Derive memoir / quote text for current tile
  const memoirText = useMemo(() => {
    if (state.cityExperiences && state.cityExperiences[currentIndex]?.experienceStory) {
      return state.cityExperiences[currentIndex].experienceStory;
    }
    return cityExperience?.experienceStory || state.storySnippet || state.quote || 'Field photograph documented during the 28-week solo Indian expedition.';
  }, [state, currentIndex, cityExperience]);

  const handlePrevPhoto = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : validPhotos.length - 1));
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  }, [validPhotos.length]);

  const handleNextPhoto = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev < validPhotos.length - 1 ? prev + 1 : 0));
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  }, [validPhotos.length]);

  const handleZoomIn = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setZoomLevel((z) => Math.min(Number((z + 0.5).toFixed(2)), 3.0));
  };

  const handleZoomOut = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setZoomLevel((z) => {
      const next = Math.max(Number((z - 0.5).toFixed(2)), 1.0);
      if (next === 1) setPanOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const handleToggleZoom = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setZoomLevel((z) => {
      if (z === 1) return 1.8;
      if (z <= 1.8) return 2.6;
      setPanOffset({ x: 0, y: 0 });
      return 1.0;
    });
  };

  const handleResetZoom = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  };

  // Mouse pan handlers when zoomed in
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoomLevel <= 1) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    panStartRef.current = { ...panOffset };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || zoomLevel <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const maxBound = 300 * (zoomLevel - 1);
    setPanOffset({
      x: Math.max(-maxBound, Math.min(maxBound, panStartRef.current.x + dx)),
      y: Math.max(-maxBound, Math.min(maxBound, panStartRef.current.y + dy)),
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        if (e.shiftKey && onPrevState) {
          onPrevState();
        } else {
          handlePrevPhoto();
        }
      } else if (e.key === 'ArrowRight') {
        if (e.shiftKey && onNextState) {
          onNextState();
        } else {
          handleNextPhoto();
        }
      } else if (e.key === '+' || e.key === '=') {
        handleZoomIn();
      } else if (e.key === '-' || e.key === '_') {
        handleZoomOut();
      } else if (e.key === '0' || e.key.toLowerCase() === 'r') {
        handleResetZoom();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handlePrevPhoto, handleNextPhoto, onPrevState, onNextState, onClose]);

  if (!isOpen) return null;

  const currentPhotoUrl = validPhotos[currentIndex] || DEFAULT_STATE_FALLBACK_IMAGE;

  const modalContent = (
    <div 
      id="photo-lightbox-modal-portal"
      className="fixed inset-0 z-[99999999] w-screen h-[100dvh] bg-black/96 text-stone-100 flex flex-col justify-between select-none overflow-hidden"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* ========================================================================= */}
      {/* 1. TOP HEADER: MINIMAL ICON-ONLY BACK & SINGLE ICON-ONLY EXIT */}
      {/* ========================================================================= */}
      <header className="relative z-50 flex items-center justify-between px-3 sm:px-6 py-3 shrink-0">
        {/* Left: Icon-Only Back Button & State Identity */}
        <div className="flex items-center gap-2 pointer-events-auto" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-full bg-stone-900/90 hover:bg-stone-800 backdrop-blur-md text-stone-200 hover:text-white transition-all border border-stone-700/80 shadow-xl cursor-pointer hover:scale-105 active:scale-95"
            title="Exit (Esc)"
          >
            <ArrowLeft className="w-4 h-4 text-amber-400" />
          </button>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-900/90 backdrop-blur-md border border-stone-700/80 shadow-xl">
            <span className="font-editorial text-xs sm:text-sm font-bold text-white tracking-wide">
              {state.name}
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#C2410C] text-white">
              W{state.week}
            </span>
          </div>
        </div>

        {/* Center: Photo Counter */}
        <div className="flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-stone-900/90 backdrop-blur-md border border-stone-700/80 text-xs font-mono font-bold text-stone-200 shadow-xl">
          <span className="text-amber-400">Photo {currentIndex + 1}</span>
          <span className="text-stone-500">/</span>
          <span>{validPhotos.length}</span>
        </div>

        {/* Right: Zoom Level & SINGLE ICON-ONLY EXIT BUTTON */}
        <div className="flex items-center gap-2 pointer-events-auto" onClick={(e) => e.stopPropagation()}>
          {/* Zoom Controls */}
          <div className="hidden sm:flex items-center bg-stone-900/90 backdrop-blur-md rounded-full p-0.5 border border-stone-700/80 shadow-xl">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoomLevel <= 1}
              className="p-1.5 rounded-full text-stone-300 hover:text-white hover:bg-stone-800 disabled:opacity-25 transition-all cursor-pointer"
              title="Zoom Out (-)"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              className="px-2 py-0.5 text-xs font-mono font-bold text-amber-400 hover:bg-stone-800 rounded-full transition-all cursor-pointer"
              title="Reset Zoom (0 / R)"
            >
              {Math.round(zoomLevel * 100)}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoomLevel >= 3}
              className="p-1.5 rounded-full text-stone-300 hover:text-white hover:bg-stone-800 disabled:opacity-25 transition-all cursor-pointer"
              title="Zoom In (+)"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* SINGLE ICON-ONLY EXIT BUTTON */}
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-full bg-stone-900/90 hover:bg-red-600 active:scale-95 text-stone-200 hover:text-white transition-all border border-stone-700/80 shadow-xl cursor-pointer hover:scale-105"
            title="Exit (Esc)"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* 2. CENTER IMAGE VIEWPORT WITH ACTIVE CITY BADGE ON THE PREVIEW */}
      {/* ========================================================================= */}
      <main 
        className="relative flex-1 w-full h-full flex items-center justify-center p-2 sm:p-4 overflow-hidden select-none"
        onClick={(e) => {
          if (e.target === e.currentTarget && zoomLevel === 1) onClose();
        }}
      >
        {/* Previous Photo Arrow */}
        {validPhotos.length > 1 && (
          <button
            type="button"
            onClick={handlePrevPhoto}
            className="absolute left-3 sm:left-6 z-40 p-3 sm:p-3.5 rounded-full bg-stone-900/85 hover:bg-[#C2410C] text-stone-100 hover:text-white backdrop-blur-xl transition-all shadow-2xl hover:scale-110 border border-stone-700/80 cursor-pointer"
            title="Previous Photo (←)"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
          </button>
        )}

        {/* Stable Centered High-Res Photo Container with City Overlay */}
        <div 
          className="relative w-full h-full flex items-center justify-center overflow-hidden"
          onMouseDown={handleMouseDown}
        >
          {/* Main High-Res Photo */}
          <img
            key={currentPhotoUrl}
            src={currentPhotoUrl}
            alt={`${state.name} - ${activeCityName}`}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = DEFAULT_STATE_FALLBACK_IMAGE;
            }}
            onClick={handleToggleZoom}
            style={{
              transform: `scale(${zoomLevel}) translate(${panOffset.x / zoomLevel}px, ${panOffset.y / zoomLevel}px)`,
              transformOrigin: 'center center',
              transition: isDragging ? 'none' : 'transform 0.22s ease-out',
              cursor: zoomLevel > 1 ? (isDragging ? 'grabbing' : 'grab') : 'zoom-in',
              maxWidth: '96vw',
              maxHeight: showQuoteText ? '66vh' : '76vh',
            }}
            className="object-contain rounded-2xl shadow-2xl select-none ring-1 ring-white/10"
            draggable={false}
          />

          {/* ACTIVE CITY NAME BADGE (PROMINENTLY OVERLAYING ON THE PREVIEW) */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 sm:bottom-4 pointer-events-none z-30">
            <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-stone-950/85 backdrop-blur-md border border-stone-700 text-white shadow-2xl">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-editorial text-xs sm:text-sm font-bold tracking-wide text-white">
                {activeCityName}
              </span>
              <span className="text-[10px] text-stone-400 font-sans pl-1 border-l border-stone-700">
                {state.name}
              </span>
            </div>
          </div>
        </div>

        {/* Next Photo Arrow */}
        {validPhotos.length > 1 && (
          <button
            type="button"
            onClick={handleNextPhoto}
            className="absolute right-3 sm:right-6 z-40 p-3 sm:p-3.5 rounded-full bg-stone-900/85 hover:bg-[#C2410C] text-stone-100 hover:text-white backdrop-blur-xl transition-all shadow-2xl hover:scale-110 border border-stone-700/80 cursor-pointer"
            title="Next Photo (→)"
          >
            <ChevronRight className="w-6 h-6 stroke-[2.5]" />
          </button>
        )}
      </main>

      {/* ========================================================================= */}
      {/* 3. BOTTOM BAR: TEXT TOGGLE + PREV STATE NAME + TILES + NEXT STATE NAME */}
      {/* ========================================================================= */}
      <footer 
        className="relative z-50 bg-stone-900/98 border-t border-stone-800 px-3 sm:px-6 py-2.5 sm:py-3 shrink-0 shadow-2xl flex flex-col items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Collapsible Narrative Text */}
        {showQuoteText && (
          <div className="w-full max-w-4xl overflow-hidden transition-all">
            <div className="flex items-start gap-2.5 sm:gap-3 bg-stone-950/90 p-2.5 sm:p-3 rounded-xl border border-stone-800 text-xs sm:text-sm text-stone-200 font-serif leading-relaxed italic">
              <Quote className="w-4 h-4 text-amber-400 shrink-0 rotate-180 mt-0.5" />
              <p className="flex-1 line-clamp-2 sm:line-clamp-3">{memoirText}</p>
            </div>
          </div>
        )}

        {/* Action Controls & City Photo Thumbnails Strip */}
        <div className="w-full max-w-4xl flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Text Toggle & DIRECT PREVIOUS STATE BUTTON (NAME ONLY) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowQuoteText((prev) => !prev)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-stone-800 hover:bg-stone-750 text-stone-300 hover:text-white text-xs font-bold border border-stone-700 transition-colors cursor-pointer"
              title={showQuoteText ? 'Hide story text' : 'Show story text'}
            >
              {showQuoteText ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Hide Text</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Show Text</span>
                </>
              )}
            </button>

            {/* PREVIOUS STATE BUTTON (Clean: "← StateName") */}
            {onPrevState && prevStateName && (
              <button
                type="button"
                onClick={onPrevState}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-800 hover:bg-[#C2410C] text-stone-200 hover:text-white text-xs font-bold border border-stone-700 hover:border-[#FB923C]/50 transition-all cursor-pointer shadow-md hover:scale-105 active:scale-95"
                title={`Previous State: ${prevStateName}`}
              >
                <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-editorial tracking-wide">{prevStateName}</span>
              </button>
            )}
          </div>

          {/* Center: City Photo Tiles (Thumbnails with City Tooltip) */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-2 overflow-x-auto py-0.5 scrollbar-none flex-1 max-w-sm sm:max-w-md">
            {validPhotos.map((url, idx) => {
              const isSelected = idx === currentIndex;
              const tileCity = state.cityExperiences?.[idx]?.cityName || (state.citiesExplored && state.citiesExplored[idx]) || `Photo ${idx + 1}`;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setZoomLevel(1);
                    setPanOffset({ x: 0, y: 0 });
                  }}
                  className={`relative shrink-0 w-11 h-7 sm:w-16 sm:h-10 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#C2410C] ring-2 ring-[#C2410C]/60 scale-105 shadow-md opacity-100'
                      : 'border-stone-700 opacity-60 hover:opacity-100 hover:border-stone-500'
                  }`}
                  title={`${tileCity} (${state.name})`}
                >
                  <img
                    src={url}
                    alt={tileCity}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = DEFAULT_STATE_FALLBACK_IMAGE;
                    }}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-0.5 right-0.5 bg-black/85 text-[8px] font-mono text-white px-1 rounded font-bold">
                    {idx + 1}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: DIRECT NEXT STATE BUTTON (NAME ONLY) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onNextState && nextStateName && (
              <button
                type="button"
                onClick={onNextState}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-800 hover:bg-[#C2410C] text-stone-200 hover:text-white text-xs font-bold border border-stone-700 hover:border-[#FB923C]/50 transition-all cursor-pointer shadow-md hover:scale-105 active:scale-95"
                title={`Next State: ${nextStateName}`}
              >
                <span className="font-editorial tracking-wide">{nextStateName}</span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );

  return createPortal(modalContent, document.body);
};
