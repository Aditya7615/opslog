const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
    {Icon && (
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-zinc-400">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </div>
    )}
    <h3 className="text-sm font-semibold text-ink">{title}</h3>
    {description && <p className="mt-1 max-w-sm text-sm text-zinc-500">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export default EmptyState;
