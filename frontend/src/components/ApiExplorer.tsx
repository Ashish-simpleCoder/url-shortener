import { useEffect, useMemo, useState } from 'react'

interface SchemaFieldInfo {
   name: string
   type: string
   required: boolean
}

interface MiddlewareInfo {
   name: string
   validation?: {
      target: 'body' | 'params' | 'query'
      fields: SchemaFieldInfo[]
   }
}

interface RouteNode {
   id: string
   type: 'root' | 'group' | 'endpoint'
   segment: string
   fullPath: string
   method?: string
   middlewares: MiddlewareInfo[]
   children: RouteNode[]
}

interface RouteAnalysisResult {
   generatedAt: string
   totalEndpoints: number
   tree: RouteNode
}

const METHOD_STYLES: Record<string, string> = {
   GET: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
   POST: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
   PUT: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
   PATCH: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
   DELETE: 'bg-red-500/15 text-red-400 border-red-500/30',
}

function getBackendOrigin(): string {
   const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api'
   return base.replace(/\/api\/?$/, '')
}

function findFirstEndpoint(node: RouteNode): RouteNode | null {
   if (node.type === 'endpoint') return node
   for (const child of node.children) {
      const found = findFirstEndpoint(child)
      if (found) return found
   }
   return null
}

function findEndpointById(node: RouteNode, id: string): RouteNode | null {
   if (node.id === id) return node
   for (const child of node.children) {
      const found = findEndpointById(child, id)
      if (found) return found
   }
   return null
}

function filterTree(node: RouteNode, query: string, methodFilter: string): RouteNode | null {
   if (node.type === 'endpoint') {
      const matchesMethod = methodFilter === 'ALL' || node.method === methodFilter
      const matchesQuery =
         !query ||
         node.fullPath.toLowerCase().includes(query.toLowerCase()) ||
         (node.method ?? '').toLowerCase().includes(query.toLowerCase())
      return matchesMethod && matchesQuery ? node : null
   }

   const filteredChildren = node.children
      .map((child) => filterTree(child, query, methodFilter))
      .filter((child): child is RouteNode => child !== null)

   if (node.type === 'group' && filteredChildren.length === 0) {
      return null
   }

   return {
      ...node,
      children: filteredChildren,
   }
}

interface TreeNodeViewProps {
   node: RouteNode
   depth: number
   selectedId: string | null
   collapsed: Record<string, boolean>
   onToggle: (id: string) => void
   onSelect: (node: RouteNode) => void
}

function TreeNodeView({ node, depth, selectedId, collapsed, onToggle, onSelect }: TreeNodeViewProps) {
   const isCollapsed = Boolean(collapsed[node.id])

   if (node.type === 'endpoint') {
      const isSelected = selectedId === node.id
      const method = node.method ?? 'GET'
      const badgeStyle = METHOD_STYLES[method] ?? 'bg-white/10 text-foreground border-white/15'

      return (
         <button
            type='button'
            onClick={() => onSelect(node)}
            style={{ paddingLeft: `${depth * 16 + 10}px` }}
            className={`w-full flex items-center gap-2.5 py-2 pr-3 rounded-xl text-left transition-all ${
               isSelected
                  ? 'bg-accent/15 border border-accent/40 text-foreground'
                  : 'border border-transparent hover:bg-white/[0.04] text-foreground-muted hover:text-foreground'
            }`}
         >
            <span
               className={`px-2 py-0.5 text-[11px] font-bold rounded-md border min-w-[48px] text-center ${badgeStyle}`}
            >
               {method}
            </span>
            <span className='font-mono text-sm truncate'>{node.segment}</span>
            {node.middlewares.some((m) => m.validation) && (
               <span className='ml-auto text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-foreground-subtle border border-white/10'>
                  zod
               </span>
            )}
         </button>
      )
   }

   return (
      <div>
         <button
            type='button'
            onClick={() => onToggle(node.id)}
            style={{ paddingLeft: `${depth * 16 + 8}px` }}
            className='w-full flex items-center gap-2 py-1.5 pr-3 rounded-lg text-left hover:bg-white/[0.04] transition-colors'
         >
            <span className='text-xs text-foreground-subtle w-3 text-center select-none'>
               {isCollapsed ? '▸' : '▾'}
            </span>
            <span className='font-mono text-sm font-semibold text-foreground'>{node.segment}</span>
            <span className='text-xs text-foreground-subtle'>({node.children.length})</span>
         </button>
         {!isCollapsed && (
            <div className='border-l border-white/[0.07] ml-4 pl-1 space-y-0.5'>
               {node.children.map((child) => (
                  <TreeNodeView
                     key={child.id}
                     node={child}
                     depth={Math.max(depth, 0)}
                     selectedId={selectedId}
                     collapsed={collapsed}
                     onToggle={onToggle}
                     onSelect={onSelect}
                  />
               ))}
            </div>
         )}
      </div>
   )
}

export function ApiExplorer() {
   const backendOrigin = useMemo(() => getBackendOrigin(), [])
   const [analysis, setAnalysis] = useState<RouteAnalysisResult | null>(null)
   const [connectionState, setConnectionState] = useState<'connecting' | 'live' | 'offline'>('connecting')
   const [sourceLabel, setSourceLabel] = useState<string>('backend')
   const [selectedId, setSelectedId] = useState<string | null>(null)
   const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
   const [search, setSearch] = useState('')
   const [methodFilter, setMethodFilter] = useState('ALL')

   // Try-it runner state
   const [paramValues, setParamValues] = useState<Record<string, string>>({})
   const [requestBody, setRequestBody] = useState('{\n  "originalUrl": "https://example.com"\n}')
   const [tryLoading, setTryLoading] = useState(false)
   const [tryResult, setTryResult] = useState<{ status: number; body: string } | null>(null)
   const [tryError, setTryError] = useState<string | null>(null)

   useEffect(() => {
      let active = true
      let eventSource: EventSource | null = null

      const connectStream = (url: string, label: string, onFail?: () => void) => {
         if (!active) return
         setConnectionState('connecting')
         eventSource = new EventSource(url)

         eventSource.onopen = () => {
            if (!active) return
            setConnectionState('live')
            setSourceLabel(label)
         }

         eventSource.onmessage = (event) => {
            if (!active) return
            try {
               const parsed = JSON.parse(event.data) as RouteAnalysisResult
               setAnalysis(parsed)
               setConnectionState('live')
               setSourceLabel(label)
            } catch {
               // ignore malformed SSE payloads
            }
         }

         eventSource.onerror = () => {
            if (!active) return
            if (onFail) {
               eventSource?.close()
               onFail()
            } else {
               setConnectionState('offline')
            }
         }
      }

      // Primary: running dev backend (/api/__routes/stream), fallback: standalone routes:preview server (localhost:4100/events)
      connectStream(`${backendOrigin}/api/__routes/stream`, 'backend SSE', () => {
         connectStream('http://localhost:4100/events', 'routes:preview SSE')
      })

      return () => {
         active = false
         eventSource?.close()
      }
   }, [backendOrigin])

   const selectedEndpoint = useMemo(() => {
      if (!analysis) return null
      if (selectedId) {
         const found = findEndpointById(analysis.tree, selectedId)
         if (found) return found
      }
      return findFirstEndpoint(analysis.tree)
   }, [analysis, selectedId])

   const filteredTree = useMemo(() => {
      if (!analysis) return null
      return filterTree(analysis.tree, search, methodFilter)
   }, [analysis, search, methodFilter])

   const pathParams = useMemo(() => {
      if (!selectedEndpoint) return []
      return Array.from(selectedEndpoint.fullPath.matchAll(/:([a-zA-Z0-9_]+)/g)).map((m) => m[1] ?? '')
   }, [selectedEndpoint])

   const handleToggle = (id: string) => {
      setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
   }

   const handleSelect = (node: RouteNode) => {
      setSelectedId(node.id)
      setTryResult(null)
      setTryError(null)
   }

   const handleSendRequest = async () => {
      if (!selectedEndpoint) return
      setTryLoading(true)
      setTryResult(null)
      setTryError(null)

      try {
         let resolvedPath = selectedEndpoint.fullPath
         for (const param of pathParams) {
            const val = (paramValues[param] ?? '').trim()
            if (!val) {
               throw new Error(`Missing path parameter :${param}`)
            }
            resolvedPath = resolvedPath.replace(`:${param}`, encodeURIComponent(val))
         }

         const method = selectedEndpoint.method ?? 'GET'
         const hasBody = method === 'POST' || method === 'PUT' || method === 'PATCH'

         const response = await fetch(`${backendOrigin}${resolvedPath}`, {
            method,
            headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
            body: hasBody ? requestBody : undefined,
            redirect: 'manual',
         })

         const text = await response.text()
         let formatted = text
         try {
            formatted = JSON.stringify(JSON.parse(text), null, 2)
         } catch {
            // keep plain text or empty body (e.g. redirect)
         }

         setTryResult({
            status: response.status,
            body: formatted || (response.type === 'opaqueredirect' ? '308 Redirected' : '(empty body)'),
         })
      } catch (err) {
         setTryError(err instanceof Error ? err.message : 'Request failed')
      } finally {
         setTryLoading(false)
      }
   }

   return (
      <div className='w-full max-w-6xl mx-auto text-left'>
         <div className='flex flex-wrap items-center justify-between gap-4 mb-6'>
            <div>
               <h1 className='text-3xl font-semibold tracking-tight text-foreground'>API Route Explorer</h1>
               <p className='text-sm text-foreground-muted mt-1'>
                  {analysis
                     ? `${analysis.totalEndpoints} runtime endpoints • updated ${new Date(
                          analysis.generatedAt
                       ).toLocaleTimeString()}`
                     : 'Waiting for runtime route analysis...'}
               </p>
            </div>
            <div className='flex items-center gap-2'>
               <span
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border ${
                     connectionState === 'live'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : connectionState === 'connecting'
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                        : 'bg-red-500/10 text-red-400 border-red-500/30'
                  }`}
               >
                  <span
                     className={`w-2 h-2 rounded-full ${
                        connectionState === 'live'
                           ? 'bg-emerald-400 animate-pulse'
                           : connectionState === 'connecting'
                           ? 'bg-amber-400'
                           : 'bg-red-400'
                     }`}
                  />
                  {connectionState === 'live'
                     ? `Live (${sourceLabel})`
                     : connectionState === 'connecting'
                     ? 'Connecting...'
                     : 'Offline — run pnpm dev or pnpm run routes:preview'}
               </span>
            </div>
         </div>

         <div className='grid grid-cols-1 lg:grid-cols-12 gap-5'>
            {/* Left: Interactive Route Tree */}
            <div className='lg:col-span-5 rounded-2xl bg-background-elevated border border-white/[0.06] p-4 flex flex-col gap-3'>
               <div className='flex items-center gap-2'>
                  <input
                     type='text'
                     value={search}
                     onChange={(e) => setSearch(e.target.value)}
                     placeholder='Filter routes (e.g. urls, stats)...'
                     className='flex-1 px-3 py-2 rounded-xl bg-black/30 border border-white/[0.08] text-sm text-foreground placeholder:text-foreground-subtle focus:outline-none focus:border-accent/50'
                  />
                  <select
                     value={methodFilter}
                     onChange={(e) => setMethodFilter(e.target.value)}
                     aria-label='Filter by HTTP method'
                     className='px-2.5 py-2 rounded-xl bg-black/30 border border-white/[0.08] text-xs font-semibold text-foreground focus:outline-none focus:border-accent/50'
                  >
                     <option value='ALL'>ALL</option>
                     <option value='GET'>GET</option>
                     <option value='POST'>POST</option>
                     <option value='PUT'>PUT</option>
                     <option value='PATCH'>PATCH</option>
                     <option value='DELETE'>DELETE</option>
                  </select>
               </div>

               <div className='overflow-y-auto max-h-[540px] pr-1'>
                  {filteredTree ? (
                     <TreeNodeView
                        node={filteredTree}
                        depth={0}
                        selectedId={selectedEndpoint?.id ?? null}
                        collapsed={collapsed}
                        onToggle={handleToggle}
                        onSelect={handleSelect}
                     />
                  ) : (
                     <p className='text-sm text-foreground-subtle py-8 text-center'>No route tree loaded yet.</p>
                  )}
               </div>
            </div>

            {/* Right: Endpoint Inspector + Live Runner */}
            <div className='lg:col-span-7 rounded-2xl bg-background-elevated border border-white/[0.06] p-5 space-y-5'>
               {selectedEndpoint ? (
                  <>
                     <div className='flex items-center gap-3 pb-4 border-b border-white/[0.06]'>
                        <span
                           className={`px-2.5 py-1 text-xs font-bold rounded-lg border ${
                              METHOD_STYLES[selectedEndpoint.method ?? 'GET'] ??
                              'bg-white/10 text-foreground border-white/15'
                           }`}
                        >
                           {selectedEndpoint.method}
                        </span>
                        <code className='font-mono text-base text-foreground break-all'>
                           {selectedEndpoint.fullPath}
                        </code>
                     </div>

                     {/* Middleware & Zod Schema */}
                     <div>
                        <h2 className='text-xs font-semibold uppercase tracking-wider text-foreground-subtle mb-2.5'>
                           Middleware & Validation
                        </h2>
                        <div className='space-y-2'>
                           {selectedEndpoint.middlewares.map((mw, idx) => (
                              <div
                                 key={`${mw.name}-${idx}`}
                                 className='p-3 rounded-xl bg-black/25 border border-white/[0.06]'
                              >
                                 <div className='flex items-center justify-between'>
                                    <code className='text-xs font-mono text-accent-bright'>{mw.name}</code>
                                    {mw.validation && (
                                       <span className='text-[11px] text-foreground-muted'>
                                          target: <code>{mw.validation.target}</code>
                                       </span>
                                    )}
                                 </div>
                                 {mw.validation && mw.validation.fields.length > 0 && (
                                    <div className='mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5'>
                                       {mw.validation.fields.map((field) => (
                                          <div
                                             key={field.name}
                                             className='flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] text-xs'
                                          >
                                             <code className='text-foreground'>{field.name}</code>
                                             <span className='text-foreground-subtle'>
                                                {field.type}
                                                {field.required ? ' • required' : ' • optional'}
                                             </span>
                                          </div>
                                       ))}
                                    </div>
                                 )}
                              </div>
                           ))}
                        </div>
                     </div>

                     {/* Try It Runner */}
                     <div className='pt-4 border-t border-white/[0.06] space-y-3'>
                        <div className='flex items-center justify-between'>
                           <h2 className='text-xs font-semibold uppercase tracking-wider text-foreground-subtle'>
                              Try Endpoint
                           </h2>
                           <button
                              type='button'
                              onClick={handleSendRequest}
                              disabled={tryLoading}
                              className='px-4 py-1.5 rounded-lg bg-accent text-white text-xs font-medium hover:bg-accent-bright disabled:opacity-50 transition-all'
                           >
                              {tryLoading ? 'Sending...' : 'Send Request'}
                           </button>
                        </div>

                        {pathParams.length > 0 && (
                           <div className='grid grid-cols-1 sm:grid-cols-2 gap-2'>
                              {pathParams.map((param) => (
                                 <input
                                    key={param}
                                    type='text'
                                    value={paramValues[param] ?? ''}
                                    onChange={(e) => setParamValues((prev) => ({ ...prev, [param]: e.target.value }))}
                                    placeholder={`:${param}`}
                                    className='px-3 py-2 rounded-xl bg-black/30 border border-white/[0.08] text-xs font-mono text-foreground placeholder:text-foreground-subtle focus:outline-none focus:border-accent/50'
                                 />
                              ))}
                           </div>
                        )}

                        {(selectedEndpoint.method === 'POST' ||
                           selectedEndpoint.method === 'PUT' ||
                           selectedEndpoint.method === 'PATCH') && (
                           <textarea
                              value={requestBody}
                              onChange={(e) => setRequestBody(e.target.value)}
                              rows={4}
                              aria-label='JSON request body'
                              className='w-full p-3 rounded-xl bg-black/30 border border-white/[0.08] text-xs font-mono text-foreground focus:outline-none focus:border-accent/50'
                           />
                        )}

                        {tryError && (
                           <div className='p-3 rounded-xl bg-red-900/20 border border-red-500/25 text-xs text-red-400'>
                              {tryError}
                           </div>
                        )}

                        {tryResult && (
                           <div className='rounded-xl bg-black/40 border border-white/[0.08] overflow-hidden'>
                              <div className='px-3 py-1.5 border-b border-white/[0.06] text-xs text-foreground-muted'>
                                 Status: <strong className='text-foreground'>{tryResult.status}</strong>
                              </div>
                              <pre className='p-3 text-xs font-mono text-foreground overflow-x-auto max-h-56'>
                                 {tryResult.body}
                              </pre>
                           </div>
                        )}
                     </div>
                  </>
               ) : (
                  <p className='text-sm text-foreground-subtle py-12 text-center'>
                     Select an endpoint from the route tree to inspect and test it.
                  </p>
               )}
            </div>
         </div>
      </div>
   )
}
