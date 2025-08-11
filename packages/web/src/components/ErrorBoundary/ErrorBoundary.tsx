import { Component, ErrorInfo, ReactNode } from 'react'
import { Result, Button } from 'antd'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo)
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null })
    window.location.href = '/'
  }

  public render() {
    if (this.state.hasError) {
      return (
        <Result
          status="error"
          title="Une erreur s'est produite"
          subTitle={this.state.error?.message || "Une erreur inattendue s'est produite"}
          extra={
            <Button type="primary" onClick={this.handleReset}>
              Retour à l'accueil
            </Button>
          }
        />
      )
    }

    return this.props.children
  }
}
