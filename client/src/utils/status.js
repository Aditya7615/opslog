export const SEVERITY_STYLES = {
  P1: 'bg-red-50 text-red-700 ring-red-600/20',
  P2: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  P3: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  P4: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
};

export const STATUS_STYLES = {
  investigating: 'bg-red-50 text-red-700 ring-red-600/20',
  identified: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  monitoring: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
};

export const SEVERITY_LABELS = {
  P1: 'P1 · Critical',
  P2: 'P2 · High',
  P3: 'P3 · Medium',
  P4: 'P4 · Low',
};

export const STATUS_LABELS = {
  investigating: 'Investigating',
  identified: 'Identified',
  monitoring: 'Monitoring',
  resolved: 'Resolved',
};

export const STATUS_ORDER = ['investigating', 'identified', 'monitoring', 'resolved'];

export const SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

export const allowedNextStatuses = (current) => {
  const index = STATUS_ORDER.indexOf(current);
  if (index === -1 || current === 'resolved') return [];
  return STATUS_ORDER.slice(index + 1);
};

export const TIER_LABELS = {
  'tier-1': 'Tier 1',
  'tier-2': 'Tier 2',
  'tier-3': 'Tier 3',
};

export const TIER_STYLES = {
  'tier-1': 'bg-zinc-900 text-white ring-zinc-900',
  'tier-2': 'bg-zinc-100 text-zinc-700 ring-zinc-500/20',
  'tier-3': 'bg-white text-zinc-500 ring-zinc-300',
};
