import { collection, doc, onSnapshot, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import type { Question } from './types'
import { setOnlineQuestionBank } from './questionBank'
type PublicOverride = Question | {id:string;status:'archived'}
export function watchQuestions(admin:boolean, onChange:()=>void, onError:(message:string)=>void) {
  let published:PublicOverride[]=[]; let drafts:Question[]=[]
  const refresh=()=>{setOnlineQuestionBank(published,drafts);onChange()}
  refresh()
  const stopPublic=onSnapshot(collection(db,'questionOverrides'),s=>{published=s.docs.map(d=>d.data() as PublicOverride);refresh()},()=>onError('Não foi possível sincronizar as questões publicadas.'))
  const stopAdmin=admin?onSnapshot(collection(db,'adminQuestions'),s=>{drafts=s.docs.map(d=>d.data() as Question);refresh()},()=>onError('Não foi possível sincronizar os rascunhos.')):()=>{}
  return ()=>{stopPublic();stopAdmin();setOnlineQuestionBank([])}
}
export async function saveOnlineQuestion(question:Question) {
  const clean=JSON.parse(JSON.stringify(question))
  const batch=writeBatch(db)
  batch.set(doc(db,'adminQuestions',question.id),clean)
  batch.set(doc(db,'questionOverrides',question.id),question.status==='published'?clean:{id:question.id,status:'archived'})
  await batch.commit()
}
