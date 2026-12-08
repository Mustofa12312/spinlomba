import React from 'react';

export function TextInput({
  label,
  id,
  required = false,
  error = '',
  hint = '',
  className = '',
  inputClassName = '',
  ...props
}) {
  const inputId = id || props.name;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-700 mb-1.5">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full px-3.5 py-2 ${
          inputClassName.includes('text-') ? '' : 'text-sm'
        } bg-white border rounded-xl transition-colors focus:outline-none focus:ring-2 ${
          error
            ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
            : 'border-slate-300 focus:border-emerald-600 focus:ring-emerald-100'
        } disabled:bg-slate-100 disabled:text-slate-500 ${inputClassName}`}
        {...props}
      />
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      {!error && hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

export function SelectInput({
  label,
  id,
  required = false,
  error = '',
  hint = '',
  children,
  className = '',
  ...props
}) {
  const inputId = id || props.name;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-700 mb-1.5">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <select
        id={inputId}
        className={`w-full px-3.5 py-2 text-sm bg-white border rounded-xl transition-colors focus:outline-none focus:ring-2 ${
          error
            ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
            : 'border-slate-300 focus:border-emerald-600 focus:ring-emerald-100'
        } disabled:bg-slate-100 disabled:text-slate-500`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      {!error && hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

export function TextAreaInput({
  label,
  id,
  required = false,
  error = '',
  hint = '',
  rows = 3,
  className = '',
  inputClassName = '',
  ...props
}) {
  const inputId = id || props.name;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-700 mb-1.5">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <textarea
        id={inputId}
        rows={rows}
        className={`w-full px-3.5 py-2 ${
          inputClassName.includes('text-') ? '' : 'text-sm'
        } bg-white border rounded-xl transition-colors focus:outline-none focus:ring-2 ${
          error
            ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
            : 'border-slate-300 focus:border-emerald-600 focus:ring-emerald-100'
        } disabled:bg-slate-100 disabled:text-slate-500 ${inputClassName}`}
        {...props}
      />
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      {!error && hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}
