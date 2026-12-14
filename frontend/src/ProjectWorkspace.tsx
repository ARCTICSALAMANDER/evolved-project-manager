import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  Bot,
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  Code2,
  ExternalLink,
  Grip,
  Layers3,
  Minus,
  MoreHorizontal,
  Plus,
  Settings2,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import './ProjectWorkspace.css'
import type { ProjectSummary } from './ProjectsPage'
import {
  addProjectMember,
  createProjectTask,
  getProjectMembers,
  getProjectTasks,
  removeProjectMember,
  updateProject,
  updateProjectMember,
  updateProjectTask,
  type ApiProjectMember,
  type ApiTask,
} from './api'

type Status = 'not_started' | 'in_progress' | 'review' | 'completed'
type Member = {
  id: number
  name: string
  role: string
  initials: string
  color: string
  active: boolean
  stack: string[]
  isOwner: boolean
}
type BoardTask = {
  id: number
  title: string
  description: string
  status: Status
  assigneeId: number | null
  source: 'team' | 'assistant'
  deadline: string | null
}
type PreviewTask = { id: number; title: string; description: string }
type ShortcutId = 'assistant' | 'add-member' | 'manage-team' | 'settings'
type WorkspaceModal = 'assistant' | 'add-member' | 'manage-team' | 'settings' | 'shortcuts' | 'add-idea'

const statusInfo: { id: Status; label: string; color: string }[] = [
  { id: 'not_started', label: 'Not started', color: 'todo' },
  { id: 'in_progress', label: 'In progress', color: 'doing' },
  { id: 'review', label: 'Waiting for review', color: 'review' },
  { id: 'completed', label: 'Completed', color: 'complete' },
]

const shortcutLabels: Record<ShortcutId, string> = {
  assistant: 'AI task assistant',
  'add-member': 'Add a teammate',
  'manage-team': 'Manage team',
  settings: 'Project settings',
}

function mapMember(member: ApiProjectMember, index: number): Member {
  return {
    id: member.user_id,
    name: member.username,
    role: member.is_owner ? 'Project owner' : 'Project member',
    initials: initialsFor(member.username),
    color: ['lilac', 'blue', 'mint', 'peach'][index % 4],
    active: member.is_active,
    stack: member.tech_stack,
    isOwner: member.is_owner,
  }
}

function mapTask(task: ApiTask): BoardTask {
  return {
    id: task.task_id,
    title: task.name,
    description: task.description ?? '',
    status: task.status,
    assigneeId: task.task_executor,
    source: task.source,
    deadline: task.deadline,
  }
}

function initialsFor(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
}

function ProjectWorkspace({
  projectId,
  projectName,
  userId,
  project,
  onProjectUpdated,
  onWorkspaceChanged,
  onBack,
}: {
  projectId: number
  projectName: string
  userId: number
  project: ProjectSummary
  onProjectUpdated: (project: ProjectSummary) => void
  onWorkspaceChanged: () => void
  onBack: () => void
}) {
  const [members, setMembers] = useState<Member[]>([])
  const [tasks, setTasks] = useState<BoardTask[]>([])
  const [loading, setLoading] = useState(true)
  const [workspaceError, setWorkspaceError] = useState('')
  const [expandedCell, setExpandedCell] = useState<string | null>(null)
  const [enabledShortcuts, setEnabledShortcuts] = useState<ShortcutId[]>(() => {
    const saved = localStorage.getItem(`tailored.shortcuts.${projectId}`)
    if (!saved) return ['assistant', 'add-member', 'manage-team']
    try {
      const parsed: unknown = JSON.parse(saved)
      if (Array.isArray(parsed) && parsed.every((value) => value in shortcutLabels)) return parsed as ShortcutId[]
    } catch {
      localStorage.removeItem(`tailored.shortcuts.${projectId}`)
    }
    return ['assistant', 'add-member', 'manage-team']
  })
  const [activeModal, setActiveModal] = useState<WorkspaceModal | null>(null)
  const [idea, setIdea] = useState('')
  const [preview, setPreview] = useState<PreviewTask[]>([])
  const [assistantError, setAssistantError] = useState('')
  const [generating, setGenerating] = useState(false)
  const [memberEmail, setMemberEmail] = useState('')
  const [ideaTitle, setIdeaTitle] = useState('')
  const [ideaDescription, setIdeaDescription] = useState('')
  const [search, setSearch] = useState('')
  const [settingsNotice, setSettingsNotice] = useState('')
  const [projectNameDraft, setProjectNameDraft] = useState(project.name)
  const [projectDescriptionDraft, setProjectDescriptionDraft] = useState(project.description ?? '')
  const [projectRepositoryDraft, setProjectRepositoryDraft] = useState(project.repositoryUrl ?? '')
  const [projectPublicDraft, setProjectPublicDraft] = useState(project.isPublic)

  useEffect(() => {
    localStorage.setItem(`tailored.shortcuts.${projectId}`, JSON.stringify(enabledShortcuts))
  }, [enabledShortcuts, projectId])

  useEffect(() => {
    let active = true
    Promise.all([getProjectMembers(projectId), getProjectTasks(projectId)]).then(([memberData, taskData]) => {
      if (!active) return
      setMembers(memberData.map(mapMember))
      setTasks(taskData.map(mapTask))
    }).catch((error: unknown) => {
      if (active) setWorkspaceError(error instanceof Error ? error.message : 'Unable to load project workflow.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [projectId])

  const activeMembers = useMemo(() => members.filter((member) => member.active), [members])
  const inactiveMembers = useMemo(() => members.filter((member) => !member.active), [members])
  const canManageMembers = members.some((member) => member.id === userId && member.isOwner)
  const allStack = useMemo(
    () => [...new Set(activeMembers.flatMap((member) => member.stack))],
    [activeMembers],
  )

  const visibleMembers = [...activeMembers, ...inactiveMembers]
  const repositoryHref = project.repositoryUrl && /^https?:\/\//i.test(project.repositoryUrl)
    ? project.repositoryUrl
    : null
  const matchingTasks = tasks.filter((task) =>
    `${task.title} ${task.description}`.toLowerCase().includes(search.toLowerCase()),
  )
  const unassignedTasks = matchingTasks.filter((task) => task.assigneeId === null)

  async function saveProjectSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = projectNameDraft.trim()
    if (!name) return
    try {
      await updateProject(projectId, {
        name,
        description: projectDescriptionDraft.trim() || null,
        repository_url: projectRepositoryDraft.trim() || null,
        is_public: projectPublicDraft,
      })
      onProjectUpdated({
        ...project,
        name,
        description: projectDescriptionDraft.trim(),
        repositoryUrl: projectRepositoryDraft.trim() || null,
        isPublic: projectPublicDraft,
      })
      setProjectNameDraft(name)
      setProjectDescriptionDraft(projectDescriptionDraft.trim())
      setProjectRepositoryDraft(projectRepositoryDraft.trim())
      setSettingsNotice('Project settings saved.')
      setWorkspaceError('')
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to save project settings.')
    }
  }

  async function updateTaskStatus(taskId: number, status: Status) {
    try {
      await updateProjectTask(projectId, taskId, { status })
      setTasks((current) => current.map((task) => task.id === taskId ? { ...task, status } : task))
      onWorkspaceChanged()
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to update task status.')
    }
  }

  async function assignTask(taskId: number, rawMemberId: string) {
    const assigneeId = rawMemberId ? Number(rawMemberId) : null
    try {
      await updateProjectTask(projectId, taskId, { task_executor: assigneeId })
      setTasks((current) => current.map((task) => task.id === taskId ? { ...task, assigneeId } : task))
      onWorkspaceChanged()
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to assign task.')
    }
  }

  async function updateTaskDeadline(taskId: number, date: string) {
    const deadline = date ? `${date}T23:59:00` : null
    try {
      await updateProjectTask(projectId, taskId, { deadline })
      setTasks((current) => current.map((task) => task.id === taskId ? { ...task, deadline } : task))
      onWorkspaceChanged()
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to update task deadline.')
    }
  }

  async function toggleMemberActive(member: Member) {
    if (member.isOwner) return
    try {
      await updateProjectMember(projectId, member.id, !member.active)
      setMembers((current) => current.map((item) => item.id === member.id ? { ...item, active: !item.active } : item))
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to update member availability.')
    }
  }

  async function removeMember(member: Member) {
    if (member.isOwner) return
    try {
      await removeProjectMember(projectId, member.id)
      setMembers((current) => current.filter((item) => item.id !== member.id))
      setTasks((current) => current.map((task) => task.assigneeId === member.id ? { ...task, assigneeId: null } : task))
      onWorkspaceChanged()
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to remove project member.')
    }
  }

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = memberEmail.trim()
    if (!email) return
    setWorkspaceError('')
    try {
      await addProjectMember(projectId, email)
      const currentMembers = await getProjectMembers(projectId)
      setMembers(currentMembers.map(mapMember))
      onWorkspaceChanged()
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to add project member.')
      return
    }
    setMemberEmail('')
    setActiveModal(null)
  }

  async function generateTasks(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!idea.trim()) return
    setGenerating(true)
    setAssistantError('')
    setPreview([])
    const context = `Project: ${projectName}\nTeam technology stack: ${allStack.join(', ') || 'not specified'}\nProject idea: ${idea.trim()}`
    try {
      const response = await fetch(`/api/ai/create?context=${encodeURIComponent(context)}`, { method: 'POST' })
      if (!response.ok) {
        const errorBody: unknown = await response.json().catch(() => null)
        const detail = typeof errorBody === 'object' && errorBody !== null && 'detail' in errorBody && typeof errorBody.detail === 'string'
          ? errorBody.detail
          : `AI service request failed (${response.status}).`
        throw new Error(detail)
      }

      const result: unknown = await response.json()
      if (!Array.isArray(result)) throw new Error('The AI service returned an unexpected task list.')
      const generated = result.map((item, index) => {
        if (typeof item !== 'object' || item === null || !('name' in item) || typeof item.name !== 'string') {
          throw new Error('The AI service returned a task without a title.')
        }
        return {
          id: Date.now() + index,
          title: item.name,
          description: 'description' in item && typeof item.description === 'string' ? item.description : '',
        }
      })
      if (generated.length === 0) throw new Error('The AI service did not generate any tasks.')
      setPreview(generated)
    } catch (error) {
      setAssistantError(error instanceof Error ? error.message : 'Unable to reach the AI service.')
    } finally {
      setGenerating(false)
    }
  }

  async function addPreviewToBoard() {
    setWorkspaceError('')
    for (const task of preview) {
      if (!task.title.trim()) continue
      try {
        await createProjectTask(projectId, {
          name: task.title.trim(),
          description: task.description,
          status: 'not_started',
          source: 'assistant',
        })
        setPreview((current) => current.filter((item) => item.id !== task.id))
      } catch (error) {
        setWorkspaceError(error instanceof Error ? error.message : 'Unable to save approved tasks.')
        return
      }
    }
    try {
      const savedTasks = await getProjectTasks(projectId)
      setTasks(savedTasks.map(mapTask))
      setIdea('')
      setActiveModal(null)
      onWorkspaceChanged()
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Tasks were saved, but the board could not be refreshed.')
    }
  }

  async function addTeamIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = ideaTitle.trim()
    if (!title) return
    try {
      await createProjectTask(projectId, {
        name: title,
        description: ideaDescription.trim(),
        status: 'not_started',
        source: 'team',
      })
      const savedTasks = await getProjectTasks(projectId)
      setTasks(savedTasks.map(mapTask))
      setIdeaTitle('')
      setIdeaDescription('')
      setActiveModal(null)
      setWorkspaceError('')
      onWorkspaceChanged()
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to add idea to this project.')
    }
  }

  function toggleShortcut(id: ShortcutId) {
    setEnabledShortcuts((current) => current.includes(id)
      ? current.filter((shortcut) => shortcut !== id)
      : [...current, id])
  }

  function openShortcut(id: ShortcutId) {
    if (id === 'assistant' || id === 'add-member' || id === 'manage-team') {
      setActiveModal(id)
    } else {
      setActiveModal('settings')
    }
  }

  function updatePreviewTask(taskId: number, field: 'title' | 'description', value: string) {
    setPreview((current) => current.map((task) => task.id === taskId ? { ...task, [field]: value } : task))
  }

  function renderTaskCard(task: BoardTask, compact = false) {
    const member = members.find((item) => item.id === task.assigneeId)
    return (
      <article className={`matrix-task ${compact ? 'matrix-task-compact' : ''}`} key={task.id}>
        <div className="matrix-task-title">
          {task.source === 'assistant' && <Sparkles size={12} />}
          <strong>{task.title}</strong>
        </div>
        {!compact && <p>{task.description}</p>}
        <div className="matrix-task-footer">
          {member
            ? <span className={`project-person-avatar person-${member.color}`}>{member.initials}</span>
            : <span className="unassigned-label"><Users size={11} /> Unassigned</span>}
          <select
            className="matrix-assignee-select"
            aria-label={`Assign ${task.title}`}
            value={task.assigneeId ?? ''}
            onChange={(event) => void assignTask(task.id, event.target.value)}
          >
            <option value="">Unassigned</option>
            {activeMembers.map((activeMember) => <option key={activeMember.id} value={activeMember.id}>{activeMember.name}</option>)}
          </select>
          <select
            className="matrix-status-select"
            aria-label={`Set status for ${task.title}`}
            value={task.status}
            onChange={(event) => void updateTaskStatus(task.id, event.target.value as Status)}
          >
            {statusInfo.map((status) => <option value={status.id} key={status.id}>{status.label}</option>)}
          </select>
        </div>
        {member && (
          <label className="matrix-deadline-button" title={task.deadline ? 'Change task deadline' : 'Set task deadline'}>
            <CalendarDays size={12} />
            <span>{task.deadline
              ? new Date(`${task.deadline.slice(0, 10)}T12:00:00`).toLocaleDateString()
              : 'Set deadline'}</span>
            <input
              type="date"
              aria-label={`Set deadline for ${task.title}`}
              value={task.deadline?.slice(0, 10) ?? ''}
              onChange={(event) => void updateTaskDeadline(task.id, event.target.value)}
            />
          </label>
        )}
      </article>
    )
  }

  return (
    <div className="project-workspace">
      {workspaceError && <div className="workspace-error" role="alert">{workspaceError}</div>}
      {loading && <div className="project-loading">Loading project board…</div>}
      <div className="project-page-heading">
        <button className="project-back-link" onClick={onBack}><ArrowLeft size={15} /> Workspace overview</button>
        <div className="project-heading-main">
          <div className="project-heading-copy">
            <div className="project-heading-kicker"><span className="project-title-dot" /> PROJECT WORKSPACE</div>
            <h1>{projectName}</h1>
            <p>Plan together, keep work moving, and make progress visible.</p>
            {repositoryHref && <a className="project-repository-link" href={repositoryHref} target="_blank" rel="noopener noreferrer"><Code2 size={13} /> Repository <ExternalLink size={11} /></a>}
          </div>
          <div className="project-heading-actions">
            <div className="project-member-stack" aria-label={`${activeMembers.length} active team members`}>
              {activeMembers.slice(0, 4).map((member) => <span key={member.id} className={`project-person-avatar person-${member.color}`} title={member.name}>{member.initials}</span>)}
              {activeMembers.length > 4 && <span className="project-avatar-more">+{activeMembers.length - 4}</span>}
            </div>
            {canManageMembers && <button className="project-outline-button" onClick={() => setActiveModal('add-member')}><UserPlus size={15} /> Invite</button>}
          </div>
        </div>
      </div>

      <div className="project-toolbar">
        <div className="project-toolbar-heading">
          <div className="project-toolbar-title"><Layers3 size={17} /><div><strong>Team board</strong><small>People × development stage</small></div></div>
          <label className="board-search"><Code2 size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a task..." /></label>
        </div>
        <section className="shortcut-panel" aria-label="Project tools">
          <div className="shortcut-panel-title"><span>QUICK TOOLS</span><button aria-label="Customize shortcuts" onClick={() => setActiveModal('shortcuts')}><Settings2 size={14} /><span>Customize</span></button></div>
          <div className="shortcut-list">
            {enabledShortcuts.filter((id) => canManageMembers || id === 'assistant').map((id) => {
              const Icon = id === 'assistant' ? Bot : id === 'add-member' ? UserPlus : id === 'manage-team' ? Users : Settings2
              return <button className={`shortcut-button ${id === 'assistant' ? 'shortcut-ai' : ''}`} key={id} onClick={() => openShortcut(id)}><span className="shortcut-icon"><Icon size={16} /></span><span>{shortcutLabels[id]}</span><ChevronRight size={14} className="shortcut-arrow" /></button>
            })}
            <button className="shortcut-add" onClick={() => setActiveModal('shortcuts')}><Plus size={15} /><span>Add shortcut</span></button>
          </div>
        </section>
      </div>

      <section className="matrix-panel">
        <div className="matrix-heading">
          <div><h2>Development board</h2><p>Move work between stages or expand a cell to focus on one person’s tasks.</p></div>
          <div className="matrix-legend"><span><i className="legend-active" /> Active</span><span><i className="legend-away" /> Inactive</span></div>
        </div>
        <div className="matrix-scroll">
          <div className="matrix-grid">
            <div className="matrix-corner"><Users size={14} /><span>TEAM MEMBER</span></div>
            {statusInfo.map((status) => <div className="matrix-column-heading" key={status.id}><span className={`matrix-status-dot ${status.color}`} />{status.label}<span className="matrix-column-count">{matchingTasks.filter((task) => task.status === status.id && task.assigneeId !== null).length}</span></div>)}
            {visibleMembers.map((member) => (
              <div className={`matrix-member-row ${member.active ? '' : 'member-inactive'}`} key={member.id}>
                <div className="matrix-member">
                  <span className={`project-person-avatar person-${member.color}`}>{member.initials}</span>
                  <div className="matrix-member-copy"><strong>{member.name}</strong><small>{member.active ? member.role : 'Inactive'}</small></div>
                  <button className="member-row-menu" aria-label={`${member.active ? 'Set inactive' : 'Set active'}: ${member.name}`} onClick={() => void toggleMemberActive(member)} title={member.active ? 'Set inactive' : 'Set active'} disabled={!canManageMembers || member.isOwner}>
                    {member.active ? <MoreHorizontal size={16} /> : <Check size={14} />}
                  </button>
                </div>
                {statusInfo.map((status) => {
                  const cellTasks = matchingTasks.filter((task) => task.assigneeId === member.id && task.status === status.id)
                  const cellKey = `${member.id}-${status.id}`
                  const isExpanded = expandedCell === cellKey
                  return (
                    <div className={`matrix-cell ${isExpanded ? 'matrix-cell-expanded' : ''} ${cellTasks.length === 0 ? 'matrix-cell-empty' : ''}`} key={cellKey}>
                      {cellTasks.length ? (
                        <>
                          {cellTasks.slice(0, isExpanded ? undefined : 2).map((task) => renderTaskCard(task, !isExpanded))}
                          {cellTasks.length > 2 && !isExpanded && <span className="cell-more">+{cellTasks.length - 2} more</span>}
                          <button className="expand-cell-button" onClick={() => setExpandedCell(isExpanded ? null : cellKey)}>{isExpanded ? <Minus size={12} /> : <Grip size={12} />}{isExpanded ? 'Collapse' : 'Expand'}</button>
                        </>
                      ) : (
                        <button className="empty-cell-add" onClick={() => setActiveModal('add-idea')}><Plus size={13} /><span>Add task</span></button>
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="unassigned-panel">
        <div className="unassigned-heading">
          <div className="unassigned-heading-left">
            <span className="unassigned-icon"><Sparkles size={17} /></span>
            <div><h2>Unassigned ideas</h2><p>A shared space for AI-generated tasks and work waiting for an owner.</p></div>
            <span className="unassigned-count">{unassignedTasks.length}</span>
          </div>
          <div className="unassigned-actions"><button className="project-outline-button" onClick={() => setActiveModal('add-idea')}><Plus size={14} /> Add idea</button><button className="project-primary-button" onClick={() => setActiveModal('assistant')}><Sparkles size={15} /> Break down an idea</button></div>
        </div>
        {unassignedTasks.length ? (
          <div className="unassigned-list">
            {unassignedTasks.map((task) => (
              <article className="unassigned-task" key={task.id}>
                <div className="unassigned-task-top"><span className={`idea-source ${task.source}`}>{task.source === 'assistant' ? <Sparkles size={11} /> : <Grip size={11} />}{task.source === 'assistant' ? 'AI suggestion' : 'Team idea'}</span></div>
                <strong>{task.title}</strong><p>{task.description}</p>
                <div className="unassigned-task-actions">
                  <select aria-label={`Assign ${task.title}`} value="" onChange={(event) => void assignTask(task.id, event.target.value)}>
                    <option value="">Assign to teammate</option>
                    {activeMembers.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                  </select>
                  <span>Move into a status column after assigning.</span>
                </div>
              </article>
            ))}
          </div>
        ) : <div className="unassigned-empty"><Check size={16} /> Everything has an owner. Add an idea or generate tasks with the assistant.</div>}
      </section>

      <section className="stack-strip">
        <div><span className="stack-strip-icon"><Code2 size={15} /></span><div><strong>Team tech stack</strong><small>AI uses active members’ profile skills to tailor suggestions.</small></div></div>
        <div className="stack-chips">{allStack.map((skill) => <span key={skill}>{skill}</span>)}{allStack.length === 0 && <span className="stack-none">Add profile skills to personalize AI suggestions.</span>}</div>
      </section>

      {activeModal && (
        <div className="project-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setActiveModal(null); setAssistantError('') } }}>
          {activeModal === 'assistant' && (
            <section className="project-modal assistant-modal" role="dialog" aria-modal="true" aria-labelledby="assistant-title">
              <div className="project-modal-heading"><div className="modal-icon ai-icon"><Sparkles size={18} /></div><div><h2 id="assistant-title">AI task assistant</h2><p>Break a project idea into practical tasks for your team.</p></div><button className="icon-button" aria-label="Close assistant" onClick={() => { setActiveModal(null); setAssistantError('') }}><X size={18} /></button></div>
              <div className="assistant-stack"><strong>Using your team’s skills</strong><div>{allStack.map((skill) => <span key={skill}>{skill}</span>)}</div></div>
              <form onSubmit={generateTasks}>
                <label htmlFor="project-idea">What are you planning?</label>
                <textarea id="project-idea" value={idea} onChange={(event) => setIdea(event.target.value)} placeholder="Describe an idea, feature, or outcome you want to achieve..." rows={4} />
                {assistantError && <p className="assistant-error" role="alert">{assistantError}</p>}
                <button className="project-primary-button generate-button" type="submit" disabled={generating || !idea.trim()}>{generating ? <span className="loading-dot" /> : <Sparkles size={15} />}{generating ? 'Generating preview…' : 'Generate task preview'}</button>
              </form>
              {preview.length > 0 && (
                <div className="preview-area">
                  <div className="preview-heading"><div><strong>Review before adding</strong><span>{preview.length} suggested tasks · edit anything before it reaches the board</span></div><button className="text-button" onClick={() => setPreview((current) => [...current, { id: Date.now(), title: '', description: '' }])}><Plus size={14} /> Add row</button></div>
                  <div className="preview-list">
                    {preview.map((task, index) => <div className="preview-task" key={task.id}><span className="preview-index">{String(index + 1).padStart(2, '0')}</span><div><input aria-label={`Task ${index + 1} title`} value={task.title} onChange={(event) => updatePreviewTask(task.id, 'title', event.target.value)} /><textarea aria-label={`Task ${index + 1} description`} value={task.description} onChange={(event) => updatePreviewTask(task.id, 'description', event.target.value)} rows={2} /></div><button className="icon-button" aria-label={`Remove task ${index + 1}`} onClick={() => setPreview((current) => current.filter((item) => item.id !== task.id))}><X size={15} /></button></div>)}
                  </div>
                  <button className="project-primary-button add-preview-button" disabled={preview.length === 0 || preview.some((task) => !task.title.trim())} onClick={addPreviewToBoard}><Plus size={15} /> Add approved tasks to unassigned ideas</button>
                </div>
              )}
              <p className="assistant-footnote"><CircleHelp size={13} /> Generated tasks stay in preview until you approve them.</p>
            </section>
          )}

          {activeModal === 'add-idea' && (
            <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="team-idea-title">
              <div className="project-modal-heading"><div className="modal-icon"><Grip size={17} /></div><div><h2 id="team-idea-title">Add an unassigned idea</h2><p>Capture work for the team to assign and move through the workflow.</p></div><button className="icon-button" aria-label="Close" onClick={() => setActiveModal(null)}><X size={18} /></button></div>
              <form className="project-form" onSubmit={addTeamIdea}>
                <label htmlFor="idea-title">Task title</label><input id="idea-title" value={ideaTitle} onChange={(event) => setIdeaTitle(event.target.value)} placeholder="What needs to be done?" required />
                <label htmlFor="idea-description">Description <span>Optional</span></label><textarea id="idea-description" value={ideaDescription} onChange={(event) => setIdeaDescription(event.target.value)} placeholder="Add helpful context..." rows={3} />
                <div className="project-modal-actions"><button type="button" className="project-outline-button" onClick={() => setActiveModal(null)}>Cancel</button><button type="submit" className="project-primary-button"><Plus size={15} /> Add to unassigned ideas</button></div>
              </form>
            </section>
          )}

          {activeModal === 'add-member' && (
            <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="add-member-title">
              <div className="project-modal-heading"><div className="modal-icon"><UserPlus size={17} /></div><div><h2 id="add-member-title">Add a teammate</h2><p>Invite someone to collaborate in this project.</p></div><button className="icon-button" aria-label="Close" onClick={() => setActiveModal(null)}><X size={18} /></button></div>
              <form className="project-form" onSubmit={addMember}>
                <label htmlFor="member-email">Account email</label><input id="member-email" type="email" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="teammate@company.com" required />
                <p className="member-invite-help">The teammate must have an account. Their profile skills will appear on the board.</p>
                <div className="project-modal-actions"><button type="button" className="project-outline-button" onClick={() => setActiveModal(null)}>Cancel</button><button type="submit" className="project-primary-button"><UserPlus size={15} /> Add teammate</button></div>
              </form>
            </section>
          )}

          {activeModal === 'manage-team' && (
            <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="team-title">
              <div className="project-modal-heading"><div className="modal-icon"><Users size={17} /></div><div><h2 id="team-title">Manage project team</h2><p>Set availability or remove someone from this workspace.</p></div><button className="icon-button" aria-label="Close" onClick={() => setActiveModal(null)}><X size={18} /></button></div>
              <div className="team-manage-list">
                {visibleMembers.map((member) => <div className="team-manage-row" key={member.id}><span className={`project-person-avatar person-${member.color}`}>{member.initials}</span><div><strong>{member.name}</strong><small>{member.isOwner ? 'Project owner' : member.active ? member.role : 'Inactive'}</small></div><button className="availability-toggle" disabled={!canManageMembers || member.isOwner} onClick={() => void toggleMemberActive(member)}>{member.active ? 'Set inactive' : 'Set active'}</button><button className="remove-member-button" aria-label={`Remove ${member.name}`} disabled={!canManageMembers || member.isOwner} onClick={() => void removeMember(member)}><X size={15} /></button></div>)}
                {!members.length && <div className="unassigned-empty">No teammates added yet.</div>}
              </div>
              {canManageMembers && <button className="project-outline-button add-team-from-modal" onClick={() => setActiveModal('add-member')}><UserPlus size={14} /> Add teammate</button>}
            </section>
          )}

          {activeModal === 'shortcuts' && (
            <section className="project-modal shortcuts-modal" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
              <div className="project-modal-heading"><div className="modal-icon"><Settings2 size={17} /></div><div><h2 id="shortcuts-title">Customize quick tools</h2><p>Choose which shortcuts appear in your project panel.</p></div><button className="icon-button" aria-label="Close" onClick={() => setActiveModal(null)}><X size={18} /></button></div>
              <div className="shortcut-options">
                {(Object.keys(shortcutLabels) as ShortcutId[]).filter((id) => canManageMembers || id === 'assistant').map((id) => <label key={id}><span><strong>{shortcutLabels[id]}</strong><small>{id === 'assistant' ? 'Generate and review project tasks' : id === 'add-member' ? 'Invite a teammate and add skills' : id === 'manage-team' ? 'Manage availability and membership' : 'Edit project details'}</small></span><input type="checkbox" checked={enabledShortcuts.includes(id)} onChange={() => toggleShortcut(id)} /></label>)}
              </div>
              <div className="project-modal-actions"><button className="project-primary-button" onClick={() => setActiveModal(null)}>Done</button></div>
            </section>
          )}

          {activeModal === 'settings' && (
            <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
              <div className="project-modal-heading"><div className="modal-icon"><Settings2 size={17} /></div><div><h2 id="settings-title">Project settings</h2><p>Project details and visibility.</p></div><button className="icon-button" aria-label="Close" onClick={() => setActiveModal(null)}><X size={18} /></button></div>
              <form onSubmit={saveProjectSettings}>
                <div className="project-settings-fields">
                  <label>Project name<input value={projectNameDraft} onChange={(event) => setProjectNameDraft(event.target.value)} required /></label>
                  <label>Description<textarea value={projectDescriptionDraft} onChange={(event) => setProjectDescriptionDraft(event.target.value)} rows={3} /></label>
                  <label>Git repository URL<input type="url" value={projectRepositoryDraft} onChange={(event) => setProjectRepositoryDraft(event.target.value)} placeholder="Set by the VS Code extension or paste a repository URL" /></label>
                  <label>Workspace visibility<select value={projectPublicDraft ? 'public' : 'private'} onChange={(event) => setProjectPublicDraft(event.target.value === 'public')}><option value="private">Project team only</option><option value="public">Public project</option></select></label>
                </div>
                {settingsNotice && <p className="settings-notice">{settingsNotice}</p>}
                <div className="project-modal-actions"><button className="project-primary-button" type="submit">Save changes</button></div>
              </form>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export default ProjectWorkspace
