import express, { Express, RequestHandler } from 'express'
import { z } from 'zod'
import { getValidationMeta, ValidationTarget } from '../middlewares/validate'

export interface SchemaFieldInfo {
   name: string
   type: string
   required: boolean
}

export interface MiddlewareInfo {
   name: string
   validation?: {
      target: ValidationTarget
      fields: SchemaFieldInfo[]
   }
}

export interface RouteNode {
   id: string
   type: 'root' | 'group' | 'endpoint'
   segment: string
   fullPath: string
   method?: string
   middlewares: MiddlewareInfo[]
   children: RouteNode[]
}

export interface RouteAnalysisResult {
   generatedAt: string
   totalEndpoints: number
   tree: RouteNode
}

interface ExpressLayer {
   name?: string
   route?: {
      path?: string
      methods?: Record<string, boolean>
      stack?: ExpressLayer[]
   }
   handle?: RequestHandler & {
      stack?: ExpressLayer[]
   }
}

const mountPathByRouter = new WeakMap<object, string>()
let mountTrackingEnabled = false

const normalizeSegment = (segment: string): string => {
   if (!segment || segment === '/') return ''
   const withLeading = segment.startsWith('/') ? segment : `/${segment}`
   return withLeading.length > 1 && withLeading.endsWith('/') ? withLeading.slice(0, -1) : withLeading
}

const joinPaths = (base: string, child: string): string => {
   const b = normalizeSegment(base)
   const c = normalizeSegment(child)
   const combined = `${b}${c}`
   return combined || '/'
}

/**
 * Patches Express 5's `application.use` and `Router.prototype.use` once so every
 * `app.use('/prefix', router)` or `router.use('/nested', childRouter)` records
 * its exact mount path for introspection.
 */
export function trackExpressMountPaths(): void {
   if (mountTrackingEnabled) return
   mountTrackingEnabled = true

   const recordMounts = (args: unknown[]): void => {
      const first = args[0]
      const mountPath = typeof first === 'string' ? normalizeSegment(first) : ''
      const handlers = (typeof first === 'string' ? args.slice(1) : args).flat(Infinity)

      for (const handler of handlers) {
         if (typeof handler === 'function' && 'stack' in handler) {
            mountPathByRouter.set(handler, mountPath)
         }
      }
   }

   const appProto = express.application as unknown as {
      use: (...args: unknown[]) => unknown
   }
   const originalAppUse = appProto.use
   appProto.use = function patchedAppUse(this: unknown, ...args: unknown[]) {
      recordMounts(args)
      return originalAppUse.apply(this, args)
   }

   const sampleRouter = express.Router()
   const routerProto = Object.getPrototypeOf(sampleRouter) as {
      use: (...args: unknown[]) => unknown
   }
   const originalRouterUse = routerProto.use
   routerProto.use = function patchedRouterUse(this: unknown, ...args: unknown[]) {
      recordMounts(args)
      return originalRouterUse.apply(this, args)
   }
}

function extractZodFields(schema: z.ZodObject<z.ZodRawShape>): SchemaFieldInfo[] {
   const fields: SchemaFieldInfo[] = []
   const shape = schema.shape

   for (const [name, rawField] of Object.entries(shape)) {
      const field = rawField as {
         type?: string
         isOptional?: () => boolean
         unwrap?: () => { type?: string }
      }
      const optional = typeof field.isOptional === 'function' ? field.isOptional() : false
      let fieldType = field.type ?? 'unknown'
      if (fieldType === 'optional' && typeof field.unwrap === 'function') {
         fieldType = field.unwrap()?.type ?? 'unknown'
      }
      fields.push({
         name,
         type: fieldType,
         required: !optional,
      })
   }

   return fields
}

function extractMiddlewares(layers: ExpressLayer[] | undefined): MiddlewareInfo[] {
   if (!layers) return []

   const result: MiddlewareInfo[] = []
   for (const layer of layers) {
      const fn = layer.handle
      if (!fn) continue

      const meta = getValidationMeta(fn)
      if (meta) {
         result.push({
            name: `validate(${meta.target})`,
            validation: {
               target: meta.target,
               fields: extractZodFields(meta.schema),
            },
         })
      } else {
         const fnName = fn.name && fn.name !== '<anonymous>' ? fn.name : 'handler'
         result.push({ name: fnName })
      }
   }
   return result
}

interface FlatEndpoint {
   method: string
   fullPath: string
   middlewares: MiddlewareInfo[]
}

const INTERNAL_PATHS = new Set(['/__routes', '/__routes/stream', '/api/__routes', '/api/__routes/stream'])

function collectEndpoints(stack: ExpressLayer[] | undefined, basePath: string, out: FlatEndpoint[]): void {
   if (!stack) return

   for (const layer of stack) {
      if (layer.route && layer.route.path) {
         const fullPath = joinPaths(basePath, layer.route.path)
         if (INTERNAL_PATHS.has(fullPath)) continue

         const methods = Object.entries(layer.route.methods ?? {})
            .filter(([, enabled]) => Boolean(enabled))
            .map(([method]) => method.toUpperCase())

         const middlewares = extractMiddlewares(layer.route.stack)
         for (const method of methods) {
            out.push({ method, fullPath, middlewares })
         }
         continue
      }

      if (layer.name === 'router' && layer.handle && Array.isArray(layer.handle.stack)) {
         const mountPath = mountPathByRouter.get(layer.handle) ?? ''
         collectEndpoints(layer.handle.stack, joinPaths(basePath, mountPath), out)
      }
   }
}

function insertIntoTree(root: RouteNode, endpoint: FlatEndpoint): void {
   const segments = endpoint.fullPath.split('/').filter(Boolean)

   // Root-level endpoint like /health
   if (segments.length <= 1) {
      root.children.push({
         id: `${endpoint.method}:${endpoint.fullPath}`,
         type: 'endpoint',
         segment: endpoint.fullPath,
         fullPath: endpoint.fullPath,
         method: endpoint.method,
         middlewares: endpoint.middlewares,
         children: [],
      })
      return
   }

   // Walk or create group nodes for parent segments, stopping before the leaf
   let current = root
   let currentPath = ''

   for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i]
      if (!seg) continue

      // If the remaining path starts with a param and has no further static segments, attach as endpoint
      const remaining = segments.slice(i)
      if (seg.startsWith(':') && remaining.length === 1) {
         break
      }

      // If this segment is a param like :short_code and has a child like stats, keep grouping or attach directly
      const segPath = `${currentPath}/${seg}`
      let group = current.children.find((c) => c.type === 'group' && c.segment === `/${seg}`)
      if (!group) {
         group = {
            id: `group:${segPath}`,
            type: 'group',
            segment: `/${seg}`,
            fullPath: segPath,
            middlewares: [],
            children: [],
         }
         current.children.push(group)
      }
      current = group
      currentPath = segPath
   }

   const leafSegment = `/${segments[segments.length - 1] ?? ''}`
   current.children.push({
      id: `${endpoint.method}:${endpoint.fullPath}`,
      type: 'endpoint',
      segment: leafSegment,
      fullPath: endpoint.fullPath,
      method: endpoint.method,
      middlewares: endpoint.middlewares,
      children: [],
   })
}

function compactSingleDynamicGroups(node: RouteNode): void {
   for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i]
      if (!child) continue
      compactSingleDynamicGroups(child)

      // Collapse a dynamic-only group (e.g. /:short_code) if it only wraps a single endpoint (e.g. /:short_code/stats)
      if (child.type === 'group' && child.segment.startsWith('/:') && child.children.length === 1) {
         const grandChild = child.children[0]
         if (grandChild && grandChild.type === 'endpoint') {
            node.children[i] = {
               ...grandChild,
               segment: `${child.segment}${grandChild.segment}`,
            }
         }
      }
   }

   // Sort: endpoints first or groups alphabetically for clean display
   node.children.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'endpoint' ? -1 : 1
      return a.fullPath.localeCompare(b.fullPath)
   })
}

export function analyzeRoutes(app: Express): RouteAnalysisResult {
   const appWithRouter = app as Express & { router?: { stack?: ExpressLayer[] } }
   const endpoints: FlatEndpoint[] = []
   collectEndpoints(appWithRouter.router?.stack, '', endpoints)

   const root: RouteNode = {
      id: 'root:/',
      type: 'root',
      segment: '/',
      fullPath: '/',
      middlewares: [],
      children: [],
   }

   for (const ep of endpoints) {
      insertIntoTree(root, ep)
   }

   compactSingleDynamicGroups(root)

   return {
      generatedAt: new Date().toISOString(),
      totalEndpoints: endpoints.length,
      tree: root,
   }
}

export function formatRouteTreeAscii(node: RouteNode, prefix = '', isLast = true, isRoot = true): string {
   const lines: string[] = []

   if (isRoot) {
      lines.push('/ (Express App)')
   } else {
      const connector = isLast ? '└── ' : '├── '
      if (node.type === 'endpoint') {
         const methodBadge = (node.method ?? 'GET').padEnd(4, ' ')
         const mwList = node.middlewares.map((m) => m.name).join(' -> ')
         lines.push(
            `${prefix}${connector}${methodBadge} ${node.segment}  (${node.fullPath})${mwList ? `  [${mwList}]` : ''}`
         )
      } else {
         lines.push(`${prefix}${connector}${node.segment}`)
      }
   }

   const childPrefix = isRoot ? '' : `${prefix}${isLast ? '    ' : '│   '}`
   node.children.forEach((child, idx) => {
      const last = idx === node.children.length - 1
      lines.push(formatRouteTreeAscii(child, childPrefix, last, false))
   })

   return lines.join('\n')
}
