import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/useAuth'
import PasswordInput from '../components/PasswordInput'
import '../password.css'

// How long someone must wait before asking for another reset email.
// Keep this in step with "Minimum interval per user" in Supabase (Authentication, Emails, SMTP Settings).
const RESET_COOLDOWN_SECONDS = 180
const COOLDOWN_KEY = 'akamata-reset-last'
const lastSent = () => { try { return +localStorage.getItem(COOLDOWN_KEY) || 0 } catch { return 0 } }
const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

export default function Account() {
  const { session, profile } = useAuth()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [mode, setMode] = useState(params.get('forgot') ? 'forgot' : 'up') // up | in | forgot
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [msg, setMsg] = useState('')
  const [sent, setSent] = useState(false)
  const [now, setNow] = useState(Date.now())
  const wait = Math.max(0, Math.ceil((lastSent() + RESET_COOLDOWN_SECONDS * 1000 - now) / 1000)) // seconds left
  const waiting = wait > 0
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [waiting])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const go = (m) => { setMode(m); setMsg(''); setSent(false) }

  async function submit(e) {
    e.preventDefault()
    setMsg('')
    const email = f.email.trim()
    const { error } = mode === 'up'
      ? await supabase.auth.signUp({ email, password: f.password, options: { data: { name: f.name } } })
      : await supabase.auth.signInWithPassword({ email, password: f.password })
    if (error) return setMsg(error.message)
    if (mode === 'up') setMsg('Check your email to confirm your account, then sign in.')
    else nav('/')
  }

  async function sendReset(e) {
    e.preventDefault()
    setMsg('')
    if (waiting) return setMsg(`Please wait ${clock(wait)} before asking for another email.`)
    const { error } = await supabase.auth.resetPasswordForEmail(f.email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`
    })
    if (error) {
      return setMsg(error.status === 429
        ? 'Please wait a few minutes before asking for another email.'
        : 'We couldn’t send that just now. Please try again.')
    }
    try { localStorage.setItem(COOLDOWN_KEY, String(Date.now())) } catch { /* storage unavailable */ }
    setNow(Date.now())
    // The same message whether or not an account exists, so nobody can use this to find out who has one.
    setSent(true)
  }

  if (session) {
    return (
      <div className="panel">
        <h1>Hi {profile?.name || 'there'}</h1>
        <p className="muted">{session.user.email}</p>
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    )
  }

  if (mode === 'forgot') {
    if (sent) {
      return (
        <div className="panel">
          <h1>Check your email</h1>
          <p className="muted">
            If there’s an account for {f.email.trim()}, we’ve sent a link to reset your password. It can take a
            few minutes to arrive, so check your spam folder too. The link works once and only for a limited time.
          </p>
          <div className="row">
            <button className="ghost" disabled={waiting} onClick={() => setSent(false)}>
              {waiting ? `Send another in ${clock(wait)}` : 'Send another link'}
            </button>
            <button className="primary" onClick={() => go('in')}>Back to sign in</button>
          </div>
        </div>
      )
    }
    return (
      <form className="panel" onSubmit={sendReset}>
        <h1>Reset your password</h1>
        <p className="muted">Enter your email and we’ll send you a link to choose a new password.</p>
        <label htmlFor="a-email">Email</label>
        <input id="a-email" type="email" required autoComplete="email" value={f.email} onChange={set('email')} />
        {msg && <p role="alert">{msg}</p>}
        <div className="row">
          <button type="button" className="ghost" onClick={() => go('in')}>Back to sign in</button>
          <button className="primary" disabled={waiting}>{waiting ? `Send again in ${clock(wait)}` : 'Send reset link'}</button>
        </div>
      </form>
    )
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h1>{mode === 'up' ? 'Save your progress' : 'Sign in'}</h1>
      <p className="muted">Optional. You can keep learning without an account.</p>
      {mode === 'up' && (
        <>
          <label htmlFor="a-name">Name</label>
          <input id="a-name" value={f.name} onChange={set('name')} autoComplete="name" required />
        </>
      )}
      <label htmlFor="a-email">Email</label>
      <input id="a-email" type="email" value={f.email} onChange={set('email')} autoComplete="email" required />
      <label htmlFor="a-pass">Password</label>
      <PasswordInput id="a-pass" minLength={8} value={f.password} onChange={set('password')}
        autoComplete={mode === 'up' ? 'new-password' : 'current-password'} />
      {mode === 'in' && <button type="button" className="forgot" onClick={() => go('forgot')}>Forgot your password?</button>}
      {msg && <p role="alert">{msg}</p>}
      <div className="row">
        <button type="button" className="ghost" onClick={() => go(mode === 'up' ? 'in' : 'up')}>
          {mode === 'up' ? 'I already have an account' : 'Create an account'}
        </button>
        <button className="primary">{mode === 'up' ? 'Create account' : 'Sign in'}</button>
      </div>
    </form>
  )
}
