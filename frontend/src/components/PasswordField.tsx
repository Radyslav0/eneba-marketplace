import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import FormField from './FormField'
import { EyeIcon, EyeOffIcon } from './Icons'

/**
 * Password input with a show/hide toggle. Callers keep the right autocomplete value
 * (current-password for sign-in and confirmations, new-password for sign-up) so password managers work.
 *
 * - The toggle is type="button", so it never submits the form. Its label says what it will do
 *   ("Show password" / "Hide password"); no aria-pressed, which would be announced on top of the label.
 * - Mouse clicks don't take focus from the input (mousedown default prevented), and the caret/selection is
 *   restored after the type switch, since some browsers move it to the end.
 * - It hides again on every submit of its form (a native listener, so no form needs to remember to).
 * - spellCheck/autoCapitalize off: a visible password must not be sent to a spell-check service or altered.
 */
export default function PasswordField(props: Omit<ComponentProps<typeof FormField>, 'type' | 'trailing' | 'inputRef'>) {
  const [visible, setVisible] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const savedSelection = useRef<[number | null, number | null] | null>(null)

  useEffect(() => {
    const form = inputRef.current?.form
    if (!form) return
    const hide = () => setVisible(false)
    form.addEventListener('submit', hide)
    return () => form.removeEventListener('submit', hide)
  }, [])

  useLayoutEffect(() => {
    const input = inputRef.current
    const selection = savedSelection.current
    if (input && selection && document.activeElement === input) input.setSelectionRange(selection[0], selection[1])
    savedSelection.current = null
  }, [visible])

  const toggle = () => {
    const input = inputRef.current
    if (input) savedSelection.current = [input.selectionStart, input.selectionEnd]
    setVisible((v) => !v)
  }

  return (
    <FormField
      {...props}
      type={visible ? 'text' : 'password'}
      spellCheck={false}
      autoCapitalize="none"
      autoCorrect="off"
      inputRef={inputRef}
      trailing={
        <button
          type="button"
          onClick={toggle}
          onMouseDown={(e) => e.preventDefault()}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-sm text-muted hover:text-white"
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      }
    />
  )
}
