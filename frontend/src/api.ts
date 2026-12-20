export type UserProfile = {
  user_id: number
  username: string
  email: string | null
  tech_stack: string[]
}

export type ApiProject = {
  project_id: number
  name: string
  description: string | null
  repository_url: string | null
  is_public: boolean
  created_at: string
  owner_id: number
}

export type ApiTaskStatus = 'not_started' | 'in_progress' | 'review' | 'completed'

export type ApiTask = {
  task_id: number
  name: string
  description: string | null
  task_executor: number | null
  status: ApiTaskStatus
  source: 'team' | 'assistant'
  commit_url: string | null
  deadline: string | null
  x_coord: number
  y_coord: number
}

export type ApiProjectMember = {
  user_id: number
  username: string
  email: string | null
  tech_stack: string[]
  is_active: boolean
  is_owner: boolean
}

export type NotificationCategory =
  | 'new_project_member'
  | 'task_status_changed'
  | 'task_deadline_soon'
  | 'task_deadline_week_before'
  | 'task_deadline_three_days_before'

export type ApiNotification = {
  notification_id: number
  project_id: number | null
  task_id: number | null
  category: NotificationCategory
  title: string
  message: string
  is_read: boolean
  created_at: string
}

export type NotificationPreferences = Record<NotificationCategory, boolean>

type TokenResponse = { token: string; refresh_token?: string }
type SessionPayload = { username: string; password: string; email?: string; tech_stack?: string[] }

const ACCESS_TOKEN_KEY = 'tailored.accessToken'
const REFRESH_TOKEN_KEY = 'tailored.refreshToken'

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY)
}

export function clearSession() {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
}

function saveTokens(tokens: TokenResponse) {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.token)
  if (tokens.refresh_token) localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token)
}

async function responseError(response: Response) {
  let message = `Request failed (${response.status}).`
  try {
    const body: unknown = await response.json()
    if (typeof body === 'object' && body !== null && 'detail' in body) {
      const { detail } = body
      if (typeof detail === 'string') message = detail
      else if (Array.isArray(detail)) message = detail.map((item) =>
        typeof item === 'object' && item !== null && 'msg' in item && typeof item.msg === 'string' ? item.msg : '',
      ).filter(Boolean).join(' ')
    }
  } catch {
    message = response.statusText || message
  }
  return new ApiError(message, response.status)
}

async function refreshSession(): Promise<boolean> {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)
  if (!refreshToken) return false

  const response = await fetch(`/api/auth/refresh?refresh_token=${encodeURIComponent(refreshToken)}`, {
    method: 'POST',
  })
  if (!response.ok) {
    clearSession()
    return false
  }

  const result = await response.json() as { token: string }
  saveTokens(result)
  return true
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const makeRequest = () => {
    const headers = new Headers(init.headers)
    const token = getAccessToken()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    return fetch(path, { ...init, headers })
  }

  let response = await makeRequest()
  if (response.status === 401 && await refreshSession()) response = await makeRequest()
  if (!response.ok) throw await responseError(response)
  if (response.status === 204) return undefined as T
  return await response.json() as T
}

export async function authenticate(mode: 'login' | 'register', payload: SessionPayload) {
  const response = await fetch(`/api/auth/${mode}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw await responseError(response)
  const tokens = await response.json() as TokenResponse
  saveTokens(tokens)
}

export async function getProfile() {
  return apiRequest<UserProfile>('/api/users/profile')
}

export async function updateUserProfile(updates: {
  new_username: string
  email: string | null
  tech_stack: string[]
}) {
  return apiRequest<string>('/api/users/update', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  })
}

export async function getNotifications() {
  return apiRequest<ApiNotification[]>('/api/users/notifications')
}

export async function markNotificationRead(notificationId: number) {
  return apiRequest<{ detail: string }>(`/api/users/notifications/${notificationId}/read`, {
    method: 'PATCH',
  })
}

export async function markAllNotificationsRead() {
  return apiRequest<{ detail: string }>('/api/users/notifications/read-all', {
    method: 'POST',
  })
}

export async function getNotificationPreferences() {
  return apiRequest<NotificationPreferences>('/api/users/notification-preferences')
}

export async function updateNotificationPreferences(
  updates: Partial<NotificationPreferences>,
) {
  return apiRequest<NotificationPreferences>('/api/users/notification-preferences', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  })
}

export async function getProjects() {
  return apiRequest<ApiProject[]>('/api/projects/list')
}

export async function createProject(name: string, description: string) {
  return apiRequest<number>('/api/projects/create', {
    method: 'POST',
    body: JSON.stringify({ name, description: description || null, is_public: false }),
  })
}

export async function updateProject(projectId: number, updates: {
  name?: string
  description?: string | null
  repository_url?: string | null
  is_public?: boolean
}) {
  return apiRequest<string>('/api/projects/update', {
    method: 'PATCH',
    body: JSON.stringify({ project_id: projectId, ...updates }),
  })
}

export async function getProjectTasks(projectId: number) {
  return apiRequest<ApiTask[]>(`/api/projects/get_tasks?project_id=${projectId}`)
}

export async function getProjectMembers(projectId: number) {
  return apiRequest<ApiProjectMember[]>(`/api/projects/${projectId}/members`)
}

export async function addProjectMember(projectId: number, email: string) {
  return apiRequest<{ detail: string }>(`/api/projects/${projectId}/members`, {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export async function updateProjectMember(projectId: number, memberId: number, isActive: boolean) {
  return apiRequest<{ detail: string }>(`/api/projects/${projectId}/members/${memberId}`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: isActive }),
  })
}

export async function removeProjectMember(projectId: number, memberId: number) {
  return apiRequest<void>(`/api/projects/${projectId}/members/${memberId}`, { method: 'DELETE' })
}

export async function createProjectTask(projectId: number, task: {
  name: string
  description?: string
  status?: ApiTaskStatus
  task_executor?: number | null
  source?: 'team' | 'assistant'
}) {
  return apiRequest<number>(`/projects/${projectId}/tasks/create`, {
    method: 'POST',
    body: JSON.stringify(task),
  })
}

export async function updateProjectTask(projectId: number, taskId: number, updates: Partial<{
  name: string
  description: string
  status: ApiTaskStatus
  task_executor: number | null
  deadline: string | null
}>) {
  return apiRequest<string>(`/projects/${projectId}/tasks/${taskId}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  })
}
