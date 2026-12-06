import { useEffect, useState } from 'react'
import { collection, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import type { Screen, User } from '../types'
import { Card, Btn, Badge, LeagueBadge, Avatar, Page, C, Alert } from '../ui'
import { rankingAlias, rankingData, weekKey, type RankingData } from '../rankingData'

type Entry=RankingData & {id:string}
export function RankingScreen({ user, onUserChange }: { user: User; onNav: (s: Screen) => void; onUserChange: (user:User)=>void }) {
  const [tab,setTab]=useState('geral')
  const [entries,setEntries]=useState<Entry[]>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{
    if(!user.rankingOptIn){setEntries([]);return}
    setLoading(true);setError('')
    return onSnapshot(collection(db,'rankings'),snap=>{setEntries(snap.docs.map(d=>({...(d.data() as RankingData),id:d.id})));setLoading(false)},()=>{setError('Não foi possível carregar a classificação.');setLoading(false)})
  },[user.id,user.rankingOptIn])
  const week=weekKey()
  const me={...rankingData(user),id:user.id??''}
  const students=[...entries.filter(s=>s.id!==me.id),me]
  const score=(s:Entry)=>tab==='semanal'?(s.week===week?s.weeklyXp:0):s.xp
  const ranking=students.filter(s=>tab==='liga'?s.league===user.league:tab==='amigos'?s.id===me.id||(user.friends??[]).includes(s.id):true).sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id))
  return <Page><div className="px-4 py-5 flex flex-col gap-5 max-w-3xl mx-auto">
    <h1 className="font-display text-2xl font-bold" style={{color:C.text}}>🏆 Ranking</h1>
    <Alert type="info">Ranking de demonstração: pontuações informadas pelo aplicativo, sem validação antifraude. Não use para notas, prêmios ou competições oficiais.</Alert>
    <Card><p className="mb-3" style={{color:C.textSec}}>Participação opcional. Outros jogadores autenticados podem ver seu identificador de jogador, XP e liga. Nome, e-mail, redações e avatar pessoal não são publicados. Você pode sair do ranking a qualquer momento.</p><Btn variant={user.rankingOptIn?'secondary':'primary'} onClick={()=>onUserChange({...user,rankingOptIn:!user.rankingOptIn})}>{user.rankingOptIn?'Sair do ranking':'Participar do ranking'}</Btn></Card>
    {!user.rankingOptIn&&<Alert type="info">Apenas seu desempenho individual está sendo exibido.</Alert>}
    {user.rankingOptIn&&loading&&<p role="status" style={{color:C.textSec}}>Sincronizando classificação...</p>}
    {error&&user.rankingOptIn&&<Alert type="error">{error}</Alert>}
    <div className="flex gap-1 rounded-xl p-1" style={{background:C.bgCard}}>{['geral','semanal','liga','amigos'].map((value,i)=><Btn key={value} size="sm" full variant={tab===value?'gold':'ghost'} onClick={()=>setTab(value)}>{['Geral','Semanal','Minha liga','Amigos'][i]}</Btn>)}</div>
    {tab==='semanal'&&<p style={{color:C.textSec}}>Semana iniciada em {week.split('-').reverse().join('/')} (horário de Brasília).</p>}
    {ranking.map((student,index)=><Card key={student.id} padding="p-4"><div className="flex items-center gap-3"><strong style={{color:C.gold}}>{index+1}º</strong><Avatar name={rankingAlias(student.id)} size={40} avatar={student.id===me.id?user.avatar:undefined}/><div className="flex-1"><p className="font-bold" style={{color:C.text}}>{rankingAlias(student.id)} {student.id===me.id&&<Badge>Você</Badge>}</p><LeagueBadge league={student.league}/></div><strong style={{color:C.primaryLight}}>{score(student)} XP</strong></div></Card>)}
    {tab==='amigos'&&user.rankingOptIn&&<Card><h2 className="font-bold mb-3" style={{color:C.text}}>Minha lista de amigos</h2><p className="text-sm mb-3" style={{color:C.textSec}}>Lista pessoal de jogadores que aderiram ao ranking.</p>{entries.filter(s=>s.id!==me.id).map(student=>{const added=(user.friends??[]).includes(student.id);return <div key={student.id} className="flex items-center justify-between gap-3 py-2"><span style={{color:C.text}}>{rankingAlias(student.id)}</span><Btn size="sm" variant={added?'ghost':'secondary'} onClick={()=>onUserChange({...user,friends:added?(user.friends??[]).filter(v=>v!==student.id):[...(user.friends??[]),student.id]})}>{added?'Remover':'Adicionar'}</Btn></div>})}{entries.filter(s=>s.id!==me.id).length===0&&<p style={{color:C.textMuted}}>Nenhum outro jogador disponível.</p>}</Card>}
  </div></Page>
}
