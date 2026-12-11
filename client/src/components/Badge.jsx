import { SEVERITY_LABELS, SEVERITY_STYLES, STATUS_LABELS, STATUS_STYLES } from '../utils/status.js';

export const SeverityBadge = ({ severity }) => (
  <span className={`pill ${SEVERITY_STYLES[severity] || SEVERITY_STYLES.P4}`}>
    {SEVERITY_LABELS[severity] || severity}
  </span>
);

export const StatusBadge = ({ status }) => (
  <span className={`pill ${STATUS_STYLES[status] || STATUS_STYLES.investigating}`}>
    <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
    {STATUS_LABELS[status] || status}
  </span>
);

const Badge = { SeverityBadge, StatusBadge };

export default Badge;
