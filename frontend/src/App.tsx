import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  CircleHelp,
  Code2,
  Clock3,
  Command,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  Menu,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import ProjectWorkspace from './ProjectWorkspace'
import ProjectsPage, { type ProjectSummary } from './ProjectsPage'
import AuthPage from './AuthPage'
import MyTasksPage from './MyTasksPage'
import {
  clearSession,
  createProject as createProjectRequest,
  createProjectTask,
  getAccessToken,
  getNotifications,
  getNotificationPreferences,
  getProfile,
  getProjects,
  getProjectMembers,
  getProjectTasks,
  updateProjectTask,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
  updateUserProfile,
  type ApiNotification,
  type ApiProject,
  type ApiTask,
  type NotificationCategory,
  type NotificationPreferences,
  type UserProfile,
} from './api'
import './App.css'

type TaskStatus = 'In progress' | 'In review' | 'To do' | 'Done'
type Task = {
  id: number
  title: string
  project: string
  status: TaskStatus
  due: string
  priority: 'High' | 'Medium' | 'Low'
  initials: string
  color: string
  projectId: number
  deadline: string | null
  assigneeId: number | null
}

const defaultNotificationPreferences: NotificationPreferences = {
  new_project_member: true,
  task_status_changed: true,
  task_deadline_soon: true,
  task_deadline_week_before: true,
  task_deadline_three_days_before: true,
}

const notificationPreferenceOptions: {
  id: NotificationCategory
  title: string
  description: string
}[] = [
  {
    id: 'new_project_member',
    title: 'New people join a project',
    description: 'When a teammate is added to one of your projects.',
  },
  {
    id: 'task_status_changed',
    title: 'Task status changes',
    description: 'When another project member moves a task to a different stage.',
  },
  {
    id: 'task_deadline_soon',
    title: 'Deadline reminder: 24 hours before',
    description: 'A final reminder when your task or an unassigned project task is due within 24 hours.',
  },
  {
    id: 'task_deadline_week_before',
    title: 'Deadline reminder: one week before',
    description: 'A reminder when a task is 6–7 days from its deadline.',
  },
  {
    id: 'task_deadline_three_days_before',
    title: 'Deadline reminder: three days before',
    description: 'A separate reminder when a task is 2–3 days from its deadline.',
  },
]

function notificationTime(createdAt: string) {
  const minutes = Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

function mapProject(project: ApiProject, index: number): ProjectSummary {
  return {
    id: project.project_id,
    name: project.name,
    short: project.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join(''),
    color: ['purple', 'orange', 'teal'][index % 3],
    progress: 0,
    description: project.description ?? undefined,
    repositoryUrl: project.repository_url,
    isPublic: project.is_public,
    taskCount: 0,
    memberCount: 0,
  }
}

function mapTaskStatus(status: ApiTask['status']): TaskStatus {
  const statusMap: Record<ApiTask['status'], TaskStatus> = {
    not_started: 'To do',
    in_progress: 'In progress',
    review: 'In review',
    completed: 'Done',
  }
  return statusMap[status]
}

function apiTaskStatus(status: TaskStatus): ApiTask['status'] {
  const statusMap: Record<TaskStatus, ApiTask['status']> = {
    'To do': 'not_started',
    'In progress': 'in_progress',
    'In review': 'review',
    Done: 'completed',
  }
  return statusMap[status]
}

function mapApiTask(task: ApiTask, project: ApiProject, initials: string, color: string): Task {
  return {
    id: task.task_id,
    title: task.name,
    project: project.name,
    projectId: project.project_id,
    status: mapTaskStatus(task.status),
    due: task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No date',
    priority: 'Medium',
    initials,
    color,
    deadline: task.deadline,
    assigneeId: task.task_executor,
  }
}

const statusClass: Record<TaskStatus, string> = {
  'In progress': 'progress',
  'In review': 'review',
  'To do': 'todo',
  Done: 'done',
}

function App() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [projectList, setProjectList] = useState<ProjectSummary[]>([])
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [authReady, setAuthReady] = useState(() => !getAccessToken())
  const [workspaceError, setWorkspaceError] = useState('')
  const [activeNav, setActiveNav] = useState('Overview')
  const [activeTab, setActiveTab] = useState<'Overview' | 'Board'>('Overview')
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [projectModalOpen, setProjectModalOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [taskFormError, setTaskFormError] = useState('')
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectDescription, setNewProjectDescription] = useState('')
  const [projectFormError, setProjectFormError] = useState('')
  const [today] = useState(() => new Date())
  const [notifications, setNotifications] = useState<ApiNotification[]>([])
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>(defaultNotificationPreferences)
  const [notificationPanelOpen, setNotificationPanelOpen] = useState(false)
  const [savingNotificationPreferences, setSavingNotificationPreferences] = useState(false)
  const [notificationSettingsMessage, setNotificationSettingsMessage] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileSettingsMessage, setProfileSettingsMessage] = useState('')
  const [profileSettingsError, setProfileSettingsError] = useState('')

  async function loadWorkspace(user: UserProfile) {
    setProfile(user)
    setWorkspaceError('')
    try {
      const projectsResponse = await getProjects()
      const projectData = await Promise.all(projectsResponse.map(async (project) => {
        const [projectTasks, members] = await Promise.all([
          getProjectTasks(project.project_id),
          getProjectMembers(project.project_id),
        ])
        return { project, tasks: projectTasks, members }
      }))
      const memberIndex = new Map<number, { initials: string; color: string }>()
      projectData.forEach(({ members }) => members.forEach((member, index) => {
        memberIndex.set(member.user_id, {
          initials: member.username.slice(0, 2).toUpperCase(),
          color: ['coral', 'blue', 'green', 'purple'][index % 4],
        })
      }))
      setTasks(projectData.flatMap(({ project, tasks: projectTasks }) =>
        projectTasks.map((task) => {
          const assignee = task.task_executor === null ? undefined : memberIndex.get(task.task_executor)
          return mapApiTask(task, project, assignee?.initials ?? '—', assignee?.color ?? 'purple')
        }),
      ))
      setProjectList(projectData.map(({ project, tasks: projectTasks, members }) => {
        const summary = mapProject(project, projectsResponse.findIndex((item) => item.project_id === project.project_id))
        return {
          ...summary,
          taskCount: projectTasks.length,
          memberCount: members.length,
          progress: projectTasks.length
            ? Math.round(projectTasks.filter((task) => task.status === 'completed').length / projectTasks.length * 100)
            : 0,
        }
      }))
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to load workspace data.')
    }
  }

  useEffect(() => {
    if (!getAccessToken()) return
    let active = true
    getProfile().then((user) => {
      if (active) return loadWorkspace(user)
    }).catch((error: unknown) => {
      clearSession()
      if (active) {
        setWorkspaceError(error instanceof Error ? error.message : 'Unable to restore your session.')
        setAuthReady(true)
      }
    }).finally(() => {
      if (active) setAuthReady(true)
    })
    return () => { active = false }
  }, [])

  const signedInUserId = profile?.user_id
  useEffect(() => {
    if (signedInUserId === undefined) return
    let active = true
    const refresh = async (includePreferences: boolean) => {
      try {
        const [notificationData, preferenceData] = await Promise.all([
          getNotifications(),
          includePreferences ? getNotificationPreferences() : Promise.resolve(null),
        ])
        if (!active) return
        setNotifications(notificationData)
        if (preferenceData) setNotificationPreferences(preferenceData)
      } catch (error) {
        if (active) setWorkspaceError(error instanceof Error ? error.message : 'Unable to load notifications.')
      }
    }

    void refresh(true)
    const intervalId = window.setInterval(() => { void refresh(false) }, 30000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [signedInUserId])

  const filteredTasks = useMemo(
    () => tasks.filter((task) =>
      task.assigneeId === profile?.user_id &&
      `${task.title} ${task.project} ${task.status}`.toLowerCase().includes(search.toLowerCase()),
    ),
    [profile?.user_id, search, tasks],
  )

  const greeting = activeNav === 'Overview' ? `Good morning, ${profile?.username ?? ''}` : activeNav
  const formatLongDate = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()
  const unreadNotificationCount = notifications.filter((notification) => !notification.is_read).length

  async function changeNotificationPreference(category: NotificationCategory, enabled: boolean) {
    setSavingNotificationPreferences(true)
    setNotificationSettingsMessage('')
    try {
      const saved = await updateNotificationPreferences({ [category]: enabled })
      setNotificationPreferences(saved)
      setNotificationSettingsMessage('Notification preferences saved.')
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to save notification preferences.')
    } finally {
      setSavingNotificationPreferences(false)
    }
  }

  async function saveProfileSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const username = String(formData.get('username') ?? '').trim()
    const email = String(formData.get('email') ?? '').trim()
    const techStack = String(formData.get('tech_stack') ?? '')
      .split(',')
      .map((skill) => skill.trim())
      .filter(Boolean)
    if (!username || !profile) return
    setSavingProfile(true)
    setProfileSettingsError('')
    setProfileSettingsMessage('')
    try {
      await updateUserProfile({
        new_username: username,
        email: email || null,
        tech_stack: techStack,
      })
      setProfile({
        ...profile,
        username,
        email: email || null,
        tech_stack: techStack,
      })
      setProfileSettingsMessage('Profile saved.')
    } catch (error) {
      setProfileSettingsError(error instanceof Error ? error.message : 'Unable to save profile settings.')
    } finally {
      setSavingProfile(false)
    }
  }

  async function openNotification(notification: ApiNotification) {
    if (!notification.is_read) {
      try {
        await markNotificationRead(notification.notification_id)
        setNotifications((current) => current.map((item) => item.notification_id === notification.notification_id
          ? { ...item, is_read: true }
          : item))
      } catch (error) {
        setWorkspaceError(error instanceof Error ? error.message : 'Unable to mark notification as read.')
        return
      }
    }
    if (notification.project_id !== null) {
      const project = projectList.find((item) => item.id === notification.project_id)
      if (project) setActiveNav(project.name)
    }
    setNotificationPanelOpen(false)
  }

  async function markAllNotificationsAsRead() {
    try {
      await markAllNotificationsRead()
      setNotifications((current) => current.map((notification) => ({ ...notification, is_read: true })))
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to mark notifications as read.')
    }
  }

  async function toggleTaskComplete(task: Task) {
    const status = task.status === 'Done' ? 'To do' : 'Done'
    try {
      await updateProjectTask(task.projectId, task.id, { status: apiTaskStatus(status) })
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status } : item))
      const completedCount = tasks.filter((item) => item.projectId === task.projectId && item.status === 'Done').length + (status === 'Done' ? 1 : -1)
      const projectTaskCount = tasks.filter((item) => item.projectId === task.projectId).length
      setProjectList((current) => current.map((project) => project.id === task.projectId
        ? { ...project, progress: projectTaskCount ? Math.round(completedCount / projectTaskCount * 100) : 0 }
        : project))
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to update task status.')
    }
  }

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = taskTitle.trim()
    if (!title || !selectedProjectId) return
    setTaskFormError('')
    try {
      await createProjectTask(Number(selectedProjectId), { name: title })
      if (profile) await loadWorkspace(profile)
    } catch (error) {
      setTaskFormError(error instanceof Error ? error.message : 'Unable to create task.')
      return
    }
    setTaskTitle('')
    setModalOpen(false)
  }

  async function addProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = newProjectName.trim()
    if (!name) return
    if (projectList.some((project) => project.name.toLowerCase() === name.toLowerCase())) {
      setProjectFormError('A project with this name already exists.')
      return
    }

    try {
      await createProjectRequest(name, newProjectDescription.trim())
      const freshProjects = await getProjects()
      const updatedList = await Promise.all(freshProjects.map(async (project, index) => {
        const [projectTasks, members] = await Promise.all([
          getProjectTasks(project.project_id),
          getProjectMembers(project.project_id),
        ])
        const summary = mapProject(project, index)
        return {
          ...summary,
          taskCount: projectTasks.length,
          memberCount: members.length,
          progress: projectTasks.length
            ? Math.round(projectTasks.filter((task) => task.status === 'completed').length / projectTasks.length * 100)
            : 0,
        }
      }))
      setProjectList(updatedList)
      const createdProject = freshProjects.find((project) => project.name === name)
      if (!createdProject) throw new Error('Project was created but could not be loaded.')
      setNewProjectName('')
      setNewProjectDescription('')
      setProjectFormError('')
      setProjectModalOpen(false)
      setActiveNav(name)
    } catch (error) {
      setProjectFormError(error instanceof Error ? error.message : 'Unable to create project.')
    }
  }

  if (!authReady) return <div className="auth-loading">Loading your workspace…</div>
  if (!profile) return <AuthPage onAuthenticated={(user) => { void loadWorkspace(user) }} />

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="nav-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Command size={19} strokeWidth={2.5} /></div>
          <span>tailored</span>
          <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}><X size={18} /></button>
        </div>

        <button className="workspace-switcher">
          <span className="workspace-avatar">S</span>
          <span className="workspace-copy"><strong>Studio North</strong><small>Free workspace</small></span>
          <ChevronDown size={16} className="muted-icon" />
        </button>

        <div className="nav-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {[
            { label: 'Overview', icon: LayoutDashboard },
            { label: 'My tasks', icon: ListTodo, count: String(tasks.filter((task) => task.assigneeId === profile.user_id && task.status !== 'Done').length) },
            { label: 'Projects', icon: FolderKanban },
            { label: 'Calendar', icon: CalendarDays },
          ].map(({ label, icon: Icon, count }) => (
            <button
              key={label}
              className={`nav-link ${activeNav === label ? 'nav-active' : ''}`}
              onClick={() => { setActiveNav(label); setMobileNavOpen(false) }}
            >
              <Icon size={18} />
              <span>{label}</span>
              {count && <span className="nav-count">{count}</span>}
            </button>
          ))}
        </nav>

        <div className="project-nav-heading">
          <span className="nav-label">YOUR PROJECTS</span>
          <button className="icon-button tiny-button" aria-label="Add project" onClick={() => setProjectModalOpen(true)}><Plus size={16} /></button>
        </div>
        <div className="project-nav">
          {projectList.map((project) => (
            <button key={project.name} className="project-nav-link" onClick={() => { setActiveNav(project.name); setMobileNavOpen(false) }}>
              <span className={`project-dot ${project.color}`} />
              <span>{project.name}</span>
              <MoreHorizontal size={16} className="project-more" />
            </button>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon"><Sparkles size={16} /></div>
            <strong>Make room for more</strong>
            <p>You’re using {projectList.length} of 5 projects in your workspace.</p>
            <button>Explore plans <ArrowRight size={14} /></button>
          </div>
          <button className="nav-link settings-link" onClick={() => setActiveNav('Settings')}><Settings2 size={18} /><span>Settings</span></button>
          <button className="profile-link" onClick={() => { clearSession(); setProfile(null); setActiveNav('Overview') }}>
            <span className="avatar avatar-profile">{profile.username.slice(0, 2).toUpperCase()}</span>
            <span className="profile-copy"><strong>{profile.username}</strong><small>{profile.email || 'Signed in'} · Sign out</small></span>
            <MoreHorizontal size={17} className="muted-icon" />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button>
            <span>Studio North</span><span className="crumb-slash">/</span><strong>{activeNav}</strong>
          </div>
          <div className="topbar-actions">
            <label className="search-box">
              <Search size={16} />
              <input aria-label="Search tasks" placeholder="Search anything..." value={search} onChange={(event) => setSearch(event.target.value)} />
              <kbd>⌘ K</kbd>
            </label>
            <div className="notification-menu">
              <button
                className="icon-button notification-button"
                aria-label={unreadNotificationCount ? `Notifications, ${unreadNotificationCount} unread` : 'Notifications'}
                aria-expanded={notificationPanelOpen}
                aria-controls="notification-panel"
                onClick={() => setNotificationPanelOpen((open) => !open)}
              >
                <Bell size={18} />
                {unreadNotificationCount > 0 && <span aria-hidden="true" />}
              </button>
              {notificationPanelOpen && (
                <section className="notification-panel" id="notification-panel" aria-label="Notifications">
                  <div className="notification-panel-heading">
                    <div><h2>Notifications</h2><span>{unreadNotificationCount ? `${unreadNotificationCount} unread` : 'You’re all caught up'}</span></div>
                    {unreadNotificationCount > 0 && <button onClick={() => void markAllNotificationsAsRead()}>Mark all read</button>}
                  </div>
                  <div className="notification-list">
                    {notifications.map((notification) => (
                      <button
                        key={notification.notification_id}
                        className={`notification-item ${notification.is_read ? '' : 'notification-unread'}`}
                        onClick={() => void openNotification(notification)}
                      >
                        <span className={`notification-item-dot ${notification.is_read ? '' : 'notification-item-dot-unread'}`} />
                        <span className="notification-item-content">
                          <strong>{notification.title}</strong>
                          <span>{notification.message}</span>
                          <small>{notificationTime(notification.created_at)}</small>
                        </span>
                      </button>
                    ))}
                    {notifications.length === 0 && <p className="notification-empty">Project updates and upcoming deadlines will appear here.</p>}
                  </div>
                  <button className="notification-settings-link" onClick={() => { setActiveNav('Settings'); setNotificationPanelOpen(false) }}>Notification settings</button>
                </section>
              )}
            </div>
            <button className="help-button"><CircleHelp size={17} /><span>Help</span></button>
          </div>
        </header>

        <div className="page-content">
          <aside className="extension-banner" aria-label="Tailored for VS Code">
            <span className="extension-banner-icon"><Code2 size={18} /></span>
            <div className="extension-banner-copy">
              <strong>Bring your Git context to Tailored</strong>
              <span>Connect your repository from VS Code and keep project details in sync.</span>
            </div>
            <div className="extension-banner-install">
              <button type="button" className="extension-banner-action" disabled title="The VS Code extension is not available for download yet.">
                Download for VS Code <span>Coming soon</span>
              </button>
              <div className="extension-banner-instructions">
                <strong>Try the development version</strong>
                <ol>
                  <li>In the source checkout, open <code>vscode-extension</code> in VS Code.</li>
                  <li>Press <kbd>F5</kbd> to launch the Extension Development Host.</li>
                  <li>Use the Tailored Welcome page to sign in and link a Git repository.</li>
                </ol>
              </div>
            </div>
          </aside>
          {workspaceError && <div className="workspace-error" role="alert">{workspaceError}</div>}
          {activeNav === 'Projects' ? (
            <ProjectsPage
              projects={projectList}
              onCreateProject={() => setProjectModalOpen(true)}
              onOpenWorkflow={setActiveNav}
            />
          ) : activeNav === 'My tasks' ? (
            <MyTasksPage
              tasks={filteredTasks}
              onToggle={(taskId) => {
                const task = tasks.find((item) => item.id === taskId)
                if (task) void toggleTaskComplete(task)
              }}
            />
          ) : activeNav === 'Calendar' ? (
            <section className="calendar-placeholder">
              <div className="eyebrow"><span className="eyebrow-dot" /> TASK DEADLINES</div>
              <h1>Calendar</h1>
              <p>Deadline scheduling and calendar integrations aren’t available yet. Tasks with deadlines are listed in your workspace overview.</p>
            </section>
          ) : activeNav === 'Settings' ? (
            <section className="settings-page">
              <header className="settings-page-heading">
                <div className="eyebrow"><span className="eyebrow-dot" /> ACCOUNT</div>
                <h1>Settings</h1>
                <p>Signed in as {profile.email || profile.username}.</p>
              </header>
              <article className="panel profile-settings-panel">
                <div className="notification-settings-heading">
                  <span className="section-icon section-icon-purple"><Users size={16} /></span>
                  <div><h2>Profile</h2><p>Update your account details and team technology skills.</p></div>
                </div>
                <form className="profile-settings-form" key={profile.user_id} onSubmit={(event) => void saveProfileSettings(event)}>
                  <label>Username
                    <input name="username" defaultValue={profile.username} autoComplete="username" required />
                  </label>
                  <label>Email
                    <input name="email" type="email" defaultValue={profile.email ?? ''} autoComplete="email" />
                  </label>
                  <label>Technology stack <small>Comma separated</small>
                    <input name="tech_stack" defaultValue={profile.tech_stack.join(', ')} placeholder="React, Python, Figma" />
                  </label>
                  {profileSettingsError && <p className="profile-settings-error" role="alert">{profileSettingsError}</p>}
                  {profileSettingsMessage && <p className="notification-settings-saved" role="status">{profileSettingsMessage}</p>}
                  <button className="primary-button profile-settings-save" type="submit" disabled={savingProfile}>
                    {savingProfile ? 'Saving…' : 'Save profile'}
                  </button>
                </form>
              </article>
              <article className="panel notification-settings-panel">
                <div className="notification-settings-heading">
                  <span className="section-icon section-icon-blue"><Bell size={16} /></span>
                  <div><h2>Notifications</h2><p>Choose which project updates should appear in your notification inbox.</p></div>
                </div>
                <div className="notification-settings-list">
                  {notificationPreferenceOptions.map((option) => (
                    <label className="notification-setting-row" key={option.id}>
                      <span><strong>{option.title}</strong><small>{option.description}</small></span>
                      <input
                        type="checkbox"
                        checked={notificationPreferences[option.id]}
                        disabled={savingNotificationPreferences}
                        onChange={(event) => void changeNotificationPreference(option.id, event.target.checked)}
                      />
                    </label>
                  ))}
                </div>
                {notificationSettingsMessage && <p className="notification-settings-saved" role="status">{notificationSettingsMessage}</p>}
              </article>
            </section>
          ) : projectList.some((project) => project.name === activeNav) ? (
            <ProjectWorkspace
              key={activeNav}
              projectId={projectList.find((project) => project.name === activeNav)?.id ?? 0}
              projectName={activeNav}
              userId={profile.user_id}
              project={projectList.find((project) => project.name === activeNav)!}
              onWorkspaceChanged={() => { void loadWorkspace(profile) }}
              onProjectUpdated={(updatedProject) => {
                setProjectList((current) => current.map((project) => project.id === updatedProject.id ? updatedProject : project))
                setActiveNav(updatedProject.name)
              }}
              onBack={() => setActiveNav('Overview')}
            />
          ) : (
          <>
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> {formatLongDate(today)}</div>
              <h1>{greeting}<span className="wave">✦</span></h1>
              <p className="welcome-subtitle">Here’s what’s happening across your workspace today.</p>
            </div>
            <button className="primary-button" onClick={() => { setSelectedProjectId(projectList[0] ? String(projectList[0].id) : ''); setTaskFormError(''); setModalOpen(true) }} disabled={projectList.length === 0}><Plus size={17} /> New task</button>
          </section>

          <section className="stats-grid" aria-label="Workspace summary">
            <article className="stat-card">
              <div className="stat-top"><span>Tasks completed</span><span className="stat-icon mint"><CheckCheck size={17} /></span></div>
              <div className="stat-value">{tasks.filter((task) => task.status === 'Done').length} <span className="stat-change positive">completed</span></div>
              <div className="stat-foot"><span>Across your projects</span><div className="mini-bars bars-mint"><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>In progress</span><span className="stat-icon lilac"><Clock3 size={17} /></span></div>
              <div className="stat-value">{tasks.filter((task) => task.status === 'In progress').length} <span className="stat-change neutral">in progress</span></div>
              <div className="stat-foot"><span>{projectList.length} projects</span><div className="mini-bars bars-lilac"><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Profile skills</span><span className="stat-icon peach"><Users size={17} /></span></div>
              <div className="stat-value">{profile.tech_stack.length} <span className="stat-change neutral">skills listed</span></div>
              <div className="stat-foot"><span>In your profile</span><div className="avatar-stack"><span className="stack-one">{profile.username.slice(0, 2).toUpperCase()}</span></div></div>
            </article>
          </section>

          <section className="content-grid">
            <div className="primary-column">
              <article className="panel tasks-panel">
                <div className="panel-heading">
                  <div>
                    <div className="heading-with-icon"><span className="section-icon"><ListTodo size={17} /></span><h2>My tasks</h2><span className="task-total">{filteredTasks.length}</span></div>
                    <p className="panel-subtitle">Stay on top of what needs your attention.</p>
                  </div>
                  <button className="text-button" onClick={() => setActiveNav('My tasks')}>View all <ArrowRight size={15} /></button>
                </div>
                <div className="task-tabs">
                  <button className={activeTab === 'Overview' ? 'tab-active' : ''} onClick={() => setActiveTab('Overview')}>List view</button>
                  <button className={activeTab === 'Board' ? 'tab-active' : ''} onClick={() => setActiveTab('Board')}>Board</button>
                  <button className="filter-button"><ArrowDown size={14} /> Filter</button>
                </div>
                {activeTab === 'Overview' ? (
                  <div className="task-list">
                    <div className="task-list-header"><span>TASK</span><span>PROJECT</span><span>STATUS</span><span>DUE DATE</span></div>
                    {filteredTasks.slice(0, 5).map((task) => (
                      <div className="task-row" key={task.id}>
                        <button className={`task-check ${task.status === 'Done' ? 'checked' : ''}`} aria-label={task.status === 'Done' ? 'Completed task' : 'Mark task complete'} onClick={() => void toggleTaskComplete(task)}>{task.status === 'Done' && <Check size={12} />}</button>
                        <span className={`task-title ${task.status === 'Done' ? 'task-complete' : ''}`} title={task.title}>{task.title}</span>
                        <span className="task-project"><span className={`project-dot ${projectList.find((project) => project.name === task.project)?.color ?? 'purple'}`} />{task.project}</span>
                        <span className={`status-pill ${statusClass[task.status]}`}><span />{task.status}</span>
                        <span className={`due-date ${task.due === 'Today' ? 'due-today' : ''}`}>{task.due}</span>
                      </div>
                    ))}
                    {filteredTasks.length === 0 && <div className="empty-state">No tasks match “{search}”. Try a different search.</div>}
                  </div>
                ) : (
                  <div className="board-view">
                    {(['To do', 'In progress', 'In review', 'Done'] as TaskStatus[]).map((status) => (
                      <div className="board-column" key={status}>
                        <div className="board-column-title"><span className={`status-dot ${statusClass[status]}`} />{status}<span>{filteredTasks.filter((task) => task.status === status).length}</span></div>
                        {filteredTasks.filter((task) => task.status === status).map((task) => (
                          <article className="board-task" key={task.id}><strong>{task.title}</strong><small>{task.project}</small><div><span className={`avatar avatar-${task.color}`}>{task.initials}</span><span className={task.due === 'Today' ? 'due-today' : ''}>{task.due}</span></div></article>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </article>

              <article className="panel projects-panel">
                <div className="panel-heading">
                  <div>
                    <div className="heading-with-icon"><span className="section-icon section-icon-purple"><FolderKanban size={17} /></span><h2>Active projects</h2></div>
                    <p className="panel-subtitle">A little progress adds up.</p>
                  </div>
                  <button className="text-button" onClick={() => setActiveNav('Projects')}>All projects <ArrowRight size={15} /></button>
                </div>
                <div className="project-cards">
                  {projectList.map((project) => (
                    <button className="project-card" key={project.name} onClick={() => setActiveNav(project.name)}>
                      <div className="project-card-top"><span className={`project-avatar ${project.color}`}>{project.short}</span><MoreHorizontal size={17} className="muted-icon" /></div>
                      <strong>{project.name}</strong>
                      <span className="project-card-meta">{project.taskCount} {project.taskCount === 1 ? 'task' : 'tasks'} <span>·</span> {project.memberCount} {project.memberCount === 1 ? 'member' : 'members'}</span>
                      <div className="progress-label"><span>Progress</span><strong>{project.progress}%</strong></div>
                      <div className="progress-track"><span className={project.color} style={{ width: `${project.progress}%` }} /></div>
                    </button>
                  ))}
                </div>
              </article>
            </div>

            <aside className="secondary-column">
              <article className="panel deadlines-panel">
                <div className="panel-heading compact-heading">
                  <div><div className="heading-with-icon"><span className="section-icon section-icon-orange"><CalendarDays size={17} /></span><h2>Upcoming</h2></div><p className="panel-subtitle">Your next deadlines.</p></div>
                  <button className="icon-button tiny-button" aria-label="More upcoming tasks"><MoreHorizontal size={18} /></button>
                </div>
                <div className="deadline-list">
                  {tasks.filter((task) => task.deadline).sort((left, right) => (left.deadline ?? '').localeCompare(right.deadline ?? '')).slice(0, 4).map((task) => (
                    <div className="deadline-item" key={task.id}>
                      <span className="deadline-marker marker-purple" />
                      <div><strong>{task.title}</strong><small>{task.project}</small></div>
                      <span className="deadline-time">{task.due}</span>
                    </div>
                  ))}
                  {!tasks.some((task) => task.deadline) && <div className="upcoming-empty">Tasks with deadlines will appear here.</div>}
                </div>
                <button className="calendar-link" onClick={() => setActiveNav('My tasks')}>View tasks <ArrowRight size={15} /></button>
              </article>

              <article className="panel activity-panel">
                <div className="panel-heading compact-heading">
                  <div><div className="heading-with-icon"><span className="section-icon section-icon-blue"><Sparkles size={16} /></span><h2>Recent activity</h2></div><p className="panel-subtitle">The latest from your team.</p></div>
                  <button className="icon-button tiny-button" aria-label="More activity"><MoreHorizontal size={18} /></button>
                </div>
                <div className="activity-empty">Activity history isn’t available from the backend yet.</div>
              </article>

              <div className="tip-card"><div className="tip-spark"><Sparkles size={16} /></div><div><strong>A little help from AI?</strong><p>Turn a big idea into bite-sized tasks in seconds.</p><button onClick={() => setActiveNav(projectList[0]?.name ?? 'Projects')}>Open project tools <ArrowRight size={14} /></button></div></div>
            </aside>
          </section>
          </>
          )}
          <footer className="page-footer"><span>Made for teams that make things.</span><span>All changes saved <span className="saved-dot" /></span></footer>
        </div>
      </main>

      {modalOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false) }}>
          <form className="task-modal" onSubmit={addTask}>
            <div className="modal-heading"><div><span className="section-icon"><Plus size={17} /></span><h2>Create a task</h2></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModalOpen(false)}><X size={19} /></button></div>
            <p>Add a task to one of your projects.</p>
            <label htmlFor="task-project">Project</label>
            <select id="task-project" value={selectedProjectId} onChange={(event) => setSelectedProjectId(event.target.value)} required>
              {projectList.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
            <label htmlFor="task-title">Task name</label>
            <input id="task-title" autoFocus placeholder="What needs to get done?" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} />
            {taskFormError && <p className="project-create-error" role="alert">{taskFormError}</p>}
            <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="primary-button"><Plus size={16} /> Create task</button></div>
          </form>
        </div>
      )}
      {projectModalOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setProjectModalOpen(false) }}>
          <form className="task-modal" onSubmit={addProject}>
            <div className="modal-heading"><div><span className="section-icon"><FolderKanban size={17} /></span><h2>Create a project</h2></div><button type="button" className="icon-button" aria-label="Close project form" onClick={() => setProjectModalOpen(false)}><X size={19} /></button></div>
            <p>Start a project and open its team workflow board.</p>
            <label htmlFor="project-name">Project name</label>
            <input id="project-name" autoFocus value={newProjectName} onChange={(event) => { setNewProjectName(event.target.value); setProjectFormError('') }} placeholder="e.g. Website redesign" required />
            <label htmlFor="project-description">Description <span className="optional-label">Optional</span></label>
            <textarea id="project-description" className="project-description-input" value={newProjectDescription} onChange={(event) => setNewProjectDescription(event.target.value)} placeholder="What are you building together?" rows={3} />
            {projectFormError && <p className="project-create-error" role="alert">{projectFormError}</p>}
            <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setProjectModalOpen(false)}>Cancel</button><button type="submit" className="primary-button"><Plus size={16} /> Create project</button></div>
          </form>
        </div>
      )}
    </div>
  )
}

export default App
