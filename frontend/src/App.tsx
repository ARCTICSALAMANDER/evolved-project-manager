import { useMemo, useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  CircleHelp,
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
}

const initialTasks: Task[] = [
  { id: 1, title: 'Finalize homepage wireframes', project: 'Website redesign', status: 'In progress', due: 'Today', priority: 'High', initials: 'AM', color: 'coral' },
  { id: 2, title: 'Review Q3 campaign brief', project: 'Marketing launch', status: 'In review', due: 'Today', priority: 'Medium', initials: 'JL', color: 'blue' },
  { id: 3, title: 'Set up component library', project: 'Mobile app', status: 'To do', due: 'Tomorrow', priority: 'Medium', initials: 'SK', color: 'green' },
  { id: 4, title: 'Share research findings', project: 'Website redesign', status: 'Done', due: 'Yesterday', priority: 'Low', initials: 'AM', color: 'coral' },
  { id: 5, title: 'Prepare launch checklist', project: 'Marketing launch', status: 'In progress', due: 'Nov 28', priority: 'High', initials: 'JL', color: 'blue' },
]

const initialProjects: ProjectSummary[] = [
  { name: 'Website redesign', short: 'WR', color: 'purple', progress: 72, isSample: true },
  { name: 'Marketing launch', short: 'ML', color: 'orange', progress: 48, isSample: true },
  { name: 'Mobile app', short: 'MA', color: 'teal', progress: 31, isSample: true },
]

const statusClass: Record<TaskStatus, string> = {
  'In progress': 'progress',
  'In review': 'review',
  'To do': 'todo',
  Done: 'done',
}

function App() {
  const [tasks, setTasks] = useState(initialTasks)
  const [projectList, setProjectList] = useState(initialProjects)
  const [activeNav, setActiveNav] = useState('Overview')
  const [activeTab, setActiveTab] = useState<'Overview' | 'Board'>('Overview')
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [projectModalOpen, setProjectModalOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectDescription, setNewProjectDescription] = useState('')
  const [projectFormError, setProjectFormError] = useState('')
  const [today] = useState(() => new Date())

  const filteredTasks = useMemo(
    () => tasks.filter((task) =>
      `${task.title} ${task.project} ${task.status}`.toLowerCase().includes(search.toLowerCase()),
    ),
    [search, tasks],
  )

  const greeting = activeNav === 'Overview' ? 'Good morning, Alex' : activeNav
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  const formatShortDate = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()
  const formatLongDate = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = taskTitle.trim()
    if (!title) return
    setTasks((current) => [
      {
        id: Date.now(),
        title,
        project: 'Website redesign',
        status: 'To do',
        due: 'No date',
        priority: 'Medium',
        initials: 'AM',
        color: 'coral',
      },
      ...current,
    ])
    setTaskTitle('')
    setModalOpen(false)
  }

  function addProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = newProjectName.trim()
    if (!name) return
    if (projectList.some((project) => project.name.toLowerCase() === name.toLowerCase())) {
      setProjectFormError('A project with this name already exists.')
      return
    }

    const project: ProjectSummary = {
      name,
      short: name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join(''),
      color: ['purple', 'orange', 'teal'][projectList.length % 3],
      progress: 0,
      description: newProjectDescription.trim(),
      isSample: false,
    }
    setProjectList((current) => [...current, project])
    setNewProjectName('')
    setNewProjectDescription('')
    setProjectFormError('')
    setProjectModalOpen(false)
    setActiveNav(name)
  }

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
            { label: 'My tasks', icon: ListTodo, count: '8' },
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
          <button className="profile-link">
            <span className="avatar avatar-profile">AM</span>
            <span className="profile-copy"><strong>Alex Morgan</strong><small>alex@studionorth.co</small></span>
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
            <button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><span /></button>
            <button className="help-button"><CircleHelp size={17} /><span>Help</span></button>
          </div>
        </header>

        <div className="page-content">
          {activeNav === 'Projects' ? (
            <ProjectsPage
              projects={projectList}
              onCreateProject={() => setProjectModalOpen(true)}
              onOpenWorkflow={setActiveNav}
            />
          ) : projectList.some((project) => project.name === activeNav) ? (
            <ProjectWorkspace
              key={activeNav}
              projectName={activeNav}
              showSampleData={projectList.find((project) => project.name === activeNav)?.isSample ?? false}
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
            <button className="primary-button" onClick={() => setModalOpen(true)}><Plus size={17} /> New task</button>
          </section>

          <section className="stats-grid" aria-label="Workspace summary">
            <article className="stat-card">
              <div className="stat-top"><span>Tasks completed</span><span className="stat-icon mint"><CheckCheck size={17} /></span></div>
              <div className="stat-value">24 <span className="stat-change positive">+12.5%</span></div>
              <div className="stat-foot"><span>vs. last week</span><div className="mini-bars bars-mint"><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>In progress</span><span className="stat-icon lilac"><Clock3 size={17} /></span></div>
              <div className="stat-value">8 <span className="stat-change neutral">across 3 projects</span></div>
              <div className="stat-foot"><span>2 due today</span><div className="mini-bars bars-lilac"><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Team members</span><span className="stat-icon peach"><Users size={17} /></span></div>
              <div className="stat-value">6 <span className="stat-change neutral">+1 this month</span></div>
              <div className="stat-foot"><span>Across your workspace</span><div className="avatar-stack"><span className="stack-one">JL</span><span className="stack-two">SK</span><span className="stack-three">+3</span></div></div>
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
                        <button className={`task-check ${task.status === 'Done' ? 'checked' : ''}`} aria-label={task.status === 'Done' ? 'Completed task' : 'Mark task complete'} onClick={() => setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: item.status === 'Done' ? 'To do' : 'Done' } : item))}>{task.status === 'Done' && <Check size={12} />}</button>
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
                  {projectList.map((project, index) => (
                    <button className="project-card" key={project.name} onClick={() => setActiveNav(project.name)}>
                      <div className="project-card-top"><span className={`project-avatar ${project.color}`}>{project.short}</span><MoreHorizontal size={17} className="muted-icon" /></div>
                      <strong>{project.name}</strong>
                      <span className="project-card-meta">{index === 0 ? '8 tasks' : index === 1 ? '12 tasks' : '6 tasks'} <span>·</span> {index === 0 ? '4 members' : '3 members'}</span>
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
                  <div className="deadline-day">TODAY <span>{formatShortDate(today)}</span></div>
                  <div className="deadline-item"><span className="deadline-marker marker-coral" /><div><strong>Finalize homepage wireframes</strong><small>Website redesign</small></div><span className="deadline-time">2:00 PM</span></div>
                  <div className="deadline-item"><span className="deadline-marker marker-blue" /><div><strong>Review Q3 campaign brief</strong><small>Marketing launch</small></div><span className="deadline-time">4:30 PM</span></div>
                  <div className="deadline-day next-day">TOMORROW <span>{formatShortDate(tomorrow)}</span></div>
                  <div className="deadline-item"><span className="deadline-marker marker-green" /><div><strong>Set up component library</strong><small>Mobile app</small></div><span className="deadline-time">11:00 AM</span></div>
                </div>
                <button className="calendar-link" onClick={() => setActiveNav('Calendar')}>Open calendar <ArrowRight size={15} /></button>
              </article>

              <article className="panel activity-panel">
                <div className="panel-heading compact-heading">
                  <div><div className="heading-with-icon"><span className="section-icon section-icon-blue"><Sparkles size={16} /></span><h2>Recent activity</h2></div><p className="panel-subtitle">The latest from your team.</p></div>
                  <button className="icon-button tiny-button" aria-label="More activity"><MoreHorizontal size={18} /></button>
                </div>
                <div className="activity-list">
                  <div className="activity-item"><span className="avatar avatar-blue">JL</span><div><p><strong>Jamie Lee</strong> completed a task</p><small>Updated brand guidelines</small><time>12 min ago</time></div></div>
                  <div className="activity-item"><span className="avatar avatar-green">SK</span><div><p><strong>Sam Kim</strong> left a comment</p><small>“Looks great — ready to ship!”</small><time>1 hour ago</time></div></div>
                  <div className="activity-item"><span className="avatar avatar-purple">RD</span><div><p><strong>Riley Davis</strong> joined a project</p><small>Mobile app</small><time>3 hours ago</time></div></div>
                </div>
                <button className="activity-link">See all activity <ArrowRight size={15} /></button>
              </article>

              <div className="tip-card"><div className="tip-spark"><Sparkles size={16} /></div><div><strong>A little help from AI?</strong><p>Turn a big idea into bite-sized tasks in seconds.</p><button onClick={() => setModalOpen(true)}>Try task breakdown <ArrowRight size={14} /></button></div></div>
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
            <p>Add a task to your Website redesign project.</p>
            <label htmlFor="task-title">Task name</label>
            <input id="task-title" autoFocus placeholder="What needs to get done?" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} />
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
