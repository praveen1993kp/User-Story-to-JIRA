import express from 'express'
import fetch from 'node-fetch'
import { z } from 'zod'

const JiraAuthRequestSchema = z.object({
  baseUrl: z.string().url(),
  username: z.string().min(1),
  apiKey: z.string().min(1)
})

export const jiraRouter = express.Router()

/**
 * POST /api/jira/auth
 * Request body: { baseUrl, username, apiKey }
 * Response body on success: { ok: true, accountId, displayName, emailAddress }
 * Response body on failure: { ok: false, error }
 */
jiraRouter.post('/auth', async (req: express.Request, res: express.Response) => {
  try {
    const validation = JiraAuthRequestSchema.safeParse(req.body)
    if (!validation.success) {
      res.status(400).json({ ok: false, error: `Validation error: ${validation.error.message}` })
      return
    }

    const { baseUrl, username, apiKey } = validation.data

    const authHeader = `Basic ${Buffer.from(`${username}:${apiKey}`).toString('base64')}`
    const endpoint = `${baseUrl.replace(/\/$/, '')}/rest/api/3/myself`

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: authHeader,
        Accept: 'application/json'
      }
    })

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      res.status(response.status).json({ ok: false, error: `Jira responded with ${response.status} ${response.statusText}`, body: text })
      return
    }

    const data = await response.json().catch(() => null)

    // Return some identifying info to the client
    res.json({
      ok: true,
      accountId: data?.accountId,
      displayName: data?.displayName,
      emailAddress: data?.emailAddress,
      raw: data
    })
  } catch (err) {
    console.error('Error in Jira auth route:', err)
    res.status(500).json({ ok: false, error: 'Internal server error' })
  }
})

export default jiraRouter

// POST /api/jira/issues
const JiraIssuesRequestSchema = z.object({
  baseUrl: z.string().url(),
  username: z.string().min(1),
  apiKey: z.string().min(1),
  jql: z.string().min(1).optional()
})

function extractPlainTextFromADF(node: any): string {
  if (!node) return ''
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(extractPlainTextFromADF).join('')
  let out = ''
  if (node.type === 'text' && typeof node.text === 'string') return node.text
  if (node.content && Array.isArray(node.content)) {
    for (const c of node.content) out += extractPlainTextFromADF(c)
  }
  return out
}

jiraRouter.post('/issues', async (req: express.Request, res: express.Response) => {
  try {
    const validation = JiraIssuesRequestSchema.safeParse(req.body)
    if (!validation.success) {
      res.status(400).json({ ok: false, error: `Validation error: ${validation.error.message}` })
      return
    }

    const { baseUrl, username, apiKey, jql } = validation.data
    const authHeader = `Basic ${Buffer.from(`${username}:${apiKey}`).toString('base64')}`
    const effectiveJql = jql && jql.trim().length > 0 ? jql : 'ORDER BY created DESC'
    const endpoint = `${baseUrl.replace(/\/$/, '')}/rest/api/3/search?jql=${encodeURIComponent(effectiveJql)}&maxResults=50&fields=summary,description,issuetype`

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: authHeader,
        Accept: 'application/json'
      }
    })

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      res.status(response.status).json({ ok: false, error: `Jira responded with ${response.status} ${response.statusText}`, body: text })
      return
    }

    const data = await response.json().catch(() => null)
    const issues = Array.isArray(data?.issues) ? data.issues : []

    // Map Jira issues to the app's TestCase schema
    const cases = issues.map((issue: any) => {
      const key = issue.key || ''
      const fields = issue.fields || {}
      let desc = ''
      if (typeof fields.description === 'string') desc = fields.description
      else if (fields.description && typeof fields.description === 'object') desc = extractPlainTextFromADF(fields.description)

      const steps = desc
        ? desc.split(/\r?\n/).map((s: string) => s.trim()).filter((s: string) => s.length > 0)
        : []

      const expected = steps.length > 0 ? steps[steps.length - 1] : (fields.summary || 'Verify acceptance criteria')
      const category = (fields.issuetype && fields.issuetype.name) || 'Functional'

      return {
        id: key,
        title: fields.summary || '',
        steps,
        testData: '',
        expectedResult: expected,
        category
      }
    })

    // Return in GenerateResponse-like shape (promptTokens/completionTokens set to 0)
    res.json({ cases, model: 'jira-import', promptTokens: 0, completionTokens: 0 })
  } catch (err) {
    console.error('Error fetching Jira issues:', err)
    res.status(500).json({ ok: false, error: 'Internal server error' })
  }
})
