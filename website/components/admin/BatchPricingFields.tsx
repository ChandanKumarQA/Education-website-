'use client';

import { useState } from 'react';
import { ImagePlus, Loader2, Tag, X } from 'lucide-react';
import { computeDiscountPercent, resolveMediaUrl, uploadAdminImage } from '@/services/api';

const QUICK_VALIDITY_LABELS = ['Till Exam', 'Till CBT', '6 Months', '12 Months'];

export interface BatchPricingPreviewProps {
  title: string;
  thumbnailUrl?: string;
  originalPricePaise?: number;
  pricePaise: number;
  validityLabel?: string;
  validityDays?: number;
}

/**
 * Horizontal batch card preview matching the storefront list style:
 * [Square rounded thumbnail] | Title / ₹MRP (X% OFF) / ₹Price for Validity
 */
export function BatchCardPreview({
  title,
  thumbnailUrl,
  originalPricePaise = 0,
  pricePaise,
  validityLabel,
  validityDays,
}: BatchPricingPreviewProps) {
  const imgSrc = resolveMediaUrl(thumbnailUrl);
  const mrpRupees = Math.round(Number(originalPricePaise || 0) / 100);
  const priceRupees = Math.round(Number(pricePaise || 0) / 100);
  const offPct = computeDiscountPercent(originalPricePaise, pricePaise);
  const validityText = validityLabel?.trim() || (validityDays ? `${validityDays} Days` : '');

  return (
    <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-gradient-to-br from-secondary via-secondary-light to-primary dark:border-slate-700">
        {imgSrc ? (
          <img src={imgSrc} alt={title || 'Batch preview'} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center text-[10px] font-bold text-white/90">
            <ImagePlus className="mb-1 h-5 w-5" />
            <span>No Image</span>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
        <p className="line-clamp-2 text-sm font-extrabold leading-snug text-ink dark:text-white sm:text-base">
          {title.trim() || 'Batch Name Preview'}
        </p>

        <div className="mt-2 space-y-0.5">
          {offPct > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400 line-through">₹{mrpRupees.toLocaleString('en-IN')}</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">({offPct}% OFF)</span>
            </div>
          )}
          <p className="text-sm font-extrabold text-ink dark:text-white">
            {priceRupees === 0 ? 'Free' : `₹${priceRupees.toLocaleString('en-IN')}`}
            {validityText ? <span className="font-bold"> for {validityText}</span> : null}
          </p>
        </div>
      </div>
    </div>
  );
}

export interface BatchPricingFieldsProps {
  title: string;
  thumbnailUrl: string;
  originalPriceRupees: string;
  priceRupees: string;
  validityLabel: string;
  validityDays?: string;
  showValidityDays?: boolean;
  isFree?: boolean;
  onFreeToggle?: (nextIsFree: boolean) => void;
  onChange: (patch: {
    thumbnailUrl?: string;
    originalPriceRupees?: string;
    priceRupees?: string;
    validityLabel?: string;
    validityDays?: string;
  }) => void;
  onError?: (msg: string | null) => void;
  labelPrefix?: string;
}

export default function BatchPricingFields({
  title,
  thumbnailUrl,
  originalPriceRupees,
  priceRupees,
  validityLabel,
  validityDays,
  showValidityDays = false,
  isFree,
  onFreeToggle,
  onChange,
  onError,
  labelPrefix = 'Batch',
}: BatchPricingFieldsProps) {
  const [uploading, setUploading] = useState(false);
  const [pctFocused, setPctFocused] = useState(false);
  const [pctDraft, setPctDraft] = useState('');

  const mrpPaise = Math.max(0, Math.round(Number(originalPriceRupees || 0) * 100));
  const offerPaise = Math.max(0, Math.round(Number(priceRupees || 0) * 100));
  const discountPct = computeDiscountPercent(mrpPaise, offerPaise);
  const priceHigherThanMrp = mrpPaise > 0 && offerPaise > mrpPaise;
  const previewSrc = resolveMediaUrl(thumbnailUrl);
  const currentlyFree = isFree ?? offerPaise === 0;

  function handlePercentChange(raw: string) {
    setPctDraft(raw);
    if (raw.trim() === '') return;
    const num = Number(raw);
    if (Number.isNaN(num)) return;
    const clamped = Math.min(100, Math.max(0, num));
    const mrp = Math.max(0, Number(originalPriceRupees || 0));
    if (mrp > 0) {
      const nextOffer = Math.max(0, Math.round(mrp * (1 - clamped / 100)));
      onChange({ priceRupees: String(nextOffer) });
      onFreeToggle?.(nextOffer === 0);
    } else if (clamped === 100) {
      onChange({ priceRupees: '0' });
      onFreeToggle?.(true);
    }
  }

  function handleOfferPriceChange(raw: string) {
    onChange({ priceRupees: raw });
    if (raw.trim() !== '') {
      const num = Number(raw);
      if (!Number.isNaN(num)) {
        onFreeToggle?.(num <= 0);
      }
    }
  }

  function handleMakeFreeClick() {
    setPctDraft('');
    onChange({ priceRupees: '0' });
    onFreeToggle?.(true);
  }

  async function handleImagePick(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    onError?.(null);
    try {
      const res = await uploadAdminImage(file);
      onChange({ thumbnailUrl: res.relativePath || res.url });
    } catch (e: any) {
      onError?.(e?.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-extrabold text-ink dark:text-white">
          <Tag className="h-3.5 w-3.5 text-primary" /> {labelPrefix} Image, Price &amp; Offer
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {discountPct > 0 && (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {discountPct}% OFF
            </span>
          )}
          <button
            type="button"
            onClick={handleMakeFreeClick}
            className={`rounded-full border px-3 py-0.5 text-[11px] font-extrabold transition ${
              currentlyFree
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300'
            }`}
          >
            {currentlyFree ? '✓ FREE Active' : 'Make Free (₹0)'}
          </button>
        </div>
      </div>

      {/* Image Upload + URL */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[auto,1fr]">
        <div className="flex items-center gap-3">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            {previewSrc ? (
              <>
                <img src={previewSrc} alt="Thumbnail" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => onChange({ thumbnailUrl: '' })}
                  className="absolute right-1 top-1 rounded-full bg-slate-900/75 p-0.5 text-white hover:bg-red-600"
                  aria-label="Remove image"
                >
                  <X className="h-3 w-3" />
                </button>
              </>
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                <ImagePlus className="h-6 w-6" />
              </div>
            )}
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-primary/60 bg-white px-3 py-2 text-xs font-bold text-primary transition hover:bg-primary/5 dark:bg-slate-900">
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading…
              </>
            ) : (
              <>
                <ImagePlus className="h-3.5 w-3.5" /> Upload Image
              </>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                handleImagePick(e.target.files?.[0]);
                e.currentTarget.value = '';
              }}
            />
          </label>
        </div>

        <div className="flex flex-col justify-center">
          <label className="mb-1 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
            Or paste Thumbnail Image URL (PNG/JPG/WEBP, max 5 MB)
          </label>
          <input
            type="text"
            placeholder="https://... or upload image"
            value={thumbnailUrl}
            onChange={(e) => onChange({ thumbnailUrl: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
      </div>

      {/* Price, Discount %, Offer Price & Validity */}
      <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${showValidityDays ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-ink-muted">
            Original Price / MRP (₹)
          </label>
          <input
            type="number"
            min={0}
            step="1"
            placeholder="e.g. 1999"
            value={originalPriceRupees}
            onChange={(e) => onChange({ originalPriceRupees: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-ink-muted">
            Offer Discount (%)
          </label>
          <div className="relative">
            <input
              type="number"
              min={0}
              max={100}
              step="1"
              placeholder="e.g. 73"
              value={pctFocused ? pctDraft : (discountPct > 0 ? String(discountPct) : '')}
              onFocus={() => {
                setPctFocused(true);
                setPctDraft(discountPct > 0 ? String(discountPct) : '');
              }}
              onBlur={() => setPctFocused(false)}
              onChange={(e) => handlePercentChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-7 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-600">
              %
            </span>
          </div>
          {!mrpPaise && (
            <p className="mt-1 text-[10px] text-ink-muted">Enter MRP first to auto-calculate price.</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-ink-muted">
            Offer / Selling Price (₹)
          </label>
          <input
            type="number"
            min={0}
            step="1"
            placeholder="0 = Free"
            value={priceRupees}
            onChange={(e) => handleOfferPriceChange(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-ink-muted">
            Offer Validity Label
          </label>
          <input
            type="text"
            placeholder="e.g. Till Exam / Till CBT"
            value={validityLabel}
            onChange={(e) => onChange({ validityLabel: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <div className="mt-1.5 flex flex-wrap gap-1">
            {QUICK_VALIDITY_LABELS.map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => onChange({ validityLabel: lbl })}
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                  validityLabel === lbl
                    ? 'bg-primary text-white'
                    : 'border border-slate-200 bg-white text-ink-muted hover:border-primary hover:text-primary dark:border-slate-700 dark:bg-slate-900'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {showValidityDays && (
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-ink-muted">
              Access Days
            </label>
            <input
              type="number"
              min={1}
              max={1825}
              placeholder="365"
              value={validityDays ?? '365'}
              onChange={(e) => onChange({ validityDays: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        )}
      </div>

      {priceHigherThanMrp && (
        <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
          Note: Offer Price is higher than Original Price (MRP), so no % OFF badge will be shown.
        </p>
      )}

      {/* Live Preview */}
      <div>
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
          Live Card Preview (Students View)
        </p>
        <BatchCardPreview
          title={title}
          thumbnailUrl={thumbnailUrl}
          originalPricePaise={mrpPaise}
          pricePaise={offerPaise}
          validityLabel={validityLabel}
          validityDays={validityDays ? Number(validityDays) : undefined}
        />
      </div>
    </div>
  );
}
