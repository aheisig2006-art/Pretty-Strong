import { useEffect, useState, type FormEvent } from 'react'
import { authMessage, db, leave, onUser, resetPassword, signInEmail, signInGoogle, signUpEmail } from './api/firebase'
import { firestoreStore, type Store } from './api/store'
import { Shell } from './Shell'
import { Field, Wait } from './ui/kit'
import { Install } from './ui/Options'
import { installed, isApple } from './ui/install'

export function LiveApp() {
  const [state, set] = useState<{ store?: Store; name?: string } | null>()
  useEffect(() => onUser(async u => set(u ? { store: await firestoreStore(db, u.uid), name: u.displayName ?? '' } : null)), [])
  if (state === undefined) return <Wait />
  if (!state?.store) return <SignIn />
  return <Shell key={state.store.uid} store={state.store} suggestedName={state.name ?? ''} signOut={leave} />
}

function SignIn() {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>(location.hash.startsWith('#join-') ? 'up' : 'in')
  const [email, setEmail] = useState(''), [password, setPassword] = useState('')
  const [note, setNote] = useState<{ bad: boolean; text: string }>(), [busy, setBusy] = useState(false)
  const run = async (f: () => Promise<unknown>, ok?: string) => {
    setBusy(true); setNote(undefined)
    try { await f(); if (ok) setNote({ bad: false, text: ok }) } catch (e) { setNote({ bad: true, text: authMessage(e) }) } finally { setBusy(false) }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void (mode === 'in' ? run(() => signInEmail(email, password)) : mode === 'up' ? run(() => signUpEmail(email, password)) : run(() => resetPassword(email), 'If that email has an account, a reset link is on its way.'))
  }
  const word = { in: 'Sign in', up: 'Create account', reset: 'Send reset link' }[mode]
  return (
    <main className="stack wide" style={{ maxWidth: 460, paddingTop: 48 }}>
      <div><h1>Training and Coaching</h1><p className="soft">Your workouts, your coach and your progress in one place.</p></div>
      {mode !== 'reset' && <button className="btn big full" disabled={busy} onClick={() => run(signInGoogle)}>Continue with Google</button>}
      {mode !== 'reset' && installed && isApple && <p className="soft">If the Google window does not bring you back here, use email and a password instead.</p>}
      <form className="card stack" onSubmit={submit}>
        <h2>{mode === 'in' ? 'Sign in with email' : mode === 'up' ? 'Create an account with email' : 'Reset your password'}</h2>
        <Field label="Email"><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
        {mode !== 'reset' && <Field label="Password" hint={mode === 'up' ? 'At least 8 characters.' : undefined}><input type="password" minLength={mode === 'up' ? 8 : undefined} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} required value={password} onChange={e => setPassword(e.target.value)} /></Field>}
        {note && <p role="alert" className={'note' + (note.bad ? ' stop' : '')}>{note.text}</p>}
        <button className="btn main big full" disabled={busy}>{word}</button>
        {mode === 'in' && <button type="button" className="btn plain" onClick={() => setMode('reset')}>I forgot my password</button>}
      </form>
      <button className="btn plain" onClick={() => { setNote(undefined); setMode(mode === 'in' ? 'up' : 'in') }}>{mode === 'in' ? 'New here? Create an account' : 'I already have an account'}</button>
      <Install />
    </main>
  )
}
