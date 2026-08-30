import React, { useEffect } from 'react';
import { 
  AlertTriangle, 
  Trash2, 
  RotateCcw, 
  X, 
  AlertCircle, 
  ShieldAlert,
  CheckCircle2,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export type ConfirmVariant = 'danger' | 'warning' | 'info';

export interface AdminConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  subtitle?: string;
  message?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
  icon?: 'trash' | 'alert' | 'reset' | 'shield' | 'info';
  isLoading?: boolean;
  itemDetails?: {
    label: string;
    value: React.ReactNode;
  }[];
  consequenceWarning?: string;
  confirmPhrase?: string; // Optional type-to-confirm for ultra-destructive operations
}

export const AdminConfirmModal: React.FC<AdminConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  subtitle,
  message,
  confirmText = 'Confirm Action',
  cancelText = 'Cancel',
  variant = 'danger',
  icon = 'trash',
  isLoading = false,
  itemDetails,
  consequenceWarning,
  confirmPhrase
}) => {
  const [typedPhrase, setTypedPhrase] = React.useState('');

  useEffect(() => {
    if (!isOpen) {
      setTypedPhrase('');
    }
  }, [isOpen]);

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const isConfirmedPhraseMatch = !confirmPhrase || typedPhrase.trim().toLowerCase() === confirmPhrase.trim().toLowerCase();

  const getVariantStyles = () => {
    switch (variant) {
      case 'danger':
        return {
          iconBg: 'bg-red-500/10 dark:bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/30',
          badgeGlow: 'from-red-500/20 to-orange-500/20',
          btnConfirm: 'bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-lg shadow-red-600/20 focus:ring-red-500',
          accentBorder: 'border-red-200 dark:border-red-900/50'
        };
      case 'warning':
        return {
          iconBg: 'bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/30',
          badgeGlow: 'from-amber-500/20 to-yellow-500/20',
          btnConfirm: 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white shadow-lg shadow-amber-600/20 focus:ring-amber-500',
          accentBorder: 'border-amber-200 dark:border-amber-900/50'
        };
      case 'info':
      default:
        return {
          iconBg: 'bg-stone-500/10 dark:bg-stone-500/20 text-[#C2410C] dark:text-amber-400 border-[#C2410C]/30',
          badgeGlow: 'from-orange-500/20 to-amber-500/20',
          btnConfirm: 'bg-[#C2410C] hover:bg-[#EA580C] text-white shadow-lg shadow-orange-600/20 focus:ring-orange-500',
          accentBorder: 'border-stone-200 dark:border-stone-800'
        };
    }
  };

  const styles = getVariantStyles();

  const renderIcon = () => {
    switch (icon) {
      case 'trash':
        return <Trash2 className="w-6 h-6" />;
      case 'reset':
        return <RotateCcw className="w-6 h-6" />;
      case 'shield':
        return <ShieldAlert className="w-6 h-6" />;
      case 'info':
        return <Info className="w-6 h-6" />;
      case 'alert':
      default:
        return <AlertTriangle className="w-6 h-6" />;
    }
  };

  return (
    <AnimatePresence>
      <div 
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
        onClick={isLoading ? undefined : onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden my-8"
        >
          {/* Top Decorative Gradient */}
          <div className={`h-2 bg-gradient-to-r ${styles.badgeGlow}`} />

          {/* Modal Header */}
          <div className="p-6 sm:p-7 pb-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className={`p-3 rounded-2xl border ${styles.iconBg} relative shrink-0 shadow-xs`}>
                  {renderIcon()}
                </div>
                <div>
                  <h3 className="font-editorial text-xl font-bold text-[#1C1917] dark:text-stone-100 leading-tight">
                    {title}
                  </h3>
                  {subtitle && (
                    <p className="text-xs text-[#78716C] dark:text-stone-400 mt-0.5">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Message Body */}
            {message && (
              <div className="mt-4 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                {message}
              </div>
            )}

            {/* Structured Item Details Cards */}
            {itemDetails && itemDetails.length > 0 && (
              <div className="mt-4 bg-stone-50 dark:bg-stone-800/70 rounded-2xl border border-stone-200 dark:border-stone-700/80 p-4 space-y-2.5">
                {itemDetails.map((detail, idx) => (
                  <div key={idx} className="flex items-start justify-between text-xs gap-3">
                    <span className="text-stone-500 dark:text-stone-400 font-medium shrink-0">
                      {detail.label}:
                    </span>
                    <span className="font-semibold text-stone-800 dark:text-stone-200 text-right break-all">
                      {detail.value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Consequence Warning Banner */}
            {consequenceWarning && (
              <div className="mt-4 p-3.5 bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/30 rounded-xl flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div className="leading-snug">
                  {consequenceWarning}
                </div>
              </div>
            )}

            {/* Optional Type to Confirm Input */}
            {confirmPhrase && (
              <div className="mt-4 space-y-2">
                <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                  To confirm, type <span className="font-mono font-bold text-red-600 dark:text-red-400">{confirmPhrase}</span> below:
                </label>
                <input
                  type="text"
                  value={typedPhrase}
                  onChange={(e) => setTypedPhrase(e.target.value)}
                  placeholder={`Type "${confirmPhrase}"`}
                  className="w-full px-3.5 py-2 text-sm bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-red-500 text-stone-900 dark:text-white"
                />
              </div>
            )}
          </div>

          {/* Modal Actions Footer */}
          <div className="p-6 sm:p-7 pt-3 bg-stone-50/80 dark:bg-stone-850 border-t border-stone-100 dark:border-stone-800 flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
            <button
              type="button"
              disabled={isLoading}
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold text-stone-700 dark:text-stone-300 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 rounded-xl border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
            >
              {cancelText}
            </button>

            <button
              type="button"
              disabled={isLoading || !isConfirmedPhraseMatch}
              onClick={async () => {
                await onConfirm();
              }}
              className={`w-full sm:w-auto px-6 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${styles.btnConfirm}`}
            >
              {isLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  {variant === 'danger' && <Trash2 className="w-3.5 h-3.5" />}
                  {variant === 'warning' && <RotateCcw className="w-3.5 h-3.5" />}
                  {variant === 'info' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>{confirmText}</span>
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
