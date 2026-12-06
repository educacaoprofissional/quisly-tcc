import type { User } from './types'
import { createUserProfile } from './auth'
import { auth, db } from './firebase'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, sendEmailVerification, updateProfile, deleteUser, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth'
import { doc, getDocFromServer, setDoc, writeBatch } from 'firebase/firestore'
import { rankingData } from './rankingData'
export { createUserProfile }
let deleting = false

async function loadProfile(account: NonNullable<typeof auth.currentUser>): Promise<User> {
  deleting = false
  const marker = await getDocFromServer(doc(db, 'deletedAccounts', account.uid))
  if (marker.exists()) {
    try { await deleteUser(account) } catch { await signOut(auth); throw new Error('Exclusão pendente. Entre novamente com sua senha para concluir.') }
    throw new Error('Conta excluída. Você pode criar uma nova conta.')
  }
  const blocked = await getDocFromServer(doc(db, 'blockedAccounts', account.uid))
  if (blocked.exists()) { await signOut(auth); throw new Error('Acesso suspenso. Procure a administração do Quizly.') }
  await account.reload()
  await account.getIdToken(true)
  const ref = doc(db, 'users', account.uid)
  const snap = await getDocFromServer(ref)
  const profile = snap.exists()
    ? { ...snap.data(), id: account.uid, email: account.email ?? '' } as User
    : { ...createUserProfile(account.displayName || 'Estudante', account.email ?? ''), id: account.uid }
  if (!snap.exists()) await setDoc(ref, profile)
  await setDoc(doc(db,'accountDirectory',account.uid), { email:account.email ?? '', verified:account.emailVerified })
  return profile
}
export async function restoreAccount() {
  await auth.authStateReady()
  if (!auth.currentUser) return null
  try { return await loadProfile(auth.currentUser) } catch(e) { await signOut(auth); throw e }
}
export async function registerAccount(name: string, email: string, password: string) {
  if (!name.trim()) throw new Error('Informe seu nome.')
  const {user} = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
  try {
    await updateProfile(user, {displayName:name.trim()})
    const profile=await loadProfile(user)
    try { await sendEmailVerification(user) } catch { /* Reenvio disponível nas configurações. */ }
    return profile
  } catch(e) { await signOut(auth); throw e }
}
export async function loginAccount(email: string, password: string) {
  const {user} = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
  try { return await loadProfile(user) } catch(e) { await signOut(auth); throw e }
}
let pending: Promise<void> = Promise.resolve()
export async function saveAuthenticatedUser(user: User) {
  const account = auth.currentUser
  if (deleting || !account || user.id !== account.uid) throw new Error('Sessão inválida.')
  const data = JSON.parse(JSON.stringify({...user,id:account.uid,email:account.email}))
  const write = pending.catch(()=>{}).then(async()=>{
    if (deleting || auth.currentUser?.uid !== account.uid) throw new Error('Sessão alterada.')
    const batch = writeBatch(db)
    batch.set(doc(db,'users',account.uid),data)
    const rank = doc(db,'rankings',account.uid)
    if (user.rankingOptIn) batch.set(rank,rankingData(user))
    else batch.delete(rank)
    await batch.commit()
  })
  pending = write
  await write
}
export async function logoutAccount() { await pending; await signOut(auth) }
export async function sendRecoveryEmail(email: string) {
  try { await sendPasswordResetEmail(auth,email.trim().toLowerCase()) }
  catch(e) { if ((e as {code?:string}).code !== 'auth/user-not-found') throw e }
}

export async function deleteAuthenticatedAccount(password: string) {
  const account = auth.currentUser
  if (!account?.email || !password) throw new Error('Confirme sua senha.')
  if ((await getDocFromServer(doc(db,'superadmins',account.uid))).exists()) throw new Error('A conta principal precisa transferir a administração antes da exclusão.')
  await reauthenticateWithCredential(account, EmailAuthProvider.credential(account.email,password))
  await account.getIdToken(true)
  deleting = true
  let removed = false
  try {
    await pending.catch(()=>{})
    const batch = writeBatch(db)
    batch.delete(doc(db,'users',account.uid))
    batch.delete(doc(db,'rankings',account.uid))
    batch.delete(doc(db,'admins',account.uid))
    batch.delete(doc(db,'accountDirectory',account.uid))
    batch.set(doc(db,'deletedAccounts',account.uid),{deleted:true})
    await batch.commit()
    removed = true
    await deleteUser(account)
  } catch (e) {
    if (removed) { await signOut(auth); throw new Error('Dados removidos. Entre novamente com sua senha para concluir a exclusão do acesso.') }
    deleting = false
    throw e
  }
}
