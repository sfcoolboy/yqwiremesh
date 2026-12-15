// 轮询 GitHub Actions 工作流构建状态，直到出最终结论。
// 用法：node scripts/check-actions.mjs [repo] [workflow] [sha]
//   repo     默认 sfcoolboy/yqwiremesh（owner/name）
//   workflow 默认 build.yml（.github/workflows 下的工作流文件名）
//   sha      可选，只校验该提交对应的构建（按 head_sha 匹配）
// 退出码：0=success（绿色）；1=构建未通过；2=超时或限流无法完成校验
//
// Token（可选，强烈建议）：按顺序读取
//   1) 环境变量 GITHUB_TOKEN
//   2) 环境变量 GH_TOKEN
//   3) 本地文件 scripts/.github-token（已 gitignore，仅存一行 token）
// 无 token 时走未认证请求（共享出口 IP 仅 60 次/小时），命中限流会等待或给出明确指引。

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = process.argv[2] || 'sfcoolboy/yqwiremesh'
const workflow = process.argv[3] || 'build.yml'
const sha = process.argv[4]

// 30 秒一轮：单次构建最坏 30 次请求，远低于未认证 60 次/小时额度
const POLL_MS = 30000
const MAX_WAIT_MS = 15 * 60 * 1000

const scriptDir = dirname(fileURLToPath(import.meta.url))

function readToken() {
  const fromEnv = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
  if (fromEnv && fromEnv.trim()) return fromEnv.trim()
  try {
    const raw = readFileSync(join(scriptDir, '.github-token'), 'utf8').trim()
    return raw || null
  } catch {
    return null
  }
}

const token = readToken()

function buildHeaders() {
  const headers = {
    'User-Agent': 'codex-actions-poll',
    Accept: 'application/vnd.github+json',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

function fmtTime(unixSeconds) {
  return new Date(Number(unixSeconds) * 1000).toLocaleString()
}

function limitHint() {
  return token
    ? '已带 token 仍受限流，请检查 token 是否失效或被其他调用耗尽额度。'
    : '当前为未认证请求（限 60 次/小时）。请设置环境变量 GITHUB_TOKEN，或把只读 token 写入 scripts/.github-token 后重跑。'
}

async function getRun() {
  const url =
    `https://api.github.com/repos/${repo}/actions/runs` +
    `?per_page=20&workflow=${encodeURIComponent(workflow)}`
  const res = await fetch(url, { headers: buildHeaders() })

  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get('x-ratelimit-remaining')
    const reset = res.headers.get('x-ratelimit-reset')
    if (remaining === '0' && reset) {
      const waitMs = Number(reset) * 1000 - Date.now() + 3000
      if (waitMs > 0 && Date.now() + waitMs - start < MAX_WAIT_MS) {
        console.log(
          `[${new Date().toLocaleTimeString()}] GitHub API 限流已触发，` +
            `等待重置至 ${fmtTime(reset)}（约 ${Math.ceil(waitMs / 1000)} 秒）后继续...`
        )
        await new Promise((r) => setTimeout(r, waitMs))
        return null
      }
      console.log(`==== GitHub API 限流，重置时间 ${fmtTime(reset)} 超出本次等待上限 ====`)
      console.log(limitHint())
      console.log('提示：限流期间禁止部署（拿不到绿色构建结论），请重置后重跑。')
      process.exit(2)
    }
    console.log(`==== GitHub API 拒绝请求（${res.status}）====`)
    console.log(limitHint())
    process.exit(2)
  }

  if (res.status === 401) {
    console.log('==== GitHub API 认证失败（401 Bad credentials）====')
    console.log('token 无效或已过期/被撤销。请更新 GITHUB_TOKEN 或 scripts/.github-token 后重跑；也可不设 token 走未认证（60 次/小时）。')
    process.exit(2)
  }

  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`)
  const data = await res.json()
  const runs = data.workflow_runs || []
  if (runs.length === 0) return null
  if (sha) {
    // 指定了 sha 就必须匹配（支持 7 位短 sha 前缀）：查不到说明该提交的构建还没出现，
    // 返回 null 继续等。不能回退到 runs[0]，否则会拿到上一次提交的绿色结论，误判后去部署旧镜像。
    const target = String(sha).trim()
    return (
      runs.find((r) => String(r.head_sha) === target) ||
      (target.length >= 7 ? runs.find((r) => String(r.head_sha).startsWith(target)) : null) ||
      null
    )
  }
  return runs[0]
}

const start = Date.now()
let last = null

console.log(
  `轮询 ${repo} / ${workflow}${sha ? ` @ ${String(sha).slice(0, 7)}` : ''}，` +
    `每 ${POLL_MS / 1000}s 一次，认证方式：${token ? 'token' : '未认证'}`
)

while (Date.now() - start < MAX_WAIT_MS) {
  const run = await getRun()
  if (!run) {
    console.log('未查询到构建记录，稍后重试...')
  } else {
    last = run
    const short = String(run.head_sha).slice(0, 7)
    console.log(
      `[${new Date().toLocaleTimeString()}] run#${run.run_number} ` +
        `${run.status}/${run.conclusion || '-'} (sha ${short})`
    )
    if (run.status === 'completed') {
      const ok = run.conclusion === 'success'
      console.log(`==== Actions 构建: ${ok ? '绿色（success）' : '未通过（' + run.conclusion + '）'} ====`)
      process.exit(ok ? 0 : 1)
    }
  }
  await new Promise((r) => setTimeout(r, POLL_MS))
}

console.log(`==== 超时，最后状态: ${last ? last.status + '/' + last.conclusion : '无记录'} ====`)
process.exit(2)
