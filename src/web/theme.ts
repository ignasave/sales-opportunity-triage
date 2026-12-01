import type { Lane } from '../contracts/types/evaluation';

/** Ground, badge and text classes of each lane. Every pair has a contrast of at least 4.5:1 (D52). */
export const LANE: Record<Lane, { ground: string; badge: string; text: string }> = {
  advance: { ground: 'bg-[#eaefff]', badge: 'bg-[#dfe7ff] text-[#1c389f]', text: 'text-[#1c389f]' },
  qualify: { ground: 'bg-[#fff4e0]', badge: 'bg-[#ffecc9] text-[#7a4200]', text: 'text-[#7a4200]' },
  hold: { ground: 'bg-[#eceff4]', badge: 'bg-[#e3e7ee] text-[#414b64]', text: 'text-[#414b64]' },
};
