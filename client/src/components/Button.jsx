import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  danger: 'btn-danger',
  ghost: 'btn-ghost',
};

const Button = ({
  children,
  variant = 'primary',
  loading = false,
  className = '',
  type = 'button',
  disabled = false,
  ...props
}) => (
  <button
    type={type}
    className={`${VARIANTS[variant] || VARIANTS.primary} ${className}`}
    disabled={loading || disabled}
    {...props}
  >
    {loading && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />}
    {children}
  </button>
);

export default Button;
