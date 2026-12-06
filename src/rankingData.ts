import type { User } from './types'
export type RankingData = {xp:number; weeklyXp:number; week:string; league:User['league']}
export function weekKey(now = new Date()) {
  // Semana de segunda a domingo no horário fixo de Brasília (UTC-3).
  const date = new Date(now.getTime()-3*3600000)
  date.setUTCHours(0,0,0,0)
  date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7))
  return date.toISOString().slice(0,10)
}
export function rankingData(user:User): RankingData {
  const week=weekKey()
  const xp=Math.max(0,Math.min(100000000,Math.floor(user.xp)||0))
  const weeklyXp=Math.min(xp,(user.activityLog??[]).filter(a=>Number.isFinite(Date.parse(a.date)) && weekKey(new Date(a.date))===week).reduce((n,a)=>n+Math.max(0,Math.floor(a.xp)||0),0))
  return {xp,weeklyXp,week,league:user.league}
}
export function rankingAlias(uid:string) { return 'Jogador '+uid.slice(0,8) }
