import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  MapPin,
  UserCheck,
  UserPlus,
  ArrowLeftRight,
  Trash2,
  Search,
  Sparkles,
  ShieldCheck,
  Compass,
  ChevronLeft,
  ChevronRight,
  Check,
  AlertCircle,
  Image as ImageIcon,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import { MosaicCell, Supporter } from '../../types';
import { SupporterAvatar, TRAVELER_PALETTES } from '../SupporterAvatar';
import { getRegionForLocation, getRegionForState } from '../../data/indiaGrid';
import { AdminConfirmModal } from './AdminConfirmModal';

interface CellAllocationModalProps {
  isOpen: boolean;
  cell: MosaicCell | null;
  allCells: MosaicCell[];
  supporters: Supporter[];
  onClose: () => void;
  onNavigateCell?: (nextCell: MosaicCell) => void;
  onAllocate: (params: {
    cellId: string;
    action: 'assign_existing' | 'create_new' | 'vacate';
    supporterId?: string;
    swapWithExisting?: boolean;
    supporterData?: {
      fullName: string;
      supporterNumber?: number;
      city?: string;
      state?: string;
      travelComment?: string;
      photoUrl?: string;
      instagramHandle?: string;
      paymentVerified?: boolean;
      whatsappNumber?: string;
      email?: string;
    };
  }) => Promise<{ success: boolean; message: string }>;
}

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Delhi NCR',
  'Jammu & Kashmir',
  'Ladakh',
  'Chandigarh',
  'Goa',
  'Puducherry',
  'Andaman & Nicobar',
  'Lakshadweep',
  'International / Online'
];

export const CellAllocationModal: React.FC<CellAllocationModalProps> = ({
  isOpen,
  cell,
  allCells,
  supporters,
  onClose,
  onNavigateCell,
  onAllocate
}) => {
  const [activeTab, setActiveTab] = useState<'assign_existing' | 'create_new'>('assign_existing');
  const [searchQuery, setSearchQuery] = useState('');
  const [supporterFilter, setSupporterFilter] = useState<'all' | 'unmapped' | 'mapped'>('all');
  const [selectedSupporterId, setSelectedSupporterId] = useState<string>('');
  const [swapWithExisting, setSwapWithExisting] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showVacateConfirm, setShowVacateConfirm] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // New supporter form fields
  const [formData, setFormData] = useState({
    fullName: '',
    supporterNumber: '',
    city: '',
    state: '',
    travelComment: '',
    photoUrl: '',
    instagramHandle: '',
    paymentVerified: true,
    whatsappNumber: '',
    email: ''
  });

  // Find the current occupant of this cell
  const currentOccupant = useMemo(() => {
    if (!cell) return null;
    if (cell.supporterId) {
      return supporters.find(s => s.id === cell.supporterId) || cell.supporter || null;
    }
    return supporters.find(s => s.mapCellId === cell.cellId || (s.mapX === cell.x && s.mapY === cell.y)) || null;
  }, [cell, supporters]);

  // Next suggested supporter number
  const nextSupporterNumber = useMemo(() => {
    const maxNum = supporters.reduce((max, s) => Math.max(max, s.supporterNumber || 0), 0);
    return maxNum + 1;
  }, [supporters]);

  // Reset / populate fields on cell change
  useEffect(() => {
    if (cell) {
      setNotification(null);
      setSelectedSupporterId('');
      setFormData({
        fullName: '',
        supporterNumber: String(nextSupporterNumber),
        city: cell.cityName || '',
        state: cell.stateName || 'Delhi NCR',
        travelComment: 'Proud supporter of India - 28 States in 28 Weeks.',
        photoUrl: '',
        instagramHandle: '',
        paymentVerified: true,
        whatsappNumber: '',
        email: ''
      });
    }
  }, [cell, nextSupporterNumber]);

  // Filtered supporters for assignment list
  const filteredSupporters = useMemo(() => {
    return supporters.filter(sup => {
      // Filter by mapped/unmapped status
      const isMapped = Boolean(sup.mapCellId || (sup.mapX !== undefined && sup.mapY !== undefined));
      if (supporterFilter === 'unmapped' && isMapped) return false;
      if (supporterFilter === 'mapped' && !isMapped) return false;

      // Filter by search query
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const numMatch = sup.supporterNumber ? `#${sup.supporterNumber}`.includes(q) || String(sup.supporterNumber) === q : false;
      const nameMatch = sup.fullName?.toLowerCase().includes(q);
      const locMatch = (sup.city && sup.city.toLowerCase().includes(q)) || (sup.state && sup.state.toLowerCase().includes(q));
      const instaMatch = sup.instagramHandle?.toLowerCase().includes(q);
      return numMatch || nameMatch || locMatch || instaMatch;
    });
  }, [supporters, supporterFilter, searchQuery]);

  // Adjacent cell navigation
  const currentIndex = useMemo(() => {
    if (!cell) return -1;
    return allCells.findIndex(c => c.cellId === cell.cellId);
  }, [cell, allCells]);

  const handlePrevCell = () => {
    if (currentIndex > 0 && onNavigateCell) {
      onNavigateCell(allCells[currentIndex - 1]);
    }
  };

  const handleNextCell = () => {
    if (currentIndex < allCells.length - 1 && onNavigateCell) {
      onNavigateCell(allCells[currentIndex + 1]);
    }
  };

  if (!isOpen || !cell) return null;

  const resolvedRegion = cell.region || (cell.stateName ? getRegionForState(cell.stateName) : 'north');

  // Handle Assign Existing
  const handleAssignExisting = async () => {
    if (!selectedSupporterId) {
      setNotification({ type: 'error', message: 'Please select a supporter to assign to this cell.' });
      return;
    }

    setIsSubmitting(true);
    setNotification(null);
    try {
      const res = await onAllocate({
        cellId: cell.cellId,
        action: 'assign_existing',
        supporterId: selectedSupporterId,
        swapWithExisting
      });

      if (res.success) {
        setNotification({ type: 'success', message: res.message });
      } else {
        setNotification({ type: 'error', message: res.message || 'Failed to allocate cell.' });
      }
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'An error occurred during allocation.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Create New Supporter
  const handleCreateNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim()) {
      setNotification({ type: 'error', message: 'Full name is required.' });
      return;
    }

    setIsSubmitting(true);
    setNotification(null);
    try {
      const res = await onAllocate({
        cellId: cell.cellId,
        action: 'create_new',
        supporterData: {
          fullName: formData.fullName.trim(),
          supporterNumber: formData.supporterNumber ? parseInt(formData.supporterNumber, 10) : undefined,
          city: formData.city.trim(),
          state: formData.state.trim(),
          travelComment: formData.travelComment.trim(),
          photoUrl: formData.photoUrl.trim() || undefined,
          instagramHandle: formData.instagramHandle.trim() || undefined,
          paymentVerified: formData.paymentVerified,
          whatsappNumber: formData.whatsappNumber.trim() || undefined,
          email: formData.email.trim() || undefined
        }
      });

      if (res.success) {
        setNotification({ type: 'success', message: res.message });
      } else {
        setNotification({ type: 'error', message: res.message || 'Failed to create and assign supporter.' });
      }
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'An error occurred.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Vacate Cell
  const handleVacateCell = async () => {
    setIsSubmitting(true);
    setNotification(null);
    try {
      const res = await onAllocate({
        cellId: cell.cellId,
        action: 'vacate'
      });

      if (res.success) {
        setNotification({ type: 'success', message: res.message });
      } else {
        setNotification({ type: 'error', message: res.message || 'Failed to clear cell.' });
      }
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'An error occurred.' });
    } finally {
      setIsSubmitting(false);
      setShowVacateConfirm(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
      <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh] my-auto">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#E7E2DA] dark:border-stone-800 bg-[#FAF8F5] dark:bg-stone-850 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-[#C2410C] text-white shadow-2xs">
                X: {cell.x}, Y: {cell.y}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 capitalize">
                {resolvedRegion} India
              </span>
              {cell.stateName && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                  {cell.stateName}
                </span>
              )}
            </div>
            <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-stone-100">
              Grid Cell Allocator & Coordinator
            </h3>
          </div>

          <div className="flex items-center gap-2">
            {/* Prev / Next Cell Navigators */}
            {onNavigateCell && (
              <div className="flex items-center bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-0.5">
                <button
                  type="button"
                  onClick={handlePrevCell}
                  disabled={currentIndex <= 0}
                  title="Previous Cell"
                  className="p-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextCell}
                  disabled={currentIndex >= allCells.length - 1}
                  title="Next Cell"
                  className="p-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Notification banner */}
          {notification && (
            <div
              className={`p-3.5 rounded-2xl text-xs font-medium flex items-center justify-between gap-2.5 ${
                notification.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-800'
              }`}
            >
              <div className="flex items-center gap-2">
                {notification.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{notification.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setNotification(null)}
                className="text-stone-400 hover:text-stone-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Current Slot Status Banner */}
          <div className="p-4 rounded-2xl border bg-stone-50 dark:bg-stone-850 border-[#E7E2DA] dark:border-stone-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Current Slot Status
              </span>
              {currentOccupant ? (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Occupied by #{currentOccupant.supporterNumber}
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300">
                  Vacant Slot
                </span>
              )}
            </div>

            {currentOccupant ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  <SupporterAvatar
                    photoUrl={currentOccupant.photoUrl}
                    name={currentOccupant.fullName}
                    supporterNumber={currentOccupant.supporterNumber}
                    id={currentOccupant.id}
                    size="md"
                  />
                  <div>
                    <div className="text-sm font-bold text-[#1C1917] dark:text-stone-100 flex items-center gap-1.5">
                      <span>{currentOccupant.fullName}</span>
                      <span className="text-xs font-semibold text-[#C2410C] dark:text-amber-400">
                        #{currentOccupant.supporterNumber}
                      </span>
                    </div>
                    <div className="text-xs text-[#78716C] dark:text-stone-400 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#C2410C]" />
                      <span>{currentOccupant.city || 'India'}, {currentOccupant.state || 'India'}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowVacateConfirm(true)}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/60 rounded-xl border border-red-200 dark:border-red-800 transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Vacate / Clear Cell</span>
                </button>
              </div>
            ) : (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                This cell is unallocated. You can select an existing supporter from your database below or create a new supporter profile directly for this tile.
              </p>
            )}
          </div>

          {/* Allocation Mode Selector Tabs */}
          <div className="flex items-center gap-2 p-1 bg-stone-100 dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700">
            <button
              type="button"
              onClick={() => setActiveTab('assign_existing')}
              className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'assign_existing'
                  ? 'bg-white dark:bg-stone-700 text-[#1C1917] dark:text-white shadow-xs'
                  : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              <UserCheck className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
              <span>Select Existing Supporter</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('create_new')}
              className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'create_new'
                  ? 'bg-white dark:bg-stone-700 text-[#1C1917] dark:text-white shadow-xs'
                  : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              <UserPlus className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
              <span>Enter / Create New Supporter</span>
            </button>
          </div>

          {/* Tab 1: Select Existing Supporter */}
          {activeTab === 'assign_existing' && (
            <div className="space-y-4 pt-1">
              {/* Search & Filter Bar */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    placeholder="Search by name, #number, city or Instagram handle..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/40"
                  />
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setSupporterFilter('all')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                      supporterFilter === 'all'
                        ? 'bg-[#C2410C] text-white'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    All ({supporters.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSupporterFilter('unmapped')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                      supporterFilter === 'unmapped'
                        ? 'bg-[#C2410C] text-white'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    Unmapped ({supporters.filter(s => !s.mapCellId && s.mapX === undefined).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSupporterFilter('mapped')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                      supporterFilter === 'mapped'
                        ? 'bg-[#C2410C] text-white'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    Currently on Map
                  </button>
                </div>
              </div>

              {/* Supporter Selection Cards */}
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {filteredSupporters.length === 0 ? (
                  <div className="p-6 text-center text-xs text-stone-400 bg-stone-50 dark:bg-stone-850 rounded-2xl">
                    No supporters match the query.
                  </div>
                ) : (
                  filteredSupporters.map(sup => {
                    const isSelected = selectedSupporterId === sup.id;
                    const isCurrent = currentOccupant?.id === sup.id;
                    const hasMapPos = sup.mapX !== undefined && sup.mapY !== undefined;

                    return (
                      <div
                        key={sup.id}
                        onClick={() => setSelectedSupporterId(sup.id)}
                        className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-[#C2410C]/5 dark:bg-amber-950/30 border-[#C2410C] shadow-xs'
                            : isCurrent
                            ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                            : 'bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-700 hover:border-stone-400'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <SupporterAvatar
                            photoUrl={sup.photoUrl}
                            name={sup.fullName}
                            supporterNumber={sup.supporterNumber}
                            id={sup.id}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#1C1917] dark:text-stone-100 truncate flex items-center gap-1.5">
                              <span>{sup.fullName}</span>
                              <span className="text-[#C2410C] dark:text-amber-400 font-semibold">
                                #{sup.supporterNumber}
                              </span>
                              {isCurrent && (
                                <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.2 rounded-md font-normal">
                                  Current occupant
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#78716C] dark:text-stone-400 truncate flex items-center gap-2">
                              <span>{sup.city || 'India'}, {sup.state || 'India'}</span>
                              {hasMapPos && (
                                <span className="text-stone-400">
                                  • Currently at ({sup.mapX}, {sup.mapY})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center">
                          {isSelected ? (
                            <div className="w-6 h-6 rounded-full bg-[#C2410C] text-white flex items-center justify-center">
                              <Check className="w-3.5 h-3.5" />
                            </div>
                          ) : (
                            <div className="w-6 h-6 rounded-full border border-stone-300 dark:border-stone-600" />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Swap Option If Cell Already Occupied */}
              {currentOccupant && selectedSupporterId && selectedSupporterId !== currentOccupant.id && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-800/60 flex items-start gap-2.5">
                  <ArrowLeftRight className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs text-amber-900 dark:text-amber-200 flex-1">
                    <div className="font-bold">Cell is already occupied by #{currentOccupant.supporterNumber}</div>
                    <label className="flex items-center gap-2 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={swapWithExisting}
                        onChange={e => setSwapWithExisting(e.target.checked)}
                        className="rounded text-[#C2410C] focus:ring-[#C2410C]"
                      />
                      <span>Swap coordinates (move #{currentOccupant.supporterNumber} to new supporter's old cell)</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Assign Submit Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleAssignExisting}
                  disabled={!selectedSupporterId || isSubmitting}
                  className="w-full py-3 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Allocating Cell...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Allocate Selected Supporter to Cell ({cell.x}, {cell.y})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Tab 2: Create New Supporter Form */}
          {activeTab === 'create_new' && (
            <form onSubmit={handleCreateNew} className="space-y-4 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#1C1917] dark:text-stone-200 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={formData.fullName}
                    onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1C1917] dark:text-stone-200 mb-1">
                    Supporter # (Auto-assigned)
                  </label>
                  <input
                    type="number"
                    value={formData.supporterNumber}
                    onChange={e => setFormData({ ...formData, supporterNumber: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1C1917] dark:text-stone-200 mb-1">
                    City / Base
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Manali, Shimla, Mumbai"
                    value={formData.city}
                    onChange={e => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1C1917] dark:text-stone-200 mb-1">
                    State / UT
                  </label>
                  <select
                    value={formData.state}
                    onChange={e => setFormData({ ...formData, state: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                  >
                    {INDIAN_STATES.map(st => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1C1917] dark:text-stone-200 mb-1">
                    Instagram Handle (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="@username"
                    value={formData.instagramHandle}
                    onChange={e => setFormData({ ...formData, instagramHandle: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1C1917] dark:text-stone-200 mb-1">
                    WhatsApp / Phone (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="+91 9876543210"
                    value={formData.whatsappNumber}
                    onChange={e => setFormData({ ...formData, whatsappNumber: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C1917] dark:text-stone-200 mb-1">
                  Travel Quote / Message
                </label>
                <textarea
                  rows={2}
                  value={formData.travelComment}
                  onChange={e => setFormData({ ...formData, travelComment: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C2410C] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C1917] dark:text-stone-200 mb-1">
                  Custom Profile Photo URL (Optional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/..."
                    value={formData.photoUrl}
                    onChange={e => setFormData({ ...formData, photoUrl: e.target.value })}
                    className="flex-1 px-3.5 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                  />
                  {formData.photoUrl && (
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, photoUrl: '' })}
                      className="text-xs text-red-500 font-bold px-2 py-2"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-stone-400 mt-1">
                  If left empty, an artistic traveler illustration avatar will be automatically assigned.
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="payment-verified-check"
                  checked={formData.paymentVerified}
                  onChange={e => setFormData({ ...formData, paymentVerified: e.target.checked })}
                  className="rounded text-[#C2410C] focus:ring-[#C2410C]"
                />
                <label htmlFor="payment-verified-check" className="text-xs font-bold text-[#1C1917] dark:text-stone-200 cursor-pointer">
                  Mark Payment as Verified (₹499 book order confirmed)
                </label>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Creating & Pinning to Cell...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Create Supporter & Pin to Cell ({cell.x}, {cell.y})</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* CONFIRM VACATE CELL MODAL */}
      <AdminConfirmModal
        isOpen={showVacateConfirm}
        onClose={() => !isSubmitting && setShowVacateConfirm(false)}
        onConfirm={handleVacateCell}
        title={`Clear Mosaic Cell (${cell.x}, ${cell.y})?`}
        subtitle="Unassign Supporter from Mosaic Grid"
        variant="warning"
        icon="trash"
        isLoading={isSubmitting}
        itemDetails={currentOccupant ? [
          { label: 'Occupant Name', value: currentOccupant.fullName },
          { label: 'Supporter Slot', value: `#${currentOccupant.supporterNumber}` },
          { label: 'Location', value: `${currentOccupant.city || ''}, ${currentOccupant.state || ''}`.trim() || 'India' }
        ] : undefined}
        message="Are you sure you want to vacate this cell? The supporter will remain in your database but their grid coordinate allocation on the India Mosaic map will be unassigned."
        confirmText="Yes, Clear Cell Slot"
      />
    </div>
  );
};
