import { useState } from 'react';
import { Pencil, Plus, Server, Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import useServices from '../hooks/useServices.js';
import { TIER_LABELS, TIER_STYLES } from '../utils/status.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { Input, Select, Textarea } from '../components/Field.jsx';
import { TableSkeleton } from '../components/LoadingSkeleton.jsx';

const EMPTY_FORM = { name: '', description: '', ownerTeam: 'Platform', tier: 'tier-2' };

const Services = () => {
  const { user } = useAuth();
  const { services, loading, error, refetch } = useServices();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (service) => {
    setEditingId(service._id);
    setForm({
      name: service.name,
      description: service.description || '',
      ownerTeam: service.ownerTeam || 'Platform',
      tier: service.tier || 'tier-2',
    });
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const save = async () => {
    if (form.name.trim().length < 2) {
      setFieldErrors({ name: 'Use at least 2 characters.' });
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (editingId) {
        await api.patch(`/services/${editingId}`, form);
      } else {
        await api.post('/services', form);
      }
      setModalOpen(false);
      refetch();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not save the service.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError('');
    try {
      await api.delete(`/services/${deleteTarget._id}`);
      setDeleteTarget(null);
      refetch();
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not delete the service.'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Services</h1>
          <p className="mt-1 text-sm text-zinc-500">The systems your team tracks and the incidents attached to them.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Register service
        </Button>
      </div>

      {actionError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {actionError}
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <div className="card px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">Could not load services</p>
          <p className="mt-1 text-sm text-zinc-500">{error}</p>
          <Button variant="secondary" className="mt-4" onClick={refetch}>
            Try again
          </Button>
        </div>
      ) : services.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No services registered"
          description="Add the systems your team owns so incidents have somewhere to land."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Register service
            </Button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-surface">
                <tr className="border-b border-line text-[11px] uppercase tracking-wide text-zinc-500">
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">Tier</th>
                  <th className="hidden px-4 py-3 font-medium sm:table-cell">Owner</th>
                  <th className="px-4 py-3 font-medium">Open incidents</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {services.map((service) => (
                  <tr key={service._id} className="transition-colors hover:bg-surface">
                    <td className="max-w-sm px-4 py-3">
                      <p className="font-medium text-ink">{service.name}</p>
                      {service.description && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500">{service.description}</p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={`pill ${TIER_STYLES[service.tier] || TIER_STYLES['tier-2']}`}>
                        {TIER_LABELS[service.tier] || service.tier}
                      </span>
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-zinc-600 sm:table-cell">
                      {service.ownerTeam || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {service.openIncidents > 0 ? (
                        <span className="pill bg-amber-50 text-amber-800 ring-amber-600/20">
                          {service.openIncidents} active
                        </span>
                      ) : (
                        <span className="pill bg-emerald-50 text-emerald-700 ring-emerald-600/20">Clear</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" onClick={() => openEdit(service)} aria-label={`Edit ${service.name}`}>
                          <Pencil className="h-4 w-4" strokeWidth={1.75} />
                        </Button>
                        {user?.role === 'admin' && (
                          <Button
                            variant="ghost"
                            onClick={() => setDeleteTarget(service)}
                            aria-label={`Delete ${service.name}`}
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => (saving ? null : setModalOpen(false))}
        title={editingId ? 'Edit service' : 'Register a service'}
        description={
          editingId
            ? 'Renaming a service updates the label on its historical incidents.'
            : 'Add a system your team owns so incidents can be attached to it.'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} loading={saving}>
              {editingId ? 'Save changes' : 'Register service'}
            </Button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <Input
            label="Service name"
            name="name"
            placeholder="payments-api"
            value={form.name}
            onChange={updateForm}
            error={fieldErrors.name}
            maxLength={80}
            disabled={saving}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Owner team"
              name="ownerTeam"
              placeholder="Payments"
              value={form.ownerTeam}
              onChange={updateForm}
              maxLength={80}
              disabled={saving}
            />
            <Select label="Tier" name="tier" value={form.tier} onChange={updateForm} disabled={saving}>
              <option value="tier-1">Tier 1</option>
              <option value="tier-2">Tier 2</option>
              <option value="tier-3">Tier 3</option>
            </Select>
          </div>

          <Textarea
            label="Description"
            name="description"
            rows={3}
            placeholder="What does this service do and who depends on it?"
            value={form.description}
            onChange={updateForm}
            maxLength={500}
            disabled={saving}
          />

          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {formError}
            </div>
          )}

          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this service?"
        description={
          deleteTarget
            ? `${deleteTarget.name} will be removed. Services with incident history cannot be deleted.`
            : ''
        }
        confirmLabel="Delete service"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default Services;
