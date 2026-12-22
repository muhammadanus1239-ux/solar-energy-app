import React from 'react';
import { Button } from './ui/Button';
import { getReadableErrorMessage } from '../lib/format';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      const friendly = getReadableErrorMessage(
        this.state.message,
        'An unexpected error occurred.'
      );

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F8F5] p-6">
          <div className="max-w-sm w-full bg-white rounded-[20px] p-6 shadow-md border border-[#DCE7E0] text-center space-y-4">
            <h2 className="text-lg font-bold text-[#0B3D2E]">
              Askari Solar Energy
            </h2>
            <p className="text-xs text-[#6B7C74] leading-relaxed">{friendly}</p>
            <Button
              fullWidth
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
            >
              Reload App
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
