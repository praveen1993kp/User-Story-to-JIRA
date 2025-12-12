import { GenerateRequest, GenerateResponse } from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081/api'

export async function generateTests(request: GenerateRequest): Promise<GenerateResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/generate-tests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
      throw new Error(errorData.error || `HTTP error! status: ${response.status}`)
    }

    const data: GenerateResponse = await response.json()
    return data
  } catch (error) {
    console.error('Error generating tests:', error)
    throw error instanceof Error ? error : new Error('Unknown error occurred')
  }
}

export async function downloadTests(responseObj: GenerateResponse): Promise<Blob> {
  try {
    const resp = await fetch(`${API_BASE_URL}/download-tests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(responseObj)
    })

    if (!resp.ok) {
      const errorData = await resp.json().catch(() => ({ error: 'Unknown error' }))
      throw new Error(errorData.error || `HTTP error! status: ${resp.status}`)
    }

    const blob = await resp.blob()
    return blob
  } catch (error) {
    console.error('Error downloading tests:', error)
    throw error instanceof Error ? error : new Error('Unknown error occurred')
  }
}

export async function jiraAuth(baseUrl: string, username: string, apiKey: string): Promise<any> {
  const resp = await fetch(`${API_BASE_URL}/jira/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ baseUrl, username, apiKey })
  })

  if (!resp.ok) {
    const errorData = await resp.json().catch(() => ({ error: 'Unknown error' }))
    throw new Error(errorData.error || `HTTP error! status: ${resp.status}`)
  }

  return resp.json()
}

export async function fetchJiraIssues(baseUrl: string, username: string, apiKey: string, jql?: string): Promise<GenerateResponse> {
  const resp = await fetch(`${API_BASE_URL}/jira/issues`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ baseUrl, username, apiKey, jql })
  })

  if (!resp.ok) {
    const errorData = await resp.json().catch(() => ({ error: 'Unknown error' }))
    throw new Error(errorData.error || `HTTP error! status: ${resp.status}`)
  }

  const data: GenerateResponse = await resp.json()
  return data
}