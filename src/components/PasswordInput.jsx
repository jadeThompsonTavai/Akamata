import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import '../password.css'

// A password field with an eye button to show or hide what has been typed.
export default function PasswordInput({ id, value, onChange, autoComplete, minLength, required = true }) {
  const [show, setShow] = useState(false)
  return (
    <div className="pass-field">
      <input id={id} type={show ? 'text' : 'password'} value={value} onChange={onChange}
        autoComplete={autoComplete} minLength={minLength} required={required} />
      <button type="button" className="pass-toggle" onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}
