import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  MapPin, 
  Utensils, 
  Compass, 
  Footprints, 
  Heart, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Building2, 
  Sparkles, 
  Search, 
  LayoutGrid, 
  BookOpen, 
  Maximize2, 
  ArrowRight,
  ArrowLeft,
  Shuffle,
  ChevronDown,
  Camera,
  Navigation,
  Quote,
  Play,
  Pause,
  Timer,
  Route,
  Bus,
  Train,
  Bike,
  Calendar,
  Clock,
  Car,
  Volume2,
  VolumeX,
  Radio,
  Layers,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { JourneyState } from '../types';
import { api } from '../services/api';
import { JOURNEY_STATES, DEFAULT_STATE_FALLBACK_IMAGE, getEffectiveCityExperiences } from '../data/journeyStates';
import { PhotoLightboxModal } from './PhotoLightboxModal';
import { ExpeditionSoundtrackPlayer } from './ExpeditionSoundtrackPlayer';

interface JourneyTimelineProps {
  onSelectState?: (state: JourneyState) => void;
}

// Professional Transport Icon Renderer
export const TransportIcon: React.FC<{ mode?: string; className?: string }> = ({ mode, className = "w-3.5 h-3.5" }) => {
  const m = mode?.toLowerCase() || '';
  if (m.includes('train')) return <Train className={className} />;
  if (m.includes('walk') || m.includes('foot') || m.includes('trek')) return <Footprints className={className} />;
  if (m.includes('bike') || m.includes('motorcycle') || m.includes('ride')) return <Bike className={className} />;
  if (m.includes('ferry') || m.includes('boat')) return <Compass className={className} />;
  if (m.includes('cab') || m.includes('auto') || m.includes('taxi') || m.includes('car')) return <Car className={className} />;
  if (m.includes('hitchhike')) return <Navigation className={className} />;
  return <Bus className={className} />;
};

// Helper function to extract all documented cities and stops for any state
export const getStateCitiesList = (st: JourneyState): string[] => {
  const list: string[] = [];

  if (Array.isArray(st.cityExperiences) && st.cityExperiences.length > 0) {
    st.cityExperiences.forEach(c => {
      const name = c?.cityName?.trim();
      if (name && !list.includes(name)) list.push(name);
    });
  }

  if (Array.isArray(st.citiesExplored) && st.citiesExplored.length > 0) {
    st.citiesExplored.forEach(c => {
      const name = c?.trim();
      if (name && !list.includes(name)) list.push(name);
    });
  }

  const legacyExplored = (st as any).exploredCities;
  if (Array.isArray(legacyExplored) && legacyExplored.length > 0) {
    legacyExplored.forEach((c: string) => {
      const name = c?.trim();
      if (name && !list.includes(name)) list.push(name);
    });
  }

  if (st.city && !list.includes(st.city.trim())) {
    list.push(st.city.trim());
  }

  if (list.length === 0 && st.capital && !list.includes(st.capital.trim())) {
    list.push(st.capital.trim());
  }

  return list;
};

export const JourneyTimeline: React.FC<JourneyTimelineProps> = ({ onSelectState }) => {
  const [journeyStates, setJourneyStates] = useState<JourneyState[]>(() => api.getJourneyStatesSync());
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'story' | 'grid'>('story');
  
  const [activeStateId, setActiveStateId] = useState<string>(() => {
    const list = api.getJourneyStatesSync();
    return (list[0] && list[0].id) || 'state-01';
  });

  const [activePhotoUrl, setActivePhotoUrl] = useState<string | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState<boolean>(false);
  const [lightboxInitialIndex, setLightboxInitialIndex] = useState<number>(0);
  const [selectedCityIndex, setSelectedCityIndex] = useState<number>(0);
  const [scopeMode, setScopeMode] = useState<'state' | 'city'>('state');

  // Auto-Slideshow & Soundtrack State Management (Default ON for Odyssey Story Mode)
  const [isSlideshowActive, setIsSlideshowActive] = useState<boolean>(true);
  const [isSoundtrackActive, setIsSoundtrackActive] = useState<boolean>(true);
  const [isSectionInViewport, setIsSectionInViewport] = useState<boolean>(true);
  const sectionContainerRef = useRef<HTMLDivElement | null>(null);
  const activeTrailCardRef = useRef<HTMLButtonElement | null>(null);
  const trailContainerRef = useRef<HTMLDivElement | null>(null);
  const [slideshowSpeed, setSlideshowSpeed] = useState<number>(7); // seconds per state
  const [slideshowProgress, setSlideshowProgress] = useState<number>(0); // 0 to 100 %
  const [isUserHovering, setIsUserHovering] = useState<boolean>(false);
  const progressIntervalRef = useRef<any>(null);

  // Smart Viewport Visibility Tracker: Audio only plays when State Story section is actively in view
  useEffect(() => {
    const el = sectionContainerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsSectionInViewport(entry.isIntersecting);
      },
      {
        threshold: 0.08,
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Effective soundtrack playing condition: Enabled by user AND in Story View Mode AND visible on screen
  const isEffectiveSoundtrackPlaying = isSoundtrackActive && viewMode === 'story' && isSectionInViewport;

  // One-time smart notification toast for first-time visitors
  const [showTourToast, setShowTourToast] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem('2shoes_odyssey_tour_notified');
    } catch {
      return true;
    }
  });

  const dismissTourToast = () => {
    setShowTourToast(false);
    try {
      sessionStorage.setItem('2shoes_odyssey_tour_notified', 'true');
    } catch {
      // ignore
    }
  };

  const handlePauseTourAll = () => {
    setIsSlideshowActive(false);
    setIsSoundtrackActive(false);
    dismissTourToast();
  };

  // Sync latest journey states from server and live event stream
  useEffect(() => {
    let isMounted = true;
    const fetchStates = async () => {
      try {
        const states = await api.getJourneyStates();
        if (isMounted && Array.isArray(states) && states.length > 0) {
          setJourneyStates([...states].sort((a, b) => a.stateNumber - b.stateNumber));
        }
      } catch (err) {
        console.warn('Failed to fetch dynamic journey states:', err);
      }
    };

    fetchStates();

    const handleJourneyUpdate = (e: any) => {
      const updated = e.detail;
      if (Array.isArray(updated) && updated.length > 0) {
        setJourneyStates([...updated].sort((a, b) => a.stateNumber - b.stateNumber));
      } else {
        fetchStates();
      }
    };

    window.addEventListener('2shoes_journey_updated', handleJourneyUpdate);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('2shoes_journey_bus');
      channel.onmessage = (msg) => {
        if (msg.data?.type === 'JOURNEY_UPDATED' && Array.isArray(msg.data?.states)) {
          setJourneyStates([...msg.data.states].sort((a, b) => a.stateNumber - b.stateNumber));
        }
      };
    }

    const onFocus = () => fetchStates();
    window.addEventListener('focus', onFocus);

    return () => {
      isMounted = false;
      window.removeEventListener('2shoes_journey_updated', handleJourneyUpdate);
      window.removeEventListener('focus', onFocus);
      if (channel) {
        channel.close();
      }
    };
  }, []);

  const allStates = useMemo(() => {
    const base = journeyStates.length >= 28 ? journeyStates : JOURNEY_STATES;
    return [...base].sort((a, b) => a.stateNumber - b.stateNumber);
  }, [journeyStates]);

  const regions = useMemo(() => ['All', 'North', 'South', 'West', 'East', 'Central', 'North East'], []);

  // Filtered by region & search query
  const filteredStates = useMemo(() => {
    return allStates.filter((st) => {
      const matchesRegion = selectedRegion === 'All' || st.region === selectedRegion;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        st.name.toLowerCase().includes(q) ||
        (st.city && st.city.toLowerCase().includes(q)) ||
        (st.capital && st.capital.toLowerCase().includes(q)) ||
        (st.localFood && st.localFood.toLowerCase().includes(q)) ||
        (st.storySnippet && st.storySnippet.toLowerCase().includes(q)) ||
        (Array.isArray(st.citiesExplored) && st.citiesExplored.some(c => c.toLowerCase().includes(q)));
      return matchesRegion && matchesSearch;
    });
  }, [allStates, selectedRegion, searchQuery]);

  // Scoped states list for story mode, slideshow, and scrubber
  const scopedStates = useMemo(() => {
    return filteredStates.length > 0 ? filteredStates : allStates;
  }, [filteredStates, allStates]);

  // Keep active state aligned with selected region / filter
  useEffect(() => {
    if (scopedStates.length > 0 && !scopedStates.some((s) => s.id === activeStateId)) {
      setActiveStateId(scopedStates[0].id);
      setSlideshowProgress(0);
    }
  }, [scopedStates, activeStateId]);

  const activeIndex = scopedStates.findIndex((s) => s.id === activeStateId);
  const activeState = (activeIndex >= 0 ? scopedStates[activeIndex] : scopedStates[0]) || allStates[0];

  // Reset photo and city index on state switch
  useEffect(() => {
    setSelectedCityIndex(0);
    setActivePhotoUrl(activeState.coverImage || DEFAULT_STATE_FALLBACK_IMAGE);
    // Smoothly keep the active card centered in the horizontal strip WITHOUT affecting window scroll
    if (trailContainerRef.current && activeTrailCardRef.current) {
      const container = trailContainerRef.current;
      const card = activeTrailCardRef.current;
      const targetLeft = card.offsetLeft - (container.clientWidth / 2) + (card.clientWidth / 2);
      container.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: 'smooth',
      });
    }
  }, [activeState.id]);

  // Gallery photos list
  const galleryList = useMemo(() => {
    const list = Array.isArray(activeState.galleryImages) ? [...activeState.galleryImages] : [];
    const cover = activeState.coverImage || DEFAULT_STATE_FALLBACK_IMAGE;
    if (!list.includes(cover)) {
      list.unshift(cover);
    }
    return list;
  }, [activeState]);

  const effectiveCityExperiences = useMemo(() => {
    return getEffectiveCityExperiences(activeState);
  }, [activeState]);

  const currentCityExp = useMemo(() => {
    if (effectiveCityExperiences.length === 0) return null;
    return effectiveCityExperiences[selectedCityIndex] || effectiveCityExperiences[0];
  }, [effectiveCityExperiences, selectedCityIndex]);

  const handleSelectCity = useCallback((idx: number) => {
    setSelectedCityIndex(idx);
    const city = effectiveCityExperiences[idx];
    if (city?.photoUrl) {
      setActivePhotoUrl(city.photoUrl);
    }
  }, [effectiveCityExperiences]);

  const mainCity = activeState.city || activeState.capital || '';

  // Previous & Next States navigation in current scoped region
  const prevIndex = activeIndex > 0 ? activeIndex - 1 : scopedStates.length - 1;
  const nextIndex = activeIndex < scopedStates.length - 1 ? activeIndex + 1 : 0;
  const prevState = scopedStates[prevIndex] || scopedStates[0];
  const nextState = scopedStates[nextIndex] || scopedStates[0];

  const handleSelectState = useCallback((state: JourneyState) => {
    setActiveStateId(state.id);
    setSlideshowProgress(0);
    if (onSelectState) onSelectState(state);
  }, [onSelectState]);

  const handleNextSequential = useCallback(() => {
    handleSelectState(nextState);
  }, [handleSelectState, nextState]);

  const handlePrevSequential = useCallback(() => {
    handleSelectState(prevState);
  }, [handleSelectState, prevState]);

  // Sequential Auto-Slideshow Timer Loop
  useEffect(() => {
    if (!isSlideshowActive || isLightboxOpen) {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      return;
    }

    const intervalMs = 500;
    const totalSteps = (slideshowSpeed * 1000) / intervalMs;
    const stepIncrement = 100 / totalSteps;

    progressIntervalRef.current = setInterval(() => {
      if (isUserHovering) {
        return;
      }

      setSlideshowProgress((prev) => {
        if (prev >= 100) {
          handleNextSequential();
          return 0;
        }
        return Math.min(100, prev + stepIncrement);
      });
    }, intervalMs);

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
    };
  }, [isSlideshowActive, isLightboxOpen, slideshowSpeed, isUserHovering, handleNextSequential]);

  // Toggle Slideshow
  const handleToggleSlideshow = () => {
    setViewMode('story');
    setIsSlideshowActive((prev) => !prev);
    setSlideshowProgress(0);
  };

  // Random state switcher within scoped region
  const handleRandomState = useCallback(() => {
    const available = scopedStates.filter(s => s.id !== activeState.id);
    const randomPick = available.length > 0
      ? available[Math.floor(Math.random() * available.length)]
      : scopedStates[0];
    handleSelectState(randomPick);
  }, [scopedStates, activeState.id, handleSelectState]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['input', 'textarea', 'select'].includes((document.activeElement?.tagName || '').toLowerCase())) {
        return;
      }
      if (isLightboxOpen) {
        return; // Handled inside lightbox
      }
      if (e.key === 'ArrowRight') {
        handleNextSequential();
      } else if (e.key === 'ArrowLeft') {
        handlePrevSequential();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNextSequential, handlePrevSequential, isLightboxOpen]);

  const openLightboxWithPhoto = (url: string) => {
    const idx = galleryList.indexOf(url);
    setLightboxInitialIndex(idx >= 0 ? idx : 0);
    setIsLightboxOpen(true);
  };

  return (
    <div 
      ref={sectionContainerRef}
      id="journey-timeline-section" 
      className="space-y-8 w-full max-w-full overflow-x-visible"
    >
      {/* 0. EDITORIAL CHRONICLE HEADER & BANNER */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-stone-200/90 dark:border-stone-800 pb-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#C2410C] dark:text-amber-400 bg-[#C2410C]/10 dark:bg-amber-400/10 px-3 py-1 rounded-full border border-[#C2410C]/20 dark:border-amber-400/20 inline-flex items-center gap-1.5 shadow-2xs">
                <Compass className="w-3.5 h-3.5" />
                28 States • 28 Weeks Odyssey
              </span>
              <span className="text-[11px] font-semibold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 px-2.5 py-0.5 rounded-full border border-stone-200 dark:border-stone-700">
                Active: State {activeState.stateNumber < 10 ? `0${activeState.stateNumber}` : activeState.stateNumber} of 28 ({activeState.name})
              </span>
              {viewMode === 'story' && effectiveCityExperiences.length > 0 && (
                <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-800/60">
                  {effectiveCityExperiences.length} City Stops
                </span>
              )}
            </div>

            <h2 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#1C1917] dark:text-stone-50">
              India Journey Chronicles
            </h2>
            <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 max-w-3xl leading-relaxed font-sans">
              Step into Veer's uncensored weekly field logs, cultural memoirs, roadside chai conversations, and intra-state city trails across all 28 states.
            </p>
          </div>

          {/* Scope Mode Switcher (State Summary vs City Deep-Dive) & Audio Soundtrack Player */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Real Low-Volume Expedition Soundtrack Player (Auto-pauses when scrolling away or in grid mode) */}
            <ExpeditionSoundtrackPlayer 
              videoId="s4g-5cxORbk" 
              isPlaying={isEffectiveSoundtrackPlaying}
              onTogglePlay={() => {
                if (!isSoundtrackActive && viewMode === 'grid') {
                  setViewMode('story');
                }
                setIsSoundtrackActive(prev => !prev);
              }}
            />

            {/* State vs City Switcher */}
            {viewMode === 'story' && (
              <div className="flex items-center bg-stone-100 dark:bg-stone-850 p-1.5 rounded-2xl border border-stone-200 dark:border-stone-750 shadow-2xs shrink-0">
                <button
                  type="button"
                  onClick={() => setScopeMode('state')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    scopeMode === 'state'
                      ? 'bg-white dark:bg-stone-700 text-[#C2410C] dark:text-amber-300 shadow-xs ring-1 ring-black/5'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                  title="View State-level summary & cultural overview"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Overview</span>
                </button>

                <button
                  type="button"
                  onClick={() => setScopeMode('city')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    scopeMode === 'city'
                      ? 'bg-[#C2410C] text-white shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                  title="Deep dive into selected city memoirs"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {currentCityExp?.cityName ? `${currentCityExp.cityName}` : 'City Story'}
                  </span>
                  {effectiveCityExperiences.length > 1 && (
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      scopeMode === 'city' ? 'bg-white/20 text-white' : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300'
                    }`}>
                      {selectedCityIndex + 1}/{effectiveCityExperiences.length}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 0.1 ONE-TIME SMART NOTIFICATION TOAST (ODYSSEY TOUR & SOUNDTRACK ACTIVE) */}
        <AnimatePresence>
          {showTourToast && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 text-white border border-amber-500/30 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 shrink-0 mt-0.5 sm:mt-0">
                  <Radio className="w-4 h-4 animate-pulse text-[#C2410C]" />
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                      ✨ Odyssey Mode Active
                    </span>
                    <span className="text-[10px] px-2 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                      Slideshow & Low-Volume Soundtrack ON
                    </span>
                  </div>
                  <p className="text-xs text-stone-300 font-sans leading-relaxed">
                    Automated 28-state chronicles & soothing acoustic road-trip track are playing. You can pause or adjust volume anytime using the buttons above.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={handlePauseTourAll}
                  className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-bold text-stone-300 hover:text-white transition-colors cursor-pointer border border-stone-700"
                >
                  Pause All
                </button>
                <button
                  type="button"
                  onClick={dismissTourToast}
                  className="px-3.5 py-1.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-xs font-bold text-white shadow-xs transition-colors cursor-pointer"
                >
                  Got It
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 1. UPGRADED MULTI-TIER RESPONSIVE CONTROLS TOOLBAR */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-4 sm:p-5 shadow-xs space-y-4">
        {/* TIER 1: State Stepper, Mode Switcher, Slideshow & Search */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 sm:gap-4">
          {/* Left: State Navigator Stepper */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 rounded-2xl p-1 border border-stone-200 dark:border-stone-700 shadow-2xs">
              <button
                type="button"
                onClick={handlePrevSequential}
                className="p-2 rounded-xl text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-stone-700 hover:text-[#C2410C] transition-colors cursor-pointer"
                title={`Previous: ${prevState.name} (←)`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Styled Quick State Selector Dropdown */}
              <select
                value={activeState.id}
                onChange={(e) => {
                  const target = scopedStates.find(s => s.id === e.target.value) || allStates.find(s => s.id === e.target.value);
                  if (target) handleSelectState(target);
                }}
                className="bg-transparent text-xs sm:text-sm font-bold text-[#1C1917] dark:text-stone-100 py-1.5 px-2.5 focus:outline-none cursor-pointer"
              >
                {scopedStates.map(s => (
                  <option key={s.id} value={s.id} className="dark:bg-stone-900 dark:text-white">
                    {s.stateNumber < 10 ? `0${s.stateNumber}` : s.stateNumber}. {s.name} (Week {s.week})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleNextSequential}
                className="p-2 rounded-xl text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-stone-700 hover:text-[#C2410C] transition-colors cursor-pointer"
                title={`Next: ${nextState.name} (→)`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Random Jump Button */}
            <button
              type="button"
              onClick={handleRandomState}
              className="px-3.5 py-2 rounded-2xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-stone-200 dark:border-stone-700 shadow-2xs"
              title="Jump to a random state"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#C2410C]" />
              <span className="hidden sm:inline">Random State</span>
            </button>
          </div>

          {/* Right: Slideshow, View Switcher & Search Bar */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-between lg:justify-end">
            {/* Slideshow Mode Controller */}
            <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-stone-800 p-1 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-2xs">
              <button
                type="button"
                onClick={handleToggleSlideshow}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isSlideshowActive
                    ? 'bg-[#C2410C] text-white shadow-xs animate-pulse'
                    : 'bg-white dark:bg-stone-700 text-stone-700 dark:text-stone-200 hover:text-[#C2410C]'
                }`}
                title={isSlideshowActive ? 'Pause Auto Slideshow' : 'Start Auto Slideshow tour'}
              >
                {isSlideshowActive ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Tour ON</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-ping ml-0.5" />
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current text-[#C2410C]" />
                    <span>Slideshow</span>
                  </>
                )}
              </button>

              {isSlideshowActive && (
                <div className="flex items-center gap-1 pl-1 pr-1.5 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                  <Timer className="w-3 h-3 text-stone-400" />
                  <select
                    value={slideshowSpeed}
                    onChange={(e) => setSlideshowSpeed(Number(e.target.value))}
                    className="bg-transparent text-stone-800 dark:text-stone-200 font-bold focus:outline-none cursor-pointer text-xs"
                  >
                    <option value={4} className="dark:bg-stone-900">4s</option>
                    <option value={7} className="dark:bg-stone-900">7s</option>
                    <option value={12} className="dark:bg-stone-900">12s</option>
                  </select>
                </div>
              )}
            </div>

            {/* View Mode Switcher */}
            <div className="flex items-center bg-stone-100 dark:bg-stone-800 p-1 rounded-2xl border border-stone-200 dark:border-stone-700 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setViewMode('story');
                  setIsSlideshowActive(true);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'story'
                    ? 'bg-white dark:bg-stone-700 text-[#1C1917] dark:text-white shadow-2xs font-extrabold'
                    : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-[#C2410C]" />
                <span>Story Mode</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('grid');
                  setIsSlideshowActive(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-stone-700 text-[#1C1917] dark:text-white shadow-2xs font-extrabold'
                    : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>All 28 States</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-48">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Search state, food, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-7 py-2 bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-2xl text-xs text-[#1C1917] dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* TIER 2: Fluid Region Filter Pills (Never clipped, fully scrollable on touch) */}
        <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2 overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 py-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mr-1 hidden sm:inline">
              Regions:
            </span>
            {regions.map((reg) => {
              const isSelected = selectedRegion === reg;
              const count = reg === 'All' ? allStates.length : allStates.filter(s => s.region === reg).length;
              return (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setSelectedRegion(reg)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#1C1917] dark:bg-stone-100 text-white dark:text-stone-900 shadow-xs'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                  }`}
                >
                  <span>{reg}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isSelected ? 'bg-white/20 dark:bg-stone-900/20' : 'bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="text-xs text-stone-400 font-mono hidden md:block shrink-0">
            Showing {filteredStates.length} of {allStates.length} States
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* IMMERSIVE, MODERN STATE STORY INTERFACE (Full-Width Photography + Clean Layout) */}
      {/* ========================================================================= */}
      {viewMode === 'story' && (
        <div className="space-y-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeState.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="space-y-10"
          >
            {/* 1. DEDICATED FULL-WIDTH CINEMATIC HERO IMAGE */}
            <div className="space-y-3">
              <div 
                className="relative w-full aspect-[16/9] sm:aspect-[21/9] lg:aspect-[2.35/1] max-h-[580px] rounded-3xl overflow-hidden bg-stone-950 shadow-md group border border-stone-200/80 dark:border-stone-800 cursor-pointer"
                onMouseEnter={() => setIsUserHovering(true)}
                onMouseLeave={() => setIsUserHovering(false)}
                onClick={() => openLightboxWithPhoto(activePhotoUrl || activeState.coverImage || DEFAULT_STATE_FALLBACK_IMAGE)}
              >
                {/* Real-time Slideshow Progress Bar (Top Edge) */}
                {isSlideshowActive && (
                  <div className="absolute top-0 left-0 right-0 z-20 h-1.5 bg-black/40 backdrop-blur-xs">
                    <div 
                      className="h-full bg-gradient-to-r from-amber-500 via-[#C2410C] to-orange-400 transition-all duration-500 ease-linear"
                      style={{ width: `${slideshowProgress}%` }}
                    />
                  </div>
                )}

                <img
                  key={activePhotoUrl || activeState.coverImage}
                  src={activePhotoUrl || activeState.coverImage || DEFAULT_STATE_FALLBACK_IMAGE}
                  alt={activeState.name}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = DEFAULT_STATE_FALLBACK_IMAGE;
                  }}
                  className={`w-full h-full object-cover transition-transform duration-1000 ${
                    isSlideshowActive ? 'scale-105 transition-all duration-[7000ms] ease-out' : 'group-hover:scale-103'
                  }`}
                />

                {/* Ambient Soft Vignette for Cinematic Depth */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/40 pointer-events-none" />

                {/* Floating Meta Badges Over Image */}
                <div className="absolute top-4 left-4 sm:top-6 sm:left-6 flex items-center gap-2 z-10">
                  <span className="px-3.5 py-1.5 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md text-white text-xs font-bold uppercase tracking-wider border border-white/20 shadow-md">
                    State {activeState.stateNumber < 10 ? `0${activeState.stateNumber}` : activeState.stateNumber} • Week {activeState.week}
                  </span>
                  <span className="px-3.5 py-1.5 rounded-full bg-[#C2410C]/90 backdrop-blur-md text-white text-xs font-bold shadow-md">
                    {activeState.region} India
                  </span>
                </div>

                {/* Top-Right Action Controls (Large Zoom Lightbox Button + Slideshow Status) */}
                <div 
                  className="absolute top-4 right-4 sm:top-6 sm:right-6 flex items-center gap-2 z-10"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isSlideshowActive && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-black/70 backdrop-blur-md text-white border border-white/20 shadow-md text-xs">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="font-bold hidden sm:inline">
                        {isUserHovering ? 'Paused' : `Next in ${Math.max(1, Math.ceil(slideshowSpeed * (1 - slideshowProgress / 100)))}s`}
                      </span>
                      <button
                        type="button"
                        onClick={handleToggleSlideshow}
                        className="p-1 hover:bg-white/20 rounded-lg transition-colors cursor-pointer text-amber-300 ml-0.5"
                        title="Pause Slideshow"
                      >
                        <Pause className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  )}

                  {/* PROMINENT PROFESSIONAL ZOOM LIGHTBOX BUTTON */}
                  <button
                    type="button"
                    onClick={() => openLightboxWithPhoto(activePhotoUrl || activeState.coverImage || DEFAULT_STATE_FALLBACK_IMAGE)}
                    className="px-3.5 py-2 rounded-2xl bg-black/70 hover:bg-[#C2410C] text-white backdrop-blur-md transition-all shadow-xl hover:scale-105 cursor-pointer border border-white/30 flex items-center gap-2 text-xs font-bold"
                    title="Open Fullscreen HD Lightbox Preview (Esc to close)"
                  >
                    <Maximize2 className="w-4 h-4 text-amber-300" />
                    <span className="hidden sm:inline">Zoom Preview</span>
                  </button>
                </div>

                {/* Slideshow On-Image Navigation Controls (Left & Right Arrows) */}
                <div 
                  className="absolute inset-y-0 left-3 flex items-center z-10"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={handlePrevSequential}
                    className="p-3 rounded-2xl bg-black/60 hover:bg-[#C2410C] text-white backdrop-blur-md transition-all shadow-md hover:scale-110 cursor-pointer border border-white/20 opacity-80 group-hover:opacity-100"
                    title={`Previous: ${prevState.name} (←)`}
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </div>
                <div 
                  className="absolute inset-y-0 right-3 flex items-center z-10"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={handleNextSequential}
                    className="p-3 rounded-2xl bg-black/60 hover:bg-[#C2410C] text-white backdrop-blur-md transition-all shadow-md hover:scale-110 cursor-pointer border border-white/20 opacity-80 group-hover:opacity-100"
                    title={`Next: ${nextState.name} (→)`}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {/* Bottom Left: State Quick Title Overlay */}
                <div className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 z-10 pointer-events-none">
                  <div className="text-white drop-shadow-md">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-[11px] uppercase tracking-widest text-amber-300 font-bold">
                        {currentCityExp?.cityName ? `${currentCityExp.cityName}, ` : mainCity ? `${mainCity}, ` : ''}{activeState.region}
                      </span>
                      {effectiveCityExperiences.length > 1 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/90 text-stone-950 shadow-2xs">
                          Stop {selectedCityIndex + 1}/{effectiveCityExperiences.length}
                        </span>
                      )}
                    </div>
                    <h2 className="font-editorial text-2xl sm:text-3xl lg:text-5xl font-bold tracking-tight text-white">
                      {activeState.name}
                    </h2>
                  </div>
                </div>

                {/* Bottom Right Distance & Route Indicator Pill */}
                <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-medium border border-white/15 flex items-center gap-1.5 shadow-md z-10 pointer-events-none">
                  <Footprints className="w-3.5 h-3.5 text-amber-400" />
                  <span>~{activeState.distanceKm} km Tracked</span>
                </div>
              </div>

              {/* Gallery Reel Thumbnails Strip */}
              {galleryList.length > 1 && (
                <div className="flex items-center justify-between gap-3 px-2 pt-1">
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mr-1 flex items-center gap-1 shrink-0">
                      <Camera className="w-3.5 h-3.5 text-[#C2410C]" />
                      Gallery Reel:
                    </span>
                    {galleryList.map((url, idx) => {
                      const isCurrent = (activePhotoUrl || activeState.coverImage) === url;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setActivePhotoUrl(url);
                            openLightboxWithPhoto(url);
                          }}
                          className={`relative w-20 sm:w-24 h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 shadow-2xs ${
                            isCurrent
                              ? 'border-[#C2410C] ring-2 ring-[#C2410C]/30 scale-105 opacity-100'
                              : 'border-stone-200 dark:border-stone-700 opacity-60 hover:opacity-100'
                          }`}
                          title={`View photo ${idx + 1} in Fullscreen Lightbox`}
                        >
                          <img
                            src={url}
                            alt={`${activeState.name} photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = DEFAULT_STATE_FALLBACK_IMAGE;
                            }}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => openLightboxWithPhoto(activePhotoUrl || activeState.coverImage || DEFAULT_STATE_FALLBACK_IMAGE)}
                    className="text-xs text-[#C2410C] dark:text-amber-400 font-bold shrink-0 hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <span>View All {galleryList.length} Photos</span>
                    <Maximize2 className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* INTRA-STATE EXPEDITION ROUTE BAR */}
              {effectiveCityExperiences.length > 0 && (
                <div className="pt-2">
                  <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="flex items-center gap-2">
                        <Route className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
                        <span className="text-xs font-bold uppercase tracking-wider text-[#1C1917] dark:text-stone-100">
                          Intra-State Expedition Trail
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                          {effectiveCityExperiences.length} Stops in {activeState.name}
                        </span>
                        {scopeMode === 'state' && (
                          <button
                            type="button"
                            onClick={() => {
                              setScopeMode('city');
                            }}
                            className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-[#C2410C] hover:text-[#9A3412] dark:text-amber-400 hover:underline cursor-pointer"
                          >
                            <span>Explore Town Memoirs</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Sequential Route Nodes Carousel */}
                    <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 scrollbar-none">
                      {effectiveCityExperiences.map((cityExp, idx) => {
                        const isSelected = idx === selectedCityIndex;
                        const transportMode = cityExp.nextCityTransition?.transportMode || 'Bus';

                        return (
                          <React.Fragment key={cityExp.id || idx}>
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectCity(idx);
                                if (scopeMode === 'state') {
                                  setScopeMode('city');
                                }
                              }}
                              className={`group/node relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border ${
                                isSelected && scopeMode === 'city'
                                  ? 'bg-[#C2410C] text-white border-[#C2410C] shadow-sm scale-102 ring-2 ring-[#C2410C]/20'
                                  : isSelected
                                  ? 'bg-amber-500/15 text-[#C2410C] dark:text-amber-300 border-amber-500/30 font-extrabold'
                                  : 'bg-stone-100/90 dark:bg-stone-800/90 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-200 dark:hover:bg-stone-700'
                              }`}
                              title={`View ${cityExp.cityName} memoirs`}
                            >
                              <span className={`w-5 h-5 rounded-lg flex items-center justify-center text-[10px] font-black ${
                                isSelected && scopeMode === 'city'
                                  ? 'bg-white/20 text-white' 
                                  : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300'
                              }`}>
                                {idx + 1 < 10 ? `0${idx + 1}` : idx + 1}
                              </span>
                              <span>{cityExp.cityName}</span>
                              {cityExp.stayDuration && (
                                <span className={`text-[10px] font-medium opacity-80 hidden sm:inline ${
                                  isSelected && scopeMode === 'city' ? 'text-amber-200' : 'text-stone-500 dark:text-stone-400'
                                }`}>
                                  ({cityExp.stayDuration})
                                </span>
                              )}
                            </button>

                            {/* Transit Connector Icon */}
                            {idx < effectiveCityExperiences.length - 1 && (
                              <div className="flex items-center gap-1.5 px-1 text-stone-400 dark:text-stone-500 shrink-0 text-xs">
                                <div className="p-1 rounded-md bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700" title={`Transit via ${transportMode}`}>
                                  <TransportIcon mode={transportMode} className="w-3 h-3 text-stone-600 dark:text-stone-300" />
                                </div>
                                <ArrowRight className="w-3 h-3 opacity-40" />
                              </div>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* DEDICATED VIEW 1 OR 2: CITY DEEP-DIVE vs STATE SUMMARY */}
            {scopeMode === 'city' && currentCityExp ? (
              /* ========================================================================= */
              /* DEDICATED CITY DEEP-DIVE VIEW */
              /* ========================================================================= */
              <motion.div
                id="state-story-narrative"
                key={`city-deepdive-${currentCityExp.id || selectedCityIndex}`}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.3 }}
                className="max-w-5xl mx-auto space-y-10 px-2 sm:px-4"
              >
                {/* Back to State Summary Breadcrumb Header */}
                <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-stone-100/90 dark:bg-stone-850 border border-stone-200 dark:border-stone-750 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => {
                      setScopeMode('state');
                    }}
                    className="inline-flex items-center gap-2 text-xs font-bold text-[#C2410C] dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Return to {activeState.name} Overview</span>
                  </button>

                  <span className="text-xs font-bold text-stone-600 dark:text-stone-300">
                    Stop {selectedCityIndex + 1} of {effectiveCityExperiences.length} • {currentCityExp.cityName}
                  </span>
                </div>

                {/* City Hero Banner & Header */}
                <div className="text-center space-y-4 border-b border-stone-200/80 dark:border-stone-800 pb-8">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-bold uppercase tracking-wider border border-stone-200 dark:border-stone-700">
                    <MapPin className="w-3.5 h-3.5 text-[#C2410C]" />
                    <span>Stop {selectedCityIndex + 1} of {effectiveCityExperiences.length}</span>
                    <span className="text-stone-400">•</span>
                    <span>{activeState.name}</span>
                    {currentCityExp.stayDuration && (
                      <>
                        <span className="text-stone-400">•</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-stone-500" />
                          {currentCityExp.stayDuration}
                        </span>
                      </>
                    )}
                  </div>

                  <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-bold text-[#1C1917] dark:text-stone-50 tracking-tight leading-tight">
                    {currentCityExp.cityName}
                  </h1>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {currentCityExp.localVibe && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>{currentCityExp.localVibe}</span>
                      </span>
                    )}
                    {currentCityExp.highlightTag && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                        <MapPin className="w-3.5 h-3.5 text-[#C2410C]" />
                        <span>{currentCityExp.highlightTag}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* City Experience Memoir Title & Story */}
                <div className="space-y-6">
                  {currentCityExp.experienceTitle && (
                    <div className="relative py-2 px-4 sm:px-8 text-center">
                      <Quote className="w-8 h-8 text-[#C2410C]/20 dark:text-amber-400/20 mx-auto mb-2" />
                      <blockquote className="font-editorial text-2xl sm:text-3xl italic text-[#1C1917] dark:text-stone-100 leading-relaxed max-w-3xl mx-auto">
                        "{currentCityExp.experienceTitle}"
                      </blockquote>
                      <div className="w-16 h-0.5 bg-[#C2410C] mx-auto mt-4 rounded-full" />
                    </div>
                  )}

                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#C2410C] dark:text-amber-400">
                        Field Memoirs • {currentCityExp.cityName}
                      </span>
                      <div className="flex-1 h-px bg-stone-200 dark:bg-stone-800" />
                    </div>

                    <div className="prose prose-stone dark:prose-invert max-w-none">
                      <p className="text-base sm:text-lg text-stone-800 dark:text-stone-200 leading-relaxed sm:leading-loose whitespace-pre-line font-serif">
                        {currentCityExp.experienceStory || 'Candid field notes recorded on foot in this town.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Food Trails in this City */}
                {currentCityExp.localDishName && (
                  <div className="p-6 rounded-3xl bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20 space-y-3">
                    <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-xs uppercase tracking-wider">
                      <Utensils className="w-4 h-4 text-[#C2410C]" />
                      <span>Local Culinary Encounter</span>
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-editorial text-xl font-bold text-[#1C1917] dark:text-stone-100">
                        {currentCityExp.localDishName}
                      </h4>
                      {currentCityExp.foodMemory && (
                        <p className="text-sm text-stone-700 dark:text-stone-300 font-serif leading-relaxed italic">
                          "{currentCityExp.foodMemory}"
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              /* ========================================================================= */
              /* STATE SUMMARY OVERVIEW */
              /* ========================================================================= */
              <div className="space-y-10">
                {/* State Overview Header */}
                <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-xs space-y-4">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-[#C2410C]/10 text-[#C2410C] dark:text-amber-400 font-bold text-xs uppercase">
                        State Profile • Week {activeState.week}
                      </span>
                      <span className="text-xs text-stone-400">•</span>
                      <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                        Capital: {activeState.capital}
                      </span>
                    </div>

                    <div className="text-xs font-bold text-stone-500 dark:text-stone-400">
                      Total Documented Distance: ~{activeState.distanceKm} km
                    </div>
                  </div>

                  <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-stone-100">
                    {activeState.quote || `${activeState.name} – Raw Expedition Notes`}
                  </h3>

                  <p className="text-sm sm:text-base text-stone-700 dark:text-stone-300 leading-relaxed font-serif">
                    {activeState.storySnippet}
                  </p>
                </div>

                {/* Cultural Highlights & Food Trails Bento Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Food Memory Card */}
                  <div className="p-6 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C2410C] dark:text-amber-400">
                      <Utensils className="w-4 h-4 text-[#C2410C]" />
                      <span>Signature Culinary Lore</span>
                    </div>
                    <h4 className="font-editorial text-xl font-bold text-[#1C1917] dark:text-stone-100">
                      {activeState.localFood}
                    </h4>
                    <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 font-serif leading-relaxed">
                      {activeState.foodMemory || `A staple culinary experience savored on the roadside stalls and humble dhabas across ${activeState.name}.`}
                    </p>
                  </div>

                  {/* Human Encounters Card */}
                  <div className="p-6 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      <Heart className="w-4 h-4 text-red-500 fill-current" />
                      <span>Memorable Encounters</span>
                    </div>
                    <h4 className="font-editorial text-xl font-bold text-[#1C1917] dark:text-stone-100">
                      Kindness on the Road
                    </h4>
                    <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 font-serif leading-relaxed">
                      {activeState.humanEncounter || `Spontaneous warmth from local shopkeepers, bus conductors, and families who opened their doors along the trail.`}
                    </p>
                  </div>
                </div>

                {/* Memorable Trail Moments Chips */}
                {Array.isArray(activeState.memorableMoments) && activeState.memorableMoments.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C2410C]" />
                      <span>Memorable Trail Moments</span>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {activeState.memorableMoments.map((moment, mIdx) => (
                        <div
                          key={mIdx}
                          className="px-4 py-2.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 text-xs sm:text-sm text-stone-800 dark:text-stone-200 shadow-2xs flex items-center gap-2 font-medium"
                        >
                          <span className="w-2 h-2 rounded-full bg-[#C2410C]" />
                          <span>{moment}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* ========================================================================= */}
        {/* PERMANENT, COMPLETELY STATIC 28-WEEK SOLO EXPEDITION CONTINUOUS TRAIL */}
        {/* (Never unmounts or flashes during slideshow state changes; only active card selection updates) */}
        {/* ========================================================================= */}
        <div className="space-y-3 pt-6 border-t border-stone-200/90 dark:border-stone-800">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 px-1 font-medium">
            <span className="flex items-center gap-1.5 text-stone-800 dark:text-stone-200 font-bold">
              <Route className="w-3.5 h-3.5 text-[#C2410C] dark:text-amber-400" />
              28-Week Solo Expedition Continuous Trail
            </span>
            <span className="font-mono text-[11px]">
              State {allStates.findIndex(s => s.id === activeState.id) + 1} of {allStates.length} ({activeState.name})
            </span>
          </div>

          <div
            ref={trailContainerRef}
            className="flex gap-3 overflow-x-auto pb-4 pt-1 scrollbar-none scroll-smooth"
          >
            {allStates.map((st) => {
              const isActive = st.id === activeState.id;
              return (
                <button
                  key={st.id}
                  ref={isActive ? activeTrailCardRef : undefined}
                  type="button"
                  onClick={() => handleSelectState(st)}
                  className={`shrink-0 w-36 sm:w-44 rounded-2xl p-2.5 text-left border transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-[#1C1917] dark:bg-stone-800 text-white border-[#C2410C] dark:border-amber-400 shadow-md ring-2 ring-[#C2410C]/40 scale-102'
                      : 'bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 border-stone-200 dark:border-stone-800 text-stone-800 dark:text-stone-200 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="relative h-20 rounded-xl overflow-hidden mb-2 bg-stone-900">
                    <img
                      src={st.coverImage || DEFAULT_STATE_FALLBACK_IMAGE}
                      alt={st.name}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = DEFAULT_STATE_FALLBACK_IMAGE;
                      }}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-1.5 left-1.5 bg-black/75 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs">
                      W{st.week}
                    </div>
                    <div className="absolute top-1.5 right-1.5 bg-[#C2410C] text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full shadow-xs">
                      {st.region}
                    </div>
                  </div>
                  <div className="font-editorial font-bold text-xs truncate">{st.name}</div>
                  <div className={`text-[10px] truncate ${isActive ? 'text-stone-300' : 'text-stone-400'}`}>
                    {st.capital} • ~{st.distanceKm} km
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: ALL 28 STATES DIRECTORY GRID */}
      {/* ========================================================================= */}
      {viewMode === 'grid' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between text-xs text-stone-500 px-1">
            <span className="font-semibold text-stone-700 dark:text-stone-300">
              All 28 States Across India ({filteredStates.length} Shown)
            </span>
            <span>Click any state card to open full field memoirs</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredStates.map((st) => {
              const isSelected = st.id === activeState.id;
              const stateCities = getStateCitiesList(st);

              return (
                <div
                  key={st.id}
                  onClick={() => {
                    handleSelectState(st);
                    setViewMode('story');
                    setIsSlideshowActive(true);
                  }}
                  className={`group relative rounded-3xl bg-white dark:bg-stone-900 border transition-all duration-300 hover:shadow-lg hover:-translate-y-1 cursor-pointer flex flex-col overflow-hidden ${
                    isSelected
                      ? 'border-[#C2410C] ring-2 ring-[#C2410C]/20 shadow-md'
                      : 'border-stone-200/90 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700'
                  }`}
                >
                  <div className="relative h-44 sm:h-48 w-full overflow-hidden bg-stone-950">
                    <img
                      src={st.coverImage || DEFAULT_STATE_FALLBACK_IMAGE}
                      alt={st.name}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = DEFAULT_STATE_FALLBACK_IMAGE;
                      }}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute top-2.5 left-2.5 bg-black/75 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
                      Week {st.week}
                    </div>
                    <div className="absolute top-2.5 right-2.5 bg-[#C2410C] text-white text-[9px] font-bold px-2.5 py-0.5 rounded-full shadow-xs">
                      {st.region}
                    </div>
                  </div>

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-editorial text-lg font-bold text-[#1C1917] dark:text-stone-100 group-hover:text-[#C2410C] transition-colors">
                          {st.name}
                        </h4>
                        <span className="text-[10px] font-bold text-stone-400 dark:text-stone-500 uppercase tracking-wider shrink-0">
                          {stateCities.length} {stateCities.length === 1 ? 'Stop' : 'Stops'}
                        </span>
                      </div>

                      <p className="text-xs text-stone-500 dark:text-stone-400 font-serif line-clamp-2 leading-relaxed">
                        {st.quote || st.storySnippet}
                      </p>
                    </div>

                    {/* All Documented Cities */}
                    <div className="pt-2.5 border-t border-stone-100 dark:border-stone-800 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {stateCities.map((cityName, cIdx) => (
                          <React.Fragment key={cIdx}>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-[11px] font-semibold border border-stone-200/80 dark:border-stone-700/80">
                              <MapPin className="w-2.5 h-2.5 text-[#C2410C] shrink-0" />
                              <span>{cityName}</span>
                            </span>
                            {cIdx < stateCities.length - 1 && (
                              <span className="text-stone-300 dark:text-stone-600 text-[10px] font-bold">➔</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="text-[11px] text-stone-400 dark:text-stone-500">
                          ~{st.distanceKm} km
                        </span>
                        <span className="text-[#C2410C] dark:text-amber-400 font-bold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                          Explore State <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* HIGH-DEFINITION PROFESSIONAL PHOTO LIGHTBOX MODAL */}
      {/* ========================================================================= */}
      <PhotoLightboxModal
        isOpen={isLightboxOpen}
        photos={galleryList}
        initialIndex={lightboxInitialIndex}
        state={activeState}
        cityExperience={scopeMode === 'city' ? currentCityExp : null}
        onClose={() => setIsLightboxOpen(false)}
        onPrevState={handlePrevSequential}
        onNextState={handleNextSequential}
        prevStateName={prevState?.name}
        nextStateName={nextState?.name}
      />
    </div>
  );
};
