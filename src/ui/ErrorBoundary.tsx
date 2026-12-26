import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <main className="stack"><h1>Something went wrong</h1><p>Everything you logged is saved. Reload to carry on.</p><button className="btn main" onClick={() => { location.hash = ''; location.reload() }}>Reload</button></main>
  }
}
