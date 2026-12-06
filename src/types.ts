export type Screen =
  | 'login' | 'register' | 'forgot'
  | 'onboarding'
  | 'home'
  | 'journey' | 'subject-map' | 'question' | 'phase-result'
  | 'essay-hub' | 'essay-write'
  | 'simulations' | 'sim-run' | 'sim-result'
  | 'performance'
  | 'ranking'
  | 'profile' | 'avatar-shop'
  | 'settings' | 'review'
  | 'admin' | 'admin-question'

export type SubjectKey = 'history' | 'geography' | 'philosophy' | 'sociology' | 'language'

export type League = 'bronze' | 'silver' | 'gold' | 'diamond' | 'master'

export type AvatarCategory = 'hair' | 'clothes' | 'accessories' | 'frames'

export interface AvatarConfig {
  hair: string
  clothes: string
  accessories: string
  frames: string
}

export interface UserStats {
  questionsAnswered: number
  correctAnswers: number
  activitiesCompleted: number
  bestCorrectStreak: number
  perfectActivities: number
  totalStars: number
  bySubject?: Partial<Record<SubjectKey, SubjectStats>>
}

export interface SubjectStats {
  questionsAnswered: number
  correctAnswers: number
}

export interface ActivityResult {
  answers?: AnswerRecord[]
  correct: number
  total: number
  bestCorrectStreak: number
  questionsAnswered?: number
  participationXp?: number
  bySubject?: Partial<Record<SubjectKey, SubjectStats>>
}

export interface SimulationResult extends ActivityResult {
  wrong: number
  skipped: number
  elapsedSeconds: number
}

export interface ActivityReward {
  correct: number
  total: number
  stars: number
  xp: number
  answerCoins: number
  achievementCoins: number
  totalCoins: number
  unlockedAchievements: string[]
}

export interface User {
  id?: string
  schoolYear?: string
  friends?: string[]
  rankingOptIn?: boolean
  activityLog?: { date: string; xp: number }[]
  essayLessons?: number[]
  name: string
  email: string
  level: number
  xp: number
  coins: number
  streak: number
  lastStudyDate?: string
  league: League
  language: 'english' | 'spanish'
  course?: string
  university?: string
  avatar?: AvatarConfig
  ownedAvatarItems?: Partial<Record<AvatarCategory, string[]>>
  stats?: UserStats
  unlockedAchievements?: string[]
  journeyProgress?: Record<string, JourneyPhaseProgress>
  preferences?: UserPreferences
  essayDraft?: string
  essayDrafts?: Record<string, string>
  essayThemeId?: string
  essays?: EssaySubmission[]
  simulationHistory?: SimulationHistory[]
}

export interface JourneyPhaseProgress {
  completed: boolean
  stars: number
  bestScore: number
}

export interface UserPreferences {
  sound: boolean
  music: boolean
  reduceAnimations: boolean
  notifications: boolean
  dailyReminder: boolean
}

export interface EssaySubmission {
  themeId?: string
  title?: string
  checklist?: string[]
  id: string
  text: string
  wordCount: number
  submittedAt: string
}

export interface SimulationHistory {
  answers?: AnswerRecord[]
  id: string
  type: string
  correct: number
  total: number
  answered: number
  elapsedSeconds: number
  completedAt: string
}

export interface QuestionOption {
  id: string
  text: string
}

export interface Question {
  themeId?: string
  language?: 'english' | 'spanish'
  origin?: 'original' | 'inspired' | 'custom'
  referenceUrl?: string
  competency?: string
  skill?: string
  status?: 'draft' | 'review' | 'published' | 'archived'
  id: string
  subject: SubjectKey
  theme: string
  subtheme: string
  difficulty: 'easy' | 'medium' | 'hard'
  supportText?: string
  source?: string
  statement: string
  options: QuestionOption[]
  correct: string
  hint: string
  explanation: string
}

export interface AnswerRecord {
  question: Question
  selected: string | null
  correct: boolean
}

export interface Phase {
  id: string
  name: string
  number: number
  stars: number
  locked: boolean
  completed: boolean
  questionsCount: number
  isBoss?: boolean
}

export interface SubjectTheme {
  id: string
  name: string
  subject: SubjectKey
  phases: Phase[]
}

export interface NavCtx {
  subject?: SubjectKey
  themeId?: string
  phaseId?: string
}
