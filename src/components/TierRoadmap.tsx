import { useState } from 'react';
import { Lock, Check, Play, ChevronDown, Sparkle } from 'lucide-react';
import type { Card } from '@/lib/types';
import { computeTiers, cardTier, TIER_UNLOCK_ACCURACY, TIER_MIN_ANSWERS, type TierScope } from '@/lib/tiers';

interface Props {
  deckName: string;
  cards: Card[];
  scope: TierScope | null;
  onScopeChange: (scope: TierScope) => void;
  onPractice: (cards: Card[], title: string) => void;
}

const TIER_COLORS = ['#22C55E', '#3B82F6', '#F97316', '#EF4444', '#A855F7'];

function tierColor(tier: number): string {
  return TIER_COLORS[(tier - 1) % TIER_COLORS.length];
}

export function TierRoadmap({ deckName, cards, scope, onScopeChange, onPractice }: Props) {
  const [open, setOpen] = useState(false);
  const tiers = computeTiers(cards);
  if (tiers.length <= 1) return null;

  const active = scope ?? tiers.reduce((m, t) => (t.unlocked ? t.tier : m), 1);
  const maxUnlocked = tiers.reduce((m, t) => (t.unlocked ? t.tier : m), 1);
  const nextLocked = tiers.find((t) => !t.unlocked);
  const practiced = cards.filter((c) => (active === 'all' ? cardTier(c) <= maxUnlocked : cardTier(c) === active));

  return (
    <div className='border-t border-slate-100 bg-slate-50/60'>
      <button
        onClick={() => setOpen((o) => !o)}
        className='w-full px-4 py-2.5 flex items-center justify-between text-left'
        aria-expanded={open}
      >
        <span className='text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5'>
          <Sparkle size={13} className='text-amber-500' /> Learning path
        </span>
        <ChevronDown size={16} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className='px-4 pb-4 pt-1 space-y-2 card-enter'>
          {/* Path nodes */}
          <div className='flex items-stretch gap-0 overflow-x-auto no-scrollbar pb-1'>
            {tiers.map((t, i) => {
              const color = t.unlocked ? tierColor(t.tier) : '#CBD5E1';
              const isActive = active !== 'all' && active === t.tier;
              return (
                <div key={t.tier} className='flex items-center shrink-0'>
                  <button
                    onClick={() => t.unlocked && onScopeChange(t.tier)}
                    disabled={!t.unlocked}
                    className={`flex flex-col items-center w-16 py-1 rounded-xl transition-colors ${
                      isActive ? 'bg-white shadow-sm' : ''
                    } ${t.unlocked ? 'active:bg-white/70' : 'opacity-70'}`}
                    style={isActive ? { boxShadow: '0 0 0 2px ' + color } : undefined}
                    aria-label={t.unlocked ? `Practice tier ${t.tier}` : `Tier ${t.tier} locked`}
                  >
                    <span
                      className='w-10 h-10 rounded-full flex items-center justify-center text-white shadow-sm'
                      style={{ backgroundColor: color }}
                    >
                      {t.unlocked ? <Check size={20} strokeWidth={3} /> : <Lock size={17} />}
                    </span>
                    <span className='text-[10px] font-extrabold text-slate-600 mt-1'>Tier {t.tier}</span>
                    <span className='text-[10px] font-bold' style={{ color: t.unlocked ? color : '#94A3B8' }}>
                      {t.reviews > 0 ? `${t.accuracy}%` : `${t.total} new`}
                    </span>
                  </button>
                  {i < tiers.length - 1 && (
                    <span
                      className='w-4 h-1.5 rounded-full mx-0.5 mb-5'
                      style={{ backgroundColor: tiers[i + 1].unlocked ? tierColor(t.tier) : '#E2E8F0' }}
                    />
                  )}
                </div>
              );
            })}
            <div className='flex items-center shrink-0 ml-1'>
              <button
                onClick={() => onScopeChange('all')}
                className={`flex flex-col items-center w-16 py-1 rounded-xl transition-colors ${
                  active === 'all' ? 'bg-white shadow-sm' : ''
                }`}
                aria-label='Practice all unlocked tiers'
              >
                <span className='w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-white shadow-sm text-xs font-extrabold'>
                  {maxUnlocked}
                </span>
                <span className='text-[10px] font-extrabold text-slate-600 mt-1'>All open</span>
                <span className='text-[10px] font-bold text-slate-400'>
                  {cards.filter((c) => cardTier(c) <= maxUnlocked).length} cards
                </span>
              </button>
            </div>
          </div>

          {/* Unlock hint */}
          {nextLocked && (
            <p className='text-[11px] text-slate-500 bg-white border border-slate-200 rounded-xl px-3 py-2'>
              <span className='font-bold text-slate-700'>Tier {nextLocked.tier} locked.</span> Reach{' '}
              {TIER_UNLOCK_ACCURACY}% accuracy in tier {nextLocked.tier - 1} over at least {TIER_MIN_ANSWERS} answers to
              unlock it — currently{' '}
              {nextLocked.reviews > 0 ? `${nextLocked.accuracy}% over ${nextLocked.reviews}` : 'no'} answers yet.
            </p>
          )}

          {/* Practice button for the selected scope */}
          {practiced.length > 0 && (
            <button
              onClick={() =>
                onPractice(
                  practiced,
                  `${deckName} · Tier ${active === 'all' ? `1-${maxUnlocked}` : active}`
                )
              }
              className='w-full bg-brand-500 active:bg-brand-600 text-white font-bold rounded-xl py-2.5 flex items-center justify-center gap-1.5 text-sm transition-colors'
            >
              <Play size={15} fill='currentColor' />
              Practice {active === 'all' ? 'all unlocked tiers' : `tier ${active}`} ({practiced.length})
            </button>
          )}
        </div>
      )}
    </div>
  );
}