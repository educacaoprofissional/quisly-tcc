import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db, auth } from './firebase'
import { signOut } from 'firebase/auth'
import { watchQuestions } from './cloudQuestions'
import type { ActivityReward, AnswerRecord, Question, Screen, SimulationResult, User, SubjectKey } from './types'
import { Sidebar, BottomNav, C } from './ui'
import {
  createUserProfile,
  restoreAccount,
  deleteAuthenticatedAccount,
  loginAccount,
  logoutAccount,
  registerAccount,
  saveAuthenticatedUser,
} from './cloudAuth'
import { applyActivityResult } from './progress'
import { ReviewScreen } from './screens/Review'
import { StudyFeedback } from './Audio'
import { themesBySubject } from './data'

// Auth
import { LoginScreen, RegisterScreen, ForgotScreen } from './screens/Auth'
import { OnboardingScreen } from './screens/Onboarding'

// Main screens
import { HomeScreen } from './screens/Home'
import { JourneyScreen, SubjectMapScreen } from './screens/Journey'
import { QuestionScreen, PhaseResultScreen } from './screens/Question'
import { EssayHubScreen, EssayWriteScreen } from './screens/Essay'
import { SimulationsScreen, SimRunScreen, SimResultScreen } from './screens/Simulations'
import { PerformanceScreen } from './screens/Performance'
import { RankingScreen } from './screens/Ranking'
import { ProfileScreen } from './screens/Profile'
import { SettingsScreen } from './screens/Settings'

// Admin
import { AdminDashboard, AdminQuestionForm } from './screens/Admin'

// Auth-only screens (no chrome)
const AUTH_SCREENS: Screen[] = ['login', 'register', 'forgot', 'onboarding']
// Admin screens (separate layout)
const ADMIN_SCREENS: Screen[] = ['admin', 'admin-question']


function App() {
  const [editingQuestion, setEditingQuestion] = useState<Question | undefined>()
  const [screen, setScreen] = useState<Screen>('login')
  const [user, setUser] = useState<User>(
    createUserProfile('Estudante', ''),
  )
  const [selectedSubject, setSelectedSubject] = useState<SubjectKey | undefined>(undefined)
  const [reviewAnswers, setReviewAnswers] = useState<AnswerRecord[]>([])
  const [reviewBack, setReviewBack] = useState<Screen>('home')
  const [selectedPhase, setSelectedPhase] = useState<{ id: string; questionsCount: number } | null>(null)
  const [lastActivityReward, setLastActivityReward] = useState<ActivityReward | null>(null)
  const [lastSimulation, setLastSimulation] = useState<{
    result: SimulationResult
    reward: ActivityReward
  } | null>(null)
  const [simulationConfig, setSimulationConfig] = useState({
    title: 'Simulado Rápido',
    questionsCount: 10,
    humanities: false,
  })

  const [ready, setReady] = useState(false)
  const [cloudError, setCloudError] = useState('')
  const [adminUid,setAdminUid]=useState('')
  const [rootUid,setRootUid]=useState('')
  const [questionRevision,setQuestionRevision]=useState(0)
  const [deleting,setDeleting]=useState(false)
  const verified=auth.currentUser?.uid===user.id && auth.currentUser?.emailVerified===true
  const isRoot=!!user.email && !!user.id && verified && rootUid===user.id
  const isAdmin=!!user.email && !!user.id && verified && (adminUid===user.id || isRoot)
  const nav = (s: Screen) => setScreen(ADMIN_SCREENS.includes(s) && !isAdmin ? 'home' : s)
  useEffect(()=>{
    setAdminUid('');setRootUid('')
    if(!ready || !user.email || !user.id) return
    const uid=user.id
    const stopAdmin=onSnapshot(doc(db,'admins',uid),s=>setAdminUid(s.exists() && s.data().enabled===true?uid:''),()=>setAdminUid(''))
    const stopRoot=onSnapshot(doc(db,'superadmins',uid),s=>setRootUid(s.exists() && s.data().enabled===true?uid:''),()=>setRootUid(''))
    const stopBlock=onSnapshot(doc(db,'blockedAccounts',uid),s=>{
      if(s.exists() && auth.currentUser?.uid===uid){
        setUser(createUserProfile('Estudante',''));setAdminUid('');setRootUid('');setScreen('login')
        setCloudError('Acesso suspenso. Procure a administração do Quizly.')
        void signOut(auth).catch(()=>{})
      }
    },()=>{})
    return ()=>{stopAdmin();stopRoot();stopBlock()}
  },[ready,user.id,user.email])
  useEffect(()=>{
    if(!ready || !user.email || !user.id) return
    return watchQuestions(isAdmin,()=>setQuestionRevision(n=>n+1),setCloudError)
  },[ready,user.id,user.email,isAdmin])
  useEffect(()=>{if(!isAdmin && ADMIN_SCREENS.includes(screen))setScreen('home')},[isAdmin,screen])

  useEffect(() => {
    let active = true
    restoreAccount().then(profile => {
      if (active && profile) { setUser(profile); setScreen('home') }
    }).catch(e => { if (active) setCloudError(e instanceof Error?e.message:'Não foi possível carregar a conta. Recarregue a página.') })
      .finally(() => { if (active) setReady(true) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!ready || !user.email || deleting) return
    const timer = setTimeout(() => {
      saveAuthenticatedUser(user).then(() => setCloudError('')).catch(() => setCloudError('Falha ao salvar progresso. Tente sair da conta para salvar novamente.'))
    }, 800)
    return () => clearTimeout(timer)
  }, [user, ready, deleting])

  useEffect(() => {
    document.documentElement.classList.toggle(
      'reduce-motion',
      user.preferences?.reduceAnimations ?? false,
    )
  }, [user.preferences?.reduceAnimations])

  async function handleLogin(email: string, password: string) {
    const authenticatedUser = await loginAccount(email, password)
    setUser(authenticatedUser)
    nav('home')
  }

  async function handleRegister(name: string, email: string, password: string) {
    const registeredUser = await registerAccount(name, email, password)
    setUser(registeredUser)
    nav('onboarding')
  }

  async function handleLogout() {
    try {
      await saveAuthenticatedUser(user)
      await logoutAccount()
      setUser(createUserProfile('Estudante', ''))
      setCloudError('')
      nav('login')
    } catch { setCloudError('Não foi possível salvar ou sair. Tente novamente.') }
  }

  async function handleDeleteAccount(password:string) {
    setDeleting(true)
    try {
      await deleteAuthenticatedAccount(password)
      setUser(createUserProfile('Estudante',''));setAdminUid('');setCloudError('');setScreen('register')
    } catch (e) {
      if(!auth.currentUser) {setUser(createUserProfile('Estudante',''));setScreen('login');setCloudError(e instanceof Error?e.message:'Exclusão pendente.')} 
      throw e
    } finally {setDeleting(false)}
  }

  if (!ready) return <div role="status">Carregando sua conta...</div>

  // ─── Auth / Onboarding ────────────────────────────────────────────
  if (AUTH_SCREENS.includes(screen)) {
    return (
      <div className="min-h-screen" style={{ background: C.bgDeep }}>
        {cloudError && <p role="alert" style={{color:"#f87171"}}>{cloudError}</p>}
        {screen === 'login' && <LoginScreen onNav={nav} onLogin={handleLogin} />}
        {screen === 'register' && <RegisterScreen onNav={nav} onRegister={handleRegister} />}
        {screen === 'forgot' && <ForgotScreen onNav={nav} />}
        {screen === 'onboarding' && (
          <OnboardingScreen
            user={user}
            onComplete={(profile) => {
              setUser(currentUser => ({ ...currentUser, ...profile }))
              nav('home')
            }}
          />
        )}
      </div>
    )
  }

  // ─── Admin layout ─────────────────────────────────────────────────
  if (isAdmin && ADMIN_SCREENS.includes(screen)) {
    return (
      <div className="min-h-screen" data-question-revision={questionRevision} style={{ background: '#060914' }}>
        {screen === 'admin' && <AdminDashboard isRoot={isRoot} onNav={nav} onEdit={question => {setEditingQuestion(question);nav('admin-question')}} />}
        {screen === 'admin-question' && <AdminQuestionForm onNav={nav} question={editingQuestion} />}
      </div>
    )
  }

  // ─── Main app layout ──────────────────────────────────────────────
  return (
    <div className="flex min-h-screen" style={{ background: C.bgDeep }}>
      {/* Desktop sidebar */}
      <Sidebar active={screen} onNav={nav} user={user} isAdmin={isAdmin} />

      {/* Content area */}
      <main
        className="flex-1 flex flex-col min-h-screen overflow-y-auto"
        style={{ paddingBottom: 'max(72px, calc(60px + env(safe-area-inset-bottom)))' }}
      >
        {cloudError && <p role="alert" style={{color:"#f87171"}}>{cloudError}</p>}
        <StudyFeedback user={user}/>
        {screen === 'home' && (
          <HomeScreen
            user={user}
            onNav={(nextScreen) => {
              if (nextScreen === 'question') { setSelectedPhase(null); setSelectedSubject(undefined) }
              nav(nextScreen)
            }}
          />
        )}

        {screen === 'journey' && (
          <JourneyScreen
            user={user}
            onNav={nav}
            onSelectSubject={(s) => setSelectedSubject(s)}
          />
        )}
        {screen === 'subject-map' && (
          <SubjectMapScreen
            key={selectedSubject}
            subject={selectedSubject ?? 'history'}
            user={user}
            onNav={nav}
            onStartPhase={(id, questionsCount) => {
              setSelectedPhase({ id, questionsCount })
              nav('question')
            }}
          />
        )}
        {screen === 'question' && (
          <QuestionScreen
            onNav={nextScreen => nav(nextScreen === 'subject-map' && !selectedPhase ? 'home' : nextScreen)}
            subject={selectedSubject}
            language={user.language}
            themeId={selectedPhase && selectedSubject ? themesBySubject[selectedSubject].find(theme => theme.phases.some(phase => phase.id === selectedPhase.id))?.id : undefined}
            questionsCount={selectedPhase?.questionsCount ?? 10}
            onComplete={(result) => {
              const outcome = applyActivityResult(user, result)
              setLastActivityReward(outcome.reward)
              setReviewAnswers((result.answers ?? []).filter(answer => !answer.correct))
              setReviewBack('phase-result')
              if (!selectedPhase) { setUser(outcome.user); return }
              const previous = user.journeyProgress?.[selectedPhase.id]
              setUser({ ...outcome.user, journeyProgress: { ...user.journeyProgress, [selectedPhase.id]: {
                completed: outcome.reward.stars >= 1 || previous?.completed === true,
                stars: Math.max(previous?.stars ?? 0, outcome.reward.stars),
                bestScore: Math.max(previous?.bestScore ?? 0, result.correct),
              } } })
            }}
          />
        )}
        {screen === 'review' && <ReviewScreen answers={reviewAnswers} onBack={() => nav(reviewBack)} />}
        {screen === 'phase-result' && <PhaseResultScreen onNav={nav} reward={lastActivityReward} />}

        {screen === 'essay-hub' && <EssayHubScreen user={user} onNav={nav} onUserChange={setUser} />}
        {screen === 'essay-write' && (
          <EssayWriteScreen
            user={user}
            onNav={nav}
            onSaveDraft={(text,themeId) => setUser(current => ({ ...current, essayDraft:themeId === 'saude-mental' ? text : current.essayDraft, essayDrafts:{...current.essayDrafts,[themeId]:text} }))}
            onSubmit={(essay) => {
              setUser(current => ({
                ...current,
                essayDraft: essay.themeId === 'saude-mental' ? '' : current.essayDraft,
                essayDrafts: {...current.essayDrafts,[essay.themeId ?? 'saude-mental']:''},
                essays: [essay, ...(current.essays ?? [])],
              }))
              nav('essay-hub')
            }}
          />
        )}

        {screen === 'simulations' && (
          <SimulationsScreen
            user={user}
            onReview={(answers) => {setReviewAnswers(answers);setReviewBack('simulations');nav('review')}}
            onNav={nav}
            onStart={(config) => {
              setSimulationConfig(config)
              nav('sim-run')
            }}
          />
        )}
        {screen === 'sim-run' && (
          <SimRunScreen
            onNav={nav}
            questionsCount={simulationConfig.questionsCount}
            humanities={simulationConfig.humanities}
            language={user.language}
            onComplete={(result) => {
              const outcome = applyActivityResult(user, result)
              setUser({
                ...outcome.user,
                simulationHistory: [
                  {
                    id: crypto.randomUUID(),
                    type: simulationConfig.title,
                    correct: result.correct,
                    total: result.total,
                    answered: result.questionsAnswered ?? result.total,
                    elapsedSeconds: result.elapsedSeconds,
                    answers: result.answers,
                    completedAt: new Date().toISOString(),
                  },
                  ...(user.simulationHistory ?? []),
                ],
              })
              setLastSimulation({ result, reward: outcome.reward })
              setReviewAnswers(result.answers ?? [])
              setReviewBack('sim-result')
            }}
          />
        )}
        {screen === 'sim-result' && (
          <SimResultScreen
            onNav={(nextScreen) => {
              if (nextScreen === 'question') {
                setSelectedPhase(null)
                const weakest = Object.entries(lastSimulation?.result.bySubject ?? {}).filter(([,stats]) => stats && stats.questionsAnswered > 0).sort(([,a],[,b]) => (a!.correctAnswers / a!.questionsAnswered) - (b!.correctAnswers / b!.questionsAnswered))[0]
                setSelectedSubject(weakest?.[0] as SubjectKey | undefined)
              }
              nav(nextScreen)
            }}
            simulation={lastSimulation}
          />
        )}

        {screen === 'performance' && <PerformanceScreen user={user} onNav={nav} />}
        {screen === 'ranking' && <RankingScreen user={user} onNav={nav} onUserChange={setUser} />}

        {screen === 'profile' && <ProfileScreen user={user} onUserChange={setUser} onNav={nav} />}
        {screen === 'settings' && (
          <SettingsScreen
            user={user}
            onUserChange={setUser}
            onLogout={handleLogout}
            onDeleteAccount={handleDeleteAccount}
            isAdmin={isAdmin}
            onNav={nav}
          />
        )}
      </main>

      {/* Mobile bottom nav */}
      {!['question','sim-run','essay-write'].includes(screen) && <BottomNav active={screen} onNav={nav} />}
    </div>
  )
}

export default App
