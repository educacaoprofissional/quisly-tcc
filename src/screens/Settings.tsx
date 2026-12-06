import { useState } from 'react'
import type { Screen, User, UserPreferences } from '../types'
import { Card, Btn, Input, Page, C, Alert, Modal } from '../ui'
import { sendRecoveryEmail } from '../cloudAuth'
import { VerificationCard } from './AccountManagement'

function Toggle({checked,onChange,label}:{checked:boolean;onChange:(v:boolean)=>void;label:string}) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={()=>onChange(!checked)} className="relative w-11 h-6 rounded-full flex-shrink-0" style={{background:checked?C.primary:'rgba(255,255,255,0.15)'}}><span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform" style={{transform:checked?'translateX(20px)':'translateX(0)'}}/></button>
}
export function SettingsScreen({user,onUserChange,onLogout,onDeleteAccount,onNav,isAdmin=false}:{user:User;onUserChange:(user:User)=>void;onLogout:()=>void;onDeleteAccount:(password:string)=>Promise<void>;onNav:(s:Screen)=>void;isAdmin?:boolean}) {
  const prefs={sound:true,music:false,reduceAnimations:false,notifications:true,dailyReminder:true,...user.preferences}
  const [name,setName]=useState(user.name)
  const [course,setCourse]=useState(user.course??'')
  const [university,setUniversity]=useState(user.university??'')
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [deleteOpen,setDeleteOpen]=useState(false)
  const [password,setPassword]=useState('')
  const [deleting,setDeleting]=useState(false)
  const [about,setAbout]=useState(false)
  const update=(key:keyof UserPreferences,value:boolean)=>onUserChange({...user,preferences:{...prefs,[key]:value}})
  function exportProgress(){const url=URL.createObjectURL(new Blob([JSON.stringify({application:'Quisly',version:1,exportedAt:new Date().toISOString(),profile:user},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='quisly-meus-dados.json';a.click();URL.revokeObjectURL(url)}
  return <Page><div className="px-4 py-5 flex flex-col gap-5 max-w-2xl mx-auto"><h1 className="font-display text-2xl font-bold" style={{color:C.text}}>⚙️ Configurações</h1>
    <Card><h2 className="font-bold mb-4" style={{color:C.text}}>Conta</h2><div className="flex flex-col gap-3"><Input label="Nome" value={name} onChange={setName}/><Input label="Curso desejado" value={course} onChange={setCourse}/><Input label="Universidade desejada" value={university} onChange={setUniversity}/><p style={{color:C.textSec}}>{user.email}</p><Btn onClick={()=>{if(!name.trim()){setError('Informe seu nome.');return}onUserChange({...user,name:name.trim(),course:course.trim(),university:university.trim()});setError('');setMessage('Perfil atualizado. Sincronização em andamento.')}}>Salvar perfil</Btn></div></Card>
    <Card><h2 className="font-bold mb-3" style={{color:C.text}}>Língua estrangeira</h2><p className="mb-3" style={{color:C.textSec}}>A escolha define as questões de língua estrangeira nas atividades e nos simulados.</p><div className="flex gap-3">{(['english','spanish'] as const).map(language=><Btn key={language} full variant={user.language===language?'primary':'secondary'} onClick={()=>onUserChange({...user,language})}>{language==='english'?'🇺🇸 Inglês':'🇪🇸 Espanhol'}</Btn>)}</div></Card>
    <Card><h2 className="font-bold mb-3" style={{color:C.text}}>Áudio e acessibilidade</h2>{([
      ['sound','Sons do jogo','Sons curtos ao usar os botões.'],['music','Música de fundo','Melodia suave enquanto você mantém o app aberto.'],['reduceAnimations','Reduzir animações','Reduz movimentos e transições.'],['notifications','Avisos no aplicativo','Exibe lembretes dentro do Quisly.'],['dailyReminder','Lembrete diário','Aparece uma vez por dia enquanto o app estiver aberto.'],
    ] as [keyof UserPreferences,string,string][]).map(([key,label,desc])=><div key={key} className="flex items-center justify-between gap-3 py-3"><div><p className="font-semibold" style={{color:C.text}}>{label}</p><p className="text-sm" style={{color:C.textSec}}>{desc}</p></div><Toggle label={label} checked={prefs[key]} onChange={value=>update(key,value)}/></div>)}</Card>
    <VerificationCard/>
    <Card><h2 className="font-bold mb-3" style={{color:C.text}}>Recuperação de senha</h2><Btn onClick={async()=>{try{await sendRecoveryEmail(user.email);setError('');setMessage('Confira seu e-mail.')}catch(e){setError(e instanceof Error?e.message:'Falha ao enviar.')}}}>Enviar link de recuperação</Btn></Card>
    <Card><h2 className="font-bold mb-3" style={{color:C.text}}>Privacidade e dados</h2><p className="mb-3" style={{color:C.textSec}}>Contas, progresso e redações são armazenados na nuvem. O arquivo de exportação não contém sua senha.</p><div className="flex flex-wrap gap-3"><Btn variant="secondary" onClick={exportProgress}>Exportar meus dados</Btn><Btn variant="ghost" onClick={()=>setAbout(true)}>Sobre e condições de uso</Btn>{isAdmin&&<Btn variant="secondary" onClick={()=>onNav('admin')}>Gerenciar questões</Btn>}<Btn variant="danger" onClick={()=>{setPassword('');setDeleteOpen(true)}}>Excluir conta</Btn></div></Card>
    {error&&<Alert type="error">{error}</Alert>}{message&&<Alert type="success">{message}</Alert>}
    <Btn variant="danger" full onClick={onLogout}>Sair da conta</Btn>
    <Modal open={deleteOpen} onClose={()=>setDeleteOpen(false)} title="Excluir conta"><div style={{color:C.text}}><p className="mb-4">Excluir a conta, o perfil, as redações e o progresso da nuvem? Esta ação é permanente. Um identificador técnico de exclusão será mantido para impedir a recriação do perfil antigo. </p><Input label="Confirme sua senha" type="password" value={password} onChange={setPassword}/><div className="flex gap-3 mt-3"><Btn variant="secondary" disabled={deleting} onClick={()=>setDeleteOpen(false)}>Cancelar</Btn><Btn variant="danger" disabled={deleting||!password} onClick={async()=>{setDeleting(true);setError('');try{await onDeleteAccount(password)}catch(e){setDeleteOpen(false);setError(e instanceof Error?e.message:'Falha ao excluir.')}finally{setDeleting(false);setPassword('')}}}>{deleting?'Excluindo...':'Excluir definitivamente'}</Btn></div></div></Modal>
    <Modal open={about} onClose={()=>setAbout(false)} title="Sobre o Quisly"><div className="flex flex-col gap-3" style={{color:C.textSec}}><p>Aplicação educacional desenvolvida para prática e demonstração no TCC. Gratuita, sem anúncios e sem compras.</p><p>As questões autorais são materiais de estudo, não representam itens ou gabaritos oficiais. A autoavaliação de redação não substitui correção por professor nem gera nota oficial.</p><p>Versão educacional de demonstração. O ranking é opcional, usa identificadores de jogadores sem nome ou e-mail e pontuações informadas pelo aplicativo, sem validação antifraude no servidor.</p></div></Modal>
  </div></Page>
}
