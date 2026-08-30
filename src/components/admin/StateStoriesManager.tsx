import React, { useState, useEffect, useRef } from 'react';
import {
  Compass,
  MapPin,
  Image as ImageIcon,
  Upload,
  Sparkles,
  RefreshCw,
  Save,
  Check,
  RotateCcw,
  Plus,
  Trash2,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit3,
  Heart,
  Utensils,
  Footprints,
  Download,
  FileJson,
  Layers,
  AlertCircle,
  X,
  ArrowUp,
  ArrowDown,
  ListOrdered,
  GripVertical,
  CheckCircle2,
  Navigation,
  ArrowLeftRight,
  Search,
  SlidersHorizontal,
  Building2,
  FileText,
  Star,
  Route,
  Bus,
  Train,
  Milestone,
  Bike
} from 'lucide-react';
import { JourneyState, StateCityExperience, TransportModeType } from '../../types';
import { api } from '../../services/api';
import { JOURNEY_STATES, DEFAULT_STATE_FALLBACK_IMAGE, getEffectiveCityExperiences } from '../../data/journeyStates';
import { AdminConfirmModal } from './AdminConfirmModal';

export const StateStoriesManager: React.FC = () => {
  const [states, setStates] = useState<JourneyState[]>(() => api.getJourneyStatesSync());
  const [activeStateId, setActiveStateId] = useState<string>(() => {
    const list = api.getJourneyStatesSync();
    return (list[0] && list[0].id) || 'state-01';
  });
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeEditorTab, setActiveEditorTab] = useState<'basic' | 'city_experiences' | 'cover' | 'gallery' | 'story' | 'highlights'>('basic');
  const [saving, setSaving] = useState<boolean>(false);
  const [moving, setMoving] = useState<boolean>(false);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [uploadingGallery, setUploadingGallery] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  
  // Modal Confirmation states
  const [showResetConfirmModal, setShowResetConfirmModal] = useState<boolean>(false);
  const [showSingleResetModal, setShowSingleResetModal] = useState<boolean>(false);
  const [confirmDeletePhotoIndex, setConfirmDeletePhotoIndex] = useState<number | null>(null);
  const [confirmRemoveCityIndex, setConfirmRemoveCityIndex] = useState<number | null>(null);
  const [confirmDeleteCityExpIndex, setConfirmDeleteCityExpIndex] = useState<number | null>(null);
  const [showResetCoverConfirm, setShowResetCoverConfirm] = useState<boolean>(false);
  const [isActionLoading, setIsActionLoading] = useState<boolean>(false);

  // City Experience Modal & Form State
  const [showCityExpModal, setShowCityExpModal] = useState<boolean>(false);
  const [editingCityExpIndex, setEditingCityExpIndex] = useState<number | null>(null);
  const [cityExpForm, setCityExpForm] = useState<StateCityExperience>({
    id: '',
    cityName: '',
    stayDuration: '',
    experienceTitle: '',
    experienceStory: '',
    localVibe: '',
    highlightTag: '',
    photoUrl: '',
    nextCityTransition: {
      destinationCity: '',
      transportMode: 'Bus',
      distanceOrTime: '',
      transitionStory: ''
    }
  });
  const [uploadingCityPhoto, setUploadingCityPhoto] = useState<boolean>(false);
  const cityPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const [showReorderModal, setShowReorderModal] = useState<boolean>(false);
  const [reorderList, setReorderList] = useState<JourneyState[]>([]);
  const [reorderSaving, setReorderSaving] = useState<boolean>(false);

  // Quick Find & Swap Tool State
  const [swapStateA, setSwapStateA] = useState<string>('');
  const [swapStateB, setSwapStateB] = useState<string>('');
  const [modalSwapA, setModalSwapA] = useState<string>('');
  const [modalSwapB, setModalSwapB] = useState<string>('');

  // Drag and drop state
  const [draggedSidebarIndex, setDraggedSidebarIndex] = useState<number | null>(null);
  const [draggedModalIndex, setDraggedModalIndex] = useState<number | null>(null);

  // Field inputs
  const [newCityInput, setNewCityInput] = useState<string>('');
  const [newHighlightInput, setNewHighlightInput] = useState<string>('');
  const [newGalleryUrlInput, setNewGalleryUrlInput] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonImportRef = useRef<HTMLInputElement | null>(null);

  // Load from API on mount and subscribe to updates
  useEffect(() => {
    let isMounted = true;
    const loadStates = async () => {
      try {
        const list = await api.getJourneyStates();
        if (isMounted && Array.isArray(list) && list.length > 0) {
          setStates(list);
        }
      } catch (err) {
        console.error('Failed to load journey states:', err);
      }
    };
    loadStates();

    const handleUpdateEvent = (e: any) => {
      // If admin has unsaved edits in progress, avoid wiping out active form state
      if (api.isJourneyEditingActive() || isDirty) return;
      if (Array.isArray(e.detail) && e.detail.length > 0) {
        setStates(e.detail);
      }
    };

    window.addEventListener('2shoes_journey_updated', handleUpdateEvent);
    return () => {
      isMounted = false;
      api.setJourneyEditing(false);
      window.removeEventListener('2shoes_journey_updated', handleUpdateEvent);
    };
  }, [isDirty]);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const regions = ['All', 'North', 'South', 'West', 'East', 'Central', 'North East'];

  // Ensure states list is sorted by stateNumber
  const sortedStates = [...states].sort((a, b) => a.stateNumber - b.stateNumber);

  // Current active state data being edited
  const currentStateIndex = sortedStates.findIndex(s => s.id === activeStateId || String(s.stateNumber) === activeStateId);
  const activeState: JourneyState = currentStateIndex !== -1 ? sortedStates[currentStateIndex] : (sortedStates[0] || JOURNEY_STATES[0]);

  const prevState = currentStateIndex > 0 ? sortedStates[currentStateIndex - 1] : null;
  const nextState = currentStateIndex < sortedStates.length - 1 ? sortedStates[currentStateIndex + 1] : null;

  // Filtered states list
  const filteredStates = sortedStates.filter(s => {
    const matchesRegion = selectedRegion === 'All' || s.region === selectedRegion;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = !q ||
      s.name.toLowerCase().includes(q) ||
      (s.city && s.city.toLowerCase().includes(q)) ||
      (s.capital && s.capital.toLowerCase().includes(q)) ||
      s.region.toLowerCase().includes(q) ||
      String(s.stateNumber).includes(q) ||
      String(s.week).includes(q);
    return matchesRegion && matchesSearch;
  });

  // Handle in-memory field updates with edit locking
  const handleUpdateActiveState = (field: keyof JourneyState, value: any) => {
    setIsDirty(true);
    api.setJourneyEditing(true);
    setStates(prevStates => {
      const copy = [...prevStates];
      const idx = copy.findIndex(s => s.id === activeState.id);
      if (idx !== -1) {
        copy[idx] = {
          ...copy[idx],
          [field]: value
        };
      }
      return copy;
    });
  };

  // Move single state sequence position (Up or Down)
  const handleMoveSequence = async (direction: 'up' | 'down') => {
    if (moving) return;
    setMoving(true);
    try {
      const res = await api.moveJourneyState(activeState.id, direction);
      if (res.success && Array.isArray(res.states)) {
        setStates(res.states);
        setIsDirty(false);
        api.setJourneyEditing(false);
        const newPos = res.states.findIndex(s => s.id === activeState.id) + 1;
        showToast(`Moved ${activeState.name} to Week ${newPos} (State #${newPos})`, 'success');
      } else {
        showToast(res.message || 'Failed to move sequence.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error occurred while moving state.', 'error');
    } finally {
      setMoving(false);
    }
  };

  // Jump state to specific sequence position (1..28)
  const handleSetSequencePosition = async (targetPosition: number) => {
    if (moving || targetPosition === activeState.week) return;
    setMoving(true);
    try {
      const res = await api.setJourneyStatePosition(activeState.id, targetPosition);
      if (res.success && Array.isArray(res.states)) {
        setStates(res.states);
        setIsDirty(false);
        api.setJourneyEditing(false);
        showToast(`Moved ${activeState.name} to Week ${targetPosition} in journey sequence`, 'success');
      } else {
        showToast(res.message || 'Failed to update sequence position.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error occurred while updating position.', 'error');
    } finally {
      setMoving(false);
    }
  };

  // Find & Swap / Replace Two States
  const handleExecuteQuickSwap = async (idA: string, idB: string) => {
    if (!idA || !idB || idA === idB || moving) {
      showToast('Please select two different states to swap.', 'error');
      return;
    }
    setMoving(true);
    try {
      const res = await api.swapJourneyStates(idA, idB);
      if (res.success && Array.isArray(res.states)) {
        setStates(res.states);
        setIsDirty(false);
        api.setJourneyEditing(false);
        const stateAObj = sortedStates.find(s => s.id === idA);
        const stateBObj = sortedStates.find(s => s.id === idB);
        showToast(`Swapped sequence between ${stateAObj?.name || 'State 1'} and ${stateBObj?.name || 'State 2'}!`, 'success');
        setSwapStateA('');
        setSwapStateB('');
      } else {
        showToast(res.message || 'Failed to swap states.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error occurred while swapping states.', 'error');
    } finally {
      setMoving(false);
    }
  };

  // Save changes to server and publish to live site
  const handleSaveState = async () => {
    setSaving(true);
    try {
      const stateToSave: JourneyState = {
        ...activeState,
        city: activeState.city || activeState.capital || '',
        capital: activeState.city || activeState.capital || '',
        citiesExplored: Array.isArray(activeState.citiesExplored) ? activeState.citiesExplored : [],
        coverImage: activeState.coverImage || DEFAULT_STATE_FALLBACK_IMAGE
      };

      const res = await api.updateJourneyState(activeState.id, stateToSave);
      if (res.success) {
        if (Array.isArray(res.states)) {
          setStates(res.states);
        }
        setIsDirty(false);
        api.setJourneyEditing(false);
        showToast(`Saved & Published Week ${activeState.week}: ${activeState.name} live!`, 'success');
      } else {
        showToast(res.message || 'Failed to save changes.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error occurred while saving.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Open Reorder Modal
  const handleOpenReorderModal = () => {
    setReorderList([...sortedStates]);
    setModalSwapA('');
    setModalSwapB('');
    setShowReorderModal(true);
  };

  // Move item in reorder modal
  const handleMoveInModal = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === reorderList.length - 1) return;

    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    const copy = [...reorderList];
    const temp = copy[index];
    copy[index] = copy[targetIdx];
    copy[targetIdx] = temp;
    setReorderList(copy);
  };

  // Swap two states inside Reorder Modal
  const handleSwapInModal = () => {
    if (!modalSwapA || !modalSwapB || modalSwapA === modalSwapB) {
      showToast('Please select two different states to swap.', 'error');
      return;
    }
    const idxA = reorderList.findIndex(s => s.id === modalSwapA);
    const idxB = reorderList.findIndex(s => s.id === modalSwapB);
    if (idxA === -1 || idxB === -1) return;

    const copy = [...reorderList];
    const temp = copy[idxA];
    copy[idxA] = copy[idxB];
    copy[idxB] = temp;
    setReorderList(copy);
    showToast(`Swapped ${copy[idxA].name} and ${copy[idxB].name} in list!`, 'success');
    setModalSwapA('');
    setModalSwapB('');
  };

  // Save entire reordered route sequence
  const handleSaveReorderModal = async () => {
    setReorderSaving(true);
    try {
      const orderedIds = reorderList.map(s => s.id);
      const res = await api.reorderJourneyStates(orderedIds);
      if (res.success && Array.isArray(res.states)) {
        setStates(res.states);
        setIsDirty(false);
        api.setJourneyEditing(false);
        showToast('Route sequence reordered and published successfully!', 'success');
        setShowReorderModal(false);
      } else {
        showToast(res.message || 'Failed to save route order.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to reorder states.', 'error');
    } finally {
      setReorderSaving(false);
    }
  };

  // Cover image file upload handler with immediate auto-persist
  const handleCoverFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, WebP).', 'error');
      return;
    }

    setUploadingImage(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = reader.result as string;
        const res = await api.uploadJourneyStateImage(base64Data, activeState.id);
        const imageUrl = res.url || base64Data;
        
        // Update locally and persist immediately to avoid revert
        handleUpdateActiveState('coverImage', imageUrl);
        await api.updateJourneyState(activeState.id, { coverImage: imageUrl });
        showToast('Cover photo uploaded and saved successfully!', 'success');
        setUploadingImage(false);
      };
      reader.onerror = () => {
        showToast('Failed to read photo file.', 'error');
        setUploadingImage(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      showToast('Image upload failed.', 'error');
      setUploadingImage(false);
    }
  };

  // Revert cover photo to sample fallback with immediate persistence
  const handleResetCoverToFallback = async () => {
    handleUpdateActiveState('coverImage', DEFAULT_STATE_FALLBACK_IMAGE);
    try {
      await api.updateJourneyState(activeState.id, { coverImage: DEFAULT_STATE_FALLBACK_IMAGE });
      showToast('Cover photo reverted to default sample image.', 'success');
    } catch (err) {
      showToast('Failed to save cover photo change.', 'error');
    }
  };

  // Set gallery photo as cover photo
  const handleSetGalleryAsCover = async (photoUrl: string) => {
    handleUpdateActiveState('coverImage', photoUrl);
    try {
      await api.updateJourneyState(activeState.id, { coverImage: photoUrl });
      showToast('Selected gallery photo is now set as the cover image!', 'success');
    } catch (err) {
      showToast('Failed to set cover photo.', 'error');
    }
  };

  // Gallery image file upload handler
  const handleGalleryFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingGallery(true);
    try {
      const currentGallery = Array.isArray(activeState.galleryImages) ? [...activeState.galleryImages] : [];
      let addedCount = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith('image/')) continue;

        const base64: string = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const uploadRes = await api.uploadJourneyStateImage(base64, activeState.id);
        if (uploadRes.success && uploadRes.url) {
          currentGallery.push(uploadRes.url);
        } else {
          currentGallery.push(base64);
        }
        addedCount++;
      }

      handleUpdateActiveState('galleryImages', currentGallery);
      await api.updateJourneyState(activeState.id, { galleryImages: currentGallery });
      showToast(`Added ${addedCount} photo(s) to gallery and saved!`, 'success');
    } catch (err) {
      showToast('Error uploading gallery photos.', 'error');
    } finally {
      setUploadingGallery(false);
      if (galleryFileInputRef.current) {
        galleryFileInputRef.current.value = '';
      }
    }
  };

  // Add explored city
  const handleAddCity = async () => {
    if (!newCityInput.trim()) return;
    const current = Array.isArray(activeState.citiesExplored) ? [...activeState.citiesExplored] : [];
    if (!current.includes(newCityInput.trim())) {
      current.push(newCityInput.trim());
      handleUpdateActiveState('citiesExplored', current);
      await api.updateJourneyState(activeState.id, { citiesExplored: current });
      showToast(`Added city "${newCityInput.trim()}"!`, 'success');
    }
    setNewCityInput('');
  };

  // Remove explored city with immediate persistence
  const handleRemoveCity = async (index: number) => {
    const current = Array.isArray(activeState.citiesExplored) ? [...activeState.citiesExplored] : [];
    const [removed] = current.splice(index, 1);
    handleUpdateActiveState('citiesExplored', current);
    try {
      await api.updateJourneyState(activeState.id, { citiesExplored: current });
      showToast(`Removed city "${removed}"!`, 'success');
    } catch (err) {
      showToast('Failed to save city removal.', 'error');
    } finally {
      setConfirmRemoveCityIndex(null);
    }
  };

  // Open Add City Experience Modal
  const handleOpenAddCityExp = () => {
    const existing = Array.isArray(activeState.cityExperiences) ? activeState.cityExperiences : [];
    const nextCityFromList = activeState.citiesExplored?.find(c => !existing.some(e => e.cityName.toLowerCase() === c.toLowerCase())) || '';
    
    setCityExpForm({
      id: `${activeState.id}-city-${Date.now()}`,
      cityName: nextCityFromList || '',
      stayDuration: `Day ${existing.length * 2 + 1}${existing.length * 2 + 2 <= 7 ? `-${existing.length * 2 + 2}` : ''}`,
      experienceTitle: nextCityFromList ? `${nextCityFromList} Field Footprints` : '',
      experienceStory: '',
      localVibe: '',
      highlightTag: '',
      photoUrl: '',
      nextCityTransition: {
        destinationCity: '',
        transportMode: 'Bus',
        distanceOrTime: '',
        transitionStory: ''
      }
    });
    setEditingCityExpIndex(null);
    setShowCityExpModal(true);
  };

  // Open Edit City Experience Modal
  const handleOpenEditCityExp = (index: number) => {
    const existing = Array.isArray(activeState.cityExperiences) ? activeState.cityExperiences : [];
    const target = existing[index];
    if (!target) return;

    setCityExpForm({
      ...target,
      nextCityTransition: target.nextCityTransition ? { ...target.nextCityTransition } : {
        destinationCity: existing[index + 1]?.cityName || '',
        transportMode: 'Bus',
        distanceOrTime: '',
        transitionStory: ''
      }
    });
    setEditingCityExpIndex(index);
    setShowCityExpModal(true);
  };

  // Save City Experience from Modal
  const handleSaveCityExpModal = async () => {
    if (!cityExpForm.cityName.trim()) {
      showToast('Please specify a city name.', 'error');
      return;
    }

    const current = Array.isArray(activeState.cityExperiences) ? [...activeState.cityExperiences] : [];
    
    const formattedItem: StateCityExperience = {
      ...cityExpForm,
      cityName: cityExpForm.cityName.trim(),
      experienceTitle: cityExpForm.experienceTitle?.trim() || `${cityExpForm.cityName.trim()} Chronicles`,
      experienceStory: cityExpForm.experienceStory?.trim() || '',
      localVibe: cityExpForm.localVibe?.trim() || undefined,
      highlightTag: cityExpForm.highlightTag?.trim() || undefined,
      photoUrl: cityExpForm.photoUrl?.trim() || undefined,
      nextCityTransition: cityExpForm.nextCityTransition?.destinationCity?.trim() || cityExpForm.nextCityTransition?.transitionStory?.trim() ? {
        destinationCity: cityExpForm.nextCityTransition.destinationCity.trim(),
        transportMode: cityExpForm.nextCityTransition.transportMode || 'Bus',
        distanceOrTime: cityExpForm.nextCityTransition.distanceOrTime?.trim() || undefined,
        transitionStory: cityExpForm.nextCityTransition.transitionStory?.trim() || ''
      } : undefined
    };

    if (editingCityExpIndex !== null && editingCityExpIndex >= 0 && editingCityExpIndex < current.length) {
      current[editingCityExpIndex] = formattedItem;
    } else {
      current.push(formattedItem);
    }

    // Also ensure city is registered in citiesExplored if not already
    const explored = Array.isArray(activeState.citiesExplored) ? [...activeState.citiesExplored] : [];
    if (!explored.includes(formattedItem.cityName)) {
      explored.push(formattedItem.cityName);
    }

    handleUpdateActiveState('cityExperiences', current);
    handleUpdateActiveState('citiesExplored', explored);

    try {
      await api.updateJourneyState(activeState.id, {
        cityExperiences: current,
        citiesExplored: explored
      });
      showToast(`City experience for "${formattedItem.cityName}" saved & published!`, 'success');
      setShowCityExpModal(false);
      setEditingCityExpIndex(null);
    } catch (err) {
      showToast('Error saving city experience.', 'error');
    }
  };

  // Reorder City Experiences
  const handleMoveCityExp = async (index: number, direction: 'up' | 'down') => {
    const current = Array.isArray(activeState.cityExperiences) ? [...activeState.cityExperiences] : [];
    if (direction === 'up' && index > 0) {
      const [item] = current.splice(index, 1);
      current.splice(index - 1, 0, item);
    } else if (direction === 'down' && index < current.length - 1) {
      const [item] = current.splice(index, 1);
      current.splice(index + 1, 0, item);
    } else {
      return;
    }

    handleUpdateActiveState('cityExperiences', current);
    try {
      await api.updateJourneyState(activeState.id, { cityExperiences: current });
      showToast('Reordered city experience route order!', 'success');
    } catch (err) {
      showToast('Failed to save route reordering.', 'error');
    }
  };

  // Delete City Experience
  const handleDeleteCityExp = async (index: number) => {
    setIsActionLoading(true);
    const current = Array.isArray(activeState.cityExperiences) ? [...activeState.cityExperiences] : [];
    const [removed] = current.splice(index, 1);
    handleUpdateActiveState('cityExperiences', current);

    try {
      await api.updateJourneyState(activeState.id, { cityExperiences: current });
      showToast(`Removed city experience "${removed.cityName}"!`, 'success');
    } catch (err) {
      showToast('Failed to delete city experience.', 'error');
    } finally {
      setIsActionLoading(false);
      setConfirmDeleteCityExpIndex(null);
    }
  };

  // Auto-sync / generate city experiences from explored cities
  const handleSyncCitiesFromExplored = async () => {
    const populated = getEffectiveCityExperiences(activeState);
    handleUpdateActiveState('cityExperiences', populated);
    try {
      await api.updateJourneyState(activeState.id, { cityExperiences: populated });
      showToast(`Auto-synced ${populated.length} city experiences & transit routes!`, 'success');
    } catch (err) {
      showToast('Failed to sync city experiences.', 'error');
    }
  };

  // Upload photo specifically for city experience
  const handleUploadCityPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingCityPhoto(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const uploadRes = await api.uploadJourneyStateImage(base64, `${activeState.id}-city`);
      const finalUrl = uploadRes.success && uploadRes.url ? uploadRes.url : base64;
      setCityExpForm(prev => ({ ...prev, photoUrl: finalUrl }));
      showToast('City photo uploaded!', 'success');
    } catch (err) {
      showToast('Failed to upload city photo.', 'error');
    } finally {
      setUploadingCityPhoto(false);
      if (cityPhotoInputRef.current) {
        cityPhotoInputRef.current.value = '';
      }
    }
  };

  // Add highlight bullet
  const handleAddHighlight = () => {
    if (!newHighlightInput.trim()) return;
    const current = Array.isArray(activeState.highlights) ? [...activeState.highlights] : [];
    current.push(newHighlightInput.trim());
    handleUpdateActiveState('highlights', current);
    setNewHighlightInput('');
  };

  // Remove highlight bullet
  const handleRemoveHighlight = (index: number) => {
    const current = Array.isArray(activeState.highlights) ? [...activeState.highlights] : [];
    current.splice(index, 1);
    handleUpdateActiveState('highlights', current);
  };

  // Add gallery image by URL
  const handleAddGalleryUrl = async () => {
    if (!newGalleryUrlInput.trim()) return;
    const current = Array.isArray(activeState.galleryImages) ? [...activeState.galleryImages] : [];
    current.push(newGalleryUrlInput.trim());
    handleUpdateActiveState('galleryImages', current);
    try {
      await api.updateJourneyState(activeState.id, { galleryImages: current });
      showToast('Added photo URL to gallery!', 'success');
    } catch (err) {
      showToast('Failed to save gallery photo.', 'error');
    }
    setNewGalleryUrlInput('');
  };

  // Remove gallery image with immediate persistence
  const handleRemoveGalleryImage = async (index: number) => {
    setIsActionLoading(true);
    const current = Array.isArray(activeState.galleryImages) ? [...activeState.galleryImages] : [];
    current.splice(index, 1);
    handleUpdateActiveState('galleryImages', current);
    try {
      await api.updateJourneyState(activeState.id, { galleryImages: current });
      showToast('Photo removed from gallery!', 'success');
    } catch (err) {
      showToast('Failed to delete gallery photo.', 'error');
    } finally {
      setIsActionLoading(false);
      setConfirmDeletePhotoIndex(null);
    }
  };

  // Reset single state to default
  const handleResetSingleState = async () => {
    setIsActionLoading(true);
    try {
      const res = await api.resetJourneyStates(activeState.id);
      if (res.success && Array.isArray(res.states)) {
        setStates(res.states);
        setIsDirty(false);
        api.setJourneyEditing(false);
        showToast(`Reset ${activeState.name} to original default info.`, 'success');
      } else {
        showToast(res.message || 'Failed to reset state.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error resetting state.', 'error');
    } finally {
      setIsActionLoading(false);
      setShowSingleResetModal(false);
    }
  };

  // Reset all 28 states
  const handleResetAllStates = async () => {
    setIsActionLoading(true);
    try {
      const res = await api.resetJourneyStates();
      if (res.success && Array.isArray(res.states)) {
        setStates(res.states);
        setIsDirty(false);
        api.setJourneyEditing(false);
        showToast('All 28 journey states reset to default journey data.', 'success');
      } else {
        showToast(res.message || 'Failed to reset journey states.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error resetting states.', 'error');
    } finally {
      setIsActionLoading(false);
      setShowResetConfirmModal(false);
    }
  };

  // Export JSON backup
  const handleExportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(sortedStates, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `2shoes-28-states-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Exported 28 States JSON backup file.', 'success');
  };

  // Import JSON backup
  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!Array.isArray(parsed) || parsed.length === 0) {
          throw new Error('Invalid JSON structure. Expected array of JourneyState objects.');
        }

        const res = await api.importJourneyStatesBatch(parsed);
        if (res.success && Array.isArray(res.states)) {
          setStates(res.states);
          setIsDirty(false);
          api.setJourneyEditing(false);
          showToast(`Successfully imported ${parsed.length} states!`, 'success');
        } else {
          showToast(res.message || 'Failed to import JSON.', 'error');
        }
      } catch (err: any) {
        showToast(err?.message || 'Failed to parse JSON backup file.', 'error');
      } finally {
        if (jsonImportRef.current) {
          jsonImportRef.current.value = '';
        }
      }
    };
    reader.readAsText(file);
  };

  // Navigate to previous or next state in editor
  const handleNavigateState = (direction: 'prev' | 'next') => {
    if (direction === 'prev' && prevState) {
      setActiveStateId(prevState.id);
    } else if (direction === 'next' && nextState) {
      setActiveStateId(nextState.id);
    }
  };

  // Drag and drop handlers for sidebar state list
  const handleSidebarDragStart = (e: React.DragEvent, index: number) => {
    setDraggedSidebarIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleSidebarDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleSidebarDrop = async (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedSidebarIndex === null || draggedSidebarIndex === dropIndex) return;

    const list = [...sortedStates];
    const [draggedItem] = list.splice(draggedSidebarIndex, 1);
    list.splice(dropIndex, 0, draggedItem);
    
    setDraggedSidebarIndex(null);
    setStates(list);

    try {
      const orderedIds = list.map(s => s.id);
      const res = await api.reorderJourneyStates(orderedIds);
      if (res.success && Array.isArray(res.states)) {
        setStates(res.states);
        showToast(`Moved ${draggedItem.name} to Week ${dropIndex + 1}!`, 'success');
      }
    } catch (err) {
      showToast('Failed to save drag reorder.', 'error');
    }
  };

  // Drag and drop handlers for reorder modal
  const handleModalDragStart = (e: React.DragEvent, index: number) => {
    setDraggedModalIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleModalDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleModalDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedModalIndex === null || draggedModalIndex === dropIndex) return;

    const list = [...reorderList];
    const [draggedItem] = list.splice(draggedModalIndex, 1);
    list.splice(dropIndex, 0, draggedItem);

    setReorderList(list);
    setDraggedModalIndex(null);
  };

  // Active cover image display with fallback
  const displayCoverImage = activeState.coverImage || DEFAULT_STATE_FALLBACK_IMAGE;
  const isUsingFallbackImage = !activeState.coverImage || activeState.coverImage === DEFAULT_STATE_FALLBACK_IMAGE;

  return (
    <div id="state-stories-manager-root" className="space-y-6">
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div
          className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-sm font-medium transition-all shadow-md ${
            toastMessage.type === 'success'
              ? 'bg-emerald-500 text-white dark:bg-emerald-600'
              : 'bg-rose-500 text-white dark:bg-rose-600'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
          <button
            onClick={() => setToastMessage(null)}
            className="p-1 hover:bg-white/20 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 sm:p-8 border border-[#E7E2DA] dark:border-stone-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-[#C2410C]/10 text-[#C2410C] dark:bg-stone-800 dark:text-amber-400">
              <Compass className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-[#C2410C] dark:text-amber-400">
              28 States Journey
            </span>
          </div>
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-stone-100">
            State Stories & Route Manager
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-stone-300 max-w-2xl">
            Manage route order, visited cities, cover photos, stories, and field notes for all 28 states. Drag states to arrange or use quick swap.
          </p>
        </div>

        {/* Global Sequence & Backup Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            onClick={handleOpenReorderModal}
            className="px-4 py-2 bg-[#1C1917] hover:bg-stone-800 text-white dark:bg-stone-800 dark:hover:bg-stone-700 text-xs font-semibold rounded-full shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Reorder or Swap State Sequence"
          >
            <ListOrdered className="w-3.5 h-3.5 text-amber-400" />
            <span>Reorder Timeline</span>
          </button>

          <button
            onClick={handleExportJson}
            className="px-3.5 py-2 bg-white dark:bg-stone-800 hover:bg-[#FAF8F5] dark:hover:bg-stone-700 text-[#1C1917] dark:text-stone-200 border border-[#D1C7B7] dark:border-stone-700 text-xs font-semibold rounded-full shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Download full JSON backup"
          >
            <Download className="w-3.5 h-3.5 text-[#C2410C]" />
            <span>Export</span>
          </button>

          <button
            onClick={() => jsonImportRef.current?.click()}
            className="px-3.5 py-2 bg-white dark:bg-stone-800 hover:bg-[#FAF8F5] dark:hover:bg-stone-700 text-[#1C1917] dark:text-stone-200 border border-[#D1C7B7] dark:border-stone-700 text-xs font-semibold rounded-full shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Import JSON backup"
          >
            <Upload className="w-3.5 h-3.5 text-[#C2410C]" />
            <span>Import</span>
          </button>
          <input
            ref={jsonImportRef}
            type="file"
            accept=".json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            onClick={() => setShowResetConfirmModal(true)}
            className="px-3 py-2 bg-white dark:bg-stone-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 text-xs font-semibold rounded-full shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Reset all 28 states to original default"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All</span>
          </button>
        </div>
      </div>

      {/* QUICK FIND & SWAP / REPLACE TOOLBAR */}
      <div className="bg-gradient-to-r from-stone-50 via-white to-stone-50 dark:from-stone-900 dark:via-stone-850 dark:to-stone-900 p-4 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1917] dark:text-stone-100">
              Quick Swap & Replace
            </h4>
          </div>
          <span className="text-[11px] text-[#78716C] dark:text-stone-400">
            Easily exchange sequence numbers between any two states
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-5">
            <select
              value={swapStateA}
              onChange={(e) => setSwapStateA(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 font-semibold focus:ring-2 focus:ring-[#C2410C]/40 cursor-pointer"
            >
              <option value="">Select State 1...</option>
              {sortedStates.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  Week {idx + 1}: {s.name} ({s.city || s.capital})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-1 text-center font-bold text-stone-400 text-sm">
            ⇄
          </div>

          <div className="sm:col-span-4">
            <select
              value={swapStateB}
              onChange={(e) => setSwapStateB(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 font-semibold focus:ring-2 focus:ring-[#C2410C]/40 cursor-pointer"
            >
              <option value="">Select State 2...</option>
              {sortedStates.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  Week {idx + 1}: {s.name} ({s.city || s.capital})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="button"
              disabled={!swapStateA || !swapStateB || swapStateA === swapStateB || moving}
              onClick={() => handleExecuteQuickSwap(swapStateA, swapStateB)}
              className="w-full py-2 bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-40 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {moving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ArrowLeftRight className="w-3.5 h-3.5" />}
              <span>Swap Positions</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: 28-State Sequence Navigation Sidebar with Drag-and-Drop */}
        <div className="lg:col-span-4 bg-white dark:bg-stone-900 rounded-3xl p-5 border border-[#E7E2DA] dark:border-stone-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#1C1917] dark:text-stone-100 flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-[#C2410C]" />
              <span>State Sequence ({sortedStates.length} States)</span>
            </h3>
            <span className="text-[10px] bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 px-2 py-0.5 rounded-full font-bold">
              Drag to reorder
            </span>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by state, city, or week..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 text-xs bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
            />
          </div>

          {/* Region Filter Chips */}
          <div className="flex flex-wrap gap-1">
            {regions.map((reg) => (
              <button
                key={reg}
                onClick={() => setSelectedRegion(reg)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                  selectedRegion === reg
                    ? 'bg-[#1C1917] dark:bg-stone-800 text-white shadow-2xs'
                    : 'bg-[#FAF8F5] dark:bg-stone-800/60 text-[#78716C] dark:text-stone-400 hover:bg-[#EAE4D9]'
                }`}
              >
                {reg}
              </button>
            ))}
          </div>

          {/* State List with Drag-and-Drop handles */}
          <div className="space-y-1.5 max-h-[620px] overflow-y-auto pr-1 no-scrollbar">
            {filteredStates.map((st, idx) => {
              const isCurrent = st.id === activeState.id;
              const hasCustomImage = st.coverImage && st.coverImage !== DEFAULT_STATE_FALLBACK_IMAGE;

              return (
                <div
                  key={st.id}
                  draggable
                  onDragStart={(e) => handleSidebarDragStart(e, idx)}
                  onDragOver={handleSidebarDragOver}
                  onDrop={(e) => handleSidebarDrop(e, idx)}
                  onClick={() => setActiveStateId(st.id)}
                  className={`w-full p-2.5 rounded-2xl border text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                    draggedSidebarIndex === idx
                      ? 'opacity-40 border-dashed border-[#C2410C]'
                      : isCurrent
                      ? 'bg-[#FAF8F5] dark:bg-stone-800 border-[#1C1917] dark:border-amber-500 shadow-xs ring-1 ring-[#C2410C]/30'
                      : 'bg-white dark:bg-stone-900 border-[#E7E2DA] dark:border-stone-800/80 hover:bg-[#FAF8F5]/60 dark:hover:bg-stone-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="cursor-grab active:cursor-grabbing text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
                      <GripVertical className="w-3.5 h-3.5" />
                    </span>

                    <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-stone-800 shrink-0 border border-[#D1C7B7] dark:border-stone-700">
                      <img
                        src={st.coverImage || DEFAULT_STATE_FALLBACK_IMAGE}
                        alt={st.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = DEFAULT_STATE_FALLBACK_IMAGE;
                        }}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-0 left-0 bg-black/75 text-[9px] font-bold text-white px-1 rounded-br">
                        W{st.week}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-[#1C1917] dark:text-stone-100 truncate">
                          {st.name}
                        </span>
                        {hasCustomImage && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Custom photo" />
                        )}
                      </div>
                      <div className="text-[11px] text-[#78716C] dark:text-stone-400 truncate flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5 text-[#C2410C] shrink-0" />
                        <span>{st.city || st.capital} • {st.region}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isCurrent
                        ? 'bg-[#C2410C] text-white'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                    }`}>
                      #{st.stateNumber}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Active State Full Editor */}
        <div className="lg:col-span-8 bg-white dark:bg-stone-900 rounded-3xl p-6 sm:p-8 border border-[#E7E2DA] dark:border-stone-800 shadow-xs space-y-6">
          {/* Active State Header with Prev / Next Navigation & Live Saved Indicator */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E7E2DA] dark:border-stone-800 pb-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#C2410C]/10 text-[#C2410C] dark:text-amber-400 text-xs font-bold">
                  Week {activeState.week} of 28
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-bold">
                  State #{activeState.stateNumber}
                </span>
                <span className="text-xs text-stone-400">• {activeState.region} India</span>
                {isDirty ? (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold animate-pulse">
                    ● Unsaved Edits
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                    ✓ Saved Live
                  </span>
                )}
              </div>
              <h3 className="font-editorial text-2xl font-bold text-[#1C1917] dark:text-stone-100">
                {activeState.name}
              </h3>
            </div>

            {/* Prev / Next State Navigation Buttons & Single State Reset */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNavigateState('prev')}
                disabled={!prevState}
                className="p-2 rounded-xl bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 text-[#1C1917] dark:text-stone-200 hover:bg-[#EAE4D9] disabled:opacity-30 transition-colors cursor-pointer"
                title={prevState ? `Go to Week ${prevState.week}: ${prevState.name}` : 'At first state'}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleNavigateState('next')}
                disabled={!nextState}
                className="p-2 rounded-xl bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 text-[#1C1917] dark:text-stone-200 hover:bg-[#EAE4D9] disabled:opacity-30 transition-colors cursor-pointer"
                title={nextState ? `Go to Week ${nextState.week}: ${nextState.name}` : 'At final state'}
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowSingleResetModal(true)}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 transition-colors cursor-pointer flex items-center gap-1"
                title="Reset this state to default data"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>

              <button
                onClick={handleSaveState}
                disabled={saving}
                className="px-5 py-2 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {saving ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{saving ? 'Saving...' : 'Save & Publish'}</span>
              </button>
            </div>
          </div>

          {/* Editor Tabs Navigation */}
          <div className="flex flex-wrap gap-2 pb-2 border-b border-[#E7E2DA] dark:border-stone-800">
            {[
              { id: 'basic', label: '1. Sequence & Info', icon: Navigation },
              { id: 'city_experiences', label: '2. City Experiences & Transitions', icon: Route },
              { id: 'cover', label: '3. Cover Photo', icon: ImageIcon },
              { id: 'gallery', label: '4. Photo Gallery', icon: Layers },
              { id: 'story', label: '5. Travel Story', icon: FileText },
              { id: 'highlights', label: '6. Encounters & Food (Optional)', icon: Heart }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeEditorTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveEditorTab(tab.id as any)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-[#1C1917] dark:bg-stone-800 text-white shadow-2xs'
                      : 'bg-[#FAF8F5] dark:bg-stone-800/60 text-[#57534E] dark:text-stone-300 hover:bg-[#EAE4D9] dark:hover:bg-stone-700 border border-[#E7E2DA] dark:border-stone-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: SEQUENCE, CITY & EXPLORED CITIES */}
          {activeEditorTab === 'basic' && (
            <div className="space-y-6">
              {/* Dynamic Sequence & Position Controller Box */}
              <div className="p-5 bg-[#FAF8F5] dark:bg-stone-800/80 rounded-2xl border border-[#D1C7B7] dark:border-stone-700 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Navigation className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1917] dark:text-stone-100">
                        Journey Order & Week Position
                      </h4>
                    </div>
                    <p className="text-xs text-[#78716C] dark:text-stone-300">
                      Currently set as: <strong>Week {activeState.week} of 28</strong> • State #{activeState.stateNumber}
                    </p>
                  </div>

                  {/* Move Earlier / Move Later Quick Buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={activeState.week <= 1 || moving}
                      onClick={() => handleMoveSequence('up')}
                      className="px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 text-[#1C1917] dark:text-stone-200 hover:bg-[#EAE4D9] dark:hover:bg-stone-800 flex items-center gap-1.5 cursor-pointer disabled:opacity-30 transition-colors shadow-2xs"
                    >
                      <ArrowUp className="w-3 h-3 text-[#C2410C]" />
                      <span>Move Earlier (Week {activeState.week - 1})</span>
                    </button>

                    <button
                      type="button"
                      disabled={activeState.week >= 28 || moving}
                      onClick={() => handleMoveSequence('down')}
                      className="px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 text-[#1C1917] dark:text-stone-200 hover:bg-[#EAE4D9] dark:hover:bg-stone-800 flex items-center gap-1.5 cursor-pointer disabled:opacity-30 transition-colors shadow-2xs"
                    >
                      <ArrowDown className="w-3 h-3 text-[#C2410C]" />
                      <span>Move Later (Week {activeState.week + 1})</span>
                    </button>
                  </div>
                </div>

                {/* Direct Jump Selector */}
                <div className="pt-3 border-t border-[#E7E2DA] dark:border-stone-700/60">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                    Jump to Week Position (1 - 28)
                  </label>
                  <select
                    value={activeState.week}
                    onChange={(e) => handleSetSequencePosition(Number(e.target.value))}
                    disabled={moving}
                    className="w-full px-3.5 py-2 text-xs bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 font-semibold focus:ring-2 focus:ring-[#C2410C]/40 cursor-pointer"
                  >
                    {Array.from({ length: 28 }, (_, i) => i + 1).map((pos) => {
                      const targetSt = sortedStates[pos - 1];
                      return (
                        <option key={pos} value={pos}>
                          Week {pos}: {targetSt ? targetSt.name : `State #${pos}`} {pos === activeState.week ? '(Current)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Basic State Details Form */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                    State Name *
                  </label>
                  <input
                    type="text"
                    value={activeState.name}
                    onChange={(e) => handleUpdateActiveState('name', e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5 flex items-center justify-between">
                    <span>City / Base *</span>
                    <span className="text-[10px] text-stone-400 font-normal">Primary city</span>
                  </label>
                  <input
                    type="text"
                    value={activeState.city || activeState.capital || ''}
                    onChange={(e) => {
                      handleUpdateActiveState('city', e.target.value);
                      handleUpdateActiveState('capital', e.target.value);
                    }}
                    placeholder="e.g. Bengaluru, Panaji, Mumbai"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                    Region
                  </label>
                  <select
                    value={activeState.region}
                    onChange={(e) => handleUpdateActiveState('region', e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                  >
                    <option value="North">North India</option>
                    <option value="South">South India</option>
                    <option value="West">West India</option>
                    <option value="East">East India</option>
                    <option value="Central">Central India</option>
                    <option value="North East">North East India</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                    Distance Explored (km)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={activeState.distanceKm}
                    onChange={(e) => handleUpdateActiveState('distanceKm', Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                  />
                </div>
              </div>

              {/* Multi-City Explored Tag Manager */}
              <div className="p-4 bg-[#FAF8F5] dark:bg-stone-800/60 rounded-2xl border border-[#D1C7B7] dark:border-stone-700 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-[#C2410C]" />
                    <label className="text-xs font-bold uppercase tracking-wider text-[#1C1917] dark:text-stone-100">
                      Cities Explored in {activeState.name}
                    </label>
                  </div>
                  <span className="text-[11px] text-[#78716C] dark:text-stone-400 font-semibold">
                    {activeState.citiesExplored?.length || 0} cities added
                  </span>
                </div>
                <p className="text-xs text-[#78716C] dark:text-stone-300">
                  Add the cities, towns, or districts you explored in this state. These will be published live in the state chronicles.
                </p>

                {/* Input box to add city */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Type city name and click Add (e.g. Varanasi, Rishikesh, Agra)..."
                    value={newCityInput}
                    onChange={(e) => setNewCityInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCity())}
                    className="flex-1 px-3.5 py-2 text-xs bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                  />
                  <button
                    type="button"
                    onClick={handleAddCity}
                    className="px-4 py-2 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add City</span>
                  </button>
                </div>

                {/* City Tags List */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {Array.isArray(activeState.citiesExplored) && activeState.citiesExplored.length > 0 ? (
                    activeState.citiesExplored.map((city, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 rounded-full text-xs font-semibold text-[#1C1917] dark:text-stone-100 shadow-2xs"
                      >
                        <MapPin className="w-3 h-3 text-[#C2410C]" />
                        <span>{city}</span>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveCityIndex(idx)}
                          className="hover:text-rose-500 transition-colors p-0.5 rounded-full cursor-pointer ml-0.5"
                          title="Remove city"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-stone-400 italic">
                      No additional cities added yet. Type a city name above and click Add.
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CITY EXPERIENCES & TRANSITION STORIES */}
          {activeEditorTab === 'city_experiences' && (
            <div className="space-y-6">
              {/* Header Box with Quick Sync & Add Actions */}
              <div className="p-5 bg-[#FAF8F5] dark:bg-stone-800/80 rounded-2xl border border-[#D1C7B7] dark:border-stone-700 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Route className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1917] dark:text-stone-100">
                        City Encounters &amp; Transit Routes ({activeState.name})
                      </h4>
                    </div>
                    <p className="text-xs text-[#78716C] dark:text-stone-300 max-w-xl">
                      Document the author's candid experiences in individual cities/towns of {activeState.name}, along with the on-the-road travel stories (buses, trains, hitchhikes, walking) between consecutive cities.
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleSyncCitiesFromExplored}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 text-[#1C1917] dark:text-stone-200 hover:bg-[#EAE4D9] dark:hover:bg-stone-800 flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                      title="Generate or fill draft entries based on explored cities"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Auto-Sync / Preset</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenAddCityExp}
                      className="px-4 py-2 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add City Experience</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* City Experiences & Transit Flow List */}
              <div className="space-y-4">
                {Array.isArray(activeState.cityExperiences) && activeState.cityExperiences.length > 0 ? (
                  activeState.cityExperiences.map((exp, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === (activeState.cityExperiences?.length || 1) - 1;
                    const nextCityName = exp.nextCityTransition?.destinationCity || activeState.cityExperiences?.[idx + 1]?.cityName;
                    const hasTransition = Boolean(exp.nextCityTransition?.transitionStory || exp.nextCityTransition?.destinationCity);

                    return (
                      <div key={exp.id || idx} className="space-y-3">
                        {/* 1. CITY EXPERIENCE CARD */}
                        <div className="p-4 sm:p-5 bg-white dark:bg-stone-900 rounded-2xl border border-[#D1C7B7] dark:border-stone-700 shadow-2xs hover:border-[#C2410C]/60 transition-all group">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                            {/* Left: Thumbnail & Main Info */}
                            <div className="flex items-start gap-3.5 flex-1 min-w-0">
                              {/* City Photo Thumbnail or Number Icon */}
                              <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shrink-0">
                                {exp.photoUrl ? (
                                  <img
                                    src={exp.photoUrl}
                                    alt={exp.cityName}
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      (e.currentTarget as HTMLImageElement).src = DEFAULT_STATE_FALLBACK_IMAGE;
                                    }}
                                  />
                                ) : (
                                  <div className="w-full h-full flex flex-col items-center justify-center text-stone-400">
                                    <MapPin className="w-5 h-5 text-[#C2410C]" />
                                    <span className="text-[10px] font-bold mt-0.5">#{idx + 1}</span>
                                  </div>
                                )}
                              </div>

                              {/* Details */}
                              <div className="space-y-1.5 flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="px-2 py-0.5 rounded-md bg-[#1C1917] dark:bg-stone-100 text-white dark:text-stone-900 text-[10px] font-bold uppercase tracking-wider">
                                    Stop {idx + 1}
                                  </span>
                                  {exp.stayDuration && (
                                    <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[10px] font-bold border border-amber-300/40">
                                      {exp.stayDuration}
                                    </span>
                                  )}
                                  <h5 className="font-editorial text-base sm:text-lg font-bold text-[#1C1917] dark:text-stone-100 truncate">
                                    {exp.cityName}
                                  </h5>
                                </div>

                                {exp.experienceTitle && (
                                  <div className="text-xs font-semibold text-[#C2410C] dark:text-amber-400 italic">
                                    "{exp.experienceTitle}"
                                  </div>
                                )}

                                <p className="text-xs text-[#57534E] dark:text-stone-300 line-clamp-2 leading-relaxed">
                                  {exp.experienceStory || <span className="italic text-stone-400">No detailed story memoirs added yet. Click edit to write author experience.</span>}
                                </p>

                                {/* Tags (Vibe & Highlight) */}
                                {(exp.localVibe || exp.highlightTag) && (
                                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                                    {exp.localVibe && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                                        <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                        <span>{exp.localVibe}</span>
                                      </span>
                                    )}
                                    {exp.highlightTag && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded-full border border-stone-200 dark:border-stone-700">
                                        <MapPin className="w-3 h-3 text-[#C2410C]" />
                                        <span>{exp.highlightTag}</span>
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Right: Actions */}
                            <div className="flex items-center gap-1 self-end sm:self-start shrink-0">
                              <button
                                type="button"
                                disabled={isFirst}
                                onClick={() => handleMoveCityExp(idx, 'up')}
                                className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-20 cursor-pointer"
                                title="Move Earlier"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isLast}
                                onClick={() => handleMoveCityExp(idx, 'down')}
                                className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-20 cursor-pointer"
                                title="Move Later"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditCityExp(idx)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Edit3 className="w-3 h-3 text-[#C2410C]" />
                                <span>Edit City &amp; Transit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCityExpIndex(idx)}
                                className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                                title="Delete City Experience"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* 2. INTER-CITY TRANSIT STORY RIBBON (Connects to next city) */}
                        {(!isLast || hasTransition) && (
                          <div className="relative pl-6 sm:pl-10 my-2">
                            {/* Vertical route track connector line */}
                            <div className="absolute left-6 sm:left-9 top-0 bottom-0 w-0.5 border-l-2 border-dashed border-[#C2410C]/40 dark:border-amber-500/40" />

                            <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-stone-850 border border-amber-200/70 dark:border-stone-750 relative z-10 space-y-1.5">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2">
                                  <span className="w-6 h-6 rounded-md bg-[#C2410C] text-white flex items-center justify-center shadow-2xs">
                                    <Route className="w-3.5 h-3.5" />
                                  </span>
                                  <span className="text-xs font-bold text-[#1C1917] dark:text-stone-200">
                                    On the Road: {exp.cityName} ➔ {nextCityName || 'Next Destination'}
                                  </span>
                                  {exp.nextCityTransition?.transportMode && (
                                    <span className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded-md border border-stone-200 dark:border-stone-700">
                                      {exp.nextCityTransition.transportMode}
                                    </span>
                                  )}
                                  {exp.nextCityTransition?.distanceOrTime && (
                                    <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                                      ({exp.nextCityTransition.distanceOrTime})
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleOpenEditCityExp(idx)}
                                  className="text-[11px] font-bold text-[#C2410C] hover:text-[#9A3412] dark:text-amber-400 flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>{exp.nextCityTransition?.transitionStory ? 'Edit Transit Story' : 'Add Transit Story'}</span>
                                </button>
                              </div>

                              {exp.nextCityTransition?.transitionStory ? (
                                <p className="text-xs italic text-stone-700 dark:text-stone-300 pl-8 leading-relaxed font-serif">
                                  "{exp.nextCityTransition.transitionStory}"
                                </p>
                              ) : (
                                <p className="text-xs text-stone-400 italic pl-8">
                                  No transition narrative written for this leg of the road trip yet. Click above to write how the author traveled between these cities.
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 text-center bg-[#FAF8F5] dark:bg-stone-800/50 rounded-2xl border border-dashed border-[#D1C7B7] dark:border-stone-700 space-y-3">
                    <Route className="w-8 h-8 text-[#C2410C] mx-auto opacity-70" />
                    <h5 className="text-sm font-bold text-[#1C1917] dark:text-stone-200">
                      No City Experiences Added for {activeState.name}
                    </h5>
                    <p className="text-xs text-[#78716C] dark:text-stone-400 max-w-md mx-auto">
                      Add the author's stays in specific cities and the memorable stories on the road traveling between cities in this state.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={handleSyncCitiesFromExplored}
                        className="px-4 py-2 bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 text-xs font-bold rounded-xl text-[#1C1917] dark:text-stone-100 hover:bg-[#EAE4D9] cursor-pointer flex items-center gap-1.5 shadow-2xs"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>Auto-Populate Route from Explored Cities</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenAddCityExp}
                        className="px-4 py-2 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add First City</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: COVER PHOTO & FALLBACK */}
          {activeEditorTab === 'cover' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-7 space-y-4">
                  {/* Photo status indicator */}
                  <div className="p-3.5 rounded-2xl bg-[#FAF8F5] dark:bg-stone-800/80 border border-[#D1C7B7] dark:border-stone-700 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${isUsingFallbackImage ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                      <span className="text-xs font-semibold text-[#1C1917] dark:text-stone-200">
                        {isUsingFallbackImage ? 'Using Default Sample Photo' : 'Using Custom Uploaded Photo'}
                      </span>
                    </div>
                    {!isUsingFallbackImage && (
                      <button
                        type="button"
                        onClick={() => setShowResetCoverConfirm(true)}
                        className="text-[11px] font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400 flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Revert to Sample Image</span>
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                      Cover Photo Image URL
                    </label>
                    <input
                      type="text"
                      value={activeState.coverImage || ''}
                      onChange={(e) => handleUpdateActiveState('coverImage', e.target.value)}
                      placeholder="https://... or upload from your device below"
                      className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                    />
                  </div>

                  {/* Upload from Computer Box */}
                  <div className="p-4 bg-[#FAF8F5] dark:bg-stone-800/80 rounded-2xl border border-dashed border-[#D1C7B7] dark:border-stone-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#1C1917] dark:text-stone-200">
                        Upload Cover Photo from Computer
                      </span>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingImage}
                        className="px-4 py-1.5 bg-[#1C1917] hover:bg-stone-800 text-white dark:bg-stone-800 dark:hover:bg-stone-700 text-xs font-semibold rounded-full shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {uploadingImage ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>{uploadingImage ? 'Uploading...' : 'Choose Photo'}</span>
                      </button>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleCoverFileUpload}
                      className="hidden"
                    />
                    <p className="text-[11px] text-[#78716C] dark:text-stone-400">
                      Supports JPG, PNG, and WebP. When no custom photo is provided, the clean sample image automatically acts as the fallback.
                    </p>
                  </div>
                </div>

                {/* Live Preview Box */}
                <div className="md:col-span-5 space-y-2">
                  <span className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400">
                    Live Cover Preview
                  </span>
                  <div className="rounded-2xl overflow-hidden border border-[#D1C7B7] dark:border-stone-700 bg-white dark:bg-stone-900 shadow-md">
                    <div className="relative aspect-4/3 w-full bg-stone-900 overflow-hidden">
                      <img
                        src={displayCoverImage}
                        alt={activeState.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = DEFAULT_STATE_FALLBACK_IMAGE;
                        }}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                        Week {activeState.week}
                      </div>
                      <div className="absolute bottom-2 right-2 bg-[#C2410C] text-white text-[10px] font-bold px-2 py-0.5 rounded">
                        #{activeState.stateNumber}
                      </div>
                    </div>
                    <div className="p-3 bg-[#FAF8F5] dark:bg-stone-850 border-t border-[#E7E2DA] dark:border-stone-800">
                      <span className="text-[10px] uppercase tracking-wider text-[#C2410C] dark:text-amber-400 font-bold block">
                        {activeState.region} India Region
                      </span>
                      <h4 className="font-editorial text-base font-bold text-[#1C1917] dark:text-stone-100 leading-tight">
                        {activeState.name}
                      </h4>
                      <p className="text-[11px] text-[#78716C] dark:text-stone-400">
                        {activeState.city || activeState.capital}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PHOTO GALLERY */}
          {activeEditorTab === 'gallery' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-[#FAF8F5] dark:bg-stone-800/80 rounded-2xl border border-[#D1C7B7] dark:border-stone-700">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1917] dark:text-stone-100">
                    Photo Gallery ({activeState.galleryImages?.length || 0} photos)
                  </h4>
                  <p className="text-xs text-[#78716C] dark:text-stone-400">
                    Add scenic photos and memories. You can also click "Set as Cover" on any photo.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => galleryFileInputRef.current?.click()}
                    disabled={uploadingGallery}
                    className="px-4 py-1.5 bg-[#1C1917] hover:bg-stone-800 text-white dark:bg-stone-800 dark:hover:bg-stone-700 text-xs font-semibold rounded-full shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {uploadingGallery ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingGallery ? 'Uploading...' : 'Upload Photos'}</span>
                  </button>
                  <input
                    ref={galleryFileInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleGalleryFileUpload}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Add by Image URL */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Or paste image URL (https://...)..."
                  value={newGalleryUrlInput}
                  onChange={(e) => setNewGalleryUrlInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddGalleryUrl())}
                  className="flex-1 px-3.5 py-2 text-xs bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                />
                <button
                  type="button"
                  onClick={handleAddGalleryUrl}
                  className="px-4 py-2 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add URL</span>
                </button>
              </div>

              {/* Gallery Grid with Delete and Set As Cover options */}
              {Array.isArray(activeState.galleryImages) && activeState.galleryImages.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {activeState.galleryImages.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="group relative aspect-4/3 rounded-xl overflow-hidden border border-[#D1C7B7] dark:border-stone-700 bg-stone-900 shadow-2xs"
                    >
                      <img
                        src={imgUrl}
                        alt={`${activeState.name} photo ${idx + 1}`}
                        className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleSetGalleryAsCover(imgUrl)}
                          className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-[10px] flex items-center gap-1 cursor-pointer shadow-xs"
                          title="Set as State Cover Image"
                        >
                          <Star className="w-3 h-3 fill-current" />
                          <span>Set as Cover</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePhotoIndex(idx)}
                          className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer shadow-xs"
                          title="Delete photo"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                      <span className="absolute bottom-1 right-1 bg-black/70 text-white text-[9px] font-bold px-1 rounded">
                        #{idx + 1}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center bg-[#FAF8F5] dark:bg-stone-800/40 rounded-2xl border border-[#E7E2DA] dark:border-stone-800 text-xs text-[#78716C] dark:text-stone-400">
                  No additional gallery photos added for {activeState.name} yet. Use the upload button or paste image URLs above.
                </div>
              )}
            </div>
          )}

          {/* TAB 4: STORY & THOUGHTS */}
          {activeEditorTab === 'story' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5 flex items-center justify-between">
                  <span>Opening Quote</span>
                  <span className="text-[11px] text-stone-400 font-normal">Short reflection or quote</span>
                </label>
                <input
                  type="text"
                  value={activeState.quote || ''}
                  onChange={(e) => handleUpdateActiveState('quote', e.target.value)}
                  placeholder="e.g. In the high mountain passes, the silence has its own story..."
                  className="w-full px-3.5 py-2.5 text-sm italic bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                  Travel Story & Field Notes *
                </label>
                <textarea
                  rows={8}
                  value={activeState.storySnippet || ''}
                  onChange={(e) => handleUpdateActiveState('storySnippet', e.target.value)}
                  placeholder="Write the full travel story, road experiences, places visited, and atmosphere..."
                  className="w-full px-3.5 py-3 text-sm leading-relaxed bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40 font-serif"
                />
                <p className="text-[11px] text-[#78716C] dark:text-stone-400 mt-1">
                  This narrative displays on the live /journey timeline page when visitors explore this state.
                </p>
              </div>
            </div>
          )}

          {/* TAB 5: ENCOUNTERS, FOOD & HIGHLIGHTS */}
          {activeEditorTab === 'highlights' && (
            <div className="space-y-5">
              {/* Memorable Human Encounter */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-rose-500" />
                    <span>Memorable Encounter (Optional)</span>
                  </div>
                  <span className="text-[10px] text-stone-400 font-normal">Can be left empty</span>
                </label>
                <textarea
                  rows={3}
                  value={activeState.memorableEncounter || ''}
                  onChange={(e) => handleUpdateActiveState('memorableEncounter', e.target.value)}
                  placeholder="e.g. Met a kind tea stall owner who shared warm stories of the valley..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                />
              </div>

              {/* Local Food */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5 text-amber-500" />
                    <span>Local Food & Cuisine (Optional)</span>
                  </div>
                  <span className="text-[10px] text-stone-400 font-normal">Can be left empty</span>
                </label>
                <input
                  type="text"
                  value={activeState.localFood || ''}
                  onChange={(e) => handleUpdateActiveState('localFood', e.target.value)}
                  placeholder="e.g. Steaming Thukpa and butter tea in a roadside dhaba"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                />
              </div>

              {/* Bullet Highlights */}
              <div className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400">
                  Key Highlights & Famous Landmarks (Optional)
                </label>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add a landmark or memorable highlight..."
                    value={newHighlightInput}
                    onChange={(e) => setNewHighlightInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddHighlight())}
                    className="flex-1 px-3.5 py-2 text-xs bg-[#FAF8F5] dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                  />
                  <button
                    type="button"
                    onClick={handleAddHighlight}
                    className="px-4 py-2 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {Array.isArray(activeState.highlights) && activeState.highlights.map((hl, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 bg-[#FAF8F5] dark:bg-stone-800/80 rounded-xl border border-[#E7E2DA] dark:border-stone-700 flex items-center justify-between gap-2 text-xs text-[#1C1917] dark:text-stone-200"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C2410C]" />
                        <span>{hl}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveHighlight(idx)}
                        className="p-1 text-rose-500 hover:text-rose-700 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Save Action Bar */}
          <div className="pt-6 border-t border-[#E7E2DA] dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-[#78716C] dark:text-stone-400">
              Editing: <strong>{activeState.name}</strong> (Week {activeState.week} • State #{activeState.stateNumber})
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                onClick={handleSaveState}
                disabled={saving}
                className="flex-1 sm:flex-initial px-6 py-2.5 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold rounded-full shadow-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {saving ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{saving ? 'Publishing Changes...' : 'Save & Publish Live'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: FULL 28-STATE SEQUENCE REORDER & SWAP */}
      {showReorderModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 sm:p-8 max-w-3xl w-full border border-[#E7E2DA] dark:border-stone-800 shadow-2xl space-y-5 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#E7E2DA] dark:border-stone-800 pb-4 shrink-0">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <ListOrdered className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-editorial text-xl font-bold text-[#1C1917] dark:text-stone-100">
                    Reorder & Swap 28-State Sequence
                  </h3>
                  <p className="text-xs text-[#78716C] dark:text-stone-400">
                    Drag items with cursor to change order, use Up/Down arrows, or use the quick swap tool below.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowReorderModal(false)}
                className="p-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Swap 2 States Tool Box */}
            <div className="p-4 bg-[#FAF8F5] dark:bg-stone-800/80 rounded-2xl border border-[#D1C7B7] dark:border-stone-700 shrink-0 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917] dark:text-stone-200">
                <ArrowLeftRight className="w-4 h-4 text-[#C2410C]" />
                <span>Quick Find & Swap Two States</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <div className="sm:col-span-5">
                  <select
                    value={modalSwapA}
                    onChange={(e) => setModalSwapA(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 cursor-pointer"
                  >
                    <option value="">Select first state...</option>
                    {reorderList.map((s, idx) => (
                      <option key={s.id} value={s.id}>
                        Week {idx + 1}: {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-1 text-center text-xs text-stone-400">
                  ⇄
                </div>
                <div className="sm:col-span-4">
                  <select
                    value={modalSwapB}
                    onChange={(e) => setModalSwapB(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 cursor-pointer"
                  >
                    <option value="">Select second state...</option>
                    {reorderList.map((s, idx) => (
                      <option key={s.id} value={s.id}>
                        Week {idx + 1}: {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    disabled={!modalSwapA || !modalSwapB}
                    onClick={handleSwapInModal}
                    className="w-full py-2 bg-[#1C1917] hover:bg-stone-800 disabled:opacity-40 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    Swap
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Reorder List with Drag and Drop */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 no-scrollbar min-h-[300px]">
              {reorderList.map((st, idx) => (
                <div
                  key={st.id}
                  draggable
                  onDragStart={(e) => handleModalDragStart(e, idx)}
                  onDragOver={handleModalDragOver}
                  onDrop={(e) => handleModalDrop(e, idx)}
                  className={`p-3 bg-[#FAF8F5] dark:bg-stone-800/80 rounded-2xl border flex items-center justify-between gap-3 text-xs transition-all ${
                    draggedModalIndex === idx
                      ? 'opacity-40 border-dashed border-[#C2410C]'
                      : 'border-[#E7E2DA] dark:border-stone-700/80 hover:border-stone-400'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="cursor-grab active:cursor-grabbing text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <span className="w-16 font-bold text-[#C2410C] dark:text-amber-400 shrink-0">
                      Week {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <span className="font-bold text-[#1C1917] dark:text-stone-100">
                        {st.name}
                      </span>
                      <span className="text-[#78716C] dark:text-stone-400 ml-2 truncate">
                        ({st.city || st.capital} • {st.region})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveInModal(idx, 'up')}
                      className="p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 hover:bg-[#EAE4D9] disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === reorderList.length - 1}
                      onClick={() => handleMoveInModal(idx, 'down')}
                      className="p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 hover:bg-[#EAE4D9] disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Modal Bottom Actions */}
            <div className="border-t border-[#E7E2DA] dark:border-stone-800 pt-4 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setReorderList([...sortedStates])}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                Reset Order
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowReorderModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={reorderSaving}
                  onClick={handleSaveReorderModal}
                  className="px-6 py-2 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  {reorderSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{reorderSaving ? 'Saving Sequence...' : 'Save Sequence & Publish'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODALS FOR ADMIN ACTIONS */}
      
      {/* 1. RESET ALL 28 STATES CONFIRMATION */}
      <AdminConfirmModal
        isOpen={showResetConfirmModal}
        onClose={() => !isActionLoading && setShowResetConfirmModal(false)}
        onConfirm={handleResetAllStates}
        title="Reset All 28 State Stories?"
        subtitle="Global Factory Reset"
        variant="danger"
        icon="shield"
        isLoading={isActionLoading}
        message="This will overwrite all custom uploaded photos, customized field memoirs, pull quotes, and sequence reorders across all 28 states back to the original expedition dataset."
        consequenceWarning="This is a global destructive action. All unsaved state story customizations across all 28 Indian states will be permanently replaced."
        confirmPhrase="RESET 28 STATES"
        confirmText="Yes, Factory Reset All 28 States"
      />

      {/* 2. RESET SINGLE STATE CONFIRMATION */}
      <AdminConfirmModal
        isOpen={showSingleResetModal}
        onClose={() => !isActionLoading && setShowSingleResetModal(false)}
        onConfirm={handleResetSingleState}
        title={`Reset ${activeState.name} Story?`}
        subtitle={`Revert state #${activeState.stateNumber} to default data`}
        variant="warning"
        icon="reset"
        isLoading={isActionLoading}
        itemDetails={[
          { label: 'State Name', value: activeState.name },
          { label: 'Expedition Week', value: `Week ${activeState.week}` },
          { label: 'Region', value: activeState.region }
        ]}
        message={`This will restore ${activeState.name}'s default title, field journal, route cities, pull quotes, and sample image.`}
        consequenceWarning="Any custom uploaded text or photos for this specific state will be replaced by the original preset."
        confirmText={`Reset ${activeState.name}`}
      />

      {/* 3. REVERT COVER PHOTO CONFIRMATION */}
      <AdminConfirmModal
        isOpen={showResetCoverConfirm}
        onClose={() => setShowResetCoverConfirm(false)}
        onConfirm={async () => {
          await handleResetCoverToFallback();
          setShowResetCoverConfirm(false);
        }}
        title={`Reset Cover Photo for ${activeState.name}?`}
        subtitle="Revert Hero Photography to Default"
        variant="warning"
        icon="reset"
        message={`Are you sure you want to revert the hero cover photo for ${activeState.name} back to the default sample illustration?`}
        confirmText="Revert to Sample Image"
      />

      {/* 4. DELETE GALLERY PHOTO CONFIRMATION */}
      <AdminConfirmModal
        isOpen={confirmDeletePhotoIndex !== null}
        onClose={() => !isActionLoading && setConfirmDeletePhotoIndex(null)}
        onConfirm={() => {
          if (confirmDeletePhotoIndex !== null) {
            return handleRemoveGalleryImage(confirmDeletePhotoIndex);
          }
        }}
        title={`Delete Photo #${(confirmDeletePhotoIndex ?? 0) + 1}?`}
        subtitle={`From ${activeState.name} Gallery`}
        variant="danger"
        icon="trash"
        isLoading={isActionLoading}
        message={`This photo will be permanently removed from ${activeState.name}'s photo reel.`}
        confirmText="Delete Photo"
      />

      {/* 5. REMOVE EXPLORED CITY CONFIRMATION */}
      <AdminConfirmModal
        isOpen={confirmRemoveCityIndex !== null}
        onClose={() => setConfirmRemoveCityIndex(null)}
        onConfirm={() => {
          if (confirmRemoveCityIndex !== null) {
            handleRemoveCity(confirmRemoveCityIndex);
          }
        }}
        title="Remove City from Route?"
        subtitle={`Route itinerary for ${activeState.name}`}
        variant="warning"
        icon="alert"
        message={
          confirmRemoveCityIndex !== null && activeState.citiesExplored?.[confirmRemoveCityIndex]
            ? `Remove "${activeState.citiesExplored[confirmRemoveCityIndex]}" from the list of explored cities in ${activeState.name}?`
            : 'Remove this city from the itinerary?'
        }
        confirmText="Remove City"
      />

      {/* 6. DELETE CITY EXPERIENCE CONFIRMATION */}
      <AdminConfirmModal
        isOpen={confirmDeleteCityExpIndex !== null}
        onClose={() => !isActionLoading && setConfirmDeleteCityExpIndex(null)}
        onConfirm={() => {
          if (confirmDeleteCityExpIndex !== null) {
            return handleDeleteCityExp(confirmDeleteCityExpIndex);
          }
        }}
        title="Delete City Experience?"
        subtitle={
          confirmDeleteCityExpIndex !== null && activeState.cityExperiences?.[confirmDeleteCityExpIndex]
            ? `${activeState.cityExperiences[confirmDeleteCityExpIndex].cityName} (${activeState.name})`
            : `City Experience`
        }
        variant="danger"
        icon="trash"
        isLoading={isActionLoading}
        message="This will delete this city's field memoirs, photo, and its connected inter-city transition narrative from the state story."
        confirmText="Delete City Experience"
      />

      {/* 7. CITY EXPERIENCE & TRANSITION STORY EDIT/CREATE MODAL */}
      {showCityExpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="bg-[#FAF8F5] dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 rounded-2xl shadow-2xl max-w-2xl w-full my-8 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#E7E2DA] dark:border-stone-800 bg-white dark:bg-stone-900/90 flex items-center justify-between sticky top-0 z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#C2410C]/10 dark:bg-[#C2410C]/20 flex items-center justify-center text-[#C2410C]">
                  <Route className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-editorial text-base font-bold text-[#1C1917] dark:text-stone-100">
                    {editingCityExpIndex !== null ? 'Edit City Experience & Transit' : 'Add City Experience'}
                  </h3>
                  <p className="text-[11px] text-[#78716C] dark:text-stone-400">
                    {activeState.name} • Route Chronicle
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCityExpModal(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* SECTION A: CITY MEMOIRS */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 pb-1 border-b border-[#E7E2DA] dark:border-stone-800">
                  <MapPin className="w-4 h-4 text-[#C2410C]" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1917] dark:text-stone-100">
                    City Encounter &amp; Memoirs
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                      City / Town Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Hampi, Varanasi, Munnar, Udaipur"
                      value={cityExpForm.cityName}
                      onChange={(e) => setCityExpForm({ ...cityExpForm, cityName: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                      Stay Duration / Timeline
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Day 1-2, 48 Hours, 3 Days"
                      value={cityExpForm.stayDuration || ''}
                      onChange={(e) => setCityExpForm({ ...cityExpForm, stayDuration: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                      Experience Chapter Title
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Whispering Boulder Ruins & Dawn Aarti"
                      value={cityExpForm.experienceTitle || ''}
                      onChange={(e) => setCityExpForm({ ...cityExpForm, experienceTitle: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                      Highlight Spot / Landmark
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Sunset Coracle Ghat, Vittala Temple"
                      value={cityExpForm.highlightTag || ''}
                      onChange={(e) => setCityExpForm({ ...cityExpForm, highlightTag: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                    Local Vibe / Mood Tag
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Ancient & Timeless, Misty Valleys, Sacred Bells"
                    value={cityExpForm.localVibe || ''}
                    onChange={(e) => setCityExpForm({ ...cityExpForm, localVibe: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40 mb-2"
                  />
                  {/* Quick Vibe Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {['Heritage & Timeless', 'Misty Valleys', 'Spiritual Rivers', 'Desert Dunes', 'Coastal Breeze', 'Ancient Bazaars'].map((vibe) => (
                      <button
                        key={vibe}
                        type="button"
                        onClick={() => setCityExpForm({ ...cityExpForm, localVibe: vibe })}
                        className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-300 cursor-pointer"
                      >
                        +{vibe}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                    Author's Candid Field Story in this City
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Describe author's moments, conversations with locals, atmosphere, food, and feelings while walking through this city..."
                    value={cityExpForm.experienceStory || ''}
                    onChange={(e) => setCityExpForm({ ...cityExpForm, experienceStory: e.target.value })}
                    className="w-full p-3 text-xs sm:text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40 leading-relaxed font-sans"
                  />
                </div>

                {/* City Photo Upload */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                    City Photo
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      placeholder="Photo URL (or upload from computer)..."
                      value={cityExpForm.photoUrl || ''}
                      onChange={(e) => setCityExpForm({ ...cityExpForm, photoUrl: e.target.value })}
                      className="flex-1 px-3.5 py-2 text-xs bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100"
                    />

                    <input
                      type="file"
                      ref={cityPhotoInputRef}
                      onChange={handleUploadCityPhoto}
                      accept="image/*"
                      className="hidden"
                    />

                    <button
                      type="button"
                      disabled={uploadingCityPhoto}
                      onClick={() => cityPhotoInputRef.current?.click()}
                      className="px-3.5 py-2 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 border border-[#D1C7B7] dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 rounded-xl flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {uploadingCityPhoto ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      <span>{uploadingCityPhoto ? 'Uploading...' : 'Upload'}</span>
                    </button>
                  </div>

                  {cityExpForm.photoUrl && (
                    <div className="mt-2.5 relative w-28 h-20 rounded-xl overflow-hidden border border-stone-200 dark:border-stone-700">
                      <img
                        src={cityExpForm.photoUrl}
                        alt="City Preview"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = DEFAULT_STATE_FALLBACK_IMAGE;
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setCityExpForm({ ...cityExpForm, photoUrl: '' })}
                        className="absolute top-1 right-1 p-1 bg-black/70 text-white rounded-full hover:bg-rose-600 cursor-pointer"
                        title="Remove Photo"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* SECTION B: INTER-CITY TRANSITION STORY */}
              <div className="space-y-4 pt-4 border-t border-[#E7E2DA] dark:border-stone-800">
                <div className="flex items-center gap-2 pb-1">
                  <Navigation className="w-4 h-4 text-[#C2410C]" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1917] dark:text-stone-100">
                    Inter-City Transit Story (To Next City)
                  </h4>
                </div>
                <p className="text-xs text-[#78716C] dark:text-stone-400">
                  How did the author travel from <strong>{cityExpForm.cityName || 'this city'}</strong> to the next destination in {activeState.name}?
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                      Destination City
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Gokarna, Mysuru, Jaipur"
                      value={cityExpForm.nextCityTransition?.destinationCity || ''}
                      onChange={(e) => setCityExpForm({
                        ...cityExpForm,
                        nextCityTransition: {
                          destinationCity: e.target.value,
                          transportMode: cityExpForm.nextCityTransition?.transportMode || 'Bus',
                          distanceOrTime: cityExpForm.nextCityTransition?.distanceOrTime || '',
                          transitionStory: cityExpForm.nextCityTransition?.transitionStory || ''
                        }
                      })}
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                      Transport Mode
                    </label>
                    <select
                      value={cityExpForm.nextCityTransition?.transportMode || 'Bus'}
                      onChange={(e) => setCityExpForm({
                        ...cityExpForm,
                        nextCityTransition: {
                          destinationCity: cityExpForm.nextCityTransition?.destinationCity || '',
                          transportMode: e.target.value as TransportModeType,
                          distanceOrTime: cityExpForm.nextCityTransition?.distanceOrTime || '',
                          transitionStory: cityExpForm.nextCityTransition?.transitionStory || ''
                        }
                      })}
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 font-medium"
                    >
                      <option value="Bus">Local / State Bus</option>
                      <option value="Train">Indian Railways Train</option>
                      <option value="Walking">Walking / Trekking</option>
                      <option value="Hitchhike">Hitchhiking</option>
                      <option value="Ferry">Boat / Ferry</option>
                      <option value="Auto / Cab">Auto / Cab</option>
                      <option value="Bike / Ride">Motorbike / Scooter</option>
                      <option value="Other">Other Transit</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                      Distance / Transit Time
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 140 km • 4 hrs"
                      value={cityExpForm.nextCityTransition?.distanceOrTime || ''}
                      onChange={(e) => setCityExpForm({
                        ...cityExpForm,
                        nextCityTransition: {
                          destinationCity: cityExpForm.nextCityTransition?.destinationCity || '',
                          transportMode: cityExpForm.nextCityTransition?.transportMode || 'Bus',
                          distanceOrTime: e.target.value,
                          transitionStory: cityExpForm.nextCityTransition?.transitionStory || ''
                        }
                      })}
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-stone-400 mb-1.5">
                    On-the-Road Transit Story &amp; Journey Notes
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Describe the journey on the road: the landscapes changing, fellow bus passengers, chai stalls at the bus stop, highway sights..."
                    value={cityExpForm.nextCityTransition?.transitionStory || ''}
                    onChange={(e) => setCityExpForm({
                      ...cityExpForm,
                      nextCityTransition: {
                        destinationCity: cityExpForm.nextCityTransition?.destinationCity || '',
                        transportMode: cityExpForm.nextCityTransition?.transportMode || 'Bus',
                        distanceOrTime: cityExpForm.nextCityTransition?.distanceOrTime || '',
                        transitionStory: e.target.value
                      }
                    })}
                    className="w-full p-3 text-xs sm:text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C]/40 leading-relaxed font-sans"
                  />
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-[#E7E2DA] dark:border-stone-800 bg-stone-50 dark:bg-stone-900/90 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowCityExpModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveCityExpModal}
                className="px-6 py-2 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save City Experience &amp; Transit</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
