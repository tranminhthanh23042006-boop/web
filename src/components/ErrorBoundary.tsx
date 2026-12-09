import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Đã xảy ra lỗi ngoài ý muốn.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-[#020a1f] p-6 text-[#eef4ff]">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#071128] p-6 shadow-2xl">
            <h1
              className="text-2xl text-white"
              style={{
                fontFamily: '"Newsreader", Georgia, serif',
                fontWeight: 600,
              }}
            >
              Đã xảy ra sự cố kết nối
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#b8cbe8]">
              Ứng dụng gặp lỗi khi truy cập dữ liệu. Vui lòng tải lại trang hoặc
              đăng nhập lại để tiếp tục.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[#2563eb] px-6 text-sm font-medium text-white transition hover:bg-[#1d4ed8]"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
