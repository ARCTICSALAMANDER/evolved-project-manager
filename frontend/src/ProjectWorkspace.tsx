import { useMemo, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  Bot,
  Check,
  ChevronRight,
  CircleHelp,
  Code2,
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

type Status = 'not_started' | 'in_progress' | 'review' | 'completed'
type Member = {
  id: number
  name: string
  role: string
  initials: string
  color: string
  active: boolean
  stack: string[]
}
type BoardTask = {
  id: number
  title: string
  description: string
  status: Status
  assigneeId: number | null
  source: 'team' | 'assistant'
}
type PreviewTask = { id: number; title: string; description: string }
type ShortcutId = 'assistant' | 'add-member' | 'manage-team' | 'settings'

const statusInfo: { id: Status; label: string; color: string }[] = [
  { id: 'not_started', label: 'Not started', color: 'todo' },
  { id: 'in_progress', label: 'In progress', color: 'doing' },
  { id: 'review', label: 'Waiting for review', color: 'review' },
  { id: 'completed', label: 'Completed', color: 'complete' },
]

const initialMembers: Member[] = [
  { id: 1, name: 'Alex Morgan', role: 'Project lead', initials: 'AM', color: 'lilac', active: true, stack: ['React', 'TypeScript', 'Figma'] },
  { id: 2, name: 'Jamie Lee', role: 'Frontend developer', initials: 'JL', color: 'blue', active: true, stack: ['React', 'CSS', 'Accessibility'] },
  { id: 3, name: 'Sam Kim', role: 'Product designer', initials: 'SK', color: 'mint', active: true, stack: ['Figma', 'Research', 'Prototyping'] },
  { id: 4, name: 'Riley Davis', role: 'Backend developer', initials: 'RD', color: 'peach', active: true, stack: ['Python', 'FastAPI', 'PostgreSQL'] },
]

const initialTasks: BoardTask[] = [
  { id: 11, title: 'Create responsive navigation', description: 'Build and validate the primary navigation across desktop and mobile breakpoints.', status: 'in_progress', assigneeId: 2, source: 'team' },
  { id: 12, title: 'Audit current page hierarchy', description: 'Review the existing information architecture and identify content gaps.', status: 'not_started', assigneeId: 1, source: 'team' },
  { id: 13, title: 'Explore visual direction', description: 'Prepare two visual directions for the redesigned landing page.', status: 'review', assigneeId: 3, source: 'team' },
  { id: 14, title: 'Document API requirements', description: 'Agree on the data required by the new project workspace.', status: 'completed', assigneeId: 4, source: 'team' },
  { id: 15, title: 'Map key user journeys', description: 'Map the core paths through the current website.', status: 'completed', assigneeId: 3, source: 'team' },
  { id: 16, title: 'Set up the design tokens', description: 'Create a shared color, type, and spacing foundation.', status: 'not_started', assigneeId: null, source: 'team' },
  { id: 17, title: 'Plan mobile navigation states', description: 'Define the menu states and interactions for small screens.', status: 'not_started', assigneeId: null, source: 'team' },
]

const shortcutLabels: Record<ShortcutId, string> = {
  assistant: 'AI task assistant',
  'add-member': 'Add a teammate',
  'manage-team': 'Manage team',
  settings: 'Project settings',
}

function initialsFor(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
}

function ProjectWorkspace({ projectName, showSampleData, onBack }: { projectName: string; showSampleData: boolean; onBack: () => void }) {
  const [members, setMembers] = useState(showSampleData ? initialMembers : [])
  const [tasks, setTasks] = useState(showSampleData ? initialTasks : [])
  const [expandedCell, setExpandedCell] = useState<string | null>(null)
  const [enabledShortcuts, setEnabledShortcuts] = useState<ShortcutId[]>(['assistant', 'add-member', 'manage-team'])
  const [activeModal, setActiveModal] = useState<'assistant' | 'add-member' | 'manage-team' | 'settings' | 'shortcuts' | null>(null)
  const [idea, setIdea] = useState('')
  const [preview, setPreview] = useState<PreviewTask[]>([])
  const [assistantError, setAssistantError] = useState('')
  const [generating, setGenerating] = useState(false)
  const [memberName, setMemberName] = useState('')
  const [memberEmail, setMemberEmail] = useState('')
  const [memberStack, setMemberStack] = useState('')
  const [search, setSearch] = useState('')
  const [settingsNotice, setSettingsNotice] = useState('')

  const activeMembers = useMemo(() => members.filter((member) => member.active), [members])
  const inactiveMembers = useMemo(() => members.filter((member) => !member.active), [members])
  const allStack = useMemo(
    () => [...new Set(activeMembers.flatMap((member) => member.stack))],
    [activeMembers],
  )

  const visibleMembers = [...activeMembers, ...inactiveMembers]
  const matchingTasks = tasks.filter((task) =>
    `${task.title} ${task.description}`.toLowerCase().includes(search.toLowerCase()),
  )
  const unassignedTasks = matchingTasks.filter((task) => task.assigneeId === null)

  function updateTaskStatus(taskId: number, status: Status) {
    setTasks((current) => current.map((task) => task.id === taskId ? { ...task, status } : task))
  }

  function assignTask(taskId: number, rawMemberId: string) {
    const assigneeId = rawMemberId ? Number(rawMemberId) : null
    setTasks((current) => current.map((task) => task.id === taskId ? { ...task, assigneeId } : task))
  }

  function toggleMemberActive(memberId: number) {
    setMembers((current) => current.map((member) => member.id === memberId ? { ...member, active: !member.active } : member))
  }

  function removeMember(memberId: number) {
    setMembers((current) => current.filter((member) => member.id !== memberId))
    setTasks((current) => current.map((task) => task.assigneeId === memberId ? { ...task, assigneeId: null } : task))
  }

  function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = memberName.trim()
    if (!name) return
    const stack = memberStack.split(',').map((skill) => skill.trim()).filter(Boolean)
    setMembers((current) => [...current, {
      id: Date.now(),
      name,
      role: memberEmail.trim() || 'Project member',
      initials: initialsFor(name),
      color: ['lilac', 'blue', 'mint', 'peach'][members.length % 4],
      active: true,
      stack,
    }])
    setMemberName('')
    setMemberEmail('')
    setMemberStack('')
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

  function addPreviewToBoard() {
    setTasks((current) => [
      ...preview.map((task) => ({
        ...task,
        status: 'not_started' as const,
        assigneeId: null,
        source: 'assistant' as const,
      })),
      ...current,
    ])
    setPreview([])
    setIdea('')
    setActiveModal(null)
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
            aria-label={`Set status for ${task.title}`}
            value={task.status}
            onChange={(event) => updateTaskStatus(task.id, event.target.value as Status)}
          >
            {statusInfo.map((status) => <option value={status.id} key={status.id}>{status.label}</option>)}
          </select>
        </div>
      </article>
    )
  }

  return (
    <div className="project-workspace">
      <div className="project-page-heading">
        <button className="project-back-link" onClick={onBack}><ArrowLeft size={15} /> Workspace overview</button>
        <div className="project-heading-main">
          <div className="project-heading-copy">
            <div className="project-heading-kicker"><span className="project-title-dot" /> PROJECT WORKSPACE</div>
            <h1>{projectName}</h1>
            <p>Plan together, keep work moving, and make progress visible.</p>
          </div>
          <div className="project-heading-actions">
            <div className="project-member-stack" aria-label={`${activeMembers.length} active team members`}>
              {activeMembers.slice(0, 4).map((member) => <span key={member.id} className={`project-person-avatar person-${member.color}`} title={member.name}>{member.initials}</span>)}
              {activeMembers.length > 4 && <span className="project-avatar-more">+{activeMembers.length - 4}</span>}
            </div>
            <button className="project-outline-button" onClick={() => setActiveModal('add-member')}><UserPlus size={15} /> Invite</button>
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
            {enabledShortcuts.map((id) => {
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
                  <button className="member-row-menu" aria-label={`Manage ${member.name}`} onClick={() => toggleMemberActive(member.id)} title={member.active ? 'Set inactive' : 'Set active'}>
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
                        <button className="empty-cell-add" onClick={() => setActiveModal('assistant')}><Plus size={13} /><span>Add task</span></button>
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
          <button className="project-primary-button" onClick={() => setActiveModal('assistant')}><Sparkles size={15} /> Break down an idea</button>
        </div>
        {unassignedTasks.length ? (
          <div className="unassigned-list">
            {unassignedTasks.map((task) => (
              <article className="unassigned-task" key={task.id}>
                <div className="unassigned-task-top"><span className={`idea-source ${task.source}`}>{task.source === 'assistant' ? <Sparkles size={11} /> : <Grip size={11} />}{task.source === 'assistant' ? 'AI suggestion' : 'Team idea'}</span><button className="icon-button" aria-label={`More options for ${task.title}`}><MoreHorizontal size={16} /></button></div>
                <strong>{task.title}</strong><p>{task.description}</p>
                <div className="unassigned-task-actions">
                  <select aria-label={`Assign ${task.title}`} value="" onChange={(event) => assignTask(task.id, event.target.value)}>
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

          {activeModal === 'add-member' && (
            <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="add-member-title">
              <div className="project-modal-heading"><div className="modal-icon"><UserPlus size={17} /></div><div><h2 id="add-member-title">Add a teammate</h2><p>Invite someone to collaborate in this project.</p></div><button className="icon-button" aria-label="Close" onClick={() => setActiveModal(null)}><X size={18} /></button></div>
              <form className="project-form" onSubmit={addMember}>
                <label htmlFor="member-name">Name</label><input id="member-name" value={memberName} onChange={(event) => setMemberName(event.target.value)} placeholder="e.g. Taylor Chen" required />
                <label htmlFor="member-email">Email or role</label><input id="member-email" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="taylor@company.com" />
                <label htmlFor="member-stack">Skills <span>comma separated</span></label><input id="member-stack" value={memberStack} onChange={(event) => setMemberStack(event.target.value)} placeholder="React, UX research, Python..." />
                <div className="project-modal-actions"><button type="button" className="project-outline-button" onClick={() => setActiveModal(null)}>Cancel</button><button type="submit" className="project-primary-button"><UserPlus size={15} /> Add teammate</button></div>
              </form>
            </section>
          )}

          {activeModal === 'manage-team' && (
            <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="team-title">
              <div className="project-modal-heading"><div className="modal-icon"><Users size={17} /></div><div><h2 id="team-title">Manage project team</h2><p>Set availability or remove someone from this workspace.</p></div><button className="icon-button" aria-label="Close" onClick={() => setActiveModal(null)}><X size={18} /></button></div>
              <div className="team-manage-list">
                {visibleMembers.map((member) => <div className="team-manage-row" key={member.id}><span className={`project-person-avatar person-${member.color}`}>{member.initials}</span><div><strong>{member.name}</strong><small>{member.active ? member.role : 'Inactive'}</small></div><button className="availability-toggle" onClick={() => toggleMemberActive(member.id)}>{member.active ? 'Set inactive' : 'Set active'}</button><button className="remove-member-button" aria-label={`Remove ${member.name}`} onClick={() => removeMember(member.id)}><X size={15} /></button></div>)}
                {!members.length && <div className="unassigned-empty">No teammates added yet.</div>}
              </div>
              <button className="project-outline-button add-team-from-modal" onClick={() => setActiveModal('add-member')}><UserPlus size={14} /> Add teammate</button>
            </section>
          )}

          {activeModal === 'shortcuts' && (
            <section className="project-modal shortcuts-modal" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
              <div className="project-modal-heading"><div className="modal-icon"><Settings2 size={17} /></div><div><h2 id="shortcuts-title">Customize quick tools</h2><p>Choose which shortcuts appear in your project panel.</p></div><button className="icon-button" aria-label="Close" onClick={() => setActiveModal(null)}><X size={18} /></button></div>
              <div className="shortcut-options">
                {(Object.keys(shortcutLabels) as ShortcutId[]).map((id) => <label key={id}><span><strong>{shortcutLabels[id]}</strong><small>{id === 'assistant' ? 'Generate and review project tasks' : id === 'add-member' ? 'Invite a teammate and add skills' : id === 'manage-team' ? 'Manage availability and membership' : 'Edit project details'}</small></span><input type="checkbox" checked={enabledShortcuts.includes(id)} onChange={() => toggleShortcut(id)} /></label>)}
              </div>
              <div className="project-modal-actions"><button className="project-primary-button" onClick={() => setActiveModal(null)}>Done</button></div>
            </section>
          )}

          {activeModal === 'settings' && (
            <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
              <div className="project-modal-heading"><div className="modal-icon"><Settings2 size={17} /></div><div><h2 id="settings-title">Project settings</h2><p>Project details and visibility.</p></div><button className="icon-button" aria-label="Close" onClick={() => setActiveModal(null)}><X size={18} /></button></div>
              <div className="project-settings-fields"><label>Project name<input value={projectName} readOnly /></label><label>Workspace visibility<select defaultValue="team"><option value="team">Project team</option><option value="private">Private</option></select></label></div>
              {settingsNotice && <p className="settings-notice">{settingsNotice}</p>}
              <div className="project-modal-actions"><button className="project-primary-button" onClick={() => setSettingsNotice('Settings saved for this preview.')}>Save changes</button></div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export default ProjectWorkspace
