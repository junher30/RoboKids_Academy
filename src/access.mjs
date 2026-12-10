// El servidor recibe el rol y los grupos al iniciar la cuenta local.
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
const stateFile = process.env.RK_STATE_FILE || '.rk-classroom.json'
const kitFile = process.env.RK_KITS_FILE || '.rk-kits.json'
const catalog = JSON.parse(readFileSync(existsSync(kitFile) ? kitFile : new URL('../examples/kits.json', import.meta.url), 'utf8'))
function publicKits() {
  return catalog.filter(k => k.published).map(({id,title,stages}) => ({
    id, title, stages: [...stages].sort((a,b) => a.order - b.order)
  }))
}

export function publishKit(id) {
  if (role !== 'administrador') return [403, {error:'Se requiere permiso de publicación.'}]
  const kit = catalog.find(k => k.id === id)
  if (!kit) return [404, {error:'Kit desconocido.'}]
  const missing = kit.required.filter(id => !kit.stages.some(s => s.id === id && s.content.trim()))
  if (missing.length || !kit.stages.length) return [422, {error:'Faltan etapas: ' + (missing.join(', ') || 'ruta vacía')}]
  if (!kit.published) {
    writeFileSync(kitFile+'.tmp', JSON.stringify(catalog.map(k => k === kit ? {...k,published:true} : k)))
    renameSync(kitFile+'.tmp', kitFile)
    kit.published = true
  }
  return [200, {published:true}]
}

const roles = ['estudiante', 'profesor', 'administrador']
const role = process.env.RK_ROLE ?? 'estudiante'
if (!roles.includes(role)) throw new Error('RK_ROLE debe ser estudiante, profesor o administrador')
let groups = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : process.env.RK_GROUPS_FILE
  ? JSON.parse(readFileSync(process.env.RK_GROUPS_FILE, 'utf8'))
  : []

export function profile(email) {
  const visible = groups.filter(g => role === 'profesor' ? g.teacher === email : role === 'estudiante' && g.students?.includes(email))
  return { email, role, catalog: publicKits(), drafts: role === 'administrador' ? catalog.filter(k => !k.published).map(({id,title}) => ({id,title})) : [],
    groups: visible.map(g => ({id:g.id, name:g.name, students:role === 'profesor' ? g.students ?? [] : [],
      tasks:(g.tasks ?? []).filter(t => role === 'profesor' || !t.student || t.student === email).map(({deliveries,...task}) => ({...task, reviews:(deliveries ?? []).filter(d => role === 'profesor' || d.email === email).map(d => ({
        email:d.email, value:role === 'profesor' ? d.value : undefined, review:d.review, achievement:d.achievement
      })), received:deliveries?.some(d => d.email === email) ?? false})),
      activities:g.activities ?? [], assignments:(g.assignments ?? []).filter(a => role === 'profesor' || !a.student || a.student === email)})) }

}

export function groupActivities(email, id) {
  if (role !== 'profesor') return null
  const group = groups.find(group => group.id === id && group.teacher === email)
  return group?.activities ?? null
}

export function changeClassroom(email, action, data) {
  if (action === 'submissions') return submitEvidence(email,data)
  if (role !== 'profesor') return [403, 'Se requiere una cuenta docente.']
  const next = structuredClone(groups)
  if (action === 'groups' && !data.groupId) {
    const name = typeof data.name === 'string' && data.name.trim()
    if (!name || name.length > 80) return [422, 'Escribe un nombre de hasta 80 caracteres.']
    if (!Array.isArray(data.students) || data.students.some(s => typeof s !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))) return [422, 'Revisa los correos del grupo.']
    next.push({id:randomUUID(), teacher:email, name, students:[...new Set(data.students.map(s => s.toLowerCase()))], activities:[], assignments:[]})
  } else {
    const group = next.find(g => g.id === data.groupId && g.teacher === email)
    if (!group) return [403, 'No tienes permiso sobre este grupo.']
    if (action === 'reviews' || action === 'goals') {
      const task = group.tasks?.find(t => t.id === data.taskId)
      if (!task) return [404,'Actividad desconocida.']
      if (action === 'goals') {
        if (task.goal) return [409,'La actividad ya tiene una meta.']
        if (typeof data.name !== 'string' || !data.name.trim() || data.condition !== 'teacher-validation' || typeof data.reward !== 'string' || !data.reward.trim()) return [422,'Indica una meta, su condición y la insignia.']
        task.goal = {id:randomUUID(),name:data.name.trim(),condition:data.condition,reward:data.reward.trim()}
      } else {
        const delivery = task.deliveries.find(d => d.email === data.student)
        if (!delivery) return [404,'Entrega desconocida.']
        if (typeof data.feedback !== 'string' || !data.feedback.trim() || typeof data.validated !== 'boolean') return [422,'Escribe la retroalimentación.']
        if (delivery.achievement && !data.validated) return [409,'La meta ya fue alcanzada.']
        delivery.review = {teacher:email,feedback:data.feedback.trim(),validated:data.validated}
      }
      for (const d of task.deliveries) {
        if (task.goal && d.review?.validated && !d.achievement) {
          d.achievement = {goalId:task.goal.id,reward:task.goal.reward,date:new Date().toISOString()}
        }
      }
    } else if (action === 'activities') {
      const assignment = group.assignments?.find(a => a.experienceId === data.experienceId && a.student === data.student)
      if (!assignment) return [422, 'Selecciona una experiencia asignada.']
      const {title, instructions, mode} = data
      if (typeof title !== 'string' || !title.trim() || typeof instructions !== 'string' || !instructions.trim()) return [422, 'El título y las instrucciones son obligatorios.']
      if (!['link','pdf'].includes(mode)) return [422, 'Selecciona la modalidad.']
      group.tasks ??= []
      group.tasks.push({id:randomUUID(),experienceId:assignment.experienceId,student:assignment.student,title:title.trim(),instructions:instructions.trim(),mode,deliveries:[]})
    } else if (action === 'groups') {
      if (typeof data.name !== 'string' || !data.name.trim() || data.name.trim().length > 80) return [422, 'Revisa el nombre del grupo.']
      group.name = data.name.trim()
    } else {
      const experience = catalog.find(x => x.id === data.experienceId && x.published)
      if (!experience) return [422, 'Selecciona una experiencia publicada.']
      const student = data.student || ''
      if (student && !group.students?.includes(student)) return [403, 'El estudiante debe pertenecer al grupo.']
      group.assignments ??= []
      if (!group.assignments.some(a => a.experienceId === experience.id && a.student === student))
        group.assignments.push({experienceId:experience.id,title:experience.title,student})
    }
  }
  return persist(next,email)
}

function submitEvidence(email, data) {
  if (role !== 'estudiante' || (data.student && data.student !== email)) return [403,'Entrega no autorizada.']
  const next = structuredClone(groups)
  const group = next.find(g => g.id === data.groupId && g.students?.includes(email))
  const task = group?.tasks?.find(t => t.id === data.taskId && (!t.student || t.student === email))
  if (!task) return [403,'Esta actividad no está asignada a tu cuenta.']
  if (task.mode !== data.mode || typeof data.value !== 'string') return [422,'Formato requerido: ' + task.mode]
  if (task.mode === 'link') {
    if (!URL.canParse(data.value) || !['https:','http:'].includes(new URL(data.value).protocol)) return [422,'Introduce un enlace HTTP o HTTPS.']
  } else {
    const file = Buffer.from(data.value,'base64')
    if (file.length > 1048576 || file.toString('base64') !== data.value || file.subarray(0,5).toString() !== '%PDF-') return [422,'Se admite un PDF de hasta 1 MiB.']
  }
  const previous = task.deliveries.find(d => d.email === email)
  if (previous) return previous.value === data.value ? [200,profile(email)] : [409,'Ya entregaste esta actividad.']
  task.deliveries.push({email,value:data.value,submittedAt:new Date().toISOString()})
  return persist(next,email)
}

function persist(next,email) {
  writeFileSync(stateFile + '.tmp', JSON.stringify(next), {mode:0o600})
  renameSync(stateFile + '.tmp', stateFile)
  groups = next
  return [200, profile(email)]
}
