const TONES = {
  neutral: 'bg-zinc-100 text-zinc-600',
  red: 'bg-red-50 text-red-600',
  amber: 'bg-amber-50 text-amber-700',
  blue: 'bg-blue-50 text-blue-600',
  emerald: 'bg-emerald-50 text-emerald-600',
};

const KpiCard = ({ label, value, hint, icon: Icon, tone = 'neutral' }) => (
  <div className="card px-4 py-4">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</p>
        <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-ink">{value}</p>
      </div>
      {Icon && (
        <span className={`flex h-8 w-8 items-center justify-center rounded-md ${TONES[tone] || TONES.neutral}`}>
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </span>
      )}
    </div>
    {hint && <p className="mt-2 text-xs text-zinc-500">{hint}</p>}
  </div>
);

export default KpiCard;
