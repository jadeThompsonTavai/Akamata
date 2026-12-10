import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/useAuth'
import PasswordInput from '../components/PasswordInput'

// Opened from the link in the reset email. Supabase turns the link into a temporary session,
// which is what allows the new password to be saved.
export default function ResetPassword() {
  const { ready, session } = useAuth()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [msg, setMsg] = useState('')
  const [state, setState] = useState('idle') // idle | saving | done

  if (!ready) return <p>Loading…</p>

  if (state === 'done') {
    return (
      <div className="panel">
        <h1>Password updated</h1>
        <p className="muted">You’re signed in with your new password.</p>
        <div className="row"><span /><Link className="btn primary" to="/">Back to the roadmaps</Link></div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="panel">
        <h1>This link has expired</h1>
        <p className="muted">Reset links work once and only for a limited time. Ask for a new one and try again.</p>
        <div className="row"><span /><Link className="btn primary" to="/account?forgot=1">Get a new link</Link></div>
      </div>
    )
  }

  async function submit(e) {
    e.preventDefault()
    setMsg('')
    if (pw !== pw2) return setMsg('Those two passwords don’t match.')
    setState('saving')
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) { setState('idle'); return setMsg(error.message) }
    setState('done')
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h1>Choose a new password</h1>
      <label htmlFor="r-pw">New password</label>
      <PasswordInput id="r-pw" minLength={8} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <p className="hint">At least 8 characters.</p>
      <label htmlFor="r-pw2">Type it again</label>
      <PasswordInput id="r-pw2" minLength={8} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      {msg && <p role="alert">{msg}</p>}
      <div className="row"><span /><button className="primary" disabled={state === 'saving'}>{state === 'saving' ? 'Saving…' : 'Save new password'}</button></div>
    </form>
  )
}
