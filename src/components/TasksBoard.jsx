import { memo, useMemo, useState } from 'react'
import FilterBar from './FilterBar'
import TaskList from './TaskList'

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 }

/**
 * Filtros + lista de tareas. Los filtros viven aquí (y no en App) para que escribir en
 * el buscador solo vuelva a pintar la lista, no todo el panel.
 */
function TasksBoard({ tasks, today, onToggle, onUpdate, onSubtasks, onDelete, onClearCompleted }) {
  const [status, setStatus] = useState('all')
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase()
    return tasks
      .filter((t) => (status === 'pending' ? !t.completed : status === 'completed' ? t.completed : true))
      .filter((t) => category === 'all' || t.category === category)
      .filter((t) => !q || t.title.toLowerCase().includes(q))
      .sort(
        (a, b) =>
          Number(a.completed) - Number(b.completed) ||
          PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
          (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'),
      )
  }, [tasks, status, category, search])

  return (
    <>
      <FilterBar
        status={status}
        onStatusChange={setStatus}
        category={category}
        onCategoryChange={setCategory}
        search={search}
        onSearchChange={setSearch}
      />
      <TaskList tasks={visibleTasks} today={today} onToggle={onToggle} onUpdate={onUpdate} onSubtasks={onSubtasks} onDelete={onDelete} />
      {tasks.some((t) => t.completed) && (
        <button className="btn btn-glass glass clear-btn" onClick={onClearCompleted}>
          Borrar completadas
        </button>
      )}
    </>
  )
}

export default memo(TasksBoard)
