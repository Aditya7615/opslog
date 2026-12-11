import { useId } from 'react';

const FieldError = ({ children }) =>
  children ? <p className="mt-1 text-xs text-red-600">{children}</p> : null;

export const Input = ({ label, error, id, className = '', ...props }) => {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div>
      {label && (
        <label className="label" htmlFor={inputId}>
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`input ${error ? 'border-red-400 focus:border-red-400 focus:ring-red-500/10' : ''} ${className}`}
        {...props}
      />
      <FieldError>{error}</FieldError>
    </div>
  );
};

export const Select = ({ label, error, id, className = '', children, ...props }) => {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div>
      {label && (
        <label className="label" htmlFor={selectId}>
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`input ${error ? 'border-red-400 focus:border-red-400 focus:ring-red-500/10' : ''} ${className}`}
        {...props}
      >
        {children}
      </select>
      <FieldError>{error}</FieldError>
    </div>
  );
};

export const Textarea = ({ label, error, id, className = '', rows = 4, ...props }) => {
  const generatedId = useId();
  const textareaId = id || generatedId;

  return (
    <div>
      {label && (
        <label className="label" htmlFor={textareaId}>
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        className={`input resize-y ${error ? 'border-red-400 focus:border-red-400 focus:ring-red-500/10' : ''} ${className}`}
        {...props}
      />
      <FieldError>{error}</FieldError>
    </div>
  );
};

export default Input;
