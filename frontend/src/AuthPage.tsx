import { useState, type FormEvent } from 'react'
import { ArrowRight, Command } from 'lucide-react'
import { authenticate, getProfile, type UserProfile } from './api'
import './AuthPage.css'

function AuthPage({ onAuthenticated }: { onAuthenticated: (profile: UserProfile) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [skills, setSkills] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await authenticate(mode, {
        username: username.trim(),
        password,
        ...(mode === 'register' ? {
          email: email.trim() || undefined,
          tech_stack: skills.split(',').map((skill) => skill.trim()).filter(Boolean),
        } : {}),
      })
      const profile = await getProfile()
      onAuthenticated(profile)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to authenticate.')
    } finally {
      setSubmitting(false)
    }
  }

  function changeMode(nextMode: 'login' | 'register') {
    setMode(nextMode)
    setError('')
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand"><span><Command size={19} strokeWidth={2.5} /></span>tailored</div>
        <div className="auth-intro">
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR PROJECT WORKSPACE</div>
          <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p>{mode === 'login' ? 'Sign in to pick up where your team left off.' : 'Set up your account to start organizing project work.'}</p>
        </div>
        <div className="auth-tabs" role="tablist" aria-label="Account action">
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'selected' : ''} onClick={() => changeMode('login')}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'selected' : ''} onClick={() => changeMode('register')}>Create account</button>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="auth-username">Username</label>
          <input id="auth-username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Your username" required />
          {mode === 'register' && <>
            <label htmlFor="auth-email">Email <span>Optional</span></label>
            <input id="auth-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" />
            <label htmlFor="auth-skills">Technology stack <span>Optional, comma separated</span></label>
            <input id="auth-skills" value={skills} onChange={(event) => setSkills(event.target.value)} placeholder="React, Python, Figma..." />
          </>}
          <label htmlFor="auth-password">Password</label>
          <input id="auth-password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" required />
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}{!submitting && <ArrowRight size={15} />}</button>
        </form>
        <p className="auth-note">Your account is managed by this project workspace.</p>
      </section>
    </main>
  )
}

export default AuthPage
