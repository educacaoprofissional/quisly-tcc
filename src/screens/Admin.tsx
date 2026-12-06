import { useState } from 'react'
import type { Question, Screen, SubjectKey } from '../types'
import { Card, Btn, Input, Select, Textarea, Badge, BackHeader, C, Alert, Modal } from '../ui'
import { subjectMeta, themesBySubject } from '../data'
import { getQuestionBank } from '../questionBank'
import { saveOnlineQuestion } from '../cloudQuestions'
import { AccountManagement } from './AccountManagement'

export function AdminDashboard({ onNav, onEdit, isRoot=false }: { onNav: (s: Screen) => void; onEdit: (question?: Question) => void; isRoot?: boolean }) {
  const [search, setSearch] = useState('')
  const [subject, setSubject] = useState('')
  const [status, setStatus] = useState('')
  const [revision, setRevision] = useState(0)
  const bank = getQuestionBank(true)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const filtered = bank.filter(q => (!subject || q.subject === subject) && (!status || (q.status ?? 'published') === status) && `${q.theme} ${q.statement} ${q.id}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))
  return <div className="max-w-5xl mx-auto pb-12" data-revision={revision}>
    <BackHeader title="Gerenciamento de conteúdo online" onBack={() => onNav('home')} />
    <div className="px-4 py-5 flex flex-col gap-5">
      <Alert type="info">Editor compartilhado. Rascunhos são privados aos administradores. Redações e histórico privados não são exibidos.</Alert>
      {isRoot && <AccountManagement/>}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{[
        ['Questões publicadas', bank.filter(q => (q.status ?? 'published') === 'published').length],
        ['Rascunhos',bank.filter(q=>q.status==='draft').length],['Em revisão',bank.filter(q=>q.status==='review').length],['Arquivadas',bank.filter(q=>q.status==='archived').length],
      ].map(([label,value]) => <Card key={label} padding="p-4"><div className="text-2xl font-bold" style={{color:C.primaryLight}}>{value}</div><div style={{color:C.textSec}}>{label}</div></Card>)}</div>
      <div className="flex flex-wrap gap-3"><Btn onClick={() => onEdit()}>Nova questão</Btn><Btn variant="secondary" onClick={() => onNav('journey')}>Matérias, temas e fases</Btn><Btn variant="secondary" onClick={() => {const blob=new Blob([JSON.stringify(bank,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='quisly-questoes.json';a.click();URL.revokeObjectURL(url)}}>Exportar banco</Btn></div>
      <Input label="Pesquisar questões" value={search} onChange={setSearch} placeholder="Tema, enunciado ou código" />
      <div className="grid sm:grid-cols-2 gap-3"><Select label="Matéria" value={subject} onChange={setSubject} placeholder="Todas" options={Object.entries(subjectMeta).map(([value,m])=>({value,label:m.label}))}/><Select label="Status" value={status} onChange={setStatus} placeholder="Todos" options={['published','draft','review','archived'].map((value,i)=>({value,label:['Publicada','Rascunho','Em revisão','Arquivada'][i]}))}/></div>
      {error&&<Alert type="error">{error}</Alert>}
      <p style={{color:C.textSec}}>{filtered.length} questões encontradas</p>
      {filtered.map(q => <Card key={q.id} padding="p-4"><Badge>{subjectMeta[q.subject].label}</Badge><p className="font-semibold mt-2" style={{color:C.text}}>{q.statement}</p><p className="text-xs mt-2" style={{color:C.textMuted}}>{q.id} · {q.theme} · {q.status ?? 'published'}</p><div className="flex gap-2 mt-3"><Btn size="sm" onClick={() => onEdit(q)}>Editar</Btn><Btn size="sm" variant="ghost" disabled={busy} onClick={async () => {setBusy(true);setError('');try{await saveOnlineQuestion({...q,status:q.status === 'archived'?'draft':'archived'});setRevision(n=>n+1)}catch{setError('Falha ao sincronizar. Verifique as permissões.')}finally{setBusy(false)}}}>{q.status === 'archived' ? 'Restaurar como rascunho' : 'Arquivar'}</Btn></div></Card>)}
      {filtered.length===0 && <Alert type="info">Nenhuma questão corresponde aos filtros.</Alert>}
    </div>
  </div>
}

export function AdminQuestionForm({ onNav, question }: { onNav: (s: Screen) => void; question?: Question }) {
  const [draft,setDraft]=useState<Question>(() => question ?? {id:crypto.randomUUID(),subject:'history',theme:'Brasil Colônia',themeId:'brasil-colonia',subtheme:'',difficulty:'medium',statement:'',options:'ABCDE'.split('').map(id=>({id,text:''})),correct:'A',hint:'',explanation:'',origin:'custom',status:'draft'})
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [preview,setPreview]=useState(false)
  const field=<K extends keyof Question>(key:K,value:Question[K])=>setDraft(current=>({...current,[key]:value}))
  const [saving,setSaving]=useState(false)
  async function persist(status:Question['status']) {
    if(saving)return
    setError('');setMessage('')
    if(draft.referenceUrl && !/^https?:\/\//i.test(draft.referenceUrl)) {setError('Use um link de referência que comece com https:// ou http://.');return}
    if (!draft.statement.trim()) {setError('Informe o enunciado antes de salvar.');return}
    if (status==='published' || status==='review') {
      if(draft.options.some(o=>!o.text.trim()) || !draft.hint.trim() || !draft.explanation.trim()) {setError('Preencha as cinco alternativas, a dica e a explicação.');return}
      if(new Set(draft.options.map(o=>o.text.trim().toLowerCase())).size!==5) {setError('As alternativas devem ter textos diferentes.');return}
    }
    setSaving(true)
    try {await saveOnlineQuestion({...draft,status});setDraft({...draft,status});setMessage(status==='published'?'Questão publicada e disponível nas atividades.':'Questão salva com sucesso.')} catch {setError('Não foi possível salvar. Verifique a conexão e as permissões.')} finally {setSaving(false)}
  }
  return <div className="max-w-3xl mx-auto pb-12"><BackHeader title={question?'Editar questão':'Nova questão'} onBack={()=>onNav('admin')}/><div className="px-4 py-5 flex flex-col gap-4">
    {error&&<Alert type="error">{error}</Alert>}{message&&<Alert type="success">{message}</Alert>}
    <Card><div className="grid sm:grid-cols-2 gap-4">
      <Select label="Matéria" value={draft.subject} onChange={value=>{const subject=value as SubjectKey;const theme=themesBySubject[subject][0];setDraft({...draft,subject,theme:theme.name,themeId:theme.id,language:subject==='language'?'english':undefined})}} options={Object.entries(subjectMeta).map(([value,m])=>({value,label:m.label}))}/>
      <Select label="Tema" value={draft.themeId ?? themesBySubject[draft.subject][0].id} onChange={id=>{const theme=themesBySubject[draft.subject].find(t=>t.id===id)!;setDraft({...draft,theme:theme.name,themeId:id})}} options={themesBySubject[draft.subject].map(t=>({value:t.id,label:t.name}))}/>
      <Input label="Subtema" value={draft.subtheme} onChange={v=>field('subtheme',v)}/><Select label="Dificuldade" value={draft.difficulty} onChange={v=>field('difficulty',v as Question['difficulty'])} options={[{value:'easy',label:'Fácil'},{value:'medium',label:'Médio'},{value:'hard',label:'Difícil'}]}/>
      {draft.subject==='language'&&<Select label="Idioma" value={draft.language ?? 'english'} onChange={v=>field('language',v as 'english'|'spanish')} options={[{value:'english',label:'Inglês'},{value:'spanish',label:'Espanhol'}]}/>}
      <Input label="Competência" value={draft.competency ?? ''} onChange={v=>field('competency',v)}/><Input label="Habilidade" value={draft.skill ?? ''} onChange={v=>field('skill',v)}/>
    </div></Card>
    <Card><div className="flex flex-col gap-4"><Textarea label="Texto de apoio" value={draft.supportText ?? ''} onChange={v=>field('supportText',v)} rows={4}/><Input label="Fonte e ano (se verificados)" value={draft.source ?? ''} onChange={v=>field('source',v)}/><Input label="Link da referência" value={draft.referenceUrl ?? ''} onChange={v=>field('referenceUrl',v)}/><Textarea label="Enunciado" value={draft.statement} onChange={v=>field('statement',v)} rows={3}/></div></Card>
    <Card><div className="flex flex-col gap-4">{draft.options.map(option=><Input key={option.id} label={`Alternativa ${option.id}`} value={option.text} onChange={text=>field('options',draft.options.map(o=>o.id===option.id?{...o,text}:o))}/>)}<Select label="Alternativa correta" value={draft.correct} onChange={v=>field('correct',v)} options={draft.options.map(o=>({value:o.id,label:o.id}))}/></div></Card>
    <Card><div className="flex flex-col gap-4"><Textarea label="Dica" value={draft.hint} onChange={v=>field('hint',v)} rows={3}/><Textarea label="Explicação" value={draft.explanation} onChange={v=>field('explanation',v)} rows={4}/></div></Card>
    <div className="flex flex-wrap gap-2"><Btn variant="ghost" onClick={()=>persist('draft')}>Salvar rascunho</Btn><Btn variant="secondary" onClick={()=>setPreview(true)}>Pré-visualizar</Btn><Btn variant="secondary" onClick={()=>persist('review')}>Enviar para revisão</Btn><Btn onClick={()=>persist('published')}>Publicar questão</Btn></div>
    <Modal open={preview} onClose={()=>setPreview(false)} title="Pré-visualização"><div className="flex flex-col gap-3" style={{color:C.text}}><p>{draft.supportText}</p><h2 className="font-bold">{draft.statement || 'Enunciado ainda não preenchido'}</h2>{draft.options.map(o=><p key={o.id} style={{color:o.id===draft.correct?C.success:C.textSec}}>{o.id}. {o.text || 'Alternativa não preenchida'}</p>)}<p>{draft.explanation}</p></div></Modal>
  </div></div>
}
