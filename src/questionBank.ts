import type { Question, SubjectKey } from './types'
import { sampleQuestions } from './data'
import { enemInspiredQuestions } from './content/enem'

const key = 'quisly:question-overrides:v1'
type PublicOverride = Question | {id:string;status:'archived'}
let online = false
let publicOverrides: PublicOverride[] = []
let adminOverrides: Question[] = []
export function setOnlineQuestionBank(published: PublicOverride[], admin: Question[] = []) {
  online=true; publicOverrides=published; adminOverrides=admin
}
export function getQuestionBank(includeUnpublished = false): Question[] {
  let overrides: Question[] = []
  try { overrides = JSON.parse(localStorage.getItem(key) ?? '[]') } catch { /* use built-in content */ }
  const themes: Record<string,string> = {'Era Vargas':'era-vargas','Geopolítica':'geopolitica','Contratualismo':'contratualismo','Sociologia Clássica':'sociologia-classica','Reading Comprehension':'reading-comp'}
  const bank = new Map([...sampleQuestions.map(q => ({ ...q, themeId: themes[q.theme], language: q.subject === 'language' ? 'english' as const : undefined, origin: 'original' as const, status: 'published' as const })), ...enemInspiredQuestions].map(q => [q.id, q]))
  if (online) {
    for (const q of publicOverrides) {
      if ('options' in q && q.status === 'published') bank.set(q.id,q)
      else if (q.status==='archived' && !includeUnpublished) bank.delete(q.id)
    }
    if (includeUnpublished) for (const q of adminOverrides) bank.set(q.id,q)
  } else if (Array.isArray(overrides)) for (const question of overrides) if (question?.id && Array.isArray(question.options)) bank.set(question.id, question)
  return [...bank.values()].filter(q => includeUnpublished || (q.status ?? 'published') === 'published')
}
export function saveQuestion(question: Question) {
  const existing = JSON.parse(localStorage.getItem(key) ?? '[]') as Question[]
  localStorage.setItem(key, JSON.stringify([...existing.filter(q => q.id !== question.id), question]))
}
export function selectQuestions({ subject, themeId, language = 'english', count, humanities = false, offset = 0 }: {
  subject?: SubjectKey; themeId?: string; language?: 'english' | 'spanish'; count: number; humanities?: boolean; offset?: number
}) {
  let pool = getQuestionBank().filter(q => (!subject || q.subject === subject) && (!humanities || q.subject !== 'language') && (q.subject !== 'language' || (q.language ?? 'english') === language))
  if (themeId) pool = pool.filter(q => q.themeId === themeId)
  // Never duplicate an item merely to fill the advertised length.
  const rotated = [...pool.slice(offset % Math.max(1, pool.length)), ...pool.slice(0, offset % Math.max(1, pool.length))]
  for (let i = rotated.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1)); [rotated[i], rotated[j]] = [rotated[j], rotated[i]]
  }
  return rotated.slice(0, count)
}
