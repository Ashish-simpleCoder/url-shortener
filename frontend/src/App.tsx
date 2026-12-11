import { useState } from 'react'
import { useLocalStorage } from 'classic-react-hooks'
import { AmbientBackground } from './components/AmbientBackground'
import { ApiExplorer } from './components/ApiExplorer'
import { urlSchemas } from 'shared'

function App() {
   const [view, setView] = useState<'shortener' | 'routes'>(() =>
      window.location.hash === '#/routes' ? 'routes' : 'shortener'
   )
   const [url, setUrl] = useState('')
   const [customAlias, setCustomAlias] = useState('')
   const [error, setError] = useState<string | null>(null)
   const [history, setHistory] = useLocalStorage<{ original: string; shortened: string }[]>({
      key: 'url-history',
      initialValue: [],
   })

   const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault()
      setError(null)

      const trimmedAlias = customAlias.trim()
      const payload = {
         originalUrl: url,
         ...(trimmedAlias ? { customAlias: trimmedAlias } : {}),
      }

      const validation = urlSchemas.createUrl.safeParse(payload)
      if (!validation.success) {
         setError(validation.error.issues[0].message)
         return
      }

      try {
         const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/urls/shorten`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
         })

         const data = await response.json()

         if (!response.ok) {
            throw new Error(data.error || data.message || 'Failed to shorten URL')
         }

         const newEntry = {
            original: data.originalUrl,
            shortened: data.shortUrl,
         }

         setHistory([newEntry, ...history])
         setUrl('')
         setCustomAlias('')
      } catch (err: any) {
         console.error('Error:', err)
         setError(err.message || 'An unexpected error occurred')
      }
   }

   return (
      <div className='relative min-h-screen'>
         <AmbientBackground />
         <header className='relative z-20 flex items-center justify-end px-6 pt-5'>
            <nav className='inline-flex items-center gap-1 p-1 rounded-xl bg-background-elevated/90 border border-white/[0.06]'>
               <button
                  type='button'
                  onClick={() => {
                     window.location.hash = ''
                     setView('shortener')
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                     view === 'shortener' ? 'bg-accent text-white' : 'text-foreground-muted hover:text-foreground'
                  }`}
               >
                  Shortener
               </button>
               <button
                  type='button'
                  onClick={() => {
                     window.location.hash = '#/routes'
                     setView('routes')
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                     view === 'routes' ? 'bg-accent text-white' : 'text-foreground-muted hover:text-foreground'
                  }`}
               >
                  API Explorer
               </button>
            </nav>
         </header>
         <main className='relative z-10 flex min-h-[calc(100vh-60px)] flex-col items-center justify-center p-6'>
            {view === 'routes' ? (
               <ApiExplorer />
            ) : (
               <div className='w-full max-w-xl text-center'>
                  <h1 className='mb-6 text-6xl font-semibold tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white via-white/95 to-white/70'>
                     URL Shortener
                  </h1>
                  <p className='mb-10 text-lg text-foreground-muted'>
                     Transform long, complex URLs into concise, elegant links.
                  </p>

                  <form onSubmit={handleSubmit} className='w-full space-y-3'>
                     <div className='relative group w-full flex items-center p-2 rounded-2xl bg-background-elevated border border-white/[0.06] shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_2px_20px_rgba(0,0,0,0.4)]'>
                        <input
                           type='url'
                           value={url}
                           onChange={(e) => setUrl(e.target.value)}
                           placeholder='Paste your URL here...'
                           className='flex-1 bg-transparent px-4 py-3 text-foreground placeholder:text-foreground-subtle focus:outline-none'
                           required
                        />
                        <button
                           type='submit'
                           className='px-6 py-3 rounded-lg bg-accent text-white font-medium hover:bg-accent-bright transition-all shadow-[0_0_0_1px_rgba(94,106,210,0.5),0_4px_12px_rgba(94,106,210,0.3)]'
                        >
                           Shorten
                        </button>
                     </div>

                     <div className='flex items-center gap-2 px-4 py-2.5 rounded-xl bg-background-elevated/80 border border-white/[0.06] focus-within:border-accent/40 transition-colors'>
                        <span className='text-xs font-medium text-foreground-muted whitespace-nowrap select-none'>
                           Custom alias
                        </span>
                        <span className='text-white/20 select-none'>/</span>
                        <input
                           type='text'
                           value={customAlias}
                           onChange={(e) => setCustomAlias(e.target.value)}
                           placeholder='optional (3-30 chars, e.g. my-link)'
                           maxLength={30}
                           aria-label='Custom alias (optional)'
                           className='flex-1 bg-transparent text-sm text-foreground placeholder:text-foreground-subtle focus:outline-none font-mono'
                        />
                        {customAlias && (
                           <button
                              type='button'
                              onClick={() => setCustomAlias('')}
                              className='text-xs text-foreground-muted hover:text-foreground transition-colors px-1.5 py-0.5'
                              title='Clear alias'
                           >
                              Clear
                           </button>
                        )}
                     </div>
                  </form>

                  {error && (
                     <div className='mt-4 p-4 rounded-lg bg-red-900/20 border border-red-500/20 text-red-400 text-sm'>
                        {error}
                     </div>
                  )}

                  {history.length > 0 && (
                     <div className='mt-16 w-full text-left'>
                        <div className='flex items-center justify-between mb-6'>
                           <h2 className='text-lg font-semibold text-foreground flex items-center gap-2'>
                              <span className='w-1.5 h-6 bg-accent rounded-full'></span>
                              Recent Conversions
                           </h2>
                           <button
                              onClick={() => setHistory([])}
                              className='text-xs font-medium text-foreground-muted hover:text-red-400 transition-colors px-3 py-1.5 rounded-full border border-white/5 hover:border-red-500/20'
                           >
                              Clear history
                           </button>
                        </div>
                        <div className='space-y-3'>
                           {history.map((item, index) => (
                              <div
                                 key={index}
                                 className='group relative p-5 rounded-2xl bg-background-elevated border border-white/[0.06] hover:border-accent/30 transition-all hover:shadow-[0_0_40px_rgba(94,106,210,0.1)] flex items-center justify-between'
                              >
                                 <div className='flex flex-col gap-1 min-w-0'>
                                    <p className='text-xs text-foreground-muted truncate font-mono'>{item.original}</p>
                                    <a
                                       href={item.shortened}
                                       target='_blank'
                                       rel='noopener noreferrer'
                                       className='text-sm font-semibold text-accent hover:underline flex items-center gap-1.5'
                                    >
                                       {item.shortened.replace(/^https?:\/\//, '')}
                                    </a>
                                 </div>
                                 <button
                                    onClick={() => setHistory(history.filter((_, i) => i !== index))}
                                    className='p-2 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-500/10 text-foreground-muted hover:text-red-400 transition-all'
                                    title='Delete'
                                 >
                                    <svg className='w-4 h-4' fill='none' viewBox='0 0 24 24' stroke='currentColor'>
                                       <path
                                          strokeLinecap='round'
                                          strokeLinejoin='round'
                                          strokeWidth={2}
                                          d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'
                                       />
                                    </svg>
                                 </button>
                              </div>
                           ))}
                        </div>
                     </div>
                  )}
               </div>
            )}
         </main>
      </div>
   )
}

export default App
