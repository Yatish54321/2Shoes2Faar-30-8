import React from 'react';
import { Compass, MapPin, Footprints, Calendar, Sparkles, BookOpen, ArrowRight } from 'lucide-react';
import { JourneyTimeline } from '../components/JourneyTimeline';
import { JOURNEY_STATES } from '../data/journeyStates';
import { SiteContent } from '../types';

interface JourneyPageProps {
  bookContent?: SiteContent['book'];
  onOpenOrderModal: () => void;
}

export const JourneyPage: React.FC<JourneyPageProps> = ({ bookContent, onOpenOrderModal }) => {
  const totalKm = JOURNEY_STATES.reduce((acc, s) => acc + s.distanceKm, 0);
  const pageCount = bookContent?.pageCount || 348;
  const price = bookContent?.price || 499;

  return (
    <div id="journey-page-root" className="relative pt-24 pb-20 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 space-y-12">
      {/* Background Ambient Radial Glow */}
      <div className="absolute top-10 left-1/2 -translate-x-1/2 w-full max-w-5xl h-96 bg-gradient-to-b from-[#C2410C]/5 via-amber-500/5 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Editorial Header & Stats Bar */}
      <div className="text-center max-w-3xl mx-auto space-y-5">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#C2410C]/10 dark:bg-amber-400/10 border border-[#C2410C]/20 dark:border-amber-400/20 text-[#C2410C] dark:text-amber-400 text-xs font-bold uppercase tracking-wider shadow-2xs">
          <Compass className="w-3.5 h-3.5 animate-spin-slow" />
          <span>The 28-Week Solo Odyssey</span>
        </div>

        <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#1C1917] dark:text-stone-50 leading-[1.15]">
          28 States Across India
        </h1>

        <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed font-sans max-w-2xl mx-auto">
          From the cold mountain passes of Himachal to the tropical backwaters of Kerala and the rainforests of the Northeast. Explore uncensored field memoirs, food trails, and cultural encounters documented state by state.
        </p>

        {/* Highlighted Stats Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs text-center space-y-0.5">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-500 dark:text-stone-400">
              <MapPin className="w-3.5 h-3.5 text-[#C2410C]" />
              <span>States Explored</span>
            </div>
            <div className="text-lg font-bold text-[#1C1917] dark:text-stone-100 font-editorial">28 States</div>
          </div>

          <div className="p-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs text-center space-y-0.5">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-500 dark:text-stone-400">
              <Calendar className="w-3.5 h-3.5 text-[#C2410C]" />
              <span>Duration</span>
            </div>
            <div className="text-lg font-bold text-[#1C1917] dark:text-stone-100 font-editorial">28 Weeks</div>
          </div>

          <div className="p-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs text-center space-y-0.5">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-500 dark:text-stone-400">
              <Footprints className="w-3.5 h-3.5 text-[#C2410C]" />
              <span>Expedition Route</span>
            </div>
            <div className="text-lg font-bold text-[#1C1917] dark:text-stone-100 font-editorial">~{totalKm.toLocaleString()} km</div>
          </div>

          <div className="p-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs text-center space-y-0.5">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-500 dark:text-stone-400">
              <BookOpen className="w-3.5 h-3.5 text-[#C2410C]" />
              <span>Field Memoirs</span>
            </div>
            <div className="text-lg font-bold text-[#1C1917] dark:text-stone-100 font-editorial">{pageCount} Pages</div>
          </div>
        </div>
      </div>

      {/* Main Interactive Timeline & Map Hub */}
      <JourneyTimeline />

      {/* Book CTA Banner */}
      <div className="p-8 sm:p-10 bg-gradient-to-br from-[#1C1917] to-stone-900 text-white rounded-3xl border border-stone-800 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
        <div className="space-y-2 text-center md:text-left">
          <div className="inline-flex items-center gap-1.5 text-amber-400 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Complete Companion Memoir</span>
          </div>
          <h3 className="font-editorial text-2xl sm:text-3xl font-bold">
            Read the Full Uncensored Field Notes in the Book
          </h3>
          <p className="text-xs sm:text-sm text-stone-300 max-w-xl leading-relaxed">
            Get the full {pageCount}-page hardcover edition <em>India – 28 States in 28 Weeks</em> with all photographic plates, untold travel dialogues, and insider maps for ₹{price}.
          </p>
        </div>
        <button
          onClick={onOpenOrderModal}
          className="px-8 py-3.5 bg-[#C2410C] hover:bg-orange-600 text-white font-bold text-sm rounded-full shadow-lg transition-all transform hover:-translate-y-0.5 shrink-0 cursor-pointer flex items-center gap-2"
        >
          <span>Order Collector Edition • ₹{price}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

