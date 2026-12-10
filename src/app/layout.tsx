import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Exodus Quiz - Church Bible Study',
  description: 'A quiz app for studying Exodus chapters 1-20',
};

// Applied before first paint so the page never flashes the wrong theme.
const themeScript = `(function(){try{var t=localStorage.getItem('exodus-theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}if(t==='dark'){document.documentElement.classList.add('dark')}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen">
        {children}
      </body>
    </html>
  );
}
