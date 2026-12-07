import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'

/**
 * Label + input + error message wired together for screen readers.
 * `trailing` puts a control inside the right edge of the input (e.g. PasswordField's show/hide button).
 */
export default function FormField({ label, error, hint, trailing, inputRef, ...input }: InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
  hint?: string
  trailing?: ReactNode
  inputRef?: Ref<HTMLInputElement>
}) {
  const id = useId()
  const describedBy = [error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <input ref={inputRef} id={id} className={trailing ? 'input pr-12' : 'input'} aria-invalid={!!error} aria-describedby={describedBy} {...input} />
        {trailing}
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
