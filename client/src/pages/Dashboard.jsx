import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Plus,
  RotateCcw,
  Search,
  Timer,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client.js';
import useDebounce from '../hooks/useDebounce.js';
import useIncidents from '../hooks/useIncidents.js';
import useServices from '../hooks/useServices.js';
import { formatDateTime, formatDuration, formatRelative } from '../utils/formatters.js';
import { SEVERITIES, SEVERITY_LABELS, STATUS_LABELS, STATUS_ORDER } from '../utils/status.js';
import Button from '../components/Button.jsx';
import KpiCard from '../components/KpiCard.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import { Input, Select, Textarea } from '../components/Field.jsx';
import { TableSkeleton } from '../components/LoadingSkeleton.jsx';
import { SeverityBadge, StatusBadge } from '../components/Badge.jsx';

const DEFAULT_FILTERS = { status: '', severity: '', search: '', sort: 'newest' };
const PAGE_SIZE = 10;

const Dashboard = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(filters.search, 350);

  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', service: '', severity: 'P3' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { services } = useServices();
  const { data, pagination, loading, error, refetch } = useIncidents({
    status: filters.status,
    severity: filters.severity,
    search: debouncedSearch,
    page,
    limit: PAGE_SIZE,
    sort: filters.sort,
  });

  const loadStats = useCallback(async () => {
    try {
      const response = await api.get('/incidents/stats');
      setStats(response.data);
      setStatsError('');
    } catch (err) {
      setStatsError(getErrorMessage(err, 'Stats unavailable.'));
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filters.status, filters.severity, filters.sort]);

  const hasFilters = Boolean(filters.status || filters.severity || filters.search);

  const updateFilter = (key) => (event) => {
    setFilters((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const clearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const openNewIncident = () => {
    setForm({ title: '', description: '', service: services[0]?._id || '', severity: 'P3' });
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleCreate = async () => {
    const errors = {};
    if (form.title.trim().length < 5) errors.title = 'Use at least 5 characters.';
    if (!form.description.trim()) errors.description = 'Add a short description of the impact.';
    if (!form.service) errors.service = 'Pick a service.';

    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const response = await api.post('/incidents', form);
      setModalOpen(false);
      refetch();
      loadStats();
      navigate(`/incidents/${response.data.incident._id}`);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not create the incident.'));
    } finally {
      setSubmitting(false);
    }
  };

  const rangeStart = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const rangeEnd = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Incidents</h1>
          <p className="mt-1 text-sm text-zinc-500">Monitor open outages and the team&apos;s resolution history.</p>
        </div>
        <Button onClick={openNewIncident} disabled={services.length === 0}>
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          New incident
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Open incidents"
          value={stats ? stats.open : '—'}
          hint="Unresolved across all services"
          icon={AlertTriangle}
          tone="amber"
        />
        <KpiCard
          label="P1 active"
          value={stats ? stats.p1Active : '—'}
          hint="Critical, needs a responder"
          icon={AlertOctagon}
          tone="red"
        />
        <KpiCard
          label="Mean time to resolve"
          value={stats ? (stats.mttrHours ? formatDuration(stats.mttrHours) : '—') : '—'}
          hint="Average over resolved incidents"
          icon={Timer}
          tone="blue"
        />
        <KpiCard
          label="Resolved this week"
          value={stats ? stats.resolvedThisWeek : '—'}
          hint="Rolling 7-day window"
          icon={CheckCircle2}
          tone="emerald"
        />
      </div>

      <div className="card flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" strokeWidth={1.75} />
          <input
            type="search"
            className="input pl-9"
            placeholder="Search title or service…"
            value={filters.search}
            onChange={updateFilter('search')}
            aria-label="Search incidents"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
          <select className="input lg:w-40" value={filters.status} onChange={updateFilter('status')} aria-label="Filter by status">
            <option value="">All statuses</option>
            {STATUS_ORDER.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>

          <select
            className="input lg:w-40"
            value={filters.severity}
            onChange={updateFilter('severity')}
            aria-label="Filter by severity"
          >
            <option value="">All severities</option>
            {SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {SEVERITY_LABELS[severity]}
              </option>
            ))}
          </select>

          <select className="input lg:w-36" value={filters.sort} onChange={updateFilter('sort')} aria-label="Sort incidents">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="severity">Severity</option>
          </select>

          {hasFilters && (
            <Button variant="ghost" onClick={clearFilters} className="col-span-2 sm:col-span-1">
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
              Reset
            </Button>
          )}
        </div>
      </div>

      {statsError && <p className="text-xs text-amber-700">{statsError}</p>}

      {loading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <div className="card px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">Could not load incidents</p>
          <p className="mt-1 text-sm text-zinc-500">{error}</p>
          <Button variant="secondary" className="mt-4" onClick={refetch}>
            Try again
          </Button>
        </div>
      ) : data.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={hasFilters ? 'No incidents match these filters' : 'No incidents logged yet'}
          description={
            hasFilters
              ? 'Try clearing the filters or searching for a different service.'
              : 'When something breaks, log it here and keep the timeline current.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button onClick={openNewIncident} disabled={services.length === 0}>
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                Log an incident
              </Button>
            )
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-surface">
                <tr className="border-b border-line text-[11px] uppercase tracking-wide text-zinc-500">
                  <th className="px-4 py-3 font-medium">Incident</th>
                  <th className="px-4 py-3 font-medium">Severity</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Opened</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.map((incident) => (
                  <tr
                    key={incident._id}
                    className="cursor-pointer transition-colors hover:bg-surface"
                    onClick={() => navigate(`/incidents/${incident._id}`)}
                  >
                    <td className="max-w-md px-4 py-3">
                      <p className="truncate font-medium text-ink">{incident.title}</p>
                      <p className="mt-0.5 truncate text-xs text-zinc-500">
                        {incident.serviceName}
                        {incident.createdBy?.name ? ` · reported by ${incident.createdBy.name}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <SeverityBadge severity={incident.severity} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={incident.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-zinc-500" title={formatDateTime(incident.createdAt)}>
                      {formatRelative(incident.createdAt)}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-zinc-500 md:table-cell">
                      {formatRelative(incident.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-zinc-500">
            <span>
              Showing {rangeStart}–{rangeEnd} of {pagination.total}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                className="px-2 py-1.5"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={pagination.page <= 1}
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
              </Button>
              <span className="tabular-nums">
                Page {pagination.page} of {pagination.pages || 1}
              </span>
              <Button
                variant="secondary"
                className="px-2 py-1.5"
                onClick={() => setPage((current) => current + 1)}
                disabled={pagination.page >= pagination.pages}
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => (submitting ? null : setModalOpen(false))}
        title="Log an incident"
        description="Capture the signal now, then refine the timeline as the team learns more."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} loading={submitting} disabled={services.length === 0}>
              Create incident
            </Button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            handleCreate();
          }}
        >
          <Input
            label="Title"
            name="title"
            placeholder="Elevated 5xx rate on checkout"
            value={form.title}
            onChange={updateForm}
            error={fieldErrors.title}
            maxLength={140}
            disabled={submitting}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Service"
              name="service"
              value={form.service}
              onChange={updateForm}
              error={fieldErrors.service}
              disabled={submitting || services.length === 0}
            >
              {services.length === 0 && <option value="">No services registered</option>}
              {services.map((service) => (
                <option key={service._id} value={service._id}>
                  {service.name}
                </option>
              ))}
            </Select>

            <Select
              label="Severity"
              name="severity"
              value={form.severity}
              onChange={updateForm}
              disabled={submitting}
            >
              {SEVERITIES.map((severity) => (
                <option key={severity} value={severity}>
                  {SEVERITY_LABELS[severity]}
                </option>
              ))}
            </Select>
          </div>

          <Textarea
            label="Description"
            name="description"
            rows={4}
            placeholder="What is the customer impact right now?"
            value={form.description}
            onChange={updateForm}
            error={fieldErrors.description}
            maxLength={2000}
            disabled={submitting}
          />

          {services.length === 0 && (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Register a service on the Services page before logging an incident.
            </p>
          )}

          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {formError}
            </div>
          )}

          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>
    </div>
  );
};

export default Dashboard;
