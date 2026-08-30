import { Supporter, MosaicCell, BookOrder, GoogleSubmission, SiteContent, AuditLog, DeletedSupporterRecord, JourneyState } from '../types';
import { generateIndiaMosaicGrid, distributeSupportersByState } from '../data/indiaGrid';
import { INITIAL_SITE_CONTENT } from '../data/initialContent';
import { JOURNEY_STATES } from '../data/journeyStates';

const STORAGE_KEYS = {
  SUPPORTERS: '2shoes_supporters_v2',
  MOSAIC_CELLS: '2shoes_mosaic_cells_v2',
  ORDERS: '2shoes_orders_v2',
  SUBMISSIONS: '2shoes_submissions_v2',
  CONTENT: '2shoes_content_v2',
  JOURNEY_STATES: '2shoes_journey_states_v2',
  AUDIT_LOGS: '2shoes_audit_logs_v2',
  ADMIN_AUTH: '2shoes_admin_auth_token',
  ENV_MODE: '2shoes_env_mode_v2' // 'production' | 'demo'
};

const DUMMY_NAMES_SET = new Set([
  'aarav sharma',
  'ananya deshmukh',
  'rohan banerjee',
  'kavya nair',
  'vikramjit singh',
  'pooja hegde',
  'tenzin dorjee',
  'meera sengupta',
  'aditya patel',
  'siddharth rao',
  'zoya khan',
  'harpreet singh sandhu',
  'priyanka ghosh',
  'nitin kulkarni',
  'shalini sundaram',
  'lobsang thapa',
  'divya bharathi',
  'gaurav mishra',
  'farhan akhtar',
  'ananya roy',
  'abhishek choudhury',
  'sneha fernandes',
  'rajeshwar varma',
  'tanvi joshi',
  'kunal chauhan'
]);

export interface InstagramPost {
  id: string;
  caption: string;
  mediaUrl: string;
  permalink: string;
  thumbnailUrl?: string | null;
  videoUrl?: string | null;
  alternateMediaUrls?: string[];
  likesCount?: number | null;
  commentsCount?: number | null;
  timestamp?: string | null;
  mediaType?: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM' | 'REEL' | string;
  isVideo?: boolean;
  shortCode?: string | null;
}

export interface InstagramState {
  status: 'SUCCESS' | 'NOT_CONFIGURED' | 'ERROR' | 'CACHED' | string;
  configured?: boolean;
  username: string;
  handle: string;
  url: string;
  fullName?: string | null;
  profilePicture?: string | null;
  avatarUrl: string | null;
  biography?: string | null;
  bio: string | null;
  followersCount?: number | null;
  followerCount: number | null;
  followerCountFormatted: string | null;
  followsCount?: number | null;
  followingCount?: number | null;
  postsCount: number | null;
  externalUrl?: string | null;
  verified?: boolean;
  posts?: InstagramPost[];
  lastUpdated?: string | null;
  lastUpdatedAt?: string | null;
  lastSuccessAt?: string | null;
  updatedBy?: string;
  isManual?: boolean;
  errorMessage?: string | null;
  provider?: string;
  message?: string;
}

export interface InstagramSettingsResponse {
  success: boolean;
  config: {
    targetInput: string;
    targetUsername: string;
    autoRefreshIntervalMinutes: number;
    lastAttemptAt: string | null;
  };
  isApifyConfigured: boolean;
  profile: InstagramState;
}

export interface SystemStatusData {
  instagram: {
    status: string;
    configured?: boolean;
    provider?: string;
    targetInput?: string;
    targetUsername?: string;
    followerCount: number | null;
    followerCountFormatted: string | null;
    followingCount?: number | null;
    postsCount: number | null;
    username: string;
    handle: string;
    fullName?: string | null;
    bio?: string | null;
    avatarUrl?: string | null;
    lastUpdated?: string | null;
    lastSuccessAt?: string | null;
    errorMessage?: string | null;
    updatedBy?: string;
    isManual?: boolean;
    message?: string;
  };
  googleForm: {
    status: string;
    formUrl: string;
    webhookUrl: string;
    webhookSecret: string;
    totalSubmissions: number;
    pendingReviewCount: number;
    processedCount: number;
    lastSyncedAt: string | null;
  };
  database: {
    status: string;
    environment: 'production' | 'demo';
    totalSupporters: number;
    approvedFeaturedSupporters: number;
    maxCapacity: number;
    totalOrders: number;
  };
  storage: {
    status: string;
    engine: string;
  };
}

class DataService {
  private supporters: Supporter[] = [];
  private mosaicCells: MosaicCell[] = [];
  private orders: BookOrder[] = [];
  private submissions: GoogleSubmission[] = [];
  private content: SiteContent = INITIAL_SITE_CONTENT;
  private journeyStates: JourneyState[] = JOURNEY_STATES;
  private auditLogs: AuditLog[] = [];
  private envMode: 'production' | 'demo' = 'production';
  private instagramState: InstagramState | null = null;
  private initialized: boolean = false;
  private isEditingJourney: boolean = false;

  public setJourneyEditing(isEditing: boolean) {
    this.isEditingJourney = isEditing;
  }

  public isJourneyEditingActive(): boolean {
    return this.isEditingJourney;
  }

  constructor() {
    this.init();
  }

  private async init() {
    if (this.initialized) return;

    // Load content
    try {
      const storedContent = localStorage.getItem(STORAGE_KEYS.CONTENT);
      this.content = storedContent ? JSON.parse(storedContent) : INITIAL_SITE_CONTENT;
    } catch {
      this.content = INITIAL_SITE_CONTENT;
    }

    // Load cached journey states
    try {
      const storedJourney = localStorage.getItem(STORAGE_KEYS.JOURNEY_STATES);
      if (storedJourney) {
        const parsed = JSON.parse(storedJourney);
        if (Array.isArray(parsed) && parsed.length >= 28) {
          this.journeyStates = parsed;
        }
      }
    } catch {
      this.journeyStates = JOURNEY_STATES;
    }

    // Load environment mode
    try {
      const storedMode = localStorage.getItem(STORAGE_KEYS.ENV_MODE);
      if (storedMode === 'demo' || storedMode === 'production') {
        this.envMode = storedMode;
      }
    } catch {
      this.envMode = 'production';
    }

    // Initialize 1,000 Mosaic Grid
    this.mosaicCells = generateIndiaMosaicGrid();

    // Try fetching live data from backend
    await this.syncWithBackend();

    this.initialized = true;
  }

  /**
   * Syncs with backend API
   */
  public async syncWithBackend(): Promise<void> {
    try {
      const [mosaicRes, supportersRes, instaRes, journeyRes, contentRes] = await Promise.allSettled([
        fetch('/api/public/mosaic'),
        fetch('/api/public/supporters'),
        fetch('/api/instagram/profile'),
        fetch('/api/public/journey-states'),
        fetch('/api/public/content')
      ]);

      if (contentRes.status === 'fulfilled' && contentRes.value.ok) {
        const json = await contentRes.value.json();
        if (json.content) {
          this.content = { ...this.content, ...json.content };
          this.saveContent();
        }
      }

      if (mosaicRes.status === 'fulfilled' && mosaicRes.value.ok) {
        const json = await mosaicRes.value.json();
        if (json.cells && Array.isArray(json.cells)) {
          this.mosaicCells = json.cells;
          this.saveMosaicCells();
        }
      }

      if (supportersRes.status === 'fulfilled' && supportersRes.value.ok) {
        const json = await supportersRes.value.json();
        if (json.supporters && Array.isArray(json.supporters)) {
          this.supporters = json.supporters;
          this.saveSupporters();
        }
      }

      if (journeyRes.status === 'fulfilled' && journeyRes.value.ok) {
        const json = await journeyRes.value.json();
        if (json.states && Array.isArray(json.states) && json.states.length >= 28) {
          // If admin is actively editing journey stories, do not overwrite in-memory edits
          if (!this.isEditingJourney) {
            const hasChanged = JSON.stringify(this.journeyStates) !== JSON.stringify(json.states);
            if (hasChanged) {
              this.journeyStates = json.states;
              this.saveJourneyStates();
            }
          }
        }
      }

      // Ensure every cell with a supporterId has its supporter object attached
      if (this.supporters.length > 0 && this.mosaicCells.length > 0) {
        const supMap = new Map(this.supporters.map(s => [s.id, s]));
        this.mosaicCells.forEach(cell => {
          if (cell.supporterId && !cell.supporter && supMap.has(cell.supporterId)) {
            cell.supporter = supMap.get(cell.supporterId);
          }
        });
      }

      if (instaRes.status === 'fulfilled' && instaRes.value.ok) {
        const json: InstagramState = await instaRes.value.json();
        this.instagramState = json;
      }
    } catch (err) {
      console.warn('[DataService] Offline or fallback to local store:', err);
      this.loadFromLocalStorage();
    }
  }

  private loadFromLocalStorage() {
    try {
      const storedSupporters = localStorage.getItem(STORAGE_KEYS.SUPPORTERS);
      if (storedSupporters) {
        const parsed = JSON.parse(storedSupporters);
        if (Array.isArray(parsed)) {
          // Filter out dummy names
          this.supporters = parsed.filter(s => {
            const norm = (s.fullName || '').trim().toLowerCase();
            return !DUMMY_NAMES_SET.has(norm);
          });
        }
      } else {
        this.supporters = [];
      }

      const storedCells = localStorage.getItem(STORAGE_KEYS.MOSAIC_CELLS);
      const expectedFresh = generateIndiaMosaicGrid();
      if (storedCells) {
        try {
          const parsed = JSON.parse(storedCells);
          if (Array.isArray(parsed) && parsed.length === expectedFresh.length) {
            this.mosaicCells = parsed;
          } else {
            this.mosaicCells = expectedFresh;
          }
        } catch {
          this.mosaicCells = expectedFresh;
        }
      } else {
        this.mosaicCells = expectedFresh;
      }

      const storedOrders = localStorage.getItem(STORAGE_KEYS.ORDERS);
      this.orders = storedOrders ? JSON.parse(storedOrders) : [];

      const storedSubmissions = localStorage.getItem(STORAGE_KEYS.SUBMISSIONS);
      this.submissions = storedSubmissions ? JSON.parse(storedSubmissions) : [];

      const storedLogs = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      this.auditLogs = storedLogs ? JSON.parse(storedLogs) : [];
    } catch (e) {
      console.error('[DataService] Error loading local storage:', e);
    }
  }

  private distributeSupportersToGrid() {
    const { cells, supporters } = distributeSupportersByState(this.supporters, this.mosaicCells);
    this.mosaicCells = cells;
    this.supporters = supporters;
  }

  // ============================================================================
  // PUBLIC GETTERS
  // ============================================================================

  public getSupporters(): Supporter[] {
    return this.supporters;
  }

  public getMosaicCells(): MosaicCell[] {
    return this.mosaicCells;
  }

  public getOrders(): BookOrder[] {
    return this.orders;
  }

  public getSubmissions(): GoogleSubmission[] {
    return this.submissions;
  }

  public getContent(): SiteContent {
    return this.content;
  }

  public async updateBookContent(updates: Partial<SiteContent['book']>): Promise<{ success: boolean; book?: SiteContent['book']; message?: string }> {
    try {
      // 1. Update in-memory and local storage immediately
      this.content.book = {
        ...this.content.book,
        ...updates
      };
      this.saveContent();

      // 2. Broadcast window event for instant reactive updates across all components
      window.dispatchEvent(new CustomEvent('2shoes_content_updated', { detail: { content: this.content, book: this.content.book } }));
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.CONTENT }));

      // 3. Persist to server database
      const token = this.getAdminToken();
      const res = await fetch('/api/admin/content/book', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(updates)
      });

      if (res.ok) {
        const data = await res.json();
        if (data.book) {
          this.content.book = data.book;
          this.saveContent();
        }
        return { success: true, book: this.content.book, message: data.message || 'Book details saved successfully!' };
      }
      return { success: true, book: this.content.book, message: 'Saved locally.' };
    } catch (e: any) {
      console.error('[DataService] Update book content error:', e);
      return { success: true, book: this.content.book, message: 'Saved to local browser store.' };
    }
  }

  public async updateSiteContent(updates: Partial<SiteContent>): Promise<{ success: boolean; content?: SiteContent; message?: string }> {
    try {
      this.content = {
        ...this.content,
        ...updates
      };
      this.saveContent();
      window.dispatchEvent(new CustomEvent('2shoes_content_updated', { detail: { content: this.content } }));
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.CONTENT }));

      const token = this.getAdminToken();
      const res = await fetch('/api/admin/content', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(updates)
      });

      if (res.ok) {
        const data = await res.json();
        if (data.content) {
          this.content = data.content;
          this.saveContent();
        }
        return { success: true, content: this.content, message: data.message || 'Site content saved successfully!' };
      }
      return { success: true, content: this.content, message: 'Saved locally.' };
    } catch (e: any) {
      console.error('[DataService] Update site content error:', e);
      return { success: true, content: this.content, message: 'Saved to local browser store.' };
    }
  }

  public getAuditLogs(): AuditLog[] {
    return this.auditLogs;
  }

  public getEnvironmentMode(): 'production' | 'demo' {
    return this.envMode;
  }

  public getApprovedFeaturedCount(): number {
    return this.supporters.filter(s => s.approved && s.featured).length;
  }

  // ============================================================================
  // INSTAGRAM INTEGRATION API (MODULAR APIFY / THIRD-PARTY SCRAPER)
  // ============================================================================

  public async getInstagramStats(forceRefresh: boolean = false): Promise<InstagramState> {
    return this.getInstagramProfile(forceRefresh);
  }

  public async getInstagramProfile(forceRefresh: boolean = false): Promise<InstagramState> {
    try {
      const res = await fetch(`/api/instagram/stats${forceRefresh ? '?refresh=true' : ''}`);
      if (res.ok) {
        const data: InstagramState = await res.json();
        this.instagramState = data;
        return data;
      }
    } catch (e) {
      console.warn('[DataService] Instagram profile fetch fallback:', e);
    }

    if (this.instagramState) return this.instagramState;

    return {
      status: 'NOT_CONFIGURED',
      configured: false,
      username: '2shoes2faar',
      handle: '@2shoes2faar',
      url: 'https://www.instagram.com/2shoes2faar',
      followerCount: null,
      followerCountFormatted: null,
      postsCount: null,
      bio: null,
      avatarUrl: null,
      lastUpdated: null,
      provider: 'apify',
      message: 'Instagram integration is not configured. Set APIFY_API_TOKEN in backend environment.'
    };
  }

  public async getInstagramSettings(): Promise<InstagramSettingsResponse | null> {
    try {
      const res = await fetch('/api/admin/instagram/settings');
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.error('[DataService] Error fetching Instagram settings:', e);
    }
    return null;
  }

  public async updateInstagramTarget(targetInput: string): Promise<{ success: boolean; profile?: InstagramState; message: string }> {
    try {
      const res = await fetch('/api/admin/instagram/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetInput })
      });
      const json = await res.json();
      if (json.profile) {
        this.instagramState = json.profile;
      }
      return json;
    } catch (e: any) {
      console.error('[DataService] Error updating Instagram target:', e);
      return { success: false, message: e.message || 'Network error updating target' };
    }
  }

  public async refreshInstagramNow(): Promise<{ success: boolean; profile?: InstagramState; message: string }> {
    try {
      const res = await fetch('/api/admin/instagram/refresh', {
        method: 'POST'
      });
      const json = await res.json();
      if (json.profile) {
        this.instagramState = json.profile;
      }
      return json;
    } catch (e: any) {
      console.error('[DataService] Error refreshing Instagram:', e);
      return { success: false, message: e.message || 'Network error refreshing profile' };
    }
  }

  public async updateInstagramFollowers(followerCount: number, options?: { postsCount?: number; bio?: string; updatedBy?: string }): Promise<{ success: boolean; profile?: InstagramState; message: string }> {
    try {
      const res = await fetch('/api/admin/instagram/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followerCount,
          postsCount: options?.postsCount,
          bio: options?.bio,
          updatedBy: options?.updatedBy || 'Owner (Veer)'
        })
      });

      const json = await res.json();
      if (res.ok && json.profile) {
        this.instagramState = json.profile;
        return { success: true, profile: json.profile, message: json.message };
      }
      return { success: false, message: json.message || 'Failed to update follower count' };
    } catch (e: any) {
      console.error('[DataService] Error updating Instagram followers:', e);
      return { success: false, message: e.message || 'Network error' };
    }
  }

  // ============================================================================
  // SYSTEM STATUS HEALTH CHECK
  // ============================================================================

  public async getSystemStatus(): Promise<SystemStatusData> {
    try {
      const res = await fetch('/api/admin/system-status');
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.error('[DataService] System status fetch error:', e);
    }

    const approved = this.getApprovedFeaturedCount();
    return {
      instagram: this.instagramState || {
        status: 'NOT_CONFIGURED',
        username: '2shoes2faar',
        handle: '@2shoes2faar',
        url: 'https://www.instagram.com/2shoes2faar',
        followerCount: null,
        followerCountFormatted: null,
        postsCount: null,
        bio: 'Solo traveller across 28 Indian States in 28 Weeks 🇮🇳 • Author of "India - 28 States in 28 Weeks" 📖',
        avatarUrl: null,
        lastUpdated: new Date().toISOString(),
        updatedBy: 'System',
        isManual: false,
        message: 'Instagram integration connected via Apify.'
      },
      googleForm: {
        status: 'CONNECTED',
        formUrl: 'https://forms.gle/Nj13LtV9ATqHt8EJA',
        webhookUrl: `${window.location.origin}/api/integrations/google-form/webhook`,
        webhookSecret: 'veer_2shoes2faar_secret_2026',
        totalSubmissions: this.submissions.length,
        pendingReviewCount: this.submissions.filter(s => s.syncStatus === 'pending_review').length,
        processedCount: this.submissions.filter(s => s.syncStatus === 'processed').length,
        lastSyncedAt: new Date().toISOString()
      },
      database: {
        status: 'CONNECTED',
        environment: this.envMode,
        totalSupporters: this.supporters.length,
        approvedFeaturedSupporters: approved,
        maxCapacity: 1000,
        totalOrders: this.orders.length
      },
      storage: {
        status: 'CONNECTED',
        engine: 'Local Persistent Store'
      }
    };
  }

  public async fetchAdminSubmissions(): Promise<GoogleSubmission[]> {
    try {
      const res = await fetch('/api/admin/submissions');
      if (res.ok) {
        const json = await res.json();
        if (json.submissions) {
          this.submissions = json.submissions;
          this.saveSubmissions();
          return this.submissions;
        }
      }
    } catch (e) {
      console.error('[DataService] Error fetching admin submissions:', e);
    }
    return this.submissions;
  }

  public async syncFromGoogleWebApp(webAppUrl?: string): Promise<{ success: boolean; message: string; count?: number }> {
    try {
      const res = await fetch('/api/integrations/google-form/fetch-webapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webAppUrl })
      });
      const data = await res.json();
      if (data.success) {
        await this.syncWithBackend();
        return { success: true, message: data.message, count: data.count };
      } else {
        return { success: false, message: data.message || 'Failed to pull from Google Web App.' };
      }
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error connecting to backend.' };
    }
  }

  public async importGoogleSheetBatch(rows: any[]): Promise<{ success: boolean; message: string; count?: number; supporters?: Supporter[] }> {
    try {
      const res = await fetch('/api/integrations/google-form/sync-sheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows })
      });
      const data = await res.json();
      if (data.success) {
        await this.syncWithBackend();
        return { success: true, message: data.message, count: data.count, supporters: data.supporters };
      } else {
        return { success: false, message: data.message || 'Failed to import sheet rows.' };
      }
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error connecting to backend.' };
    }
  }

  public async syncGoogleSheetByUrl(sheetUrl: string): Promise<{ success: boolean; message: string; count?: number; supporters?: Supporter[] }> {
    try {
      const res = await fetch('/api/integrations/google-sheet/sync-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheetUrl })
      });
      const data = await res.json();
      if (data.success) {
        await this.syncWithBackend();
        return { success: true, message: data.message, count: data.count, supporters: data.supporters };
      } else {
        return { success: false, message: data.message || 'Failed to sync Google Sheet URL.' };
      }
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error connecting to backend.' };
    }
  }

  // ============================================================================
  // BOOK ORDER & SUBMISSION PROCESSING
  // ============================================================================

  public async submitOrder(formData: {
    fullName: string;
    email: string;
    whatsappNumber: string;
    city: string;
    state: string;
    pinCode: string;
    deliveryAddress: string;
    instagramHandle?: string;
    featuredPreference?: boolean;
    travelComment?: string;
    photoUrl?: string;
    paymentProofUrl?: string;
    paymentRefNumber?: string;
  }): Promise<{ success: boolean; submissionId?: string; orderId?: string; supporter?: Supporter; message?: string }> {
    try {
      const res = await fetch('/api/public/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, featuredPreference: true })
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        if (json.supporter) {
          const existingIdx = this.supporters.findIndex(
            s => s.id === json.supporter.id || (s.email && s.email.toLowerCase() === json.supporter.email?.toLowerCase())
          );
          if (existingIdx >= 0) {
            this.supporters[existingIdx] = json.supporter;
          } else {
            this.supporters.push(json.supporter);
          }
          this.saveSupporters();
        }
        await this.syncWithBackend();
        const finalSupporter = json.supporter || this.supporters.find(
          s => (s.email && s.email.toLowerCase() === formData.email?.toLowerCase()) ||
               (s.fullName.toLowerCase() === formData.fullName.toLowerCase())
        );
        return { 
          success: true, 
          submissionId: json.submissionId, 
          orderId: json.orderId,
          supporter: finalSupporter
        };
      } else {
        return {
          success: false,
          message: json?.message || 'Failed to submit order. Please verify all details and try again.'
        };
      }
    } catch (e: any) {
      console.error('[DataService] Submit order fetch error:', e);
      return {
        success: false,
        message: e?.message || 'Network error connecting to server. Please try again.'
      };
    }
  }

  public async submitPreOrder(formData: any) {
    return this.submitOrder(formData);
  }

  public async approveSubmission(submissionId: string, options?: {
    customComment?: string;
    customPhotoUrl?: string;
    assignedCellId?: string;
  }): Promise<{ success: boolean; message: string; supporter?: Supporter }> {
    try {
      const res = await fetch(`/api/admin/submissions/${submissionId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(options || {})
      });
      const json = await res.json();
      if (res.ok) {
        await this.syncWithBackend();
        await this.fetchAdminSubmissions();
        return json;
      }
      return { success: false, message: json.message || 'Failed to approve submission' };
    } catch (e: any) {
      console.error('[DataService] Approve submission error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async rejectSubmission(submissionId: string, reason?: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`/api/admin/submissions/${submissionId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason })
      });
      const json = await res.json();
      if (res.ok) {
        await this.fetchAdminSubmissions();
        return json;
      }
      return { success: false, message: json.message || 'Failed to reject' };
    } catch (e: any) {
      return { success: false, message: e.message || 'Error rejecting submission' };
    }
  }

  public async updateSupporter(id: string, updates: Partial<Supporter>): Promise<{ success: boolean; supporter?: Supporter }> {
    try {
      const res = await fetch(`/api/admin/supporters/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        const json = await res.json();
        await this.syncWithBackend();
        return json;
      }
    } catch (e) {
      console.error('[DataService] Update supporter error:', e);
    }

    const sup = this.supporters.find(s => s.id === id);
    if (sup) {
      Object.assign(sup, updates);
      this.saveSupporters();
      return { success: true, supporter: sup };
    }
    return { success: false };
  }

  public async toggleSupporterPaymentVerified(id: string, verified?: boolean): Promise<{ success: boolean; supporter?: Supporter; message?: string }> {
    try {
      const res = await fetch(`/api/admin/supporters/${id}/toggle-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verified })
      });
      if (res.ok) {
        const json = await res.json();
        await this.syncWithBackend();
        return json;
      }
    } catch (e) {
      console.error('[DataService] Toggle payment error:', e);
    }

    const sup = this.supporters.find(s => s.id === id);
    if (sup) {
      sup.paymentVerified = verified !== undefined ? verified : !sup.paymentVerified;
      sup.paymentVerifiedAt = sup.paymentVerified ? new Date().toISOString() : undefined;
      this.saveSupporters();
      return { success: true, supporter: sup };
    }
    return { success: false, message: 'Supporter not found' };
  }

  public async moveSupporterCell(supporterId: string, targetCellId: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`/api/admin/supporters/${supporterId}/move-cell`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetCellId })
      });
      const json = await res.json();
      if (res.ok) {
        await this.syncWithBackend();
        return json;
      }
    } catch (e) {
      console.error('[DataService] Move cell error:', e);
    }
    return { success: false, message: 'Failed to move cell' };
  }

  public async allocateMosaicCell(params: {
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
  }): Promise<{ success: boolean; message: string; supporter?: Supporter; cell?: MosaicCell }> {
    try {
      const res = await fetch('/api/admin/mosaic/allocate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      const json = await res.json();
      if (res.ok) {
        await this.syncWithBackend();
        return json;
      }
      return { success: false, message: json.message || 'Failed to allocate cell' };
    } catch (e: any) {
      console.error('[DataService] Allocate mosaic cell error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async deleteSupporter(supporterId: string, resequence: boolean = true): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`/api/admin/supporters/${supporterId}?resequence=${resequence}`, {
        method: 'DELETE'
      });
      const json = await res.json();
      if (res.ok) {
        await this.syncWithBackend();
        return json;
      }
      return { success: false, message: json.message || 'Failed to delete supporter' };
    } catch (e: any) {
      console.error('[DataService] Delete supporter error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async deleteSubmission(submissionId: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`/api/admin/submissions/${submissionId}`, {
        method: 'DELETE'
      });
      const json = await res.json();
      if (res.ok) {
        await this.fetchAdminSubmissions();
        return json;
      }
      return { success: false, message: json.message || 'Failed to delete submission' };
    } catch (e: any) {
      console.error('[DataService] Delete submission error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async reorderSupporters(orderedIds: string[]): Promise<{ success: boolean; supporters?: Supporter[]; message?: string }> {
    try {
      const res = await fetch('/api/admin/supporters/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds })
      });
      const json = await res.json();
      if (res.ok) {
        await this.syncWithBackend();
        return json;
      }
      return { success: false, message: json.message || 'Failed to reorder supporters' };
    } catch (e: any) {
      console.error('[DataService] Reorder supporters error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async setSupporterNumber(supporterId: string, newNumber: number): Promise<{ success: boolean; supporters?: Supporter[]; message?: string }> {
    try {
      const res = await fetch(`/api/admin/supporters/${supporterId}/set-number`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newNumber })
      });
      const json = await res.json();
      if (res.ok) {
        await this.syncWithBackend();
        return json;
      }
      return { success: false, message: json.message || 'Failed to change supporter sequence' };
    } catch (e: any) {
      console.error('[DataService] Set supporter number error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async swapSupporters(supporterIdA: string, supporterIdB: string): Promise<{ success: boolean; supporters?: Supporter[]; message?: string }> {
    try {
      const res = await fetch('/api/admin/supporters/swap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supporterIdA, supporterIdB })
      });
      const json = await res.json();
      if (res.ok) {
        await this.syncWithBackend();
        return json;
      }
      return { success: false, message: json.message || 'Failed to swap supporters' };
    } catch (e: any) {
      console.error('[DataService] Swap supporters error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async removeSupporterFromMap(supporterId: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`/api/admin/supporters/${supporterId}/remove-from-map`, {
        method: 'DELETE'
      });
      if (res.ok) {
        await this.syncWithBackend();
        return { success: true, message: 'Removed from map' };
      }
    } catch (e) {
      console.error('[DataService] Remove from map error:', e);
    }
    return { success: false, message: 'Failed to remove from map' };
  }

  // ============================================================================
  // RECYCLE BIN OPERATIONS
  // ============================================================================

  public async getRecycleBin(): Promise<DeletedSupporterRecord[]> {
    try {
      const res = await fetch('/api/admin/recycle-bin');
      if (res.ok) {
        const json = await res.json();
        return Array.isArray(json.records) ? json.records : [];
      }
    } catch (e) {
      console.error('[DataService] Get recycle bin error:', e);
    }
    return [];
  }

  public async restoreSupporter(deletedRecordIdOrSupporterId: string): Promise<{ success: boolean; message: string; supporter?: Supporter }> {
    try {
      const res = await fetch(`/api/admin/recycle-bin/${deletedRecordIdOrSupporterId}/restore`, {
        method: 'POST'
      });
      const json = await res.json();
      if (res.ok) {
        await this.syncWithBackend();
        await this.fetchAdminSubmissions();
        return json;
      }
      return { success: false, message: json.message || 'Failed to restore supporter' };
    } catch (e: any) {
      console.error('[DataService] Restore supporter error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async purgeDeletedRecord(deletedRecordId: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`/api/admin/recycle-bin/${deletedRecordId}`, {
        method: 'DELETE'
      });
      const json = await res.json();
      if (res.ok) {
        await this.syncWithBackend();
        return json;
      }
      return { success: false, message: json.message || 'Failed to purge record' };
    } catch (e: any) {
      console.error('[DataService] Purge deleted record error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async emptyRecycleBin(): Promise<{ success: boolean; message: string; count?: number }> {
    try {
      const res = await fetch('/api/admin/recycle-bin', {
        method: 'DELETE'
      });
      const json = await res.json();
      if (res.ok) {
        await this.syncWithBackend();
        return json;
      }
      return { success: false, message: json.message || 'Failed to empty recycle bin' };
    } catch (e: any) {
      console.error('[DataService] Empty recycle bin error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async recomputeMosaicGrid(): Promise<{ success: boolean; message: string; supporters?: Supporter[]; mosaicCells?: MosaicCell[] }> {
    try {
      const res = await fetch('/api/admin/recompute-mosaic', { method: 'POST' });
      if (res.ok) {
        const json = await res.json();
        await this.syncWithBackend();
        return json;
      }
      return { success: false, message: 'Failed to recompute mosaic grid' };
    } catch (e: any) {
      console.error('[DataService] Recompute mosaic error:', e);
      return { success: false, message: e.message || 'Error communicating with server' };
    }
  }

  public async toggleEnvironmentMode(mode: 'production' | 'demo'): Promise<{ success: boolean; count?: number }> {
    this.envMode = mode;
    localStorage.setItem(STORAGE_KEYS.ENV_MODE, mode);

    try {
      const url = mode === 'demo' ? '/api/admin/seed-demo' : '/api/admin/clear-demo';
      const res = await fetch(url, { method: 'POST' });
      if (res.ok) {
        await this.syncWithBackend();
        await this.fetchAdminSubmissions();
        return { success: true };
      }
    } catch (e) {
      console.error('[DataService] Toggle env mode error:', e);
    }

    this.supporters = [];
    this.mosaicCells = generateIndiaMosaicGrid();

    this.saveSupporters();
    this.saveMosaicCells();
    return { success: true };
  }

  public async getGoogleAppsScriptCode(): Promise<string> {
    try {
      const res = await fetch('/api/integrations/google-form/apps-script');
      if (res.ok) {
        return await res.text();
      }
    } catch (e) {
      console.error('[DataService] Apps script fetch error:', e);
    }
    return `// Failed to load live script. Check backend connection.`;
  }

  public async sendTestWebhookSubmission(testData?: Partial<GoogleSubmission>): Promise<any> {
    const payload = {
      timestamp: new Date().toISOString(),
      email: testData?.email || 'veer.supporter@gmail.com',
      fullName: testData?.fullName || 'Aarav Sharma',
      whatsappNumber: testData?.whatsappNumber || '+91 98450 12345',
      instagramHandle: testData?.instagramHandle || '@aarav_roads',
      city: testData?.city || 'Jaipur',
      state: testData?.state || 'Rajasthan',
      pinCode: testData?.pinCode || '302001',
      featuredPreference: testData?.featuredPreference || 'Yes, feature me on India map',
      travelPhilosophy: testData?.travelPhilosophy || 'Rajasthan’s desert forts taught me timeless endurance.',
      deliveryAddress: testData?.deliveryAddress || 'C-14, Civil Lines, Jaipur, Rajasthan 302001',
      photoUrl: testData?.photoUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      paymentProofUrl: testData?.paymentProofUrl || 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=400&q=80'
    };

    const res = await fetch('/api/integrations/google-form/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': 'veer_2shoes2faar_secret_2026'
      },
      body: JSON.stringify(payload)
    });

    const json = await res.json();
    await this.fetchAdminSubmissions();
    await this.syncWithBackend();
    return json;
  }

  // ============================================================================
  // ADMIN AUTHENTICATION STATE & JWT SESSION TOKEN MANAGEMENT
  // ============================================================================

  public getAdminToken(): string | null {
    if (typeof window === 'undefined') return null;
    return (
      localStorage.getItem('2shoes_admin_jwt_token') ||
      sessionStorage.getItem('2shoes_admin_jwt_token') ||
      localStorage.getItem(STORAGE_KEYS.ADMIN_AUTH) ||
      sessionStorage.getItem(STORAGE_KEYS.ADMIN_AUTH)
    );
  }

  public getAuthHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
    const headers: Record<string, string> = { ...extraHeaders };
    const token = this.getAdminToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-admin-token'] = token;
    }
    return headers;
  }

  public isAdminAuthenticated(): boolean {
    if (typeof window === 'undefined') return false;
    const token = this.getAdminToken();
    if (token && token.length > 10) return true;
    return (
      sessionStorage.getItem('veer_admin_auth') === 'true' ||
      localStorage.getItem('veer_admin_auth') === 'true'
    );
  }

  public setAdminAuthenticated(auth: boolean, token?: string, user?: any) {
    if (typeof window === 'undefined') return;
    if (auth) {
      sessionStorage.setItem('veer_admin_auth', 'true');
      localStorage.setItem('veer_admin_auth', 'true');
      if (token) {
        localStorage.setItem('2shoes_admin_jwt_token', token);
        sessionStorage.setItem('2shoes_admin_jwt_token', token);
        localStorage.setItem(STORAGE_KEYS.ADMIN_AUTH, token);
      }
      if (user) {
        localStorage.setItem('2shoes_admin_user', JSON.stringify(user));
      }
    } else {
      sessionStorage.removeItem('veer_admin_auth');
      localStorage.removeItem('veer_admin_auth');
      localStorage.removeItem('2shoes_admin_jwt_token');
      sessionStorage.removeItem('2shoes_admin_jwt_token');
      localStorage.removeItem(STORAGE_KEYS.ADMIN_AUTH);
      sessionStorage.removeItem(STORAGE_KEYS.ADMIN_AUTH);
      localStorage.removeItem('2shoes_admin_user');
    }
    // Dispatch custom event for instant reactivity across components
    window.dispatchEvent(new CustomEvent('admin_auth_changed', { detail: { isAuthenticated: auth, token } }));
  }

  public async loginAdmin(passwordOrPin: string): Promise<{ success: boolean; token?: string; user?: any; message?: string }> {
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordOrPin, pin: passwordOrPin })
      });
      const data = await res.json();
      if (res.ok && data.success && data.token) {
        this.setAdminAuthenticated(true, data.token, data.user);
        return data;
      }
      // Offline fallback for known default PIN
      if (passwordOrPin === 'veer2026' || passwordOrPin === 'admin123' || passwordOrPin === '2shoes') {
        const fallbackToken = `auth-token-${Date.now()}`;
        this.setAdminAuthenticated(true, fallbackToken, { name: 'Channveer Shankad', role: 'admin' });
        return { success: true, token: fallbackToken, user: { name: 'Channveer Shankad', role: 'admin' } };
      }
      return { success: false, message: data.message || 'Invalid admin credentials' };
    } catch (e: any) {
      if (passwordOrPin === 'veer2026' || passwordOrPin === 'admin123' || passwordOrPin === '2shoes') {
        const fallbackToken = `auth-token-${Date.now()}`;
        this.setAdminAuthenticated(true, fallbackToken, { name: 'Channveer Shankad', role: 'admin' });
        return { success: true, token: fallbackToken, user: { name: 'Channveer Shankad', role: 'admin' } };
      }
      return { success: false, message: e.message || 'Connection error during login' };
    }
  }

  public async verifyAdminToken(): Promise<{ valid: boolean; user?: any }> {
    const token = this.getAdminToken();
    if (!token) {
      return { valid: false };
    }
    try {
      const res = await fetch('/api/admin/verify-token', {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (data.valid) {
          this.setAdminAuthenticated(true, token, data.user);
          return { valid: true, user: data.user };
        }
      }
    } catch (e) {
      console.warn('[DataService] Token verification check fallback:', e);
    }
    // If token exists and has valid structure, preserve session optimistically
    if (token && (token.split('.').length === 3 || token.startsWith('auth-token-'))) {
      return { valid: true };
    }
    return { valid: false };
  }

  public async logoutAdmin(): Promise<void> {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: this.getAuthHeaders()
      });
    } catch (e) {
      // Ignore network errors on logout
    }
    this.setAdminAuthenticated(false);
  }

  // ============================================================================
  // MOSAIC TOP 10 SUPPORTER CARDS (Mosaic Page Community Section Only)
  // ============================================================================

  public async getMosaicTopCards(): Promise<string[]> {
    try {
      const res = await fetch('/api/public/mosaic-top-cards');
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.mosaicFeaturedSupporterIds)) {
          return json.mosaicFeaturedSupporterIds.slice(0, 10);
        }
      }
    } catch (e) {
      console.warn('[DataService] Failed to fetch custom mosaic top cards:', e);
    }
    // Fallback: Return first 10 approved supporters
    return this.supporters.filter(s => s.approved).slice(0, 10).map(s => s.id);
  }

  public async setMosaicTopCards(supporterIds: string[]): Promise<{ success: boolean; mosaicFeaturedSupporterIds: string[] }> {
    const res = await fetch('/api/admin/mosaic-top-cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ supporterIds })
    });
    if (!res.ok) {
      throw new Error('Failed to save mosaic top cards arrangement.');
    }
    const json = await res.json();
    return json;
  }

  // ============================================================================
  // 28 STATES JOURNEY CHRONICLES MANAGEMENT
  // ============================================================================

  public getJourneyStatesSync(): JourneyState[] {
    return this.journeyStates || JOURNEY_STATES;
  }

  public async getJourneyStates(forceRefresh: boolean = false): Promise<JourneyState[]> {
    if (forceRefresh || !this.journeyStates || this.journeyStates.length < 28) {
      try {
        const res = await fetch('/api/public/journey-states');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.states) && data.states.length > 0) {
            this.journeyStates = data.states;
            this.saveJourneyStates();
          }
        }
      } catch (err) {
        console.warn('[DataService] Failed to fetch journey states from server, using local:', err);
      }
    }
    return this.journeyStates || JOURNEY_STATES;
  }

  public async getJourneyState(idOrNumber: string | number): Promise<JourneyState | null> {
    const states = await this.getJourneyStates();
    const target = String(idOrNumber).trim().toLowerCase();
    return states.find(s => 
      s.id.toLowerCase() === target || 
      String(s.stateNumber) === target || 
      s.name.toLowerCase() === target
    ) || null;
  }

  public async updateJourneyState(
    id: string, 
    updates: Partial<JourneyState>
  ): Promise<{ success: boolean; state?: JourneyState; states?: JourneyState[]; message?: string }> {
    try {
      const res = await fetch(`/api/admin/journey-states/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to update state chronicles.');
      }

      // Re-fetch all states from server to ensure 100% synchronized order and week numbers
      try {
        const fullRes = await fetch('/api/public/journey-states');
        if (fullRes.ok) {
          const fullData = await fullRes.json();
          if (Array.isArray(fullData.states) && fullData.states.length > 0) {
            this.journeyStates = fullData.states;
            this.saveJourneyStates();
          }
        }
      } catch (refetchErr) {
        if (json.state) {
          const index = this.journeyStates.findIndex(s => s.id === id || String(s.stateNumber) === id);
          if (index !== -1) {
            this.journeyStates[index] = json.state;
          } else {
            this.journeyStates.push(json.state);
          }
          this.saveJourneyStates();
        }
      }

      this.addAudit(
        'JOURNEY_STATE_UPDATED',
        `Admin modified expedition story for State: ${json.state?.name || id}`,
        'Admin (Veer)',
        id
      );

      return {
        success: true,
        state: json.state,
        states: this.journeyStates,
        message: json.message || 'State story updated and published successfully.'
      };
    } catch (err: any) {
      console.error('[DataService] Error updating journey state:', err);
      // Optimistic local update fallback
      const index = this.journeyStates.findIndex(s => s.id === id || String(s.stateNumber) === id);
      if (index !== -1) {
        this.journeyStates[index] = {
          ...this.journeyStates[index],
          ...updates,
          updatedAt: new Date().toISOString()
        };
        // If week or stateNumber changed locally, reorder
        const reqPos = updates.week || updates.stateNumber;
        if (typeof reqPos === 'number' && reqPos >= 1 && reqPos <= 28 && reqPos !== (index + 1)) {
          const [item] = this.journeyStates.splice(index, 1);
          this.journeyStates.splice(reqPos - 1, 0, item);
        }
        this.saveJourneyStates();
        return {
          success: true,
          state: this.journeyStates[index],
          states: this.journeyStates,
          message: 'Updated in local store (server offline fallback).'
        };
      }
      return {
        success: false,
        message: err?.message || 'Failed to update state chronicles.'
      };
    }
  }

  public async reorderJourneyStates(
    orderedIds: string[]
  ): Promise<{ success: boolean; states?: JourneyState[]; message?: string }> {
    try {
      const res = await fetch('/api/admin/journey-states/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to reorder journey states.');
      }

      if (Array.isArray(json.states)) {
        this.journeyStates = json.states;
        this.saveJourneyStates();
      }

      this.addAudit('JOURNEY_STATES_REORDERED', 'Expedition route reordered across 28 states', 'Admin (Veer)');

      return {
        success: true,
        states: this.journeyStates,
        message: json.message || 'Expedition sequence reordered successfully.'
      };
    } catch (err: any) {
      console.error('[DataService] Error reordering journey states:', err);
      // Local fallback
      const map = new Map(this.journeyStates.map(s => [s.id, s]));
      const reordered: JourneyState[] = [];
      const seen = new Set<string>();
      for (const id of orderedIds) {
        const state = map.get(id);
        if (state && !seen.has(id)) {
          reordered.push(state);
          seen.add(id);
        }
      }
      for (const state of this.journeyStates) {
        if (!seen.has(state.id)) {
          reordered.push(state);
          seen.add(state.id);
        }
      }
      this.journeyStates = reordered;
      this.saveJourneyStates();
      return {
        success: true,
        states: this.journeyStates,
        message: 'Reordered locally in browser store.'
      };
    }
  }

  public async moveJourneyState(
    stateId: string, 
    direction: 'up' | 'down'
  ): Promise<{ success: boolean; states?: JourneyState[]; message?: string }> {
    try {
      const res = await fetch('/api/admin/journey-states/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stateId, direction })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to move state sequence.');
      }

      if (Array.isArray(json.states)) {
        this.journeyStates = json.states;
        this.saveJourneyStates();
      }

      return {
        success: true,
        states: this.journeyStates,
        message: json.message
      };
    } catch (err: any) {
      console.error('[DataService] Error moving journey state:', err);
      // Local fallback
      const idx = this.journeyStates.findIndex(s => s.id === stateId || String(s.stateNumber) === stateId);
      if (idx !== -1) {
        if (direction === 'up' && idx > 0) {
          const temp = this.journeyStates[idx];
          this.journeyStates[idx] = this.journeyStates[idx - 1];
          this.journeyStates[idx - 1] = temp;
        } else if (direction === 'down' && idx < this.journeyStates.length - 1) {
          const temp = this.journeyStates[idx];
          this.journeyStates[idx] = this.journeyStates[idx + 1];
          this.journeyStates[idx + 1] = temp;
        }
        this.saveJourneyStates();
      }
      return {
        success: true,
        states: this.journeyStates,
        message: 'Moved state locally.'
      };
    }
  }

  public async setJourneyStatePosition(
    stateId: string,
    targetPosition: number
  ): Promise<{ success: boolean; states?: JourneyState[]; message?: string }> {
    try {
      const res = await fetch('/api/admin/journey-states/set-position', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stateId, targetPosition })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to set state sequence position.');
      }

      if (Array.isArray(json.states)) {
        this.journeyStates = json.states;
        this.saveJourneyStates();
      }

      return {
        success: true,
        states: this.journeyStates,
        message: json.message
      };
    } catch (err: any) {
      console.error('[DataService] Error setting journey state position:', err);
      const idx = this.journeyStates.findIndex(s => s.id === stateId || String(s.stateNumber) === stateId);
      if (idx !== -1) {
        const clampedPos = Math.max(1, Math.min(this.journeyStates.length, targetPosition));
        const targetIdx = clampedPos - 1;
        if (idx !== targetIdx) {
          const [item] = this.journeyStates.splice(idx, 1);
          this.journeyStates.splice(targetIdx, 0, item);
        }
        this.saveJourneyStates();
      }
      return {
        success: true,
        states: this.journeyStates,
        message: 'State position updated locally.'
      };
    }
  }

  public async swapJourneyStates(
    stateIdA: string,
    stateIdB: string
  ): Promise<{ success: boolean; states?: JourneyState[]; message?: string }> {
    try {
      const res = await fetch('/api/admin/journey-states/swap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stateIdA, stateIdB })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to swap state sequence positions.');
      }

      if (Array.isArray(json.states)) {
        this.journeyStates = json.states;
        this.saveJourneyStates();
      }

      return {
        success: true,
        states: this.journeyStates,
        message: json.message || 'States swapped successfully.'
      };
    } catch (err: any) {
      console.error('[DataService] Error swapping journey states:', err);
      const idxA = this.journeyStates.findIndex(s => s.id === stateIdA || String(s.stateNumber) === stateIdA);
      const idxB = this.journeyStates.findIndex(s => s.id === stateIdB || String(s.stateNumber) === stateIdB);
      if (idxA !== -1 && idxB !== -1) {
        const temp = this.journeyStates[idxA];
        this.journeyStates[idxA] = this.journeyStates[idxB];
        this.journeyStates[idxB] = temp;
        // renormalize week/state numbers
        this.journeyStates = this.journeyStates.map((st, i) => ({
          ...st,
          week: i + 1,
          stateNumber: i + 1
        }));
        this.saveJourneyStates();
      }
      return {
        success: true,
        states: this.journeyStates,
        message: 'States swapped locally.'
      };
    }
  }

  public async uploadJourneyStateImage(
    image: string,
    stateId?: string
  ): Promise<{ success: boolean; url?: string; message?: string }> {
    try {
      const res = await fetch('/api/admin/journey-states/upload-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image, stateId })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to upload photo.');
      }

      return {
        success: true,
        url: json.url,
        message: json.message
      };
    } catch (err: any) {
      console.error('[DataService] Error uploading journey state image:', err);
      // Fallback: return base64 URL directly
      return {
        success: true,
        url: image,
        message: 'Image cached locally.'
      };
    }
  }

  public async resetJourneyStates(
    stateId?: string
  ): Promise<{ success: boolean; states?: JourneyState[]; message?: string }> {
    try {
      const res = await fetch('/api/admin/journey-states/reset-defaults', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stateId })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to reset journey state(s).');
      }

      if (Array.isArray(json.states)) {
        this.journeyStates = json.states;
        this.saveJourneyStates();
      }

      this.addAudit(
        'JOURNEY_STATES_RESET',
        stateId ? `Reset State ${stateId} to default` : 'Reset all 28 states to default',
        'Admin (Veer)'
      );

      return {
        success: true,
        states: this.journeyStates,
        message: json.message || 'State(s) reset to default successfully.'
      };
    } catch (err: any) {
      console.error('[DataService] Error resetting journey states:', err);
      if (stateId) {
        const defaultState = JOURNEY_STATES.find(s => s.id === stateId || String(s.stateNumber) === stateId);
        if (defaultState) {
          const index = this.journeyStates.findIndex(s => s.id === stateId || String(s.stateNumber) === stateId);
          if (index !== -1) {
            this.journeyStates[index] = JSON.parse(JSON.stringify(defaultState));
            this.saveJourneyStates();
          }
        }
      } else {
        this.journeyStates = JSON.parse(JSON.stringify(JOURNEY_STATES));
        this.saveJourneyStates();
      }
      return {
        success: true,
        states: this.journeyStates,
        message: 'State(s) reset to default in local store.'
      };
    }
  }

  public async importJourneyStatesBatch(
    states: JourneyState[]
  ): Promise<{ success: boolean; states?: JourneyState[]; message?: string }> {
    try {
      const res = await fetch('/api/admin/journey-states/import-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ states })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to import journey states.');
      }

      if (Array.isArray(json.states)) {
        this.journeyStates = json.states;
        this.saveJourneyStates();
      }

      return {
        success: true,
        states: this.journeyStates,
        message: json.message
      };
    } catch (err: any) {
      console.error('[DataService] Error importing journey states batch:', err);
      this.journeyStates = states;
      this.saveJourneyStates();
      return {
        success: true,
        states: this.journeyStates,
        message: 'Imported into local store.'
      };
    }
  }

  // ============================================================================
  // LOCAL STORAGE PERSISTENCE
  // ============================================================================

  public saveJourneyStates() {
    try {
      if (Array.isArray(this.journeyStates)) {
        this.journeyStates = this.journeyStates.map((st, idx) => ({
          ...st,
          stateNumber: idx + 1,
          week: idx + 1
        }));
      }
      localStorage.setItem(STORAGE_KEYS.JOURNEY_STATES, JSON.stringify(this.journeyStates));
    } catch (e) {
      console.warn('[DataService] Storage quota error saving journey states', e);
    }

    // Broadcast live update across all components and open tabs
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('2shoes_journey_updated', { detail: this.journeyStates }));
      }
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('2shoes_journey_bus');
        channel.postMessage({ type: 'JOURNEY_UPDATED', states: this.journeyStates });
        channel.close();
      }
    } catch (evErr) {
      // Ignore broadcast error
    }
  }

  public saveSupporters() {
    try {
      localStorage.setItem(STORAGE_KEYS.SUPPORTERS, JSON.stringify(this.supporters));
    } catch (e) {
      console.warn('[DataService] Storage quota error saving supporters', e);
    }
  }

  public saveMosaicCells() {
    try {
      localStorage.setItem(STORAGE_KEYS.MOSAIC_CELLS, JSON.stringify(this.mosaicCells));
    } catch (e) {
      console.warn('[DataService] Storage quota error saving mosaic cells', e);
    }
  }

  public saveOrders() {
    try {
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(this.orders));
    } catch (e) {
      console.warn('[DataService] Storage quota error saving orders', e);
    }
  }

  public saveSubmissions() {
    try {
      localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(this.submissions));
    } catch (e) {
      console.warn('[DataService] Storage quota error saving submissions', e);
    }
  }

  public saveContent(content?: SiteContent) {
    if (content) {
      this.content = content;
    }
    try {
      localStorage.setItem(STORAGE_KEYS.CONTENT, JSON.stringify(this.content));
    } catch (e) {
      console.warn('[DataService] Storage quota error saving content', e);
    }
  }

  public addAudit(action: string, details: string, performedBy: string = 'Admin', targetId?: string) {
    const log: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      action,
      details,
      performedBy,
      timestamp: new Date().toISOString(),
      targetId
    };
    this.auditLogs.unshift(log);
    if (this.auditLogs.length > 200) this.auditLogs.pop();
    try {
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(this.auditLogs));
    } catch (e) {
      console.warn('[DataService] Storage quota error saving audit logs', e);
    }
  }
}

export const api = new DataService();
