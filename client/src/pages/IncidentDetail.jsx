import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, MessageSquare, Trash2, UserRound } from 'lucide-react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime, formatDuration, formatRelative } from '../utils/formatters.js';
import { STATUS_LABELS, allowedNextStatuses } from '../utils/status.js';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { Select, Textarea } from '../components/Field.jsx';
import { SeverityBadge, StatusBadge } from '../components/Badge.jsx';

const DetailRow = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4 py-2 text-sm">
    <dt className="text-zinc-500">{label}</dt>
    <dd className="text-right font-medium text-ink">{children}</dd>
  </div>
);

const IncidentDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [form, setForm] = useState({ message: '', status: '' });
  const [fieldError, setFieldError] = useState('');
  const [posting, setPosting] = useState(false);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolveMessage, setResolveMessage] = useState('');
  const [resolving, setResolving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get(`/incidents/${id}`);
      setIncident(response.data.incident);
      setForm({ message: '', status: response.data.incident.status });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load this incident.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldError('');
  };

  const postUpdate = async (event) => {
    event.preventDefault();
    setActionError('');

    if (!form.message.trim()) {
      setFieldError('Write a short update before posting.');
      return;
    }

    setPosting(true);
    try {
      const response = await api.post(`/incidents/${id}/timeline`, {
        message: form.message.trim(),
        status: form.status,
      });
      setIncident(response.data.incident);
      setForm({ message: '', status: response.data.incident.status });
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not post the update.'));
    } finally {
      setPosting(false);
    }
  };

  const resolve = async () => {
    setResolving(true);
    setActionError('');
    try {
      const response = await api.post(`/incidents/${id}/resolve`, {
        message: resolveMessage.trim() || undefined,
      });
      setIncident(response.data.incident);
      setResolveOpen(false);
      setResolveMessage('');
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not resolve the incident.'));
    } finally {
      setResolving(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    setActionError('');
    try {
      await api.delete(`/incidents/${id}`);
      navigate('/', { replace: true });
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not delete the incident.'));
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-4 w-32 animate-pulse rounded bg-zinc-100" />
        <div className="h-7 w-2/3 animate-pulse rounded bg-zinc-100" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card h-64 animate-pulse lg:col-span-2" />
          <div className="card h-64 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="card px-6 py-12 text-center">
        <p className="text-sm font-medium text-ink">Incident unavailable</p>
        <p className="mt-1 text-sm text-zinc-500">{error}</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button variant="secondary" onClick={() => navigate('/')}>
            Back to dashboard
          </Button>
          <Button onClick={load}>Try again</Button>
        </div>
      </div>
    );
  }

  const isResolved = incident.status === 'resolved';
  const canDelete = user?.role === 'admin' || String(incident.createdBy?._id) === String(user?.id);
  const statusOptions = [incident.status, ...allowedNextStatuses(incident.status)];
  const duration =
    incident.resolvedAt && incident.createdAt
      ? (new Date(incident.resolvedAt).getTime() - new Date(incident.createdAt).getTime()) / 3600000
      : null;

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 transition-colors hover:text-ink">
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
        Back to dashboard
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">{incident.title}</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {incident.serviceName} · opened {formatRelative(incident.createdAt)}
            {incident.createdBy?.name ? ` by ${incident.createdBy.name}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isResolved && (
            <Button onClick={() => setResolveOpen(true)}>
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
              Resolve
            </Button>
          )}
          {canDelete && (
            <Button variant="secondary" onClick={() => setDeleteOpen(true)} aria-label="Delete incident">
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
              Delete
            </Button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {actionError}
        </div>
      )}

      <div className="card px-5 py-4">
        <h2 className="text-xs font-medium uppercase tracking-wide text-zinc-500">Description</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-700">{incident.description}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <MessageSquare className="h-4 w-4 text-zinc-500" strokeWidth={1.75} />
              Timeline
            </h2>
            <span className="text-xs text-zinc-500">{incident.timeline.length} updates</span>
          </div>

          <ol className="space-y-0 px-5 py-4">
            {incident.timeline.map((entry, index) => (
              <li key={entry._id || index} className="relative flex gap-3 pb-6 last:pb-0">
                {index < incident.timeline.length - 1 && (
                  <span className="absolute left-[5px] top-4 h-full w-px bg-line" aria-hidden="true" />
                )}
                <span className="relative mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-zinc-300 ring-4 ring-white" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={entry.status} />
                    <span className="text-xs text-zinc-500" title={formatDateTime(entry.createdAt)}>
                      {formatRelative(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-zinc-700">{entry.message}</p>
                  <p className="mt-1 text-xs text-zinc-400">
                    {entry.updatedBy?.name || 'Responder'} · {formatDateTime(entry.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <div className="border-t border-line bg-surface px-5 py-4">
            {isResolved ? (
              <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                Resolved {formatRelative(incident.resolvedAt)}. The timeline is locked.
              </div>
            ) : (
              <form className="space-y-3" onSubmit={postUpdate}>
                <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
                  <Textarea
                    label="Update"
                    name="message"
                    rows={3}
                    placeholder="What changed since the last update?"
                    value={form.message}
                    onChange={updateForm}
                    error={fieldError}
                    maxLength={1000}
                    disabled={posting}
                  />
                  <Select
                    label="Status"
                    name="status"
                    value={form.status}
                    onChange={updateForm}
                    disabled={posting}
                  >
                    {statusOptions.map((status) => (
                      <option key={status} value={status}>
                        {STATUS_LABELS[status]}
                        {status === incident.status ? ' (keep)' : ''}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" loading={posting}>
                    Post update
                  </Button>
                </div>
              </form>
            )}
          </div>
        </section>

        <aside className="space-y-6">
          <section className="card px-5 py-4">
            <h2 className="text-sm font-semibold text-ink">Details</h2>
            <dl className="mt-2 divide-y divide-line">
              <DetailRow label="Service">{incident.serviceName}</DetailRow>
              <DetailRow label="Severity">{incident.severity}</DetailRow>
              <DetailRow label="Status">{STATUS_LABELS[incident.status]}</DetailRow>
              <DetailRow label="Reported by">{incident.createdBy?.name || '—'}</DetailRow>
              <DetailRow label="Opened">{formatDateTime(incident.createdAt)}</DetailRow>
              <DetailRow label="Last update">{formatDateTime(incident.updatedAt)}</DetailRow>
              <DetailRow label="Resolved">{incident.resolvedAt ? formatDateTime(incident.resolvedAt) : '—'}</DetailRow>
              <DetailRow label="Duration">{duration !== null ? formatDuration(duration) : 'Ongoing'}</DetailRow>
            </dl>
          </section>

          <section className="card px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Clock className="h-4 w-4 text-zinc-500" strokeWidth={1.75} />
              Response note
            </h2>
            <p className="mt-2 text-xs leading-5 text-zinc-500">
              Status moves forward only: investigating → identified → monitoring → resolved. Resolving locks the
              timeline so the record stays trustworthy.
            </p>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-zinc-500">
              <UserRound className="h-3.5 w-3.5" strokeWidth={1.75} />
              {incident.timeline.length} responder updates logged
            </p>
          </section>
        </aside>
      </div>

      <Modal
        open={resolveOpen}
        onClose={() => (resolving ? null : setResolveOpen(false))}
        title="Resolve incident"
        description="The final update is added to the timeline and further updates are locked."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setResolveOpen(false)} disabled={resolving}>
              Cancel
            </Button>
            <Button onClick={resolve} loading={resolving}>
              Confirm resolve
            </Button>
          </>
        }
      >
        <Textarea
          label="Closing note (optional)"
          name="resolveMessage"
          rows={3}
          placeholder="Fix verified, monitoring stable, postmortem scheduled…"
          value={resolveMessage}
          onChange={(event) => setResolveMessage(event.target.value)}
          maxLength={1000}
          disabled={resolving}
        />
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this incident?"
        description="This permanently removes the incident and its timeline. This cannot be undone."
        confirmLabel="Delete incident"
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
};

export default IncidentDetail;
