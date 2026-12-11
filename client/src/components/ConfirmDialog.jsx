import Modal from './Modal.jsx';
import Button from './Button.jsx';

const ConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onCancel,
  children,
}) => (
  <Modal
    open={open}
    onClose={loading ? () => {} : onCancel}
    title={title}
    description={description}
    size="sm"
    footer={
      <>
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant="danger" onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </>
    }
  >
    {children}
  </Modal>
);

export default ConfirmDialog;
