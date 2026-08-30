import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Sparkles,
  Save,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  RefreshCw,
  Eye,
  IndianRupee,
  Layers,
  FileText,
  QrCode,
  CreditCard,
  Upload,
  Copy,
  Check,
  RotateCcw
} from 'lucide-react';
import { api } from '../../services/api';
import { SiteContent } from '../../types';

interface BookSettingsManagerProps {
  onSaved?: () => void;
}

export const BookSettingsManager: React.FC<BookSettingsManagerProps> = ({ onSaved }) => {
  const [bookData, setBookData] = useState<SiteContent['book']>(() => api.getContent().book);
  const [saving, setSaving] = useState(false);
  const [copiedPreviewUpi, setCopiedPreviewUpi] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [newHighlight, setNewHighlight] = useState('');

  // Keep state synced with current data
  useEffect(() => {
    const current = api.getContent().book;
    setBookData(current);
  }, []);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    try {
      const sanitized: Partial<SiteContent['book']> = {
        ...bookData,
        pageCount: Number(bookData.pageCount) || 348,
        price: Number(bookData.price) || 499,
        originalPrice: Number(bookData.originalPrice) || 799,
        upiId: (bookData.upiId || '').trim() || '2shoes2faar@upi',
        upiQrImage: bookData.upiQrImage || '/assets/payment-qr.jpg',
        upiPayeeName: (bookData.upiPayeeName || '').trim() || 'Veer Shankad (2Shoes2Faar)'
      };

      const res = await api.updateBookContent(sanitized);
      if (res.success && res.book) {
        setBookData(res.book);
        setStatusMessage({
          type: 'success',
          text: `Book & UPI Payment settings (UPI ID: ${sanitized.upiId}) published successfully!`
        });
        if (onSaved) onSaved();
      } else {
        setStatusMessage({
          type: 'error',
          text: res.message || 'Failed to save book settings.'
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'An error occurred while saving.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 8 * 1024 * 1024) {
        setStatusMessage({
          type: 'error',
          text: 'QR Image exceeds 8MB limit. Please upload a smaller image file.'
        });
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setBookData(prev => ({
          ...prev,
          upiQrImage: result
        }));
        setStatusMessage({
          type: 'success',
          text: 'Custom UPI QR Code image loaded. Remember to click "Save & Publish Changes" to apply.'
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleResetQr = () => {
    setBookData(prev => ({
      ...prev,
      upiQrImage: '/assets/payment-qr.jpg'
    }));
    setStatusMessage({
      type: 'success',
      text: 'Reset QR Code to default system image.'
    });
  };

  const handleCopyPreviewUpi = () => {
    if (!bookData.upiId) return;
    navigator.clipboard.writeText(bookData.upiId);
    setCopiedPreviewUpi(true);
    setTimeout(() => setCopiedPreviewUpi(false), 2000);
  };

  const handleAddHighlight = () => {
    if (!newHighlight.trim()) return;
    setBookData(prev => ({
      ...prev,
      highlights: [...prev.highlights, newHighlight.trim()]
    }));
    setNewHighlight('');
  };

  const handleRemoveHighlight = (index: number) => {
    setBookData(prev => ({
      ...prev,
      highlights: prev.highlights.filter((_, idx) => idx !== index)
    }));
  };

  const handleHighlightChange = (index: number, val: string) => {
    setBookData(prev => {
      const updated = [...prev.highlights];
      updated[index] = val;
      return { ...prev, highlights: updated };
    });
  };

  return (
    <div id="book-settings-manager" className="space-y-6">
      {/* Top Banner with Explanation */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-6 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#C2410C]/10 dark:bg-stone-800 flex items-center justify-center text-[#C2410C] dark:text-amber-400">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-stone-100">
                Book Settings, Pricing & UPI Payment Gateway
              </h2>
              <p className="text-xs text-[#78716C] dark:text-stone-400 mt-0.5">
                Manage the live UPI ID for incoming payments, QR code image, book pricing, and page count across all order forms.
              </p>
            </div>
          </div>

          <button
            onClick={() => handleSave()}
            disabled={saving}
            className="px-6 py-2.5 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold rounded-full shadow-xs transition-all flex items-center gap-2 cursor-pointer self-start sm:self-center disabled:opacity-50"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Publishing...' : 'Save & Publish Changes'}</span>
          </button>
        </div>

        {/* Live Status Message */}
        {statusMessage && (
          <div
            className={`p-3.5 rounded-2xl text-xs flex items-center gap-2.5 transition-all ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            )}
            <span className="font-medium">{statusMessage.text}</span>
          </div>
        )}
      </div>

      {/* Live Preview Strip */}
      <div className="bg-[#FAF8F5] dark:bg-stone-900/80 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
        <div className="p-3 bg-white dark:bg-stone-800 rounded-2xl border border-[#E7E2DA] dark:border-stone-700/60">
          <span className="text-[10px] uppercase font-bold text-[#78716C] dark:text-stone-400 block mb-1">
            Current UPI ID (VPA)
          </span>
          <span className="text-sm sm:text-base font-bold font-mono text-[#C2410C] dark:text-amber-400 truncate block">
            {bookData.upiId || '2shoes2faar@upi'}
          </span>
        </div>

        <div className="p-3 bg-white dark:bg-stone-800 rounded-2xl border border-[#E7E2DA] dark:border-stone-700/60">
          <span className="text-[10px] uppercase font-bold text-[#78716C] dark:text-stone-400 block mb-1">
            Book Launch Price
          </span>
          <span className="text-xl font-bold font-editorial text-emerald-600 dark:text-emerald-400">
            ₹{bookData.price || 499}
          </span>
        </div>

        <div className="p-3 bg-white dark:bg-stone-800 rounded-2xl border border-[#E7E2DA] dark:border-stone-700/60">
          <span className="text-[10px] uppercase font-bold text-[#78716C] dark:text-stone-400 block mb-1">
            Page Count
          </span>
          <span className="text-xl font-bold font-editorial text-[#1C1917] dark:text-stone-200">
            {bookData.pageCount || 348} Pages
          </span>
        </div>

        <div className="p-3 bg-white dark:bg-stone-800 rounded-2xl border border-[#E7E2DA] dark:border-stone-700/60">
          <span className="text-[10px] uppercase font-bold text-[#78716C] dark:text-stone-400 block mb-1">
            Discount Applied
          </span>
          <span className="text-xl font-bold font-editorial text-amber-600 dark:text-amber-400">
            {Math.max(0, Math.round(((bookData.originalPrice - bookData.price) / (bookData.originalPrice || 799)) * 100))}% OFF
          </span>
        </div>
      </div>

      {/* Settings Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* UPI PAYMENT GATEWAY & QR CONFIGURATION SECTION */}
        <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg font-bold text-[#1C1917] dark:text-stone-100 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#C2410C] dark:text-amber-400" />
              <span>UPI Payment ID & QR Code Gateway (Order Form)</span>
            </h3>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
              Live in Public Order Modal
            </span>
          </div>

          <p className="text-xs text-[#78716C] dark:text-stone-400">
            Supporters who click <strong>"Order Book — ₹499"</strong> will scan this QR code or copy this UPI ID to complete their payment.
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
            {/* Left: UPI ID & Payee Name fields */}
            <div className="lg:col-span-2 space-y-4">
              {/* UPI ID (VPA) */}
              <div>
                <label className="text-xs font-bold text-[#1C1917] dark:text-stone-200 block mb-1">
                  Official UPI ID (VPA) *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={bookData.upiId || ''}
                    onChange={(e) => setBookData({ ...bookData, upiId: e.target.value })}
                    placeholder="e.g. 2shoes2faar@upi or yourname@okhdfcbank"
                    className="w-full pl-3.5 pr-20 py-2.5 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleCopyPreviewUpi}
                    className="absolute right-2 top-2 px-2.5 py-1 text-xs bg-[#FAF8F5] dark:bg-stone-700 hover:bg-[#EAE4D9] dark:hover:bg-stone-600 text-[#1C1917] dark:text-stone-200 rounded-lg border border-[#D1C7B7] dark:border-stone-600 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    {copiedPreviewUpi ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedPreviewUpi ? 'Copied' : 'Test Copy'}</span>
                  </button>
                </div>
                <span className="text-[11px] text-[#78716C] dark:text-stone-400 mt-1 block">
                  This exact UPI ID is displayed on the payment step of the order form and gets copied when users click "Copy UPI ID".
                </span>
              </div>

              {/* Payee Name */}
              <div>
                <label className="text-xs font-bold text-[#1C1917] dark:text-stone-200 block mb-1">
                  Payee Account Name
                </label>
                <input
                  type="text"
                  value={bookData.upiPayeeName || ''}
                  onChange={(e) => setBookData({ ...bookData, upiPayeeName: e.target.value })}
                  placeholder="e.g. Veer Shankad (2Shoes2Faar)"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none"
                />
                <span className="text-[11px] text-[#78716C] dark:text-stone-400 mt-1 block">
                  Shown as the verified account holder name below the QR Code.
                </span>
              </div>

              {/* Delivery / Shipping Note */}
              <div>
                <label className="text-xs font-bold text-[#1C1917] dark:text-stone-200 block mb-1">
                  Shipping &amp; Dispatch Note
                </label>
                <input
                  type="text"
                  value={bookData.deliveryInfo || ''}
                  onChange={(e) => setBookData({ ...bookData, deliveryInfo: e.target.value })}
                  placeholder="e.g. Free shipping all across India via Speed Post."
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none"
                />
              </div>
            </div>

            {/* Right: UPI QR Code image preview and uploader */}
            <div className="bg-[#FAF8F5] dark:bg-stone-800/80 p-4 rounded-2xl border border-[#E7E2DA] dark:border-stone-700 flex flex-col items-center justify-between text-center space-y-3">
              <span className="text-xs font-bold text-[#1C1917] dark:text-stone-200 flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
                <span>UPI QR Code Preview</span>
              </span>

              <div className="w-36 h-36 sm:w-44 sm:h-44 bg-white p-2 rounded-xl border border-stone-200 dark:border-stone-700 shadow-xs flex items-center justify-center overflow-hidden">
                {bookData.upiQrImage ? (
                  <img
                    src={bookData.upiQrImage}
                    alt="UPI QR Code"
                    className="w-full h-full object-contain rounded-lg"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-stone-400">
                    <QrCode className="w-16 h-16" />
                    <span className="text-[10px] mt-1">Default QR</span>
                  </div>
                )}
              </div>

              <div className="w-full space-y-2">
                <label className="w-full px-3.5 py-2 bg-[#EAE4D9] dark:bg-stone-700 hover:bg-[#DDD5C7] dark:hover:bg-stone-600 text-[#1C1917] dark:text-stone-100 text-xs font-semibold rounded-xl cursor-pointer flex items-center justify-center gap-1.5 transition-colors shadow-2xs">
                  <Upload className="w-3.5 h-3.5 text-[#C2410C] dark:text-amber-400" />
                  <span>Upload New QR Image</span>
                  <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
                </label>

                {bookData.upiQrImage && bookData.upiQrImage !== '/assets/payment-qr.jpg' && (
                  <button
                    type="button"
                    onClick={handleResetQr}
                    className="w-full px-2.5 py-1 text-[11px] text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset to Default QR</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Core Book Numbers & Title */}
        <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 dark:border-stone-800 pb-3">
            <h3 className="font-editorial text-lg font-bold text-[#1C1917] dark:text-stone-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
              <span>Total Story Pages &amp; Book Specifications</span>
            </h3>
            <span className="text-[11px] font-semibold text-[#C2410C] dark:text-amber-400 bg-[#C2410C]/10 dark:bg-stone-800 px-2.5 py-1 rounded-lg border border-[#C2410C]/20">
              Dynamically reflects across all public pages
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {/* Total Story Pages Count */}
            <div className="p-4 bg-[#FAF8F5] dark:bg-stone-800/80 rounded-2xl border-2 border-[#C2410C]/30 dark:border-amber-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#1C1917] dark:text-stone-100 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#C2410C]" />
                  <span>Total Story Pages *</span>
                </label>
                <span className="text-[10px] font-mono font-bold bg-[#C2410C] text-white px-2 py-0.5 rounded-full">
                  LIVE COUNTER
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  min={1}
                  max={5000}
                  required
                  value={bookData.pageCount || ''}
                  onChange={(e) => setBookData({ ...bookData, pageCount: Math.max(1, Number(e.target.value)) })}
                  className="w-full pl-3.5 pr-14 py-2.5 text-base bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none font-bold shadow-2xs"
                  placeholder="e.g. 348"
                />
                <span className="absolute right-3 top-3 text-xs text-[#78716C] dark:text-stone-400 font-bold uppercase">
                  pages
                </span>
              </div>

              {/* Quick Adjustment Stepper Buttons */}
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setBookData(prev => ({ ...prev, pageCount: Math.max(1, (prev.pageCount || 348) - 10) }))}
                  className="px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-[11px] font-bold rounded-lg hover:bg-stone-100 transition-colors"
                >
                  -10
                </button>
                <button
                  type="button"
                  onClick={() => setBookData(prev => ({ ...prev, pageCount: Math.max(1, (prev.pageCount || 348) - 1) }))}
                  className="px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-[11px] font-bold rounded-lg hover:bg-stone-100 transition-colors"
                >
                  -1
                </button>
                <button
                  type="button"
                  onClick={() => setBookData(prev => ({ ...prev, pageCount: (prev.pageCount || 348) + 1 }))}
                  className="px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-[11px] font-bold rounded-lg hover:bg-stone-100 transition-colors"
                >
                  +1
                </button>
                <button
                  type="button"
                  onClick={() => setBookData(prev => ({ ...prev, pageCount: (prev.pageCount || 348) + 10 }))}
                  className="px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-[11px] font-bold rounded-lg hover:bg-stone-100 transition-colors"
                >
                  +10
                </button>
              </div>

              <span className="text-[11px] text-[#78716C] dark:text-stone-400 block leading-tight">
                Controls the live page count counter shown on Home, Book Showcase, Table of Contents, 28 States Expedition page, and Order forms.
              </span>
            </div>

            {/* Price */}
            <div className="p-4 bg-[#FAF8F5] dark:bg-stone-800/80 rounded-2xl border border-stone-200 dark:border-stone-700 space-y-2">
              <label className="text-xs font-bold text-[#1C1917] dark:text-stone-200 block">
                Book Launch Price (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-xs text-[#78716C] dark:text-stone-400 font-bold">
                  ₹
                </span>
                <input
                  type="number"
                  min={1}
                  required
                  value={bookData.price}
                  onChange={(e) => setBookData({ ...bookData, price: Number(e.target.value) })}
                  className="w-full pl-8 pr-3.5 py-2.5 text-sm bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none font-bold"
                />
              </div>
              <span className="text-[11px] text-[#78716C] dark:text-stone-400 block leading-tight">
                Official price for book orders with free Speed Post shipping across India.
              </span>
            </div>

            {/* MRP */}
            <div className="p-4 bg-[#FAF8F5] dark:bg-stone-800/80 rounded-2xl border border-stone-200 dark:border-stone-700 space-y-2">
              <label className="text-xs font-bold text-[#1C1917] dark:text-stone-200 block">
                MRP / Regular Price (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-xs text-[#78716C] dark:text-stone-400 font-bold">
                  ₹
                </span>
                <input
                  type="number"
                  min={1}
                  required
                  value={bookData.originalPrice}
                  onChange={(e) => setBookData({ ...bookData, originalPrice: Number(e.target.value) })}
                  className="w-full pl-8 pr-3.5 py-2.5 text-sm bg-white dark:bg-stone-900 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none font-bold"
                />
              </div>
              <span className="text-[11px] text-[#78716C] dark:text-stone-400 block leading-tight">
                Original retail price shown as strike-through savings.
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {/* Title */}
            <div>
              <label className="text-xs font-bold text-[#1C1917] dark:text-stone-200 block mb-1">
                Book Title *
              </label>
              <input
                type="text"
                required
                value={bookData.title}
                onChange={(e) => setBookData({ ...bookData, title: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none"
              />
            </div>

            {/* Author */}
            <div>
              <label className="text-xs font-bold text-[#1C1917] dark:text-stone-200 block mb-1">
                Author Display Name *
              </label>
              <input
                type="text"
                required
                value={bookData.author}
                onChange={(e) => setBookData({ ...bookData, author: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none"
              />
            </div>
          </div>

          {/* Subtitle */}
          <div>
            <label className="text-xs font-bold text-[#1C1917] dark:text-stone-200 block mb-1">
              Subtitle
            </label>
            <input
              type="text"
              value={bookData.subtitle}
              onChange={(e) => setBookData({ ...bookData, subtitle: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none"
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-bold text-[#1C1917] dark:text-stone-200 block mb-1">
              Book Synopsis &amp; Story Description
            </label>
            <textarea
              rows={4}
              value={bookData.description}
              onChange={(e) => setBookData({ ...bookData, description: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none leading-relaxed resize-none"
            />
          </div>
        </div>

        {/* Book Highlights & Package Checklist */}
        <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#E7E2DA] dark:border-stone-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg font-bold text-[#1C1917] dark:text-stone-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C2410C] dark:text-amber-400" />
              <span>What's Included (Book Order Checklist)</span>
            </h3>
            <span className="text-xs text-[#78716C] dark:text-stone-400">
              {bookData.highlights.length} bullet points
            </span>
          </div>

          <div className="space-y-2.5">
            {bookData.highlights.map((highlight, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={highlight}
                  onChange={(e) => handleHighlightChange(idx, e.target.value)}
                  className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-[#FAF8F5] dark:bg-stone-800 border border-[#E7E2DA] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveHighlight(idx)}
                  className="p-2 text-[#78716C] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-colors cursor-pointer"
                  title="Remove bullet point"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Add new bullet point */}
          <div className="flex items-center gap-2 pt-2 border-t border-[#F2ECE1] dark:border-stone-800">
            <input
              type="text"
              placeholder="Add a new feature or highlight..."
              value={newHighlight}
              onChange={(e) => setNewHighlight(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddHighlight();
                }
              }}
              className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-white dark:bg-stone-800 border border-[#D1C7B7] dark:border-stone-700 rounded-xl text-[#1C1917] dark:text-stone-100 focus:ring-2 focus:ring-[#C2410C] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddHighlight}
              className="px-4 py-2 bg-[#FAF8F5] dark:bg-stone-800 hover:bg-[#EAE4D9] dark:hover:bg-stone-700 text-[#1C1917] dark:text-stone-200 text-xs font-bold rounded-xl border border-[#D1C7B7] dark:border-stone-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Save Bar */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-8 py-3 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs sm:text-sm font-bold rounded-full shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Publishing to Webpages...' : 'Save & Publish All Book Updates'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
