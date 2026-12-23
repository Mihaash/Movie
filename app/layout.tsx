import '@fontsource-variable/inter/index.css'
import './style.css'
export const metadata = {
  title: 'Hedone • Entertainment hub',
  description: 'Find movies, TV, anime and videos together.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
