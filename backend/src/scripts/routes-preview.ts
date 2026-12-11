import 'dotenv/config'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { app } from '../app'
import { analyzeRoutes, formatRouteTreeAscii, RouteAnalysisResult } from '../utils/route-analyzer'

const isDumpMode = process.argv.includes('--dump')

if (isDumpMode) {
   const analysis = analyzeRoutes(app)
   process.stdout.write(JSON.stringify(analysis))
   process.exit(0)
}

const PREVIEW_PORT = Number(process.env.ROUTES_PREVIEW_PORT || 4100)
const BACKEND_SRC_DIR = path.resolve(__dirname, '..')
const SHARED_DIR = path.resolve(__dirname, '../../../shared')

const sseClients = new Set<http.ServerResponse>()
let latestAnalysis: RouteAnalysisResult = analyzeRoutes(app)

function runFreshAnalysis(): RouteAnalysisResult | null {
   const tsxBin = path.resolve(__dirname, '../../node_modules/.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx')
   const scriptPath = path.resolve(__dirname, 'routes-preview.ts')
   const result = spawnSync(tsxBin, [scriptPath, '--dump'], {
      cwd: path.resolve(__dirname, '../..'),
      encoding: 'utf-8',
      shell: process.platform === 'win32',
   })

   if (result.status !== 0 || !result.stdout) {
      console.error('[routes:preview] Analysis failed:', result.stderr || 'Unknown error')
      return null
   }

   try {
      return JSON.parse(result.stdout) as RouteAnalysisResult
   } catch (err) {
      console.error('[routes:preview] Failed to parse route JSON:', err)
      return null
   }
}

function broadcast(analysis: RouteAnalysisResult): void {
   const payload = `data: ${JSON.stringify(analysis)}\n\n`
   for (const client of sseClients) {
      client.write(payload)
   }
}

function printSummary(analysis: RouteAnalysisResult): void {
   console.clear()
   console.log(`\n[routes:preview] Analyzed ${analysis.totalEndpoints} endpoints at ${analysis.generatedAt}\n`)
   console.log(formatRouteTreeAscii(analysis.tree))
   console.log(`\nInteractive Web Preview: http://localhost:${PREVIEW_PORT}`)
   console.log(`Watching ${BACKEND_SRC_DIR} & ${SHARED_DIR} for route changes...\n`)
}

function renderStandaloneHtml(): string {
   return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>API Route Preview (Realtime)</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #09090b; color: #f4f4f5; }
    .wrap { max-width: 1100px; margin: 0 auto; padding: 28px 20px; }
    .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .badge { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; padding: 4px 10px; border-radius: 999px; background: rgba(16,185,129,0.14); color: #34d399; border: 1px solid rgba(16,185,129,0.3); }
    .grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px; }
    .card { background: #18181b; border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; padding: 16px; }
    .node { margin-left: 16px; border-left: 1px dashed rgba(255,255,255,0.14); padding-left: 12px; }
    .row { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; cursor: pointer; }
    .row:hover, .row.active { background: rgba(255,255,255,0.06); }
    .method { font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 6px; min-width: 44px; text-align: center; }
    .GET { background: rgba(59,130,246,0.18); color: #60a5fa; }
    .POST { background: rgba(16,185,129,0.18); color: #34d399; }
    .PUT, .PATCH { background: rgba(245,158,11,0.18); color: #fbbf24; }
    .DELETE { background: rgba(239,68,68,0.18); color: #f87171; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; }
    .muted { color: #a1a1aa; font-size: 12px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="header">
      <div>
        <h1 style="margin:0;font-size:22px;">API Route Tree Preview</h1>
        <div id="meta" class="muted">Connecting...</div>
      </div>
      <span id="status" class="badge">Live SSE</span>
    </div>
    <div class="grid">
      <div class="card"><div id="tree"></div></div>
      <div class="card"><div id="detail" class="muted">Select an endpoint to inspect middleware and validation schema.</div></div>
    </div>
  </div>
  <script>
    let selectedId = null;
    let latestData = null;

    function renderNode(node, isRoot = false) {
      const container = document.createElement('div');
      if (!isRoot) container.className = 'node';

      const row = document.createElement('div');
      row.className = 'row' + (selectedId === node.id ? ' active' : '');
      if (node.type === 'endpoint') {
        row.innerHTML = '<span class="method ' + node.method + '">' + node.method + '</span><code>' + node.segment + '</code>';
        row.onclick = () => { selectedId = node.id; render(); };
      } else {
        row.innerHTML = '<strong>' + node.segment + '</strong> <span class="muted">(' + node.children.length + ')</span>';
      }
      container.appendChild(row);

      for (const child of node.children || []) {
        container.appendChild(renderNode(child, false));
      }
      return container;
    }

    function findById(node, id) {
      if (node.id === id) return node;
      for (const c of node.children || []) {
        const found = findById(c, id);
        if (found) return found;
      }
      return null;
    }

    function render() {
      if (!latestData) return;
      document.getElementById('meta').textContent = latestData.totalEndpoints + ' endpoints • updated ' + new Date(latestData.generatedAt).toLocaleTimeString();
      const treeEl = document.getElementById('tree');
      treeEl.innerHTML = '';
      treeEl.appendChild(renderNode(latestData.tree, true));

      const detailEl = document.getElementById('detail');
      const selected = selectedId ? findById(latestData.tree, selectedId) : null;
      if (!selected) {
        detailEl.innerHTML = '<div class="muted">Select an endpoint to inspect middleware and validation schema.</div>';
        return;
      }
      const mws = (selected.middlewares || []).map(m => {
        if (!m.validation) return '<li><code>' + m.name + '</code></li>';
        const fields = m.validation.fields.map(f => '<li><code>' + f.name + '</code>: ' + f.type + (f.required ? ' (required)' : ' (optional)') + '</li>').join('');
        return '<li><code>' + m.name + '</code><ul>' + fields + '</ul></li>';
      }).join('');
      detailEl.innerHTML = '<div><span class="method ' + selected.method + '">' + selected.method + '</span> <code>' + selected.fullPath + '</code></div><h3 style="margin-top:16px;font-size:14px;">Middleware & Validation</h3><ul>' + mws + '</ul>';
    }

    const es = new EventSource('/events');
    es.onmessage = (e) => { latestData = JSON.parse(e.data); render(); };
    es.onerror = () => { document.getElementById('status').textContent = 'Reconnecting...'; };
    es.onopen = () => { document.getElementById('status').textContent = 'Live SSE'; };
  </script>
</body>
</html>`
}

const server = http.createServer((req, res) => {
   res.setHeader('Access-Control-Allow-Origin', '*')

   if (req.url === '/events') {
      res.writeHead(200, {
         'Content-Type': 'text/event-stream',
         'Cache-Control': 'no-cache',
         Connection: 'keep-alive',
      })
      sseClients.add(res)
      res.write(`data: ${JSON.stringify(latestAnalysis)}\n\n`)
      req.on('close', () => sseClients.delete(res))
      return
   }

   if (req.url === '/routes') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(latestAnalysis, null, 2))
      return
   }

   res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
   res.end(renderStandaloneHtml())
})

server.listen(PREVIEW_PORT, () => {
   printSummary(latestAnalysis)
})

let debounceTimer: NodeJS.Timeout | null = null
const triggerRefresh = () => {
   if (debounceTimer) clearTimeout(debounceTimer)
   debounceTimer = setTimeout(() => {
      const next = runFreshAnalysis()
      if (next) {
         latestAnalysis = next
         printSummary(latestAnalysis)
         broadcast(latestAnalysis)
      }
   }, 200)
}

for (const dir of [BACKEND_SRC_DIR, SHARED_DIR]) {
   if (fs.existsSync(dir)) {
      fs.watch(dir, { recursive: true }, (_event, filename) => {
         if (filename && (filename.endsWith('.ts') || filename.endsWith('.tsx'))) {
            triggerRefresh()
         }
      })
   }
}
