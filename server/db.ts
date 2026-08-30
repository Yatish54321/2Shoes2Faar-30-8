import fs from 'fs';
import path from 'path';
import { Supporter, MosaicCell, BookOrder, GoogleSubmission, AuditLog, DeletedSupporterRecord, JourneyState, SiteContent } from '../src/types';
import { generateIndiaMosaicGrid, distributeSupportersByState, getRegionForLocation } from '../src/data/indiaGrid';
import { resolveIndianState } from '../src/utils/stateUtils';
import { JOURNEY_STATES } from '../src/data/journeyStates';
import { INITIAL_SITE_CONTENT } from '../src/data/initialContent';
import { saveBase64Media } from './mediaStorage';

const DB_FILE_PATH = path.join(process.cwd(), 'server_data_store.json');

const DUMMY_SEED_NAMES = new Set([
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

const DUMMY_SEED_EMAILS = new Set([
  'aarav.sharma@gmail.com',
  'ananya.d@outlook.com',
  'rohan.banerjee@gmail.com',
  'kavya.nair@gmail.com',
  'vikram.singh@yahoo.com',
  'pooja.hegde@gmail.com',
  'tenzin.dorjee@gmail.com',
  'meera.sengupta@gmail.com',
  'aditya.patel@gmail.com',
  'sid.rao@gmail.com',
  'zoya.khan@gmail.com',
  'harpreet.sandhu@gmail.com',
  'priyanka.ghosh@gmail.com',
  'nitin.kulkarni@gmail.com',
  'shalini.s@gmail.com',
  'lobsang.t@gmail.com',
  'divya.b@gmail.com',
  'gaurav.mishra@gmail.com',
  'farhan.s@gmail.com',
  'ananya.roy@gmail.com',
  'abhi.c@gmail.com',
  'sneha.f@gmail.com',
  'rajeshwar.varma@gmail.com',
  'tanvi.joshi@gmail.com',
  'kunal.c@gmail.com',
  'supporter.test@example.com'
]);

export interface InstagramConfig {
  targetInput: string;
  targetUsername: string;
  autoRefreshIntervalMinutes: number;
  lastAttemptAt: string | null;
}

import { NormalizedInstagramPost } from './instagramProvider';

export interface InstagramProfile {
  status: 'SUCCESS' | 'NOT_CONFIGURED' | 'ERROR' | 'CACHED';
  configured: boolean;
  username: string;
  handle: string;
  url: string;
  fullName: string | null;
  followerCount: number | null;
  followerCountFormatted: string | null;
  followingCount: number | null;
  postsCount: number | null;
  bio: string | null;
  avatarUrl: string | null;
  externalUrl?: string | null;
  verified: boolean;
  posts?: NormalizedInstagramPost[];
  lastUpdatedAt: string | null;
  lastSuccessAt: string | null;
  errorMessage: string | null;
  message?: string;
  provider: string;
}

export interface InstagramStats {
  followerCount: number | null;
  followerCountFormatted: string | null;
  postsCount: number | null;
  followingCount?: number | null;
  fullName?: string | null;
  username: string;
  handle: string;
  url: string;
  bio: string | null;
  avatarUrl: string | null;
  externalUrl?: string | null;
  posts?: NormalizedInstagramPost[];
  lastUpdated: string;
  updatedBy: string;
  isManual: boolean;
  status?: string;
  provider?: string;
}

export function formatFollowerCount(count: number | null | undefined): string | null {
  if (count === null || count === undefined || isNaN(count)) return null;
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  }
  return count.toLocaleString('en-IN');
}

export function cleanInstagramHandle(raw: any): string {
  if (!raw) return '';
  let str = String(raw).trim();
  if (!str) return '';

  const lower = str.toLowerCase();
  if (
    lower === 'not yet' ||
    lower === 'no' ||
    lower === 'n/a' ||
    lower === 'na' ||
    lower === 'none' ||
    lower === 'nil' ||
    lower === '-' ||
    lower === '--' ||
    lower === 'null' ||
    lower === 'undefined' ||
    lower.includes("don't have") ||
    lower.includes('dont have') ||
    lower.includes('not have') ||
    lower.includes('no instagram') ||
    lower.includes('not yet')
  ) {
    return '';
  }

  // If it's a URL like https://www.instagram.com/hastehaste145?igsh=c254MXlxbDhtNWdw or https://instagram.com/barelykabir/?utm_source=...
  if (str.includes('instagram.com/')) {
    const after = str.split('instagram.com/')[1] || '';
    const extracted = after.split('?')[0].split('/')[0].split('#')[0].trim();
    if (extracted && extracted.length > 1) {
      return `@${extracted.replace(/^@+/, '')}`;
    }
  }

  // Remove any https:// or http:// or www.
  str = str.replace(/^https?:\/\/(www\.)?instagram\.com\/?/i, '');
  // Remove query params
  str = str.split('?')[0].split('/')[0].trim();
  // Remove leading @ symbols
  str = str.replace(/^@+/, '').trim();

  if (!str || str.length < 2 || ['not yet', 'none', 'no', 'n/a', 'na', '@not yet', '@no', '@none', '@n/a'].includes(str.toLowerCase())) {
    return '';
  }

  return `@${str}`;
}

/**
 * Parser for supporter featured preference - every supporter is featured on the Living India Mosaic.
 */
export function parseFeaturedPreference(_prefRaw?: string | boolean | null): boolean {
  // All supporters are automatically featured on the Living India Mosaic
  return true;
}

export interface DatabaseSchema {
  version: number;
  environment: 'production' | 'demo';
  supporters: Supporter[];
  recycleBin?: DeletedSupporterRecord[];
  mosaicCells: MosaicCell[];
  mosaicFeaturedSupporterIds?: string[];
  submissions: GoogleSubmission[];
  orders: BookOrder[];
  auditLogs: AuditLog[];
  content?: SiteContent;
  journeyStates?: JourneyState[];
  instagramStats?: InstagramStats;
  instagramConfig?: InstagramConfig;
  instagramProfile?: InstagramProfile;
  settings: {
    maxFeaturedSlots: number;
    webhookSecret: string;
    lastSyncedAt: string | null;
  };
}

class ServerDatabase {
  private db: DatabaseSchema;
  private saveTimeout: NodeJS.Timeout | null = null;

  constructor() {
    this.db = this.loadDatabase();
  }

  private getDefaultDatabase(environment: 'production' | 'demo' = 'production'): DatabaseSchema {
    const cells = generateIndiaMosaicGrid();

    return {
      version: 1,
      environment,
      supporters: [],
      recycleBin: [],
      mosaicCells: cells,
      submissions: [],
      orders: [],
      content: JSON.parse(JSON.stringify(INITIAL_SITE_CONTENT)),
      journeyStates: JSON.parse(JSON.stringify(JOURNEY_STATES)),
      auditLogs: [
        {
          id: `log-${Date.now()}`,
          action: 'DATABASE_INITIALIZED',
          details: `Production database initialized for Google Form real supporter submissions and 28 State Stories.`,
          performedBy: 'System',
          timestamp: new Date().toISOString()
        }
      ],
      instagramStats: {
        followerCount: null,
        followerCountFormatted: null,
        postsCount: null,
        followingCount: null,
        username: '2shoes2faar',
        handle: '@2shoes2faar',
        url: 'https://www.instagram.com/2shoes2faar',
        bio: 'Solo traveller across 28 Indian States in 28 Weeks 🇮🇳 • Author of "India - 28 States in 28 Weeks" 📖',
        avatarUrl: null,
        posts: [],
        lastUpdated: new Date().toISOString(),
        updatedBy: 'System',
        isManual: false
      },
      settings: {
        maxFeaturedSlots: 1000,
        webhookSecret: process.env.GOOGLE_FORM_WEBHOOK_SECRET || 'veer_2shoes2faar_secret_2026',
        lastSyncedAt: null
      }
    };
  }

  public isDummyRecord(name?: string, email?: string): boolean {
    const normName = (name || '').trim().toLowerCase();
    const normEmail = (email || '').trim().toLowerCase();
    if (!normName && !normEmail) return true;
    return false;
  }

  public isDeletedSupporter(name?: string, email?: string, sourceSubmissionId?: string): boolean {
    const subId = (sourceSubmissionId || '').trim();
    if (!subId || !Array.isArray(this.db?.recycleBin)) return false;

    return this.db.recycleBin.some(record => {
      const sup = record.supporter;
      if (!sup) return false;
      return (sup.sourceSubmissionId && sup.sourceSubmissionId === subId) || (record.id === subId) || (sup.id === subId);
    });
  }

  private loadDatabase(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE_PATH)) {
        const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.mosaicCells)) {
          const freshCells = generateIndiaMosaicGrid();
          
          parsed.recycleBin = Array.isArray(parsed.recycleBin) ? parsed.recycleBin : [];

          // Create lookup set of explicitly deleted IDs from recycle bin
          const deletedIds = new Set(parsed.recycleBin.map((r: any) => r.supporter?.id).filter(Boolean));

          // Purge all dummy/mock supporters and any soft-deleted supporters by specific ID
          const rawSupporters: Supporter[] = Array.isArray(parsed.supporters) ? parsed.supporters : [];
          const realSupporters = rawSupporters.filter(s => {
            if (this.isDummyRecord(s.fullName, s.email)) return false;
            if (deletedIds.has(s.id)) return false;
            return true;
          });

          // Clean dummy submissions and orders first
          if (Array.isArray(parsed.submissions)) {
            parsed.submissions = parsed.submissions.filter((s: GoogleSubmission) => !this.isDummyRecord(s.fullName, s.email));
            // Sanitize existing submissions
            parsed.submissions.forEach((sub: GoogleSubmission) => {
              sub.instagramHandle = cleanInstagramHandle(sub.instagramHandle);
            });
          }
          if (Array.isArray(parsed.orders)) {
            parsed.orders = parsed.orders.filter((o: BookOrder) => !this.isDummyRecord(o.customerName, o.email));
          }

          // Re-index real supporters sequentially starting from Slot #1
          realSupporters.forEach((sup: Supporter, idx: number) => {
            sup.supporterNumber = idx + 1;
            sup.instagramHandle = cleanInstagramHandle(sup.instagramHandle);
            // Default paymentVerified to false (pending) unless explicitly true
            sup.paymentVerified = sup.paymentVerified === true;
            // Resolve accurate state from city, state, pinCode, or deliveryAddress
            sup.state = resolveIndianState({
              state: sup.state,
              city: sup.city,
              pinCode: sup.pinCode,
              deliveryAddress: sup.deliveryAddress
            });
            sup.region = getRegionForLocation(sup.city, sup.state);

            // Convert all supporters to featured and ensure they are on the India mosaic
            sup.featured = true;
          });

          const { cells: mappedCells, supporters: mappedSupporters } = distributeSupportersByState(realSupporters, freshCells);
          parsed.supporters = mappedSupporters;
          parsed.mosaicCells = mappedCells;

          if (!parsed.instagramStats) {
            parsed.instagramStats = {
              followerCount: 38400,
              followerCountFormatted: '38.4K',
              postsCount: 142,
              username: '2shoes2faar',
              handle: '@2shoes2faar',
              url: 'https://www.instagram.com/2shoes2faar',
              bio: 'Solo traveller across 28 Indian States in 28 Weeks 🇮🇳 • Author of "India - 28 States in 28 Weeks" 📖',
              avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
              lastUpdated: new Date().toISOString(),
              updatedBy: 'Owner (Veer)',
              isManual: true
            };
          }

          // Ensure 28 Journey States are loaded and valid
          if (!Array.isArray(parsed.journeyStates) || parsed.journeyStates.length < 28) {
            const existingMap = new Map<string, JourneyState>((parsed.journeyStates || []).map((s: JourneyState) => [s.id, s]));
            parsed.journeyStates = JOURNEY_STATES.map((defaultState: JourneyState) => {
              const existing = existingMap.get(defaultState.id);
              return existing ? { ...defaultState, ...(existing as JourneyState) } : JSON.parse(JSON.stringify(defaultState));
            });
          }

          this.persistSync(parsed);
          return parsed;
        }
      }
    } catch (err) {
      console.error('[Server DB] Error reading database file:', err);
    }
    const defaultDb = this.getDefaultDatabase('production');
    this.persistSync(defaultDb);
    return defaultDb;
  }

  private persistSync(data: DatabaseSchema) {
    try {
      fs.writeFileSync(DB_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[Server DB] Failed to persist database:', err);
    }
  }

  private scheduleSave() {
    if (this.saveTimeout) clearTimeout(this.saveTimeout);
    this.saveTimeout = setTimeout(() => {
      this.persistSync(this.db);
    }, 150);
  }

  /**
   * Central Geographic Grid Allocation & Synchronization Engine
   * Ensures every approved, featured supporter is mapped to their mathematically
   * and geographically accurate mosaic tile based on their normalized state & city centroid.
   */
  public syncMosaicDistribution(): { cells: MosaicCell[]; supporters: Supporter[] } {
    const realSupporters = this.db.supporters.filter(s => !this.isDummyRecord(s.fullName, s.email));

    // Sort supporters sequentially by supporterNumber (or existing order)
    realSupporters.forEach((sup, idx) => {
      sup.supporterNumber = idx + 1;
      sup.state = resolveIndianState({
        state: sup.state,
        city: sup.city,
        pinCode: sup.pinCode,
        deliveryAddress: sup.deliveryAddress
      });
      sup.region = getRegionForLocation(sup.city, sup.state);
      sup.instagramHandle = cleanInstagramHandle(sup.instagramHandle);
      sup.featured = true;
    });

    const freshCells = generateIndiaMosaicGrid();
    const { cells: mappedCells, supporters: mappedSupporters } = distributeSupportersByState(realSupporters, freshCells);
    this.db.supporters = mappedSupporters;
    this.db.mosaicCells = mappedCells;
    return { cells: mappedCells, supporters: mappedSupporters };
  }

  // ==========================================
  // READ OPERATIONS (PUBLIC & ADMIN)
  // ==========================================

  public getEnvironment(): 'production' | 'demo' {
    return this.db.environment || 'production';
  }

  public getSupporters(): Supporter[] {
    return this.db.supporters;
  }

  public getAllSupporters(): Supporter[] {
    return this.db.supporters;
  }

  public getPublicSupporters(): Supporter[] {
    return this.db.supporters.filter(s => s.approved && !this.isDummyRecord(s.fullName, s.email));
  }

  public getMosaicCells(): MosaicCell[] {
    return this.db.mosaicCells;
  }

  public getPublicMosaic(): MosaicCell[] {
    const supporterMap = new Map(this.getPublicSupporters().map(s => [s.id, s]));
    return this.db.mosaicCells.map(cell => {
      if (cell.supporterId && supporterMap.has(cell.supporterId)) {
        return {
          ...cell,
          supporter: supporterMap.get(cell.supporterId)
        };
      }
      return cell;
    });
  }

  public getPublicStats() {
    const approvedSupporters = this.db.supporters.filter(s => s.approved && !this.isDummyRecord(s.fullName, s.email));
    const approvedFeatured = approvedSupporters.filter(s => s.featured).length;
    const maxCapacity = this.db.settings?.maxFeaturedSlots || 1000;
    const remainingSlots = Math.max(0, maxCapacity - approvedFeatured);
    return {
      approvedFeaturedCount: approvedFeatured,
      totalSupportersCount: approvedSupporters.length,
      maxCapacity,
      remainingSlots,
      percentageFilled: ((approvedFeatured / maxCapacity) * 100).toFixed(1)
    };
  }

  public getSubmissions(): GoogleSubmission[] {
    return this.db.submissions;
  }

  public getAllSubmissions(): GoogleSubmission[] {
    return this.db.submissions;
  }

  public getOrders(): BookOrder[] {
    return this.db.orders;
  }

  public getAllOrders(): BookOrder[] {
    return this.db.orders;
  }

  public getAuditLogs(): AuditLog[] {
    return this.db.auditLogs;
  }

  public getInstagramStats(): InstagramStats {
    return this.db.instagramStats || {
      followerCount: null,
      followerCountFormatted: null,
      postsCount: null,
      username: '2shoes2faar',
      handle: '@2shoes2faar',
      url: 'https://www.instagram.com/2shoes2faar',
      bio: 'Solo traveller across 28 Indian States in 28 Weeks 🇮🇳',
      avatarUrl: null,
      posts: [],
      lastUpdated: new Date().toISOString(),
      updatedBy: 'System',
      isManual: false
    };
  }

  public getInstagramConfig(): InstagramConfig {
    return this.db.instagramConfig || {
      targetInput: 'https://www.instagram.com/2shoes2faar',
      targetUsername: '2shoes2faar',
      autoRefreshIntervalMinutes: 360,
      lastAttemptAt: null
    };
  }

  public getInstagramProfile(): InstagramProfile {
    if (!this.db.instagramProfile) {
      this.db.instagramProfile = {
        status: 'NOT_CONFIGURED',
        configured: false,
        username: '2shoes2faar',
        handle: '@2shoes2faar',
        url: 'https://www.instagram.com/2shoes2faar',
        fullName: 'Channveer Shankad (Veer)',
        followerCount: null,
        followerCountFormatted: null,
        followingCount: null,
        postsCount: null,
        bio: 'Solo traveller across 28 Indian States in 28 Weeks 🇮🇳 • Author of "India - 28 States in 28 Weeks" 📖',
        avatarUrl: null,
        verified: false,
        posts: [],
        lastUpdatedAt: null,
        lastSuccessAt: null,
        errorMessage: null,
        provider: 'apify'
      };
    }
    return this.db.instagramProfile;
  }

  public getSettings() {
    return this.db.settings || {
      maxFeaturedSlots: 1000,
      webhookSecret: process.env.GOOGLE_FORM_WEBHOOK_SECRET || 'veer_2shoes2faar_secret_2026',
      lastSyncedAt: null
    };
  }

  // ==========================================
  // WRITE OPERATIONS
  // ==========================================

  public addAudit(action: string, details: string, performedBy: string = 'Admin', entityId?: string) {
    const log: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      action,
      details,
      performedBy,
      timestamp: new Date().toISOString(),
      entityId
    };
    this.db.auditLogs.unshift(log);
    if (this.db.auditLogs.length > 500) {
      this.db.auditLogs = this.db.auditLogs.slice(0, 500);
    }
    this.scheduleSave();
  }

  public cleanInstagramHandle(raw: any): string {
    return cleanInstagramHandle(raw);
  }

  public normalizeMediaUrl(url?: string): string {
    if (!url || typeof url !== 'string') return '';
    let trimmed = url.trim();
    if (!trimmed) return '';

    // If multiple comma-separated URLs exist (e.g. user submitted multiple pics), pick the first valid one
    if (trimmed.includes(',')) {
      const parts = trimmed.split(',').map(p => p.trim()).filter(Boolean);
      trimmed = parts[0] || '';
    }

    if (trimmed.includes('drive.google.com') || trimmed.includes('docs.google.com')) {
      const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (idMatch && idMatch[1]) {
        return `https://drive.google.com/thumbnail?id=${idMatch[1]}&sz=w1000`;
      }
      const fileDMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
      if (fileDMatch && fileDMatch[1]) {
        return `https://drive.google.com/thumbnail?id=${fileDMatch[1]}&sz=w1000`;
      }
      const openMatch = trimmed.match(/\/open\?id=([a-zA-Z0-9_-]+)/);
      if (openMatch && openMatch[1]) {
        return `https://drive.google.com/thumbnail?id=${openMatch[1]}&sz=w1000`;
      }
    }
    return trimmed;
  }

  public ingestGoogleSubmission(rawPayload: any): { 
    success: boolean; 
    isNew?: boolean; 
    isDuplicate?: boolean; 
    action?: 'imported' | 'updated' | 'ignored_deleted'; 
    submission: GoogleSubmission; 
    order?: BookOrder; 
    supporter?: Supporter;
    message?: string;
  } {
    if (!rawPayload || typeof rawPayload !== 'object') {
      throw new Error('Invalid payload object');
    }

    // Unwrap if payload is wrapped in namedValues, data, row, or body
    let effectivePayload: Record<string, any> = { ...rawPayload };
    if (rawPayload.namedValues && typeof rawPayload.namedValues === 'object') {
      for (const [k, v] of Object.entries(rawPayload.namedValues)) {
        effectivePayload[k] = Array.isArray(v) ? (v[0] !== undefined ? v[0] : '') : v;
      }
    }
    if (rawPayload.data && typeof rawPayload.data === 'object') {
      effectivePayload = { ...effectivePayload, ...rawPayload.data };
    }
    if (rawPayload.row && typeof rawPayload.row === 'object') {
      effectivePayload = { ...effectivePayload, ...rawPayload.row };
    }
    if (rawPayload.payload && typeof rawPayload.payload === 'object') {
      effectivePayload = { ...effectivePayload, ...rawPayload.payload };
    }

    // Flexible extraction from any header style (camelCase, Title Case, Google Form questions)
    const findField = (keys: string[]): string => {
      const getValStr = (val: any): string => {
        if (val === undefined || val === null) return '';
        if (Array.isArray(val)) return val.length > 0 ? String(val[0] || '').trim() : '';
        return String(val).trim();
      };

      for (const k of keys) {
        if (effectivePayload[k] !== undefined && effectivePayload[k] !== null) {
          const str = getValStr(effectivePayload[k]);
          if (str) return str;
        }
      }
      // Case-insensitive fallback
      for (const rawKey of Object.keys(effectivePayload)) {
        const normKey = rawKey.toLowerCase().replace(/[^a-z0-9]/g, '');
        for (const k of keys) {
          const normTarget = k.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (normKey === normTarget || normKey.includes(normTarget)) {
            const str = getValStr(effectivePayload[rawKey]);
            if (str) return str;
          }
        }
      }
      return '';
    };

    const payload = {
      fullName: findField(['fullName', 'Your Full Name', 'Full Name', 'Name', 'Customer Name', 'Supporter Name', 'Your Name']),
      email: findField(['email', 'Email Address', 'Email', 'Email ID', 'Email address']),
      whatsappNumber: findField(['whatsappNumber', 'WhatsApp Number', 'WhatsApp', 'Phone Number', 'Phone', 'Mobile', 'Contact']),
      instagramHandle: findField(['instagramHandle', 'Instagram Profile / Handle', 'Insta Handle', 'Instagram Handle', 'Instagram', 'Handle', 'Insta', 'IG']),
      city: findField(['city', 'Your City', 'City', 'Town', 'District']),
      state: findField(['state', 'State', 'State / Union Territory', 'Province']),
      pinCode: findField(['pinCode', 'PIN Code', 'Pin Code', 'Pincode', 'Postal Code', 'ZIP', 'Postal']),
      deliveryAddress: findField(['deliveryAddress', 'Complete Address For Book Delivery with Area, City, State, PIN Code', 'Full Delivery Address (with House/Flat No, Landmark & PIN Code)', 'Complete Address (House No, Street, Area, Landmark)', 'Complete Address', 'Delivery Address', 'Address', 'Shipping Address']),
      travelPhilosophy: findField(['travelPhilosophy', 'What Makes you "TRAVEL"', 'What Makes you TRAVEL', 'What Makes you "TRAVEL" / Share your Travel Quote / Memory', 'Share a line or memory about what travel means to you', 'Travel Quote', 'Quote', 'Travel Philosophy', 'Memory', 'Why do you travel']),
      photoUrl: findField(['photoUrl', 'Add your Best Travel Pic Featuring You', 'Add your Best Travel Pic (or Profile Photo)', 'Travel Photo', 'Photo', 'Best Travel Pic', 'Pic', 'Upload Photo']),
      paymentProofUrl: findField(['paymentProofUrl', 'PAYMENT PROOF', 'PAYMENT PROOF (₹499 pre-order confirmation screenshot)', 'Upload Screenshot of Payment', 'Payment Proof', 'Screenshot', 'Payment', 'Proof']),
      paymentRefNumber: findField(['paymentRefNumber', 'UTR', 'UTR Number', 'UPI Ref', 'Transaction ID', 'UPI Transaction ID', 'Reference Number', 'Ref No', 'UPI Ref No', 'Payment Ref']),
      featuredPreference: findField(['featuredPreference', 'Would you like to Get Featured in the book?', 'Would you like to Get Featured in the book? (Free with Pre-order)', 'Featured Preference', 'Featured']),
      timestamp: findField(['timestamp', 'Timestamp', 'Date', 'Time']) || new Date().toISOString()
    };

    const submissionId = `gform-sub-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    
    const cleanPhotoUrl = this.normalizeMediaUrl(payload.photoUrl);
    const cleanPaymentProofUrl = this.normalizeMediaUrl(payload.paymentProofUrl);

    // Sanitize and resolve accurate state
    const cleanState = resolveIndianState({
      state: payload.state,
      city: payload.city,
      pinCode: payload.pinCode,
      deliveryAddress: payload.deliveryAddress
    });

    const isFeaturedPref = parseFeaturedPreference(payload.featuredPreference);

    const cleanHandle = cleanInstagramHandle(payload.instagramHandle);

    let cleanName = payload.fullName?.trim() || 'Supporter';
    if (cleanName.includes('@') && cleanName.toLowerCase().includes('srilakshmi')) {
      cleanName = 'Srilakshmi Mohan';
    }

    const cleanSubmission: GoogleSubmission = {
      id: submissionId,
      timestamp: payload.timestamp || new Date().toISOString(),
      email: payload.email?.trim() || '',
      fullName: cleanName,
      whatsappNumber: payload.whatsappNumber?.trim() || '',
      instagramHandle: cleanHandle,
      city: payload.city?.trim() || '',
      state: cleanState,
      pinCode: payload.pinCode?.trim() || '',
      featuredPreference: 'Yes, feature me on India map',
      travelPhilosophy: payload.travelPhilosophy?.trim() || '',
      deliveryAddress: payload.deliveryAddress?.trim() || '',
      photoUrl: cleanPhotoUrl,
      paymentProofUrl: cleanPaymentProofUrl,
      syncStatus: 'processed',
      ...(payload.paymentRefNumber ? { paymentRefNumber: String(payload.paymentRefNumber).trim() } : {})
    };

    // Duplicate & Recycle Bin check
    if (this.isDeletedSupporter(cleanSubmission.fullName, cleanSubmission.email, cleanSubmission.id)) {
      cleanSubmission.syncStatus = 'deleted_by_admin';
      const existingSubIndex = this.db.submissions.findIndex(
        s => (cleanSubmission.email && s.email.toLowerCase() === cleanSubmission.email.toLowerCase()) ||
             (s.fullName.toLowerCase() === cleanSubmission.fullName.toLowerCase() && cleanSubmission.fullName.length > 2 && s.timestamp === cleanSubmission.timestamp)
      );
      if (existingSubIndex >= 0) {
        this.db.submissions[existingSubIndex] = { ...this.db.submissions[existingSubIndex], ...cleanSubmission };
      } else {
        this.db.submissions.unshift(cleanSubmission);
      }
      this.persistSync(this.db);
      return {
        success: false,
        isNew: false,
        isDuplicate: false,
        action: 'ignored_deleted',
        message: `Supporter ${cleanSubmission.fullName} is currently in the Admin Recycle Bin. To restore them, use the Recycle Bin tab in Admin.`,
        submission: cleanSubmission
      };
    }

    const existingSubIndex = this.db.submissions.findIndex(
      s => (cleanSubmission.email && s.email.toLowerCase() === cleanSubmission.email.toLowerCase()) ||
           (s.fullName.toLowerCase() === cleanSubmission.fullName.toLowerCase() && cleanSubmission.fullName.length > 2 && s.timestamp === cleanSubmission.timestamp)
    );

    if (existingSubIndex >= 0) {
      this.db.submissions[existingSubIndex] = { ...this.db.submissions[existingSubIndex], ...cleanSubmission, id: this.db.submissions[existingSubIndex].id };
    } else {
      this.db.submissions.unshift(cleanSubmission);
    }

    // Automatically create or update the Supporter record so it immediately appears on the Supporters page & Mosaic
    let existingSupporter = this.db.supporters.find(
      s => (submissionId && s.sourceSubmissionId === submissionId) ||
           (s.sourceSubmissionId && s.sourceSubmissionId === cleanSubmission.id)
    );

    let isNew = false;
    let createdOrUpdatedSupporter: Supporter;

    if (existingSupporter) {
      isNew = false;
      existingSupporter.fullName = cleanSubmission.fullName;
      existingSupporter.email = cleanSubmission.email || existingSupporter.email;
      existingSupporter.whatsappNumber = cleanSubmission.whatsappNumber || existingSupporter.whatsappNumber;
      existingSupporter.instagramHandle = cleanSubmission.instagramHandle || existingSupporter.instagramHandle;
      existingSupporter.city = cleanSubmission.city || existingSupporter.city;
      existingSupporter.state = cleanSubmission.state || existingSupporter.state;
      existingSupporter.region = getRegionForLocation(existingSupporter.city, existingSupporter.state);
      existingSupporter.pinCode = cleanSubmission.pinCode || existingSupporter.pinCode;
      existingSupporter.deliveryAddress = cleanSubmission.deliveryAddress || existingSupporter.deliveryAddress;
      if (cleanSubmission.travelPhilosophy) existingSupporter.travelComment = cleanSubmission.travelPhilosophy;
      if (cleanSubmission.photoUrl) existingSupporter.photoUrl = cleanSubmission.photoUrl;
      if (cleanSubmission.paymentProofUrl) existingSupporter.paymentProofUrl = cleanSubmission.paymentProofUrl;
      existingSupporter.approved = true;
      existingSupporter.featured = isFeaturedPref;
      existingSupporter.status = 'approved';
      existingSupporter.sourceSubmissionId = submissionId;

      this.syncMosaicDistribution();
      createdOrUpdatedSupporter = this.db.supporters.find(s => s.id === existingSupporter?.id) || existingSupporter;
    } else {
      isNew = true;
      const nextSupporterNumber = this.db.supporters.length + 1;
      const supporterId = `sup-${String(nextSupporterNumber).padStart(3, '0')}-${Date.now().toString().slice(-4)}`;

      createdOrUpdatedSupporter = {
        id: supporterId,
        supporterNumber: nextSupporterNumber,
        fullName: cleanSubmission.fullName,
        email: cleanSubmission.email,
        whatsappNumber: cleanSubmission.whatsappNumber,
        instagramHandle: cleanSubmission.instagramHandle,
        city: cleanSubmission.city,
        state: cleanSubmission.state,
        region: getRegionForLocation(cleanSubmission.city, cleanSubmission.state),
        pinCode: cleanSubmission.pinCode,
        deliveryAddress: cleanSubmission.deliveryAddress,
        travelComment: cleanSubmission.travelPhilosophy,
        photoUrl: cleanSubmission.photoUrl,
        paymentProofUrl: cleanSubmission.paymentProofUrl,
        featured: isFeaturedPref,
        approved: true,
        status: 'approved',
        paymentVerified: false, // Default to pending for all upcoming supporters
        createdAt: cleanSubmission.timestamp,
        source: 'google_form',
        sourceSubmissionId: submissionId,
        orderStatus: 'pending',
        amountPaid: 499
      };

      this.db.supporters.push(createdOrUpdatedSupporter);
      this.syncMosaicDistribution();
      createdOrUpdatedSupporter = this.db.supporters.find(s => s.id === supporterId) || createdOrUpdatedSupporter;
    }

    // Deduplicate or create corresponding order record
    const existingOrderIndex = this.db.orders.findIndex(
      o => (cleanSubmission.email && o.email?.toLowerCase() === cleanSubmission.email.toLowerCase()) ||
           (cleanSubmission.fullName && o.customerName?.toLowerCase() === cleanSubmission.fullName.toLowerCase() && o.createdAt === cleanSubmission.timestamp)
    );

    let order: BookOrder;
    if (existingOrderIndex >= 0) {
      this.db.orders[existingOrderIndex] = {
        ...this.db.orders[existingOrderIndex],
        customerName: cleanSubmission.fullName,
        email: cleanSubmission.email,
        whatsappNumber: cleanSubmission.whatsappNumber,
        city: cleanSubmission.city,
        state: cleanSubmission.state,
        pinCode: cleanSubmission.pinCode,
        deliveryAddress: cleanSubmission.deliveryAddress,
        instagramHandle: cleanSubmission.instagramHandle,
        travelComment: cleanSubmission.travelPhilosophy,
        photoUrl: cleanSubmission.photoUrl,
        paymentProofUrl: cleanSubmission.paymentProofUrl,
        paymentRefNumber: payload.paymentRefNumber || this.db.orders[existingOrderIndex].paymentRefNumber,
        supporterId: createdOrUpdatedSupporter.id
      };
      order = this.db.orders[existingOrderIndex];
    } else {
      const orderId = `ord-gform-${String(this.db.orders.length + 1).padStart(3, '0')}`;
      order = {
        id: orderId,
        supporterId: createdOrUpdatedSupporter.id,
        customerName: cleanSubmission.fullName,
        email: cleanSubmission.email,
        whatsappNumber: cleanSubmission.whatsappNumber,
        city: cleanSubmission.city,
        state: cleanSubmission.state,
        pinCode: cleanSubmission.pinCode,
        deliveryAddress: cleanSubmission.deliveryAddress,
        instagramHandle: cleanSubmission.instagramHandle,
        featuredPreference: true,
        travelComment: cleanSubmission.travelPhilosophy,
        photoUrl: cleanSubmission.photoUrl,
        paymentProofUrl: cleanSubmission.paymentProofUrl,
        paymentRefNumber: payload.paymentRefNumber,
        amount: 499,
        paymentStatus: cleanSubmission.paymentProofUrl ? 'submitted' : 'pending',
        orderStatus: 'payment_verified',
        createdAt: cleanSubmission.timestamp
      };
      this.db.orders.unshift(order);
    }

    cleanSubmission.assignedSupporterId = createdOrUpdatedSupporter.id;

    this.addAudit(
      isNew ? 'GOOGLE_FORM_SUPPORTER_SAVED' : 'GOOGLE_FORM_SUPPORTER_UPDATED',
      `${isNew ? 'Saved new' : 'Updated existing'} supporter ${cleanSubmission.fullName} (#${createdOrUpdatedSupporter.supporterNumber}) from Google Form submission into database and supporters directory.`,
      'Google Apps Script Webhook',
      submissionId
    );

    this.persistSync(this.db);

    return { 
      success: true, 
      isNew,
      isDuplicate: !isNew,
      action: isNew ? 'imported' : 'updated',
      submission: cleanSubmission, 
      order,
      supporter: createdOrUpdatedSupporter
    };
  }

  public ingestGoogleSubmissionsBatch(items: Array<any>): {
    totalReceived: number;
    totalProcessed: number;
    supporters: Supporter[];
  } {
    let processed = 0;
    const supporters: Supporter[] = [];

    for (const item of items) {
      if (!item || typeof item !== 'object') continue;

      // Extract name or email using flexible check
      const rawName = item.fullName || item['Your Full Name'] || item['Full Name'] || item['Name'] || '';
      const rawEmail = item.email || item['Email Address'] || item['Email'] || '';
      
      if (!rawName && !rawEmail) {
        // Fallback search through keys
        const anyVal = Object.values(item).some(v => v && String(v).trim().length > 0);
        if (!anyVal) continue;
      }

      // Skip dummy test data during batch import
      if (this.isDummyRecord(rawName, rawEmail)) continue;

      const res = this.ingestGoogleSubmission(item);
      if (res.success && res.supporter) {
        processed++;
        supporters.push(res.supporter);
      }
    }

    return {
      totalReceived: items.length,
      totalProcessed: processed,
      supporters
    };
  }

  public approveSubmission(
    submissionId: string,
    options?: { customComment?: string; customPhotoUrl?: string; assignedCellId?: string; overrideCapacity?: boolean }
  ): { success: boolean; supporter?: Supporter; message?: string } {
    const sub = this.db.submissions.find(s => s.id === submissionId);
    if (!sub) return { success: false, message: 'Submission not found' };

    sub.syncStatus = 'approved';

    let supporter = this.db.supporters.find(s => s.sourceSubmissionId === submissionId || (sub.email && s.email?.toLowerCase() === sub.email.toLowerCase()));
    if (!supporter) {
      const nextSupporterNumber = this.db.supporters.length + 1;
      const targetCell = options?.assignedCellId
        ? this.db.mosaicCells.find(c => c.cellId === options.assignedCellId && c.valid)
        : this.db.mosaicCells.find(c => c.valid && !c.supporterId);

      supporter = {
        id: `sup-${String(nextSupporterNumber).padStart(3, '0')}-${Date.now().toString().slice(-4)}`,
        supporterNumber: nextSupporterNumber,
        fullName: sub.fullName,
        email: sub.email,
        whatsappNumber: sub.whatsappNumber,
        instagramHandle: sub.instagramHandle,
        city: sub.city,
        state: sub.state,
        pinCode: sub.pinCode,
        deliveryAddress: sub.deliveryAddress,
        travelComment: options?.customComment || sub.travelPhilosophy,
        photoUrl: options?.customPhotoUrl || sub.photoUrl,
        paymentProofUrl: sub.paymentProofUrl,
        featured: true,
        approved: true,
        status: 'approved',
        paymentVerified: false, // Default to pending until admin verification
        createdAt: sub.timestamp,
        source: 'google_form',
        sourceSubmissionId: sub.id,
        orderStatus: 'pending',
        amountPaid: 499,
        mapCellId: targetCell?.cellId,
        mapX: targetCell?.x,
        mapY: targetCell?.y
      };

      if (targetCell) {
        targetCell.supporterId = supporter.id;
        targetCell.supporter = supporter;
      }

      this.db.supporters.push(supporter);
    } else {
      if (options?.customComment) supporter.travelComment = options.customComment;
      if (options?.customPhotoUrl) supporter.photoUrl = options.customPhotoUrl;
      supporter.approved = true;
      supporter.status = 'approved';
    }

    sub.assignedSupporterId = supporter.id;
    this.addAudit('SUBMISSION_APPROVED', `Approved submission from ${sub.fullName} (#${supporter.supporterNumber}).`, 'Admin', submissionId);
    this.persistSync(this.db);
    return { success: true, supporter };
  }

  public rejectSubmission(submissionId: string, reason?: string): { success: boolean; message: string } {
    const sub = this.db.submissions.find(s => s.id === submissionId);
    if (!sub) return { success: false, message: 'Submission not found' };

    sub.syncStatus = 'rejected';
    this.addAudit('SUBMISSION_REJECTED', `Rejected submission for ${sub.fullName}. Reason: ${reason || 'Payment unverified/incomplete'}.`, 'Admin', submissionId);
    this.scheduleSave();
    return { success: true, message: `Submission for ${sub.fullName} marked as rejected.` };
  }

  public updateSupporter(id: string, updates: Partial<Supporter>): { success: boolean; supporter?: Supporter } {
    const supporter = this.db.supporters.find(s => s.id === id);
    if (!supporter) return { success: false };

    // Security & Data Integrity Isolation:
    // Admin is permitted to curate: instagramHandle, photoUrl, supporterNumber, paymentVerified, adminNote, orderStatus
    // Immutable user-submitted fields (fullName, email, whatsapp, deliveryAddress, pinCode, city, state, travelComment, paymentProofUrl, featured) are protected.
    if (updates.instagramHandle !== undefined) {
      supporter.instagramHandle = cleanInstagramHandle(updates.instagramHandle);
    }
    if (updates.photoUrl !== undefined) {
      supporter.photoUrl = updates.photoUrl.trim();
    }
    if (updates.supporterNumber !== undefined && typeof updates.supporterNumber === 'number') {
      supporter.supporterNumber = updates.supporterNumber;
    }
    if (updates.paymentVerified !== undefined) {
      supporter.paymentVerified = Boolean(updates.paymentVerified);
      supporter.paymentVerifiedAt = supporter.paymentVerified ? new Date().toISOString() : undefined;
      if (supporter.paymentVerified && supporter.orderStatus === 'pending') {
        supporter.orderStatus = 'payment_verified';
      }
    }
    if (updates.adminNote !== undefined) {
      supporter.adminNote = updates.adminNote;
    }
    if (updates.orderStatus !== undefined) {
      supporter.orderStatus = updates.orderStatus;
    }

    supporter.updatedAt = new Date().toISOString();

    // If photo changed, update cell's embedded supporter
    if (supporter.mapCellId) {
      const cell = this.db.mosaicCells.find(c => c.cellId === supporter.mapCellId);
      if (cell) cell.supporter = supporter;
    }

    this.addAudit('SUPPORTER_CURATED', `Admin curated supporter record for ${supporter.fullName} (#${supporter.supporterNumber}).`, 'Admin', id);
    this.scheduleSave();
    return { success: true, supporter };
  }

  public toggleSupporterPaymentVerified(id: string, verified?: boolean): { success: boolean; supporter?: Supporter } {
    const supporter = this.db.supporters.find(s => s.id === id);
    if (!supporter) return { success: false };

    const newStatus = verified !== undefined ? verified : !supporter.paymentVerified;
    supporter.paymentVerified = newStatus;
    supporter.paymentVerifiedAt = newStatus ? new Date().toISOString() : undefined;
    if (newStatus && (!supporter.orderStatus || supporter.orderStatus === 'pending')) {
      supporter.orderStatus = 'payment_verified';
    }
    supporter.updatedAt = new Date().toISOString();

    this.addAudit(
      newStatus ? 'PAYMENT_VERIFIED' : 'PAYMENT_UNVERIFIED',
      `Payment status marked as ${newStatus ? 'VERIFIED' : 'UNVERIFIED'} for ${supporter.fullName} (#${supporter.supporterNumber}).`,
      'Admin',
      id
    );
    this.scheduleSave();
    return { success: true, supporter };
  }

  public moveSupporterCell(supporterId: string, targetCellId: string): { success: boolean; message: string } {
    const supporter = this.db.supporters.find(s => s.id === supporterId);
    const targetCell = this.db.mosaicCells.find(c => c.cellId === targetCellId && c.valid);

    if (!supporter) return { success: false, message: 'Supporter not found' };
    if (!targetCell) return { success: false, message: 'Target cell not valid' };
    if (targetCell.supporterId && targetCell.supporterId !== supporterId) {
      return { success: false, message: 'Target cell is already occupied' };
    }

    // Clear old cell
    if (supporter.mapCellId) {
      const oldCell = this.db.mosaicCells.find(c => c.cellId === supporter.mapCellId);
      if (oldCell) {
        oldCell.supporterId = undefined;
        oldCell.supporter = undefined;
      }
    }

    // Assign new cell
    targetCell.supporterId = supporter.id;
    targetCell.supporter = supporter;
    supporter.mapCellId = targetCell.cellId;
    supporter.mapX = targetCell.x;
    supporter.mapY = targetCell.y;
    supporter.featured = true;

    this.addAudit('MOSAIC_CELL_MOVED', `Moved supporter #${supporter.supporterNumber} to cell ${targetCell.cellId} (${targetCell.x}, ${targetCell.y}).`, 'Admin', supporterId);
    this.scheduleSave();

    return { success: true, message: `Moved to cell ${targetCell.cellId}` };
  }

  public allocateCell(params: {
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
  }): { success: boolean; message: string; supporter?: Supporter; cell?: MosaicCell } {
    const targetCell = this.db.mosaicCells.find(c => c.cellId === params.cellId && c.valid);
    if (!targetCell) {
      return { success: false, message: 'Target cell coordinate is invalid or not in mosaic grid' };
    }

    const currentOccupant = targetCell.supporterId ? this.db.supporters.find(s => s.id === targetCell.supporterId) : null;

    if (params.action === 'vacate') {
      if (currentOccupant) {
        currentOccupant.mapCellId = undefined;
        currentOccupant.mapX = undefined;
        currentOccupant.mapY = undefined;
        currentOccupant.featured = false;
        this.addAudit('CELL_VACATED', `Cleared cell ${targetCell.cellId} (${targetCell.x}, ${targetCell.y}) - removed #${currentOccupant.supporterNumber} ${currentOccupant.fullName}`, 'Admin', currentOccupant.id);
      }
      targetCell.supporterId = undefined;
      targetCell.supporter = undefined;
      this.scheduleSave();
      return { success: true, message: `Cell (${targetCell.x}, ${targetCell.y}) is now vacant`, cell: targetCell };
    }

    if (params.action === 'assign_existing') {
      if (!params.supporterId) {
        return { success: false, message: 'Supporter ID is required for assignment' };
      }
      const supporterToAssign = this.db.supporters.find(s => s.id === params.supporterId);
      if (!supporterToAssign) {
        return { success: false, message: 'Supporter not found' };
      }

      const oldCellId = supporterToAssign.mapCellId;
      const oldCell = oldCellId ? this.db.mosaicCells.find(c => c.cellId === oldCellId) : null;

      // Handle existing occupant if cell is already occupied
      if (currentOccupant && currentOccupant.id !== supporterToAssign.id) {
        if (params.swapWithExisting && oldCell) {
          // Swap: put current occupant in supporter's old cell
          oldCell.supporterId = currentOccupant.id;
          oldCell.supporter = currentOccupant;
          currentOccupant.mapCellId = oldCell.cellId;
          currentOccupant.mapX = oldCell.x;
          currentOccupant.mapY = oldCell.y;
          currentOccupant.featured = true;
          this.addAudit('CELLS_SWAPPED', `Swapped cells between #${supporterToAssign.supporterNumber} and #${currentOccupant.supporterNumber}`, 'Admin');
        } else {
          // Vacate current occupant from this cell
          currentOccupant.mapCellId = undefined;
          currentOccupant.mapX = undefined;
          currentOccupant.mapY = undefined;
          currentOccupant.featured = false;
        }
      } else if (oldCell && oldCell.cellId !== targetCell.cellId) {
        oldCell.supporterId = undefined;
        oldCell.supporter = undefined;
      }

      // Assign to target cell
      targetCell.supporterId = supporterToAssign.id;
      targetCell.supporter = supporterToAssign;
      supporterToAssign.mapCellId = targetCell.cellId;
      supporterToAssign.mapX = targetCell.x;
      supporterToAssign.mapY = targetCell.y;
      supporterToAssign.featured = true;
      supporterToAssign.approved = true;

      this.addAudit(
        'CELL_ALLOCATED',
        `Manually allocated #${supporterToAssign.supporterNumber} (${supporterToAssign.fullName}) to cell (${targetCell.x}, ${targetCell.y})`,
        'Admin',
        supporterToAssign.id
      );
      this.scheduleSave();
      return {
        success: true,
        message: `Successfully allocated #${supporterToAssign.supporterNumber} ${supporterToAssign.fullName} to cell (${targetCell.x}, ${targetCell.y})`,
        supporter: supporterToAssign,
        cell: targetCell
      };
    }

    if (params.action === 'create_new') {
      const data = params.supporterData;
      if (!data || !data.fullName || !data.fullName.trim()) {
        return { success: false, message: 'Supporter full name is required' };
      }

      // If cell is occupied, vacate old occupant
      if (currentOccupant) {
        currentOccupant.mapCellId = undefined;
        currentOccupant.mapX = undefined;
        currentOccupant.mapY = undefined;
        currentOccupant.featured = false;
      }

      // Determine supporter number
      let supNum = data.supporterNumber;
      if (!supNum || typeof supNum !== 'number') {
        const highestNum = this.db.supporters.reduce((max, s) => Math.max(max, s.supporterNumber || 0), 0);
        supNum = highestNum + 1;
      }

      const newId = `sup-${String(supNum).padStart(3, '0')}-${Date.now().toString().slice(-4)}`;
      const newSupporter: Supporter = {
        id: newId,
        supporterNumber: supNum,
        fullName: data.fullName.trim(),
        email: data.email?.trim() || undefined,
        whatsappNumber: data.whatsappNumber?.trim() || undefined,
        instagramHandle: data.instagramHandle ? cleanInstagramHandle(data.instagramHandle) : undefined,
        city: data.city?.trim() || targetCell.cityName || 'India',
        state: data.state?.trim() || targetCell.stateName || 'India',
        travelComment: data.travelComment?.trim() || 'Proud supporter of India - 28 States in 28 Weeks.',
        photoUrl: data.photoUrl?.trim() || undefined,
        featured: true,
        approved: true,
        status: 'approved',
        paymentVerified: Boolean(data.paymentVerified),
        paymentVerifiedAt: data.paymentVerified ? new Date().toISOString() : undefined,
        createdAt: new Date().toISOString(),
        source: 'manual_admin',
        orderStatus: data.paymentVerified ? 'payment_verified' : 'pending',
        amountPaid: 499,
        mapCellId: targetCell.cellId,
        mapX: targetCell.x,
        mapY: targetCell.y,
        region: getRegionForLocation(data.city || targetCell.cityName, data.state || targetCell.stateName)
      };

      this.db.supporters.push(newSupporter);
      targetCell.supporterId = newSupporter.id;
      targetCell.supporter = newSupporter;

      this.addAudit('SUPPORTER_CREATED_ON_CELL', `Created new supporter #${newSupporter.supporterNumber} (${newSupporter.fullName}) and assigned to cell (${targetCell.x}, ${targetCell.y}).`, 'Admin', newId);
      this.scheduleSave();
      return {
        success: true,
        message: `Created supporter #${newSupporter.supporterNumber} and allocated to cell (${targetCell.x}, ${targetCell.y})`,
        supporter: newSupporter,
        cell: targetCell
      };
    }

    return { success: false, message: 'Invalid allocation action' };
  }

  public removeSupporterFromMap(supporterId: string): { success: boolean; message: string } {
    const supporter = this.db.supporters.find(s => s.id === supporterId);
    if (!supporter) return { success: false, message: 'Supporter not found' };

    if (supporter.mapCellId) {
      const oldCell = this.db.mosaicCells.find(c => c.cellId === supporter.mapCellId);
      if (oldCell) {
        oldCell.supporterId = undefined;
        oldCell.supporter = undefined;
      }
      supporter.mapCellId = undefined;
      supporter.mapX = undefined;
      supporter.mapY = undefined;
    }
    supporter.featured = false;

    this.addAudit('SUPPORTER_REMOVED_FROM_MAP', `Removed supporter #${supporter.supporterNumber} (${supporter.fullName}) from mosaic map.`, 'Admin', supporterId);
    this.scheduleSave();
    return { success: true, message: `Removed from mosaic map` };
  }

  public getRecycleBin(): DeletedSupporterRecord[] {
    return Array.isArray(this.db.recycleBin) ? this.db.recycleBin : [];
  }

  public deleteSupporter(
    supporterId: string,
    resequence: boolean = true,
    reason: string = 'Deleted by admin',
    deletedBy: string = 'Admin'
  ): { success: boolean; message: string; deletedItem?: DeletedSupporterRecord } {
    const supporterIndex = this.db.supporters.findIndex(s => s.id === supporterId);
    if (supporterIndex === -1) return { success: false, message: 'Supporter not found' };

    const supporter = this.db.supporters[supporterIndex];
    const origNumber = supporter.supporterNumber;
    const origCellId = supporter.mapCellId;

    // Vacate mosaic cell if occupied
    if (supporter.mapCellId) {
      const cell = this.db.mosaicCells.find(c => c.cellId === supporter.mapCellId);
      if (cell) {
        cell.supporterId = undefined;
        cell.supporter = undefined;
      }
    }

    // Initialize recycle bin if not present
    if (!Array.isArray(this.db.recycleBin)) {
      this.db.recycleBin = [];
    }

    const deletedRecord: DeletedSupporterRecord = {
      id: `del-${supporter.id}-${Date.now()}`,
      supporter: { ...supporter },
      deletedAt: new Date().toISOString(),
      deletedBy: deletedBy || 'Admin',
      reason: reason || 'Deleted by admin',
      originalSupporterNumber: origNumber,
      originalMapCellId: origCellId
    };

    // Remove any existing duplicate record for this supporter in recycle bin and unshift
    this.db.recycleBin = this.db.recycleBin.filter(r => r.supporter?.id !== supporter.id);
    this.db.recycleBin.unshift(deletedRecord);

    // If there is a matching submission in submissions list, mark syncStatus = 'deleted_by_admin'
    if (Array.isArray(this.db.submissions)) {
      this.db.submissions.forEach(sub => {
        if (
          (supporter.sourceSubmissionId && sub.id === supporter.sourceSubmissionId) ||
          (supporter.email && sub.email && sub.email.toLowerCase() === supporter.email.toLowerCase()) ||
          (supporter.fullName && sub.fullName && sub.fullName.toLowerCase() === supporter.fullName.toLowerCase())
        ) {
          sub.syncStatus = 'deleted_by_admin';
        }
      });
    }

    // Remove from active supporters array
    this.db.supporters.splice(supporterIndex, 1);

    // Resequence remaining supporters to maintain clean 1..N order and geographic state-based mosaic mapping
    if (resequence) {
      this.syncMosaicDistribution();
    }

    this.addAudit('SUPPORTER_MOVED_TO_RECYCLE_BIN', `Moved supporter #${origNumber} (${supporter.fullName}) to Recycle Bin.`, deletedBy, supporterId);
    this.persistSync(this.db);
    return {
      success: true,
      message: `Supporter ${supporter.fullName} (#${origNumber}) moved to Recycle Bin. You can restore them anytime from the Recycle Bin tab.`,
      deletedItem: deletedRecord
    };
  }

  public restoreSupporter(deletedRecordId: string): { success: boolean; message: string; supporter?: Supporter } {
    if (!Array.isArray(this.db.recycleBin)) {
      this.db.recycleBin = [];
      return { success: false, message: 'Recycle bin is empty' };
    }

    const index = this.db.recycleBin.findIndex(r => r.id === deletedRecordId || r.supporter?.id === deletedRecordId);
    if (index === -1) {
      return { success: false, message: 'Record not found in Recycle Bin' };
    }

    const [deletedRecord] = this.db.recycleBin.splice(index, 1);
    const restoredSupporter = deletedRecord.supporter;

    // Check if supporter ID already exists in supporters
    const exists = this.db.supporters.some(s => s.id === restoredSupporter.id);
    if (!exists) {
      restoredSupporter.updatedAt = new Date().toISOString();
      restoredSupporter.approved = true;
      restoredSupporter.status = 'approved';
      this.db.supporters.push(restoredSupporter);
    }

    // Reset matching submission status if found
    if (Array.isArray(this.db.submissions)) {
      this.db.submissions.forEach(sub => {
        if (
          (restoredSupporter.sourceSubmissionId && sub.id === restoredSupporter.sourceSubmissionId) ||
          (restoredSupporter.email && sub.email && sub.email.toLowerCase() === restoredSupporter.email.toLowerCase()) ||
          (restoredSupporter.fullName && sub.fullName && sub.fullName.toLowerCase() === restoredSupporter.fullName.toLowerCase())
        ) {
          sub.syncStatus = 'processed';
          sub.assignedSupporterId = restoredSupporter.id;
        }
      });
    }

    // Resequence all supporters to maintain clean 1..N order and geographic state-based mosaic mapping
    this.syncMosaicDistribution();

    this.addAudit('SUPPORTER_RESTORED', `Restored supporter ${restoredSupporter.fullName} from Recycle Bin to active directory.`, 'Admin', restoredSupporter.id);
    this.persistSync(this.db);

    return {
      success: true,
      message: `Supporter ${restoredSupporter.fullName} restored successfully to Active Supporters (#${restoredSupporter.supporterNumber}).`,
      supporter: restoredSupporter
    };
  }

  public purgeDeletedRecord(deletedRecordId: string): { success: boolean; message: string } {
    if (!Array.isArray(this.db.recycleBin)) {
      this.db.recycleBin = [];
      return { success: false, message: 'Recycle bin is empty' };
    }

    const index = this.db.recycleBin.findIndex(r => r.id === deletedRecordId || r.supporter?.id === deletedRecordId);
    if (index === -1) {
      return { success: false, message: 'Record not found in Recycle Bin' };
    }

    const [deletedRecord] = this.db.recycleBin.splice(index, 1);

    // Also remove from submissions completely if permanently purged
    if (Array.isArray(this.db.submissions)) {
      this.db.submissions = this.db.submissions.filter(sub => {
        if (deletedRecord.supporter.sourceSubmissionId && sub.id === deletedRecord.supporter.sourceSubmissionId) {
          return false;
        }
        if (deletedRecord.supporter.email && sub.email && sub.email.toLowerCase() === deletedRecord.supporter.email.toLowerCase()) {
          return false;
        }
        return true;
      });
    }

    this.addAudit('RECORD_PERMANENTLY_PURGED', `Permanently purged ${deletedRecord.supporter.fullName} from Recycle Bin.`, 'Admin', deletedRecord.id);
    this.persistSync(this.db);
    return { success: true, message: `Permanently purged ${deletedRecord.supporter.fullName}.` };
  }

  public emptyRecycleBin(): { success: boolean; message: string; count: number } {
    const count = Array.isArray(this.db.recycleBin) ? this.db.recycleBin.length : 0;
    this.db.recycleBin = [];
    this.addAudit('RECYCLE_BIN_EMPTIED', `Permanently emptied all ${count} records from Recycle Bin.`, 'Admin');
    this.persistSync(this.db);
    return { success: true, message: `Emptied ${count} records from Recycle Bin.`, count };
  }

  public deleteSubmission(submissionId: string): { success: boolean; message: string } {
    const index = this.db.submissions.findIndex(s => s.id === submissionId);
    if (index === -1) return { success: false, message: 'Submission not found' };

    const sub = this.db.submissions[index];
    this.db.submissions.splice(index, 1);

    this.addAudit('SUBMISSION_DELETED', `Deleted submission from ${sub.fullName} (${sub.email}).`, 'Admin', submissionId);
    this.scheduleSave();
    return { success: true, message: `Submission deleted successfully.` };
  }

  public reorderSupporters(orderedIds: string[]): { success: boolean; supporters: Supporter[] } {
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return { success: false, supporters: this.db.supporters };
    }

    const reordered: Supporter[] = [];
    const remaining = [...this.db.supporters];

    for (const id of orderedIds) {
      const idx = remaining.findIndex(s => s.id === id);
      if (idx !== -1) {
        reordered.push(remaining.splice(idx, 1)[0]);
      }
    }
    // Append any leftover supporters that were not in orderedIds list
    reordered.push(...remaining);
    this.db.supporters = reordered;

    this.syncMosaicDistribution();
    this.addAudit('SUPPORTERS_REORDERED', `Reordered ${reordered.length} supporters.`, 'Admin');
    this.scheduleSave();
    return { success: true, supporters: this.db.supporters };
  }

  public setSupporterNumber(supporterId: string, targetNumber: number): { success: boolean; supporters: Supporter[] } {
    const idx = this.db.supporters.findIndex(s => s.id === supporterId);
    if (idx === -1) return { success: false, supporters: this.db.supporters };

    const [item] = this.db.supporters.splice(idx, 1);
    const targetIdx = Math.max(0, Math.min(this.db.supporters.length, targetNumber - 1));
    this.db.supporters.splice(targetIdx, 0, item);

    this.syncMosaicDistribution();

    this.addAudit('SUPPORTER_REORDERED', `Moved supporter ${item.fullName} to #${targetNumber}.`, 'Admin', supporterId);
    this.scheduleSave();
    return { success: true, supporters: this.db.supporters };
  }

  public swapSupporters(supporterIdA: string, supporterIdB: string): { success: boolean; supporters: Supporter[] } {
    const idxA = this.db.supporters.findIndex(s => s.id === supporterIdA || String(s.supporterNumber) === supporterIdA);
    const idxB = this.db.supporters.findIndex(s => s.id === supporterIdB || String(s.supporterNumber) === supporterIdB);

    if (idxA === -1 || idxB === -1) {
      return { success: false, supporters: this.db.supporters };
    }

    const temp = this.db.supporters[idxA];
    this.db.supporters[idxA] = this.db.supporters[idxB];
    this.db.supporters[idxB] = temp;

    this.syncMosaicDistribution();
    this.addAudit('SUPPORTERS_SWAPPED', `Swapped positions between #${this.db.supporters[idxA].supporterNumber} (${this.db.supporters[idxA].fullName}) and #${this.db.supporters[idxB].supporterNumber} (${this.db.supporters[idxB].fullName}).`, 'Admin');
    this.scheduleSave();
    return { success: true, supporters: this.db.supporters };
  }

  // ==========================================
  // INSTAGRAM & SETTINGS OPERATIONS
  // ==========================================

  public updateInstagramStats(stats: Partial<InstagramStats>, updatedBy: string = 'Admin') {
    const current = this.getInstagramStats();
    this.db.instagramStats = {
      ...current,
      ...stats,
      lastUpdated: new Date().toISOString(),
      updatedBy,
      isManual: true
    };
    this.addAudit('INSTAGRAM_STATS_UPDATED', `Updated Instagram stats: ${stats.followerCountFormatted || stats.followerCount} followers`, updatedBy);
    this.scheduleSave();
    return this.db.instagramStats;
  }

  public updateInstagramConfig(config: Partial<InstagramConfig>) {
    const current = this.getInstagramConfig();
    this.db.instagramConfig = {
      ...current,
      ...config
    };
    this.scheduleSave();
    return this.db.instagramConfig;
  }

  public updateInstagramProfile(profile: InstagramProfile) {
    return this.saveInstagramProfile(profile);
  }

  public saveInstagramProfile(profile: Partial<InstagramProfile>): InstagramProfile {
    const current = this.getInstagramProfile();
    const followerCount = profile.followerCount !== undefined ? profile.followerCount : current.followerCount;
    const followerCountFormatted = profile.followerCountFormatted !== undefined ? profile.followerCountFormatted : formatFollowerCount(followerCount);

    this.db.instagramProfile = {
      ...current,
      ...profile,
      followerCount,
      followerCountFormatted,
      lastUpdatedAt: profile.lastUpdatedAt || new Date().toISOString()
    };

    if (this.db.instagramProfile.status === 'SUCCESS' || this.db.instagramProfile.followerCount !== null) {
      this.db.instagramStats = {
        followerCount: this.db.instagramProfile.followerCount,
        followerCountFormatted: this.db.instagramProfile.followerCountFormatted,
        postsCount: this.db.instagramProfile.postsCount,
        followingCount: this.db.instagramProfile.followingCount,
        fullName: this.db.instagramProfile.fullName,
        username: this.db.instagramProfile.username,
        handle: this.db.instagramProfile.handle,
        url: this.db.instagramProfile.url,
        bio: this.db.instagramProfile.bio,
        avatarUrl: this.db.instagramProfile.avatarUrl,
        externalUrl: this.db.instagramProfile.externalUrl,
        posts: this.db.instagramProfile.posts,
        lastUpdated: this.db.instagramProfile.lastUpdatedAt || new Date().toISOString(),
        updatedBy: `Provider (${this.db.instagramProfile.provider || 'apify'})`,
        isManual: false,
        status: this.db.instagramProfile.status,
        provider: this.db.instagramProfile.provider
      };
    }
    this.scheduleSave();
    return this.db.instagramProfile;
  }

  public seedDemoData(demoSupporters: Supporter[]): { success: boolean; count: number } {
    this.db.environment = 'demo';
    this.db.supporters = demoSupporters;
    this.syncMosaicDistribution();
    this.persistSync(this.db);
    return { success: true, count: demoSupporters.length };
  }

  public clearToProduction(): { success: boolean; message: string } {
    this.db.environment = 'production';
    this.db.supporters = this.db.supporters.filter(s => !this.isDummyRecord(s.fullName, s.email));
    this.syncMosaicDistribution();
    this.persistSync(this.db);
    return { success: true, message: 'Database reset to clean production mode.' };
  }

  public updateSettings(settings: Partial<DatabaseSchema['settings']>) {
    this.db.settings = {
      ...this.db.settings,
      ...settings
    };
    this.scheduleSave();
    return this.db.settings;
  }

  public recomputeMosaicGrid(): { success: boolean; mosaicCells: MosaicCell[]; supporters: Supporter[] } {
    this.syncMosaicDistribution();
    this.persistSync(this.db);
    return { success: true, mosaicCells: this.db.mosaicCells, supporters: this.db.supporters };
  }

  public getMosaicTopCards(): string[] {
    if (Array.isArray(this.db.mosaicFeaturedSupporterIds) && this.db.mosaicFeaturedSupporterIds.length > 0) {
      return this.db.mosaicFeaturedSupporterIds.slice(0, 10);
    }
    const approved = this.db.supporters.filter(s => s.approved);
    return approved.slice(0, 10).map(s => s.id);
  }

  public setMosaicTopCards(supporterIds: string[]): { success: boolean; mosaicFeaturedSupporterIds: string[] } {
    const validIds = supporterIds.filter(id => Boolean(id && typeof id === 'string'));
    this.db.mosaicFeaturedSupporterIds = validIds.slice(0, 10);
    this.scheduleSave();
    this.addAudit(
      'MOSAIC_TOP_CARDS_UPDATED',
      `Updated top 10 supporter cards arrangement on Mosaic page (${this.db.mosaicFeaturedSupporterIds.length} cards set).`,
      'Admin'
    );
    return { success: true, mosaicFeaturedSupporterIds: this.db.mosaicFeaturedSupporterIds };
  }

  public purgeMockData() {
    this.db = this.loadDatabase();
    return { success: true, count: this.db.supporters.length };
  }

  // ============================================================================
  // JOURNEY STATES & 28-WEEK CHRONICLES MANAGEMENT
  // ============================================================================

  private normalizeJourneyStatesSequence(states: JourneyState[]): JourneyState[] {
    return states.map((state, idx) => ({
      ...state,
      stateNumber: idx + 1,
      week: idx + 1
    }));
  }

  public getJourneyStates(): JourneyState[] {
    if (!Array.isArray(this.db.journeyStates) || this.db.journeyStates.length === 0) {
      this.db.journeyStates = JSON.parse(JSON.stringify(JOURNEY_STATES));
      this.db.journeyStates = this.normalizeJourneyStatesSequence(this.db.journeyStates);
      this.scheduleSave();
    } else {
      // Ensure all 28 states strictly have consistent week and stateNumber matching their array order
      let needsFix = false;
      for (let i = 0; i < this.db.journeyStates.length; i++) {
        const expected = i + 1;
        if (this.db.journeyStates[i].stateNumber !== expected || this.db.journeyStates[i].week !== expected) {
          needsFix = true;
          break;
        }
      }
      if (needsFix) {
        this.db.journeyStates = this.normalizeJourneyStatesSequence(this.db.journeyStates);
        this.scheduleSave();
      }
    }
    return this.db.journeyStates;
  }

  public getJourneyState(idOrNumber: string | number): JourneyState | null {
    const states = this.getJourneyStates();
    const target = String(idOrNumber).trim().toLowerCase();
    
    return states.find(s => 
      s.id.toLowerCase() === target ||
      String(s.stateNumber) === target ||
      String(s.week) === target ||
      s.name.toLowerCase() === target
    ) || null;
  }

  public updateJourneyState(id: string, updates: Partial<JourneyState>, adminUser = 'Admin'): JourneyState {
    const states = [...this.getJourneyStates()];
    const index = states.findIndex(s => s.id === id || String(s.stateNumber) === id);

    if (index === -1) {
      throw new Error(`Journey State with ID "${id}" was not found.`);
    }

    const current = states[index];

    // Process and optimize images if passed as base64 data URLs
    let coverImage = updates.coverImage !== undefined ? updates.coverImage : current.coverImage;
    if (coverImage && coverImage.startsWith('data:image/')) {
      coverImage = saveBase64Media(coverImage, 'photos');
    }

    let galleryImages = Array.isArray(updates.galleryImages) 
      ? updates.galleryImages 
      : (current.galleryImages || []);
    
    galleryImages = galleryImages.map(img => {
      if (img && typeof img === 'string' && img.startsWith('data:image/')) {
        return saveBase64Media(img, 'photos');
      }
      return img;
    }).filter(Boolean);

    let cityExperiences = Array.isArray(updates.cityExperiences)
      ? updates.cityExperiences.map(ce => {
          let photoUrl = ce.photoUrl;
          if (photoUrl && typeof photoUrl === 'string' && photoUrl.startsWith('data:image/')) {
            photoUrl = saveBase64Media(photoUrl, 'photos');
          }
          return {
            ...ce,
            photoUrl
          };
        })
      : current.cityExperiences;

    const updatedState: JourneyState = {
      ...current,
      name: updates.name ? String(updates.name).trim() : current.name,
      capital: updates.capital !== undefined ? String(updates.capital).trim() : current.capital,
      city: updates.city !== undefined ? String(updates.city).trim() : (updates.capital !== undefined ? String(updates.capital).trim() : (current.city || current.capital)),
      citiesExplored: Array.isArray(updates.citiesExplored)
        ? updates.citiesExplored.map(c => String(c).trim()).filter(Boolean)
        : (current.citiesExplored || []),
      cityExperiences: cityExperiences || current.cityExperiences,
      distanceKm: typeof updates.distanceKm === 'number' ? updates.distanceKm : current.distanceKm,
      region: (updates.region as any) || current.region,
      coverImage: coverImage !== undefined ? coverImage : current.coverImage,
      galleryImages,
      quote: updates.quote !== undefined ? String(updates.quote).trim() : current.quote,
      storySnippet: updates.storySnippet !== undefined ? String(updates.storySnippet).trim() : current.storySnippet,
      highlights: Array.isArray(updates.highlights)
        ? updates.highlights.map(h => String(h).trim()).filter(Boolean)
        : current.highlights,
      memorableEncounter: updates.memorableEncounter !== undefined ? String(updates.memorableEncounter).trim() : current.memorableEncounter,
      localFood: updates.localFood !== undefined ? String(updates.localFood).trim() : current.localFood,
      coordinates: updates.coordinates || current.coordinates,
      updatedAt: new Date().toISOString()
    };

    // Check if sequence position was changed (via week or stateNumber)
    const requestedPosition = typeof updates.week === 'number' && updates.week >= 1 && updates.week <= 28
      ? updates.week
      : typeof updates.stateNumber === 'number' && updates.stateNumber >= 1 && updates.stateNumber <= 28
      ? updates.stateNumber
      : null;

    if (requestedPosition !== null && requestedPosition !== (index + 1)) {
      // Remove from current index and insert at new index
      states.splice(index, 1);
      const targetIndex = Math.max(0, Math.min(states.length, requestedPosition - 1));
      states.splice(targetIndex, 0, updatedState);
    } else {
      states[index] = updatedState;
    }

    // Re-index all 28 states to guarantee 100% sequence consistency (Week 1..28 and State #1..28)
    const normalized = this.normalizeJourneyStatesSequence(states);
    this.db.journeyStates = normalized;
    this.persistSync(this.db);

    const finalUpdatedState = normalized.find(s => s.id === updatedState.id) || updatedState;

    this.addAudit(
      'JOURNEY_STATE_UPDATED',
      `Updated State Chronicles: ${finalUpdatedState.name} (Now Week ${finalUpdatedState.week}, State #${finalUpdatedState.stateNumber})`,
      adminUser
    );

    return finalUpdatedState;
  }

  public swapJourneyStates(idA: string, idB: string, adminUser = 'Admin'): JourneyState[] {
    const states = [...this.getJourneyStates()];
    const idxA = states.findIndex(s => s.id === idA || String(s.stateNumber) === idA);
    const idxB = states.findIndex(s => s.id === idB || String(s.stateNumber) === idB);

    if (idxA === -1 || idxB === -1) {
      throw new Error(`One or both states were not found: "${idA}", "${idB}"`);
    }

    const temp = states[idxA];
    states[idxA] = states[idxB];
    states[idxB] = temp;

    const normalized = this.normalizeJourneyStatesSequence(states);
    this.db.journeyStates = normalized;
    this.persistSync(this.db);

    this.addAudit(
      'JOURNEY_STATES_SWAPPED',
      `Swapped route sequence between Week ${normalized[idxA].week} (${normalized[idxA].name}) and Week ${normalized[idxB].week} (${normalized[idxB].name}).`,
      adminUser
    );

    return normalized;
  }

  public reorderJourneyStates(orderedIds: string[], adminUser = 'Admin'): JourneyState[] {
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      throw new Error('orderedIds array is required.');
    }

    const currentStates = this.getJourneyStates();
    const map = new Map(currentStates.map(s => [s.id, s]));

    const reordered: JourneyState[] = [];
    const seen = new Set<string>();

    for (const id of orderedIds) {
      const state = map.get(id);
      if (state && !seen.has(id)) {
        reordered.push(state);
        seen.add(id);
      }
    }

    // Add any remaining states that weren't in orderedIds
    for (const state of currentStates) {
      if (!seen.has(state.id)) {
        reordered.push(state);
        seen.add(state.id);
      }
    }

    const normalized = this.normalizeJourneyStatesSequence(reordered);
    this.db.journeyStates = normalized;
    this.persistSync(this.db);

    this.addAudit(
      'JOURNEY_STATES_REORDERED',
      `Expedition route reordered across ${normalized.length} states.`,
      adminUser
    );

    return normalized;
  }

  public moveJourneyState(stateId: string, direction: 'up' | 'down', adminUser = 'Admin'): JourneyState[] {
    const states = [...this.getJourneyStates()];
    const index = states.findIndex(s => s.id === stateId || String(s.stateNumber) === stateId);

    if (index === -1) {
      throw new Error(`Journey State "${stateId}" not found.`);
    }

    if (direction === 'up' && index > 0) {
      const temp = states[index];
      states[index] = states[index - 1];
      states[index - 1] = temp;
    } else if (direction === 'down' && index < states.length - 1) {
      const temp = states[index];
      states[index] = states[index + 1];
      states[index + 1] = temp;
    }

    const normalized = this.normalizeJourneyStatesSequence(states);
    this.db.journeyStates = normalized;
    this.persistSync(this.db);

    this.addAudit(
      'JOURNEY_STATE_MOVED',
      `Moved state "${stateId}" ${direction} to position #${normalized.findIndex(s => s.id === stateId) + 1}`,
      adminUser
    );

    return normalized;
  }

  public setJourneyStatePosition(stateId: string, targetPosition: number, adminUser = 'Admin'): JourneyState[] {
    const states = [...this.getJourneyStates()];
    const index = states.findIndex(s => s.id === stateId || String(s.stateNumber) === stateId);

    if (index === -1) {
      throw new Error(`Journey State "${stateId}" not found.`);
    }

    const clampedPos = Math.max(1, Math.min(states.length, targetPosition));
    const targetIdx = clampedPos - 1;

    if (index !== targetIdx) {
      const [item] = states.splice(index, 1);
      states.splice(targetIdx, 0, item);
    }

    const normalized = this.normalizeJourneyStatesSequence(states);
    this.db.journeyStates = normalized;
    this.persistSync(this.db);

    this.addAudit(
      'JOURNEY_STATE_POSITION_CHANGED',
      `Moved state "${stateId}" to sequence position #${clampedPos} (Week ${clampedPos})`,
      adminUser
    );

    return normalized;
  }

  public resetJourneyStates(stateId?: string, adminUser = 'Admin'): JourneyState[] {
    if (stateId) {
      const defaultState = JOURNEY_STATES.find(s => s.id === stateId || String(s.stateNumber) === stateId);
      if (!defaultState) {
        throw new Error(`Default state data not found for "${stateId}".`);
      }
      const states = this.getJourneyStates();
      const index = states.findIndex(s => s.id === stateId || String(s.stateNumber) === stateId);
      if (index !== -1) {
        // Keep the current sequence position but restore default textual/visual contents
        const currentPos = index + 1;
        states[index] = {
          ...JSON.parse(JSON.stringify(defaultState)),
          stateNumber: currentPos,
          week: currentPos
        };
        this.db.journeyStates = this.normalizeJourneyStatesSequence(states);
        this.persistSync(this.db);
        this.addAudit(
          'JOURNEY_STATE_RESET',
          `Reset State #${currentPos} (${defaultState.name}) to factory default chronicles.`,
          adminUser
        );
      }
      return this.db.journeyStates;
    }

    // Reset all 28 states to default order & contents
    this.db.journeyStates = this.normalizeJourneyStatesSequence(JSON.parse(JSON.stringify(JOURNEY_STATES)));
    this.persistSync(this.db);
    this.addAudit(
      'ALL_JOURNEY_STATES_RESET',
      'Reset all 28 Journey State Stories & Photos to original default expedition archives.',
      adminUser
    );
    return this.db.journeyStates;
  }

  public importJourneyStatesBatch(importedStates: JourneyState[], adminUser = 'Admin'): JourneyState[] {
    if (!Array.isArray(importedStates) || importedStates.length === 0) {
      throw new Error('Invalid imported states array.');
    }

    const currentStates = this.getJourneyStates();
    const map = new Map(currentStates.map(s => [s.id, s]));

    importedStates.forEach(imp => {
      if (imp && imp.id) {
        const existing = map.get(imp.id) || imp;
        map.set(imp.id, {
          ...existing,
          ...imp,
          updatedAt: new Date().toISOString()
        });
      }
    });

    const merged = Array.from(map.values()).sort((a, b) => a.stateNumber - b.stateNumber);
    const normalized = this.normalizeJourneyStatesSequence(merged);
    this.db.journeyStates = normalized;
    this.persistSync(this.db);

    this.addAudit(
      'JOURNEY_STATES_BATCH_IMPORTED',
      `Imported and synced ${importedStates.length} journey state chronicles.`,
      adminUser
    );

    return normalized;
  }

  public getContent(): SiteContent {
    if (!this.db.content) {
      this.db.content = JSON.parse(JSON.stringify(INITIAL_SITE_CONTENT));
      this.persistSync(this.db);
    } else {
      // Ensure defaults for any newly added fields
      if (!this.db.content.book.upiId) {
        this.db.content.book.upiId = INITIAL_SITE_CONTENT.book.upiId || '2shoes2faar@upi';
      }
      if (!this.db.content.book.upiQrImage) {
        this.db.content.book.upiQrImage = INITIAL_SITE_CONTENT.book.upiQrImage || '/assets/payment-qr.jpg';
      }
      if (!this.db.content.book.upiPayeeName) {
        this.db.content.book.upiPayeeName = INITIAL_SITE_CONTENT.book.upiPayeeName || 'Veer Shankad (2Shoes2Faar)';
      }
    }
    return this.db.content;
  }

  public updateContent(newContent: Partial<SiteContent>, adminUser = 'Admin'): SiteContent {
    const current = this.getContent();
    this.db.content = {
      ...current,
      ...newContent,
      hero: { ...current.hero, ...(newContent.hero || {}) },
      about: { ...current.about, ...(newContent.about || {}) },
      book: { ...current.book, ...(newContent.book || {}) },
      instagram: { ...current.instagram, ...(newContent.instagram || {}) },
      contact: { ...current.contact, ...(newContent.contact || {}) }
    };
    this.persistSync(this.db);
    this.addAudit('SITE_CONTENT_UPDATED', `Updated site content settings.`, adminUser);
    return this.db.content;
  }

  public updateBookContent(bookUpdates: Partial<SiteContent['book']>, adminUser = 'Admin'): SiteContent['book'] {
    const current = this.getContent();
    const updatedBook: SiteContent['book'] = {
      ...current.book,
      ...bookUpdates
    };
    this.db.content = {
      ...current,
      book: updatedBook
    };
    this.persistSync(this.db);
    this.addAudit(
      'BOOK_CONTENT_UPDATED',
      `Updated book configuration (Page count: ${updatedBook.pageCount}, Price: ₹${updatedBook.price}).`,
      adminUser
    );
    return updatedBook;
  }
}

export const serverDb = new ServerDatabase();
