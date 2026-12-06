import { useState } from 'react'
import { auth, db } from '../firebase'
import { sendEmailVerification } from 'firebase/auth'
import { collection, doc, getDocFromServer, getDocsFromServer, limit, orderBy, query, setDoc, deleteDoc, where, writeBatch } from 'firebase/firestore'
import { Alert, Btn, Card, C, Input } from '../ui'

type Entry = { uid:string; email:string; verified:boolean }
type Selected = Entry & { admin:boolean; blocked:boolean; principal:boolean }

export function VerificationCard(){
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const verified=auth.currentUser?.emailVerified===true
  async function act(refresh:boolean){
    const account=auth.currentUser
    if(!account || busy)return
    setBusy(true);setMessage('');setError('')
    try {
      if(refresh){
        await account.reload();await account.getIdToken(true)
        if(account.emailVerified) window.location.reload()
        else setMessage('Ainda não confirmado. Abra o link que recebeu no e-mail.')
      } else {
        await sendEmailVerification(account)
        setMessage('Link enviado. Confira também a caixa de spam.')
      }
    } catch {setError('Não foi possível concluir. Tente novamente mais tarde.')}
    finally {setBusy(false)}
  }
  return <Card><h2 className="font-bold mb-3" style={{color:C.text}}>Confirmação do e-mail</h2>
    {verified?<Alert type="success">E-mail confirmado.</Alert>:<><p className="mb-3" style={{color:C.textSec}}>Confirme seu endereço. A verificação é obrigatória para administrar conteúdo ou contas.</p><div className="flex flex-wrap gap-2"><Btn disabled={busy} onClick={()=>void act(false)}>Enviar link de confirmação</Btn><Btn variant="secondary" disabled={busy} onClick={()=>void act(true)}>Já confirmei</Btn></div></>}
    {message&&<Alert type="info">{message}</Alert>}{error&&<Alert type="error">{error}</Alert>}
  </Card>
}

export function AccountManagement(){
  const [entries,setEntries]=useState<Entry[]>([])
  const [email,setEmail]=useState('')
  const [selected,setSelected]=useState<Selected|null>(null)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  async function run(action:()=>Promise<void>){
    if(busy)return
    setBusy(true);setError('');setMessage('')
    try{await action()}catch{setError('Não foi possível executar a operação. Confira a conexão e sua autorização.')}finally{setBusy(false)}
  }
  async function search(){
    setSelected(null);setEntries([])
    const ref=collection(db,'accountDirectory')
    const exact=email.trim().toLowerCase()
    const snapshot=await getDocsFromServer(exact?query(ref,where('email','==',exact),limit(10)):query(ref,orderBy('email'),limit(50)))
    setEntries(snapshot.docs.map(d=>({uid:d.id,email:String(d.data().email),verified:d.data().verified===true})))
    setMessage(snapshot.empty?'Nenhuma conta encontrada.':`${snapshot.size} conta(s) encontrada(s).`)
  }
  async function inspect(entry:Entry){
    const [role,block,root]=await Promise.all([
      getDocFromServer(doc(db,'admins',entry.uid)),getDocFromServer(doc(db,'blockedAccounts',entry.uid)),getDocFromServer(doc(db,'superadmins',entry.uid))
    ])
    setSelected({...entry,admin:role.exists()&&role.data().enabled===true,blocked:block.exists(),principal:root.exists()})
  }
  async function changeRole(entry:Selected){
    if(entry.principal||entry.uid===auth.currentUser?.uid)return
    if(!window.confirm(entry.admin?'Revogar a administração desta conta?':'Autorizar esta conta a gerenciar questões?'))return
    if(entry.admin)await deleteDoc(doc(db,'admins',entry.uid))
    else await setDoc(doc(db,'admins',entry.uid),{enabled:true})
    await inspect(entry);setMessage('Permissão atualizada.')
  }
  async function changeBlock(entry:Selected){
    if(entry.principal||entry.uid===auth.currentUser?.uid)return
    if(!window.confirm(entry.blocked?'Restaurar o acesso desta conta?':'Suspender o acesso ao Quizly? O progresso será preservado.'))return
    if(entry.blocked)await deleteDoc(doc(db,'blockedAccounts',entry.uid))
    else {
      const batch=writeBatch(db)
      batch.set(doc(db,'blockedAccounts',entry.uid),{blocked:true})
      batch.delete(doc(db,'rankings',entry.uid))
      await batch.commit()
    }
    await inspect(entry);setMessage('Acesso atualizado.')
  }
  return <Card><h2 className="font-bold text-xl mb-3" style={{color:C.text}}>Gerenciamento de contas</h2>
    <p className="mb-3 text-sm" style={{color:C.textSec}}>Somente a conta principal pode alterar permissões. Contas entram nesta lista automaticamente ao cadastrar ou entrar. Exibimos até 50 registros; pesquise pelo e-mail completo para localizar outros.</p>
    <div className="flex flex-col gap-3"><Input label="E-mail para pesquisa" value={email} onChange={setEmail} placeholder="Deixe vazio para listar"/><Btn disabled={busy} onClick={()=>void run(search)}>Buscar contas</Btn>
    {entries.map(entry=><div key={entry.uid} className="flex flex-wrap items-center justify-between gap-2 py-2" style={{color:C.text}}><span className="break-all">{entry.email}</span><Btn size="sm" variant="secondary" disabled={busy} onClick={()=>void run(()=>inspect(entry))}>Gerenciar</Btn></div>)}
    {selected&&<div className="flex flex-col gap-2 p-3 rounded-xl" style={{background:C.bgDeep,color:C.text}}><strong className="break-all">{selected.email}</strong><span>Verificação na última sincronização: {selected.verified?'Confirmado':'Pendente'}</span><span>Perfil: {selected.principal?'Principal':selected.admin?'Administrador de conteúdo':'Estudante'} · {selected.blocked?'Suspenso':'Ativo'}</span>
    {!selected.principal&&selected.uid!==auth.currentUser?.uid&&<div className="flex flex-wrap gap-2"><Btn variant="secondary" disabled={busy||(!selected.admin&&(!selected.verified||selected.blocked))} onClick={()=>void run(()=>changeRole(selected))}>{selected.admin?'Revogar administração':'Autorizar administração'}</Btn><Btn variant={selected.blocked?'secondary':'danger'} disabled={busy} onClick={()=>void run(()=>changeBlock(selected))}>{selected.blocked?'Restaurar acesso':'Suspender acesso'}</Btn></div>}
    </div>}
    {message&&<Alert type="info">{message}</Alert>}{error&&<Alert type="error">{error}</Alert>}</div>
  </Card>
}
