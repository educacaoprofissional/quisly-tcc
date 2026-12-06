import ts from '../node_modules/typescript/lib/typescript.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root=new URL('../src/',import.meta.url), out=new URL('../node_modules/.cache/quisly-checks/',import.meta.url);
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(new URL('package.json',out),'{"type":"module"}');
for(const file of ['auth.ts','progress.ts','data.ts','questionBank.ts','content/enem.ts']) {
 const code=ts.transpileModule(fs.readFileSync(new URL(file,root),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from '(\.\.?\/[^']+)'/g,(_,name)=>`from '${name}.js'`);
 const destination=new URL(file.replace(/\.ts$/,'.js'),out);fs.mkdirSync(path.dirname(fileURLToPath(destination)),{recursive:true});fs.writeFileSync(destination,code);
}
const memory=new Map();globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};
const auth=await import(new URL('auth.js',out));
const {getQuestionBank,selectQuestions,saveQuestion}=await import(new URL('questionBank.js',out));
const {applyActivityResult}=await import(new URL('progress.js',out));
const {themesBySubject}=await import(new URL('data.js',out));
const bank=getQuestionBank();assert.equal(bank.length,65);assert.equal(new Set(bank.map(q=>q.id)).size,65);
for(const q of bank){assert.equal(q.options.length,5);assert.equal(new Set(q.options.map(o=>o.id)).size,5);assert.equal(new Set(q.options.map(o=>o.text)).size,5);assert.ok(q.options.some(o=>o.id===q.correct));assert.ok(q.hint&&q.explanation);}
for(const language of ['english','spanish']) {
 for(const [subject,themes] of Object.entries(themesBySubject)) for(const theme of themes){const questions=selectQuestions({subject,themeId:theme.id,language,count:15});assert.ok(questions.length>=3);assert.equal(new Set(questions.map(q=>q.id)).size,questions.length);assert.ok(questions.every(q=>q.themeId===theme.id));}
 const simulation=selectQuestions({count:45,language});assert.equal(simulation.length,45);assert.equal(new Set(simulation.map(q=>q.id)).size,45);assert.ok(simulation.every(q=>q.subject!=='language'||q.language===language));
}
assert.ok(selectQuestions({count:30,humanities:true}).every(q=>q.subject!=='language'));
saveQuestion({...bank[0],status:'archived'});assert.equal(getQuestionBank().length,64);assert.equal(getQuestionBank(true).length,65);
saveQuestion({...bank[0],status:'draft'});assert.equal(getQuestionBank().length,64);
saveQuestion({...bank[0],status:'published'});assert.equal(getQuestionBank().length,65);
const user=await auth.registerAccount('Teste','teste@example.com','teste123');
await assert.rejects(()=>auth.registerAccount('Duplicada','TESTE@example.com','teste123'));
await assert.rejects(()=>auth.registerAccount(' ','outra@example.com','teste123'));
await assert.rejects(()=>auth.loginAccount('teste@example.com','incorreta'));
const code=await auth.createRecoveryCode('teste123');assert.equal(code.length,32);
await assert.rejects(()=>auth.resetLocalPassword(user.email,'codigo-invalido','nova123'));
await auth.resetLocalPassword(user.email,code,'nova123');assert.equal(auth.getAuthenticatedUser(),null);
await assert.rejects(()=>auth.loginAccount(user.email,'teste123'));
await auth.loginAccount(user.email,'nova123');await assert.rejects(()=>auth.resetLocalPassword(user.email,code,'outra123'));
const first=applyActivityResult(user,{correct:3,total:3,bestCorrectStreak:3,bySubject:{history:{questionsAnswered:3,correctAnswers:3}}});
assert.equal(first.reward.stars,3);assert.equal(first.user.xp,30);assert.equal(user.xp,0);assert.equal(first.user.activityLog.length,1);
const second=applyActivityResult(first.user,{correct:0,total:3,bestCorrectStreak:0,bySubject:{history:{questionsAnswered:3,correctAnswers:0}}});
assert.equal(second.reward.achievementCoins,0);assert.equal(second.user.stats.questionsAnswered,6);assert.equal(second.user.streak,1);
auth.saveAuthenticatedUser({...second.user,essayDrafts:{'inclusao-digital':'Texto de teste'},essayLessons:[0],friends:['amigo'],simulationHistory:[{id:'sim',type:'Rápido',correct:1,total:1,answered:1,elapsedSeconds:3,completedAt:new Date().toISOString(),answers:[{question:bank[0],selected:bank[0].correct,correct:true}]}]});
auth.logoutAccount();const saved=await auth.loginAccount(user.email,'nova123');assert.equal(saved.essayDrafts['inclusao-digital'],'Texto de teste');assert.equal(saved.simulationHistory[0].answers[0].question.id,bank[0].id);
console.log('PASSOU: 65 questões válidas (60 novas), 15 temas, dois idiomas, simulados de 45 itens sem repetição, filtro de Humanas, publicação/arquivamento, cadastro, login, recuperação de uso único, recompensas, sequência e persistência.');
// Fase 2: cache de questões online e cálculo demonstrativo de classificação.
const {setOnlineQuestionBank}=await import(new URL('questionBank.js',out));
setOnlineQuestionBank([{id:bank[0].id,status:'archived'}]);assert.equal(getQuestionBank().length,64);
setOnlineQuestionBank([{...bank[0],status:'published'}]);assert.equal(getQuestionBank().length,65);
const rankingCode=ts.transpileModule(fs.readFileSync(new URL('rankingData.ts',root),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
fs.writeFileSync(new URL('rankingData.js',out),rankingCode);
const {weekKey,rankingData,rankingAlias}=await import(new URL('rankingData.js',out));
assert.equal(weekKey(new Date('2026-12-07T02:59:59Z')),'2026-11-30');
assert.equal(weekKey(new Date('2026-12-07T03:00:00Z')),'2026-12-07');
assert.deepEqual(Object.keys(rankingData({...user,xp:30,activityLog:[{date:new Date().toISOString(),xp:30}]})).sort(),['league','week','weeklyXp','xp']);
assert.equal(rankingData({...user,xp:30,activityLog:[{date:new Date().toISOString(),xp:30}]}).weeklyXp,30);
assert.equal(rankingAlias('abcdefghijkl'),'Jogador abcdefgh');
console.log('PASSOU: cache online, arquivamento, semana de Brasília e campos mínimos do ranking.');
