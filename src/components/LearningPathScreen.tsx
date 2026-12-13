import { useMemo } from 'react';
import { Award, BookOpen, Check, ChevronDown, GitBranch, GitMerge, Lock, Play, Star, Trophy } from 'lucide-react';
import type { Card, ProfileId } from '@/lib/types';
import { CardImage } from '@/components/CardImage';
import { cardTier, computeTiers, maxUnlockedTier, type TierInfo } from '@/lib/tiers';
import { masteryTier } from '@/components/DeckCard';

interface Props {
  cards: Card[];
  decks: string[];
  selectedDeck: string | null;
  profile: ProfileId;
  onSelectDeck: (deck: string) => void;
  onPractice: (cards: Card[], title: string) => void;
}

type PathNode = {
  id: string;
  title: string;
  description: string;
  percent: number;
  color: string;
  status: 'open' | 'locked' | 'complete';
  cards: Card[];
  branch?: 'left' | 'right' | 'merge';
  icon: 'book' | 'star' | 'award' | 'trophy' | 'merge';
};

function nodeColor(percent: number): string {
  if (percent >= 100) return '#EAB308';
  if (percent >= 70) return '#22C55E';
  if (percent >= 35) return '#F97316';
  return '#EF4444';
}

function tierPercent(tier: TierInfo, cards: Card[]): number {
  if (tier.reviews > 0) return tier.accuracy;
  const tierCards = cards.filter((card) => cardTier(card) === tier.tier);
  if (tierCards.length === 0) return 0;
  return Math.round((tierCards.reduce((sum, card) => sum + (card.strength ?? 0), 0) / (tierCards.length * 5)) * 100);
}

function hasBranching(cards: Card[], tiers: TierInfo[]): boolean {
  const text = cards.flatMap((card) => [...card.tags, card.frontText, card.backText]).join(' ').toLowerCase();
  return /apa|inpex|client|standard/.test(text) || tiers.length >= 4;
}

function buildNodes(cards: Card[]): PathNode[] {
  const tiers = computeTiers(cards);
  const nodes: PathNode[] = tiers.slice(0, 3).map((tier, index) => {
    const percent = tierPercent(tier, cards);
    const tierCards = cards.filter((card) => cardTier(card) === tier.tier);
    const status = !tier.unlocked ? 'locked' : percent >= 100 ? 'complete' : 'open';
    return {
      id: `tier-${tier.tier}`,
      title: `Level ${tier.tier}`,
      description: index === 0 ? 'Intro symbols and core recognition' : index === 1 ? 'Niche and rare symbols' : 'Applied reading and recall',
      percent,
      color: nodeColor(percent),
      status,
      cards: tierCards,
      icon: index === 0 ? 'book' : index === 1 ? 'star' : 'award',
    };
  });

  if (!hasBranching(cards, tiers)) {
    return nodes.concat(
      tiers.slice(3).map((tier) => {
        const percent = tierPercent(tier, cards);
        return {
          id: `tier-${tier.tier}`,
          title: `Level ${tier.tier}`,
          description: 'Advanced symbols and applied comparison',
          percent,
          color: nodeColor(percent),
          status: !tier.unlocked ? 'locked' : percent >= 100 ? 'complete' : 'open',
          cards: cards.filter((card) => cardTier(card) === tier.tier),
          icon: 'trophy',
        };
      })
    );
  }

  const unlocked = maxUnlockedTier(tiers);
  const branchCards = cards.filter((card) => /apa/i.test(`${card.tags.join(' ')} ${card.frontText} ${card.backText}`));
  const inpexCards = cards.filter((card) => /inpex/i.test(`${card.tags.join(' ')} ${card.frontText} ${card.backText}`));
  const fallbackBranchCards = cards.filter((card) => cardTier(card) >= 3);
  const leftCards = branchCards.length > 0 ? branchCards : fallbackBranchCards.filter((_, index) => index % 2 === 0);
  const rightCards = inpexCards.length > 0 ? inpexCards : fallbackBranchCards.filter((_, index) => index % 2 === 1);
  const branchPercent = (branch: Card[]) =>
    branch.length === 0 ? 0 : Math.round((branch.reduce((sum, card) => sum + (card.strength ?? 0), 0) / (branch.length * 5)) * 100);
  const leftPercent = branchPercent(leftCards);
  const rightPercent = branchPercent(rightCards);
  const mergeUnlocked = leftPercent >= 90 && rightPercent >= 90;

  return [
    ...nodes,
    {
      id: 'apa',
      title: 'APA standard',
      description: 'Recognize the first client standard branch',
      percent: leftPercent,
      color: nodeColor(leftPercent),
      status: unlocked >= 3 ? (leftPercent >= 100 ? 'complete' : 'open') : 'locked',
      cards: leftCards,
      branch: 'left',
      icon: 'star',
    },
    {
      id: 'inpex',
      title: 'INPEX standard',
      description: 'Recognize the second client standard branch',
      percent: rightPercent,
      color: nodeColor(rightPercent),
      status: unlocked >= 3 ? (rightPercent >= 100 ? 'complete' : 'open') : 'locked',
      cards: rightCards,
      branch: 'right',
      icon: 'star',
    },
    {
      id: 'comparison',
      title: 'Comparison capstone',
      description: 'Compare standards and choose the right convention',
      percent: mergeUnlocked ? Math.min(leftPercent, rightPercent) : Math.min(leftPercent, rightPercent),
      color: mergeUnlocked ? nodeColor(Math.min(leftPercent, rightPercent)) : '#CBD5E1',
      status: mergeUnlocked ? 'open' : 'locked',
      cards: [...leftCards, ...rightCards],
      branch: 'merge',
      icon: 'merge',
    },
  ];
}

function NodeIcon({ node }: { node: PathNode }) {
  if (node.status === 'locked') return <Lock size={20} />;
  if (node.status === 'complete') return <Check size={23} strokeWidth={3} />;
  if (node.icon === 'book') return <BookOpen size={21} />;
  if (node.icon === 'star') return <Star size={22} fill="currentColor" />;
  if (node.icon === 'award') return <Award size={22} />;
  if (node.icon === 'merge') return <GitMerge size={22} />;
  return <Trophy size={22} />;
}

function PathNodeCard({ node, profile, onPractice }: { node: PathNode; profile: ProfileId; onPractice: (cards: Card[], title: string) => void }) {
  const previews = node.cards.filter((card) => card.frontImage || card.backImage).slice(0, 3);
  const canPractice = node.status !== 'locked' && node.cards.length > 0;
  return (
    <div className={`relative flex items-center gap-3 ${node.branch === 'right' ? 'flex-row-reverse text-right' : ''}`}>
      <button
        disabled={!canPractice}
        onClick={() => onPractice(node.cards, node.title)}
        className="relative shrink-0 w-[76px] h-[76px] rounded-full border-[7px] border-white shadow-lg overflow-hidden flex items-center justify-center text-white transition-transform active:scale-95 disabled:cursor-default"
        style={{ background: `linear-gradient(to top, ${node.color} ${node.percent}%, ${node.status === 'locked' ? '#E2E8F0' : '#F8FAFC'} ${node.percent}%)` }}
        aria-label={`${node.title}: ${node.percent}%`}
      >
        <span className={`w-[54px] h-[54px] rounded-full flex items-center justify-center ${node.status === 'locked' ? 'text-slate-400' : 'text-white'}`} style={{ backgroundColor: node.percent > 0 ? `${node.color}cc` : '#CBD5E1' }}>
          <NodeIcon node={node} />
        </span>
        <span className="absolute -bottom-0.5 rounded-full bg-white/90 px-1.5 text-[10px] font-extrabold" style={{ color: node.status === 'locked' ? '#94A3B8' : node.color }}>
          {node.percent}%
        </span>
      </button>
      <div className={`min-w-0 flex-1 ${node.branch === 'right' ? 'items-end' : ''}`}>
        <div className={`flex items-center gap-2 ${node.branch === 'right' ? 'justify-end' : ''}`}>
          <h3 className="text-sm font-extrabold text-slate-800">{node.title}</h3>
          {node.status === 'complete' && <span className="text-[10px] font-bold text-amber-600">Mastered</span>}
        </div>
        <p className="text-xs text-slate-500 leading-relaxed mt-0.5">{node.description}</p>
        {previews.length > 0 && (
          <div className={`flex gap-1.5 mt-2 ${node.branch === 'right' ? 'justify-end' : ''}`} aria-label="Question previews">
            {previews.map((card) => (
              <div key={card.id} className="w-9 h-9 rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                <CardImage src={card.frontImage || card.backImage} alt={card.frontText} className="w-full h-full object-cover" profile={profile} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function LearningPathScreen({ cards, decks, selectedDeck, profile, onSelectDeck, onPractice }: Props) {
  const deckCards = useMemo(() => cards.filter((card) => card.deck === selectedDeck), [cards, selectedDeck]);
  const nodes = useMemo(() => buildNodes(deckCards), [deckCards]);
  const mastery = masteryTier(deckCards.length > 0 ? Math.round((deckCards.reduce((sum, card) => sum + card.strength, 0) / (deckCards.length * 5)) * 100) : 0);

  return (
    <div className="pb-6">
      <div className="rounded-3xl p-5 mb-4 bg-gradient-to-br from-brand-50 via-white to-brand-100 border border-brand-100 shadow-sm">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-600">Learning path</p>
        <div className="flex items-start justify-between gap-3 mt-1">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-800">{selectedDeck || 'Choose a deck'}</h2>
            <p className="text-sm text-slate-500 mt-1">Follow the symbols, unlock each stage, and master the standards.</p>
          </div>
          <div className="rounded-2xl bg-white/85 px-3 py-2 text-center shadow-sm shrink-0">
            <div className="text-lg font-extrabold" style={{ color: mastery.color }}>{deckCards.length > 0 ? mastery.label : 'Ready'}</div>
            <div className="text-[10px] font-bold text-slate-400">{deckCards.length} cards</div>
          </div>
        </div>
        <label className="block mt-4">
          <span className="sr-only">Choose deck</span>
          <div className="relative">
            <select value={selectedDeck ?? ''} onChange={(event) => onSelectDeck(event.target.value)} className="w-full appearance-none rounded-2xl border border-brand-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:border-brand-500">
              {decks.map((deck) => <option key={deck} value={deck}>{deck}</option>)}
            </select>
            <ChevronDown size={18} className="pointer-events-none absolute right-4 top-3.5 text-brand-500" />
          </div>
        </label>
      </div>

      {deckCards.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-8 text-center">
          <GitBranch size={34} className="mx-auto text-slate-300 mb-2" />
          <p className="font-bold text-slate-700">No deck selected yet</p>
          <p className="text-sm text-slate-500 mt-1">Add cards or choose another deck to open its path.</p>
        </div>
      ) : (
        <div className="relative rounded-3xl bg-white border border-slate-200 px-4 py-6 shadow-sm overflow-hidden">
          <div className="absolute left-1/2 top-6 bottom-6 w-1 -translate-x-1/2 rounded-full bg-slate-100" />
          <div className="relative space-y-7">
            {nodes.map((node, index) => (
              <div key={node.id} className={node.branch === 'merge' ? 'pt-3' : ''}>
                {node.branch === 'merge' && <div className="absolute left-1/2 -translate-x-1/2 -mt-4 h-6 w-20 border-t-2 border-x-2 border-brand-200 rounded-t-full" />}
                <PathNodeCard node={node} profile={profile} onPractice={onPractice} />
                {index < nodes.length - 1 && node.branch !== 'left' && node.branch !== 'right' && <div className="h-4" />}
                {node.branch === 'left' && <div className="absolute left-[24%] mt-2 h-10 border-r-2 border-dashed border-brand-200" />}
                {node.branch === 'right' && <div className="absolute right-[24%] mt-2 h-10 border-l-2 border-dashed border-brand-200" />}
              </div>
            ))}
          </div>
          <div className="relative mt-8 flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><GitBranch size={14} className="text-brand-500" /> Branches unlock together.</span>
            <span className="font-bold text-slate-600">90% each to merge</span>
          </div>
        </div>
      )}
    </div>
  );
}
