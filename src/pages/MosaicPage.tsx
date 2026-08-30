import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  Sparkles,
  Users,
  MapPin,
  ShieldCheck,
  Compass,
  ArrowRight,
  HelpCircle,
  Footprints,
  Layers,
  ChevronRight,
  Search,
  Filter,
  ArrowUpDown,
  LayoutGrid,
  List,
  Quote,
  Instagram,
  BookOpen,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { IndiaMosaic } from '../components/IndiaMosaic';
import { Supporter, MosaicCell } from '../types';
import { SupporterAvatar } from '../components/SupporterAvatar';
import { SupporterCard } from '../components/SupporterCard';
import { ALL_INDIAN_STATES_AND_UTS } from '../utils/stateUtils';
import { api } from '../services/api';

interface MosaicPageProps {
  cells: MosaicCell[];
  supporters: Supporter[];
  onSelectSupporter: (supporter: Supporter) => void;
  onOpenOrderModal: () => void;
}

export const MosaicPage: React.FC<MosaicPageProps> = ({
  cells,
  supporters,
  onSelectSupporter,
  onOpenOrderModal
}) => {
  const [highlightedCellId, setHighlightedCellId] = useState<string | null>(null);
  const [selectedSupporterId, setSelectedSupporterId] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [topSupporterIds, setTopSupporterIds] = useState<string[]>([]);

  // Directory Search, Filter, Sort & View states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('All');
  const [sortBy, setSortBy] = useState<'number-asc' | 'number-desc' | 'latest' | 'name-asc' | 'name-desc' | 'featured'>('number-asc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 24;

  const directorySectionRef = useRef<HTMLDivElement | null>(null);

  // Fetch top 10 cards order on mount (configured by Admin in Dashboard)
  useEffect(() => {
    let isMounted = true;
    api.getMosaicTopCards().then(ids => {
      if (isMounted && Array.isArray(ids) && ids.length > 0) {
        setTopSupporterIds(ids.slice(0, 10));
      }
    });
    return () => {
      isMounted = false;
    };
  }, [supporters]);

  // Check URL param for ?supporter=XXX or #directory
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const supporterParam = params.get('supporter');
    if (supporterParam) {
      const num = parseInt(supporterParam, 10);
      const matched = supporters.find(s => s.supporterNumber === num);
      if (matched) {
        onSelectSupporter(matched);
        setSelectedSupporterId(matched.id);
      }
    }

    if (window.location.hash === '#directory') {
      setTimeout(() => {
        directorySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 200);
    }
  }, [supporters, onSelectSupporter]);

  const approvedSupporters = useMemo(() => {
    return supporters.filter(s => s.approved !== false);
  }, [supporters]);

  const featuredSupporters = useMemo(() => {
    return approvedSupporters.filter(s => s.featured);
  }, [approvedSupporters]);

  const featuredCount = featuredSupporters.length;

  // Resolve top 10 supporters according to admin custom arrangement (Mosaic page only)
  const displayTopSupporters = useMemo(() => {
    if (approvedSupporters.length === 0) return [];

    const ordered: Supporter[] = [];
    const usedIds = new Set<string>();

    // 1. First add according to saved custom arrangement
    for (const id of topSupporterIds) {
      const found = approvedSupporters.find(s => s.id === id);
      if (found && !usedIds.has(found.id)) {
        ordered.push(found);
        usedIds.add(found.id);
      }
      if (ordered.length >= 10) break;
    }

    // 2. If fewer than 10, fill with other approved featured supporters
    if (ordered.length < 10) {
      for (const sup of featuredSupporters) {
        if (!usedIds.has(sup.id)) {
          ordered.push(sup);
          usedIds.add(sup.id);
        }
        if (ordered.length >= 10) break;
      }
    }

    // 3. If still fewer than 10, fill with remaining approved supporters
    if (ordered.length < 10) {
      for (const sup of approvedSupporters) {
        if (!usedIds.has(sup.id)) {
          ordered.push(sup);
          usedIds.add(sup.id);
        }
        if (ordered.length >= 10) break;
      }
    }

    return ordered.slice(0, 10);
  }, [approvedSupporters, topSupporterIds, featuredSupporters]);

  // Compute state counts dynamically from approved supporters
  const stateCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    approvedSupporters.forEach(s => {
      const st = s.state?.trim() || 'Other';
      counts[st] = (counts[st] || 0) + 1;
    });
    return counts;
  }, [approvedSupporters]);

  // Available states from active supporters sorted by count descending
  const activeStatesWithCounts = useMemo(() => {
    const entries = (Object.entries(stateCounts) as [string, number][]).sort((a, b) => Number(b[1]) - Number(a[1]));
    return entries;
  }, [stateCounts]);

  // Count states represented
  const totalStatesRepresented = useMemo(() => {
    return Object.keys(stateCounts).filter(st => st !== 'Other').length || 28;
  }, [stateCounts]);

  // Filter and Sort Directory Supporters
  const filteredAndSortedSupporters = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const numMatch = q.startsWith('#') ? q.slice(1) : q;

    // Filter
    const filtered = approvedSupporters.filter(s => {
      let matchesSearch = true;
      if (q !== '') {
        matchesSearch =
          s.fullName.toLowerCase().includes(q) ||
          (s.city && s.city.toLowerCase().includes(q)) ||
          (s.state && s.state.toLowerCase().includes(q)) ||
          (s.instagramHandle && s.instagramHandle.toLowerCase().includes(q)) ||
          (s.travelComment && s.travelComment.toLowerCase().includes(q)) ||
          String(s.supporterNumber) === numMatch ||
          String(s.supporterNumber).includes(numMatch);
      }

      const matchesState = selectedState === 'All' || s.state === selectedState;
      return matchesSearch && matchesState;
    });

    // Sort
    return filtered.sort((a, b) => {
      if (sortBy === 'number-asc') {
        return (a.supporterNumber || 0) - (b.supporterNumber || 0);
      }
      if (sortBy === 'number-desc') {
        return (b.supporterNumber || 0) - (a.supporterNumber || 0);
      }
      if (sortBy === 'latest') {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (timeB !== timeA) return timeB - timeA;
        return (b.supporterNumber || 0) - (a.supporterNumber || 0);
      }
      if (sortBy === 'name-asc') {
        return a.fullName.localeCompare(b.fullName);
      }
      if (sortBy === 'name-desc') {
        return b.fullName.localeCompare(a.fullName);
      }
      if (sortBy === 'featured') {
        if (a.featured && !b.featured) return -1;
        if (!a.featured && b.featured) return 1;
        return (a.supporterNumber || 0) - (b.supporterNumber || 0);
      }
      return 0;
    });
  }, [approvedSupporters, searchQuery, selectedState, sortBy]);

  const totalPages = Math.ceil(filteredAndSortedSupporters.length / itemsPerPage);
  const paginatedSupporters = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredAndSortedSupporters.slice(start, start + itemsPerPage);
  }, [filteredAndSortedSupporters, currentPage, itemsPerPage]);

  const scrollToDirectory = () => {
    if (directorySectionRef.current) {
      directorySectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleLocateOnMap = (sup: Supporter) => {
    const cell = cells.find(c => c.supporterId === sup.id);
    if (cell) {
      setHighlightedCellId(cell.cellId);
    }
    onSelectSupporter(sup);
    window.scrollTo({ top: 260, behavior: 'smooth' });
  };

  const faqs = [
    {
      q: 'How does my photo and story get added to the India Mosaic?',
      a: 'When you order India – 28 States in 28 Weeks (₹499), you can upload your portrait photograph, hometown, and answer "What makes you travel?". Your entry is assigned a unique supporter number (#001 to #1000) and mapped directly to a permanent coordinate cell on the India silhouette.'
    },
    {
      q: 'Will my name and photo be printed inside the physical book?',
      a: 'Yes! All 1,000 community supporters who claim a mosaic spot will have their names, hometowns, and quotes commemorated in the special "Living India Appendix" inside every physical edition of the book.'
    },
    {
      q: 'Can I zoom in and search for my tile?',
      a: 'Absolutely. Use the interactive search bar at the top of the map to type your name, supporter number (e.g., #1), or city. The map will smoothly zoom and pulse-highlight your exact coordinate tile.'
    },
    {
      q: 'Is there a limit on the number of spots?',
      a: 'Yes, exactly 1,000 spots are available. Once all 1,000 slots are filled, the digital monument and book appendix will be permanently locked.'
    }
  ];

  return (
    <div id="mosaic-page-root" className="pt-24 pb-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16">
      {/* Page Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <span className="text-xs font-bold uppercase tracking-wider text-[#C2410C] dark:text-amber-400 bg-[#C2410C]/10 dark:bg-stone-800 px-3.5 py-1 rounded-full inline-flex items-center gap-1.5 border border-[#C2410C]/20 dark:border-stone-700 shadow-2xs">
          <Sparkles className="w-3.5 h-3.5" />
          The Living India Monument & Supporters Directory
        </span>
        <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-bold text-[#1C1917] dark:text-stone-100 tracking-tight">
          A Thousand Stories. One India.
        </h1>
        <p className="text-base sm:text-lg text-[#57534E] dark:text-stone-300 leading-relaxed">
          The first 1,000 supporters who order *India – 28 States in 28 Weeks* get featured with their photos, hometowns, and travel stories on this interactive monument and in the published book appendix.
        </p>

        {/* Live Counters */}
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 pt-3 text-xs sm:text-sm font-semibold text-[#1C1917] dark:text-stone-200">
          <span className="flex items-center gap-2 bg-white dark:bg-stone-900 px-3.5 py-2 rounded-2xl border border-[#E7E2DA] dark:border-stone-800 shadow-2xs">
            <Users className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
            <span><strong className="text-[#C2410C] dark:text-amber-400">{approvedSupporters.length}</strong> / 1,000 Slots Filled</span>
          </span>
          <span className="flex items-center gap-2 bg-white dark:bg-stone-900 px-3.5 py-2 rounded-2xl border border-[#E7E2DA] dark:border-stone-800 shadow-2xs">
            <Compass className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
            <span><strong>{totalStatesRepresented}</strong> States & UTs Represented</span>
          </span>
          <span className="flex items-center gap-2 bg-white dark:bg-stone-900 px-3.5 py-2 rounded-2xl border border-[#E7E2DA] dark:border-stone-800 shadow-2xs">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>100% Verified Community</span>
          </span>
          <button
            onClick={scrollToDirectory}
            className="flex items-center gap-1.5 bg-[#FAF8F5] dark:bg-stone-800 hover:bg-[#EAE4D9] dark:hover:bg-stone-700 text-[#1C1917] dark:text-stone-100 px-3.5 py-2 rounded-2xl border border-[#D1C7B7] dark:border-stone-700 shadow-2xs transition-colors cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-[#C2410C] dark:text-amber-400" />
            <span>Browse Directory ({approvedSupporters.length})</span>
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Flagship Interactive Mosaic Canvas */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2 text-xs text-stone-500 font-semibold uppercase tracking-wider">
            <Layers className="w-4 h-4 text-[#C2410C]" />
            Living Community Monument • Interactive Map
          </div>
          <div className="text-xs text-stone-500 font-medium hidden sm:block">
            1,000 Grid Slots Across 28 States
          </div>
        </div>

        <IndiaMosaic
          cells={cells}
          supporters={supporters}
          onSelectSupporter={onSelectSupporter}
          onOpenOrderModal={onOpenOrderModal}
          selectedSupporterId={selectedSupporterId}
          highlightedCellId={highlightedCellId}
        />
      </div>

      {/* Supporter Spotlight Section - Top 10 Community Faces */}
      {displayTopSupporters.length > 0 && (
        <div
          id="mosaic-community-faces-section"
          className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-6 sm:p-8 space-y-6 shadow-2xs"
        >
          {/* Section Heading */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F2ECE1] dark:border-stone-800 pb-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#C2410C] dark:text-amber-400 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" />
                Featured Spotlights
              </span>
              <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-stone-100">
                Top Featured Spots on the Monument
              </h3>
            </div>
            <button
              onClick={scrollToDirectory}
              className="text-xs font-bold text-[#C2410C] dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer self-start sm:self-center"
            >
              <span>Explore full directory below</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 10 Featured Community Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
            {displayTopSupporters.map((sup) => {
              const cell = cells.find(c => c.supporterId === sup.id);

              return (
                <div
                  key={sup.id}
                  onClick={() => {
                    if (cell) {
                      setHighlightedCellId(cell.cellId);
                    }
                    onSelectSupporter(sup);
                  }}
                  className="p-3.5 sm:p-4 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200 dark:border-stone-700/60 hover:border-[#C2410C] hover:shadow-md transition-all cursor-pointer group space-y-2.5 relative flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <SupporterAvatar
                        photoUrl={sup.photoUrl}
                        name={sup.fullName}
                        supporterNumber={sup.supporterNumber}
                        id={sup.id}
                        size="sm"
                        className="group-hover:scale-105 transition-transform shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-xs text-[#1C1917] dark:text-stone-100 truncate" title={sup.fullName}>
                          {sup.fullName}
                        </h4>
                        <span className="text-[10px] font-bold text-[#C2410C] dark:text-amber-400 block font-mono">
                          Supporter #{sup.supporterNumber}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#57534E] dark:text-stone-300 line-clamp-2 italic bg-white dark:bg-stone-900/80 p-2 rounded-xl border border-stone-200/50 dark:border-stone-700/50 min-h-[38px]">
                      "{sup.travelComment || 'Proud supporter of the 28 States journey across India.'}"
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-stone-400 font-semibold pt-1.5 border-t border-stone-200 dark:border-stone-700">
                    <span className="truncate flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5 text-[#C2410C] shrink-0" />
                      <span className="truncate">{sup.city}, {sup.state}</span>
                    </span>
                    <span className="text-[#C2410C] dark:text-amber-400 font-bold group-hover:underline flex items-center gap-0.5 shrink-0">
                      Locate <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* INTEGRATED 1,000 SUPPORTERS DIRECTORY SECTION */}
      {/* ========================================================================= */}
      <div
        id="directory"
        ref={directorySectionRef}
        className="space-y-6 scroll-mt-28"
      >
        {/* Directory Section Header */}
        <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-6 sm:p-8 shadow-2xs space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#F2ECE1] dark:border-stone-800/80 pb-6">
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#C2410C] dark:text-amber-400 bg-[#C2410C]/10 dark:bg-[#C2410C]/20 px-3.5 py-1 rounded-full inline-flex items-center gap-1.5 border border-[#C2410C]/20">
                <Users className="w-3.5 h-3.5" />
                <span>The 1,000 Living Supporters Directory</span>
              </span>
              <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#1C1917] dark:text-stone-100 tracking-tight">
                All Verified Supporters & Explorers
              </h2>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-stone-400 max-w-2xl">
                Search, filter by state, and discover fellow travelers from across India who backed Veer’s solo 28 States journey and are permanently commemorated in the published memoir and mosaic monument.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={onOpenOrderModal}
                className="px-5 py-2.5 bg-[#C2410C] hover:bg-[#9A3412] active:scale-95 text-white text-xs font-bold rounded-full shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Claim Next Spot #{approvedSupporters.length + 1} (₹499)</span>
              </button>
            </div>
          </div>

          {/* Search, State Filter, Sort & View Mode Controls Bar */}
          <div className="space-y-4">
            <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-3">
              {/* Search Bar */}
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-[#78716C] dark:text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by Supporter # (e.g. #1), Name, City, State, Quote..."
                  className="w-full pl-11 pr-16 py-2.5 text-xs sm:text-sm bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-full text-[#1C1917] dark:text-stone-100 placeholder:text-[#A8A29E] focus:ring-2 focus:ring-[#C2410C] focus:outline-none transition-shadow"
                />
                {searchQuery && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setCurrentPage(1);
                    }}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-[#78716C] hover:text-[#1C1917] dark:text-stone-400 dark:hover:text-stone-100 font-semibold bg-[#EAE4D9] dark:bg-stone-700 px-2 py-0.5 rounded-full"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Filter, Sort & View Mode Controls Row */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {/* State Filter Select */}
                <div className="relative flex-1 sm:w-56 shrink-0">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[#78716C] dark:text-stone-400">
                    <Filter className="w-3.5 h-3.5" />
                  </div>
                  <select
                    value={selectedState}
                    onChange={(e) => {
                      setSelectedState(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-8 pr-4 py-2.5 text-xs sm:text-sm bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 font-medium focus:ring-2 focus:ring-[#C2410C] focus:outline-none cursor-pointer truncate"
                  >
                    <option value="All">All States & UTs ({approvedSupporters.length})</option>
                    <optgroup label="Active States in Directory">
                      {activeStatesWithCounts.map(([st, cnt]) => (
                        <option key={st} value={st}>
                          {st} ({cnt})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="All Indian States & UTs">
                      {ALL_INDIAN_STATES_AND_UTS.map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                {/* Sort By Select */}
                <div className="relative flex-1 sm:w-52 shrink-0">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[#78716C] dark:text-stone-400">
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </div>
                  <select
                    value={sortBy}
                    onChange={(e: any) => {
                      setSortBy(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-8 pr-4 py-2.5 text-xs sm:text-sm bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 font-medium focus:ring-2 focus:ring-[#C2410C] focus:outline-none cursor-pointer truncate"
                  >
                    <option value="number-asc">Slot # (Low to High)</option>
                    <option value="number-desc">Slot # (High to Low)</option>
                    <option value="latest">Newest Registered</option>
                    <option value="name-asc">Name (A – Z)</option>
                    <option value="name-desc">Name (Z – A)</option>
                    <option value="featured">Featured First</option>
                  </select>
                </div>

                {/* View Mode Toggle (Grid vs List) */}
                <div className="flex items-center gap-1 bg-[#FAF8F5] dark:bg-stone-800/80 p-1 rounded-xl border border-[#E7E2DA] dark:border-stone-700 shrink-0 self-end sm:self-auto w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`flex-1 sm:flex-initial py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                      viewMode === 'grid'
                        ? 'bg-white dark:bg-stone-700 text-[#1C1917] dark:text-stone-100 shadow-2xs'
                        : 'text-[#78716C] dark:text-stone-400 hover:text-[#1C1917] dark:hover:text-stone-200'
                    }`}
                    title="Card Grid View"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Grid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`flex-1 sm:flex-initial py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                      viewMode === 'list'
                        ? 'bg-white dark:bg-stone-700 text-[#1C1917] dark:text-stone-100 shadow-2xs'
                        : 'text-[#78716C] dark:text-stone-400 hover:text-[#1C1917] dark:hover:text-stone-200'
                    }`}
                    title="List Table View"
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>List</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick-Filter State Chips */}
            {activeStatesWithCounts.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[#F2ECE1] dark:border-stone-800/80">
                <span className="text-[11px] font-bold text-[#78716C] dark:text-stone-400 mr-1">Popular States:</span>
                <button
                  onClick={() => {
                    setSelectedState('All');
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                    selectedState === 'All'
                      ? 'bg-[#1C1917] text-white shadow-2xs'
                      : 'bg-[#FAF8F5] dark:bg-stone-800 text-[#57534E] dark:text-stone-300 hover:bg-[#EAE4D9] dark:hover:bg-stone-700 border border-[#E7E2DA] dark:border-stone-700'
                  }`}
                >
                  All ({approvedSupporters.length})
                </button>
                {activeStatesWithCounts.slice(0, 8).map(([st, count]) => (
                  <button
                    key={st}
                    onClick={() => {
                      setSelectedState(st);
                      setCurrentPage(1);
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-full transition-all cursor-pointer flex items-center gap-1 ${
                      selectedState === st
                        ? 'bg-[#C2410C] text-white shadow-2xs'
                        : 'bg-[#FAF8F5] dark:bg-stone-800 text-[#57534E] dark:text-stone-300 hover:bg-[#EAE4D9] dark:hover:bg-stone-700 border border-[#E7E2DA] dark:border-stone-700'
                    }`}
                  >
                    <span>{st}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        selectedState === st ? 'bg-white/20 text-white' : 'bg-[#E7E2DA] dark:bg-stone-700 text-[#78716C] dark:text-stone-300'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Directory Counter & Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-[#78716C] dark:text-stone-400 px-2 gap-2">
          <span className="font-semibold text-stone-700 dark:text-stone-300">
            Showing <strong>{filteredAndSortedSupporters.length}</strong> of <strong>{approvedSupporters.length}</strong> verified supporters
            {selectedState !== 'All' && <span> in <strong>{selectedState}</strong></span>}
            {searchQuery && <span> matching "<strong>{searchQuery}</strong>"</span>}
          </span>
          <span className="font-mono text-[11px] bg-stone-100 dark:bg-stone-800 px-2.5 py-1 rounded-full border border-stone-200 dark:border-stone-700 self-start sm:self-auto">
            {approvedSupporters.length} of 1,000 Total Mosaic Slots Filled
          </span>
        </div>

        {/* SUPPORTERS DISPLAY: GRID OR LIST VIEW */}
        {paginatedSupporters.length > 0 ? (
          viewMode === 'grid' ? (
            /* Grid View */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {paginatedSupporters.map((sup) => (
                <SupporterCard
                  key={sup.id}
                  supporter={sup}
                  onSelect={onSelectSupporter}
                />
              ))}
            </div>
          ) : (
            /* Compact List / Table View */
            <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 overflow-hidden shadow-2xs divide-y divide-[#F2ECE1] dark:divide-stone-800">
              {paginatedSupporters.map((sup) => {
                const locationStr = [sup.city, sup.state].filter(Boolean).join(', ') || 'India';
                const cleanInsta = sup.instagramHandle?.trim();
                const hasValidInstagram =
                  cleanInsta &&
                  !['@not yet', '@no', '@none', '@n/a', '@na', 'none', 'n/a', 'no'].includes(cleanInsta.toLowerCase());
                const quoteText = sup.travelComment?.trim() || 'Exploring India with 2Shoes2Faar.';

                return (
                  <div
                    key={sup.id}
                    onClick={() => onSelectSupporter(sup)}
                    className="p-4 sm:p-5 hover:bg-[#FAF8F5] dark:hover:bg-stone-800/60 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4 cursor-pointer group"
                  >
                    {/* Left Column: Avatar, Number, Name, Badges & Location */}
                    <div className="flex items-center gap-3.5 min-w-0 md:w-72 lg:w-84 xl:w-96 shrink-0">
                      <SupporterAvatar
                        photoUrl={sup.photoUrl}
                        name={sup.fullName}
                        supporterNumber={sup.supporterNumber}
                        id={sup.id}
                        size="md"
                        showVerifiedBadge={true}
                        className="group-hover:scale-105 transition-transform shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-nowrap min-w-0">
                          <span className="font-mono font-bold text-xs text-[#C2410C] dark:text-amber-400 bg-[#C2410C]/10 dark:bg-stone-800 px-2 py-0.5 rounded-md shrink-0">
                            #{sup.supporterNumber}
                          </span>
                          <h4 
                            className="font-bold text-sm text-[#1C1917] dark:text-stone-100 truncate group-hover:text-[#C2410C] dark:group-hover:text-amber-400 transition-colors min-w-0 flex-1"
                            title={sup.fullName}
                          >
                            {sup.fullName}
                          </h4>
                          {sup.featured && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-700/50 shrink-0">
                              <Sparkles className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                              <span>Featured</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#78716C] dark:text-stone-400 flex items-center gap-1 truncate" title={locationStr}>
                          <MapPin className="w-3 h-3 text-[#C2410C] shrink-0" />
                          <span className="truncate">{locationStr}</span>
                          {hasValidInstagram && (
                            <span className="text-[#A8A29E] dark:text-stone-500 ml-1 truncate max-w-[120px]">
                              • {cleanInsta.startsWith('@') ? cleanInsta : `@${cleanInsta}`}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Middle Column: Philosophy Quote (Desktop/Tablet) */}
                    <div className="hidden md:flex flex-1 min-w-0 items-center px-4 border-l border-[#E7E2DA] dark:border-stone-800">
                      <p 
                        className="text-xs italic text-[#57534E] dark:text-stone-300 line-clamp-2 leading-relaxed break-words"
                        title={`"${quoteText}"`}
                      >
                        "{quoteText}"
                      </p>
                    </div>

                    {/* Mobile Only: Philosophy Quote Snippet */}
                    <div className="block md:hidden bg-[#FAF8F5] dark:bg-stone-950/60 p-2.5 rounded-xl border border-[#E7E2DA]/80 dark:border-stone-800 text-xs italic text-[#57534E] dark:text-stone-300 line-clamp-2">
                      "{quoteText}"
                    </div>

                    {/* Right Column: Actions */}
                    <div className="flex items-center gap-2 shrink-0 self-end md:self-center ml-auto">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLocateOnMap(sup);
                        }}
                        className="px-3 py-1.5 bg-[#FAF8F5] dark:bg-stone-800 hover:bg-[#EAE4D9] dark:hover:bg-stone-700 text-[#1C1917] dark:text-stone-200 text-xs font-semibold rounded-xl border border-[#D1C7B7] dark:border-stone-700 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        title="Locate on Mosaic map"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#C2410C] dark:text-amber-400 shrink-0" />
                        <span>Locate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectSupporter(sup)}
                        className="px-3.5 py-1.5 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold rounded-xl transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-2xs"
                      >
                        <span>View Profile</span>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* Empty Search / Filter State */
          <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-12 text-center max-w-md mx-auto space-y-4 shadow-2xs">
            <div className="w-14 h-14 rounded-2xl bg-[#C2410C]/10 text-[#C2410C] dark:text-amber-400 flex items-center justify-center mx-auto">
              <Users className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="font-editorial text-xl font-bold text-[#1C1917] dark:text-stone-100">
                {searchQuery || selectedState !== 'All' ? 'No Matching Supporters' : 'Directory Empty'}
              </h3>
              <p className="text-xs text-[#78716C] dark:text-stone-400 leading-relaxed">
                {searchQuery || selectedState !== 'All'
                  ? `No supporters found matching your current filters. Try resetting your search or state filter options.`
                  : 'As supporters submit orders, their verified details will immediately appear in this directory and on the Living India Mosaic.'}
              </p>
            </div>
            {(searchQuery || selectedState !== 'All') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedState('All');
                  setCurrentPage(1);
                }}
                className="px-5 py-2 bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 text-xs font-semibold rounded-full text-[#1C1917] dark:text-stone-200 hover:bg-[#EAE4D9] dark:hover:bg-stone-700 cursor-pointer transition-colors"
              >
                Reset All Filters
              </button>
            )}
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            <button
              onClick={() => {
                setCurrentPage(p => Math.max(1, p - 1));
                scrollToDirectory();
              }}
              disabled={currentPage === 1}
              className="px-4 py-2 bg-white dark:bg-stone-900 border border-[#E7E2DA] dark:border-stone-800 rounded-full text-xs font-semibold text-[#1C1917] dark:text-stone-200 hover:bg-[#FAF8F5] dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              Previous
            </button>
            <span className="text-xs font-semibold text-[#78716C] dark:text-stone-400 px-3">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => {
                setCurrentPage(p => Math.min(totalPages, p + 1));
                scrollToDirectory();
              }}
              disabled={currentPage === totalPages}
              className="px-4 py-2 bg-white dark:bg-stone-900 border border-[#E7E2DA] dark:border-stone-800 rounded-full text-xs font-semibold text-[#1C1917] dark:text-stone-200 hover:bg-[#FAF8F5] dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* How it works info cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
        <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-6 sm:p-8 space-y-4 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-[#C2410C]/10 dark:bg-stone-800 text-[#C2410C] dark:text-amber-400 flex items-center justify-center font-bold text-lg border border-[#C2410C]/20 dark:border-stone-700">
            1
          </div>
          <h3 className="font-bold text-lg text-[#1C1917] dark:text-stone-100">
            Order the Book (₹499)
          </h3>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-stone-300 leading-relaxed">
            Order your copy of *India – 28 States in 28 Weeks* and upload your favorite travel portrait, hometown, and answer what travel means to you.
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-6 sm:p-8 space-y-4 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-[#C2410C]/10 dark:bg-stone-800 text-[#C2410C] dark:text-amber-400 flex items-center justify-center font-bold text-lg border border-[#C2410C]/20 dark:border-stone-700">
            2
          </div>
          <h3 className="font-bold text-lg text-[#1C1917] dark:text-stone-100">
            Get Your Permanent Slot
          </h3>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-stone-300 leading-relaxed">
            Your profile is assigned a unique supporter number (#001 to #1000) and mapped to a coordinate cell on the India silhouette.
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-6 sm:p-8 space-y-4 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-[#C2410C]/10 dark:bg-stone-800 text-[#C2410C] dark:text-amber-400 flex items-center justify-center font-bold text-lg border border-[#C2410C]/20 dark:border-stone-700">
            3
          </div>
          <h3 className="font-bold text-lg text-[#1C1917] dark:text-stone-100">
            Printed in the Book Appendix
          </h3>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-stone-300 leading-relaxed">
            All 1,000 supporters will have their names, hometowns, and philosophies immortalized inside the printed book edition.
          </p>
        </div>
      </div>

      {/* Order CTA Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#1C1917] via-[#2A1F1B] to-[#1C1917] text-white p-8 sm:p-12 border border-white/15 shadow-2xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8">
        <div className="space-y-3 max-w-xl text-center md:text-left z-10">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400 bg-amber-500/15 px-3.5 py-1 rounded-full inline-flex items-center gap-1.5 border border-amber-500/30">
            <Footprints className="w-3.5 h-3.5" />
            Limited to First 1,000 Orders
          </span>
          <h3 className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight">
            Claim Your Spot on the Living India Monument
          </h3>
          <p className="text-sm text-stone-300 leading-relaxed">
            Order the hardcover edition of *India – 28 States in 28 Weeks* for ₹499 with free India-wide delivery and secure your immortalized tile on the map.
          </p>
        </div>

        <div className="flex flex-col items-center md:items-end gap-3 z-10 shrink-0">
          <div className="text-center md:text-right">
            <span className="text-xs text-stone-400 line-through mr-2">₹799</span>
            <span className="text-3xl font-black text-amber-400">₹499</span>
            <span className="text-xs text-stone-300 block">Free Speed Post Delivery Across India</span>
          </div>
          <button
            onClick={onOpenOrderModal}
            className="px-8 py-4 bg-[#C2410C] hover:bg-[#EA580C] text-white font-bold rounded-2xl text-base shadow-xl hover:scale-105 transition-all cursor-pointer flex items-center gap-2.5"
          >
            <span>Order Book & Claim Spot</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Frequently Asked Questions */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-6 sm:p-10 space-y-6 shadow-2xs">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#C2410C] dark:text-amber-400 flex items-center justify-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5" />
            Questions & Answers
          </span>
          <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-stone-100">
            About the Living India Mosaic
          </h3>
        </div>

        <div className="max-w-3xl mx-auto space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden transition-colors"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 bg-stone-50/50 dark:bg-stone-800/40 hover:bg-stone-100/50 dark:hover:bg-stone-800 cursor-pointer font-bold text-sm sm:text-base text-[#1C1917] dark:text-stone-100"
                >
                  <span>{faq.q}</span>
                  <ChevronRight
                    className={`w-4 h-4 text-stone-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-90 text-[#C2410C]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 py-4 text-xs sm:text-sm text-[#57534E] dark:text-stone-300 leading-relaxed bg-white dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
