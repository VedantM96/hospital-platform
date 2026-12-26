import React from 'react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="bg-surface border border-outline-variant rounded-lg p-8 max-w-md text-center">
            <span className="material-symbols-outlined text-4xl text-error mb-3">error</span>
            <h1 className="font-headline text-xl mb-2">Something went wrong</h1>
            <p className="text-sm text-on-surface-variant mb-4">
              The page hit an unexpected error. Your data is safe — try reloading.
            </p>
            <button onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-md bg-primary text-white text-sm font-label">
              Reload
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
