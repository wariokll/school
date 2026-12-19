import { createSchoolAudio } from '../audio'
import { useEffect, useRef, useState } from 'react'
import { createRun, runReducer, TASKS_PER_LESSON } from '../engine/run'
import { Board,getCard,postalLesson } from '../tasks/truth-check/scene'
import { blankProgress,readProgress,recordFinish,writeProgress } from '../storage/browser'
import { curriculum,getLesson } from '../content/curriculum'
import { rotateSignSchema,rotateSignTask,type Rotation } from '../tasks/rotate-sign'
import { routePathSchema,routePathTask,type RouteDirection } from '../tasks/route-path'
import { findChangeSchema,findChangeTask } from '../tasks/find-change'
import { lightSequenceSchema,lightSequenceTask,type LightId } from '../tasks/light-sequence'
import { sortMailSchema,sortMailTask } from '../tasks/sort-mail'
import { findStampsSchema,findStampsTask } from '../tasks/find-stamps'
import type { AgeMode,TaskContext } from '../engine/contracts'
import type { Progress } from '../storage/progress-schema'

function Jay() {
  return <svg className="jay" viewBox="0 0 300 240" aria-hidden="true">
    <path d="M37 180c36-7 80-7 127 4s82 2 113-13M64 206c27-3 46-3 74 1m79-3 28-5" fill="none" stroke="#fdedab" strokeWidth="5" strokeLinecap="round" opacity=".8"/>
    <path d="M46 159c36-21 75-20 99-15l-45 44z" fill="#1e4a4b" stroke="#213f43" strokeWidth="4"/>
    <path d="M93 151c-13-57 43-113 91-107l-17-23 32 19 13-9 13 16c27 11 39 36 34 56-3 16-18 17-28 25-35 41-89 66-131 38z" fill="#b9e2b9" stroke="#213f43" strokeWidth="4"/>
    <path d="M102 143c15-46 61-52 90-26-19 49-64 61-90 26z" fill="#5b985f" stroke="#213f43" strokeWidth="4"/>
    <path d="M116 139c16-16 32-19 56-16m-50 30c17-8 22-8 37-11" fill="none" stroke="#d4ecd0" strokeWidth="3" strokeLinecap="round"/>
    <path d="m248 89 29 13-30 12" fill="#f3a761" stroke="#213f43" strokeWidth="4" strokeLinejoin="round"/>
    <circle cx="221" cy="82" r="13" fill="#fffae9"/><circle cx="224" cy="83" r="6" fill="#253b3c"/>
    <path d="M164 167h45l-4 30h-46z" fill="#fbe4ae" stroke="#213f43" strokeWidth="4"/><path d="m163 169 19 17 26-18" fill="none" stroke="#213f43" strokeWidth="3"/>
    <circle cx="184" cy="185" r="5" fill="#bd6451"/>
    <path d="M59 68l5 8 9 2-7 6 1 11-8-5-9 5 2-11-8-6 10-2zM272 49l3 5 7 2-5 5v6l-5-3-6 3 1-7-5-4 7-2z" fill="#fbdb83"/>
  </svg>
}

function loadInitial() {
  try { return readProgress(window.localStorage) } catch { return {kind:'invalid'} as const }
}

export function App() {
  const [audio] = useState(()=>createSchoolAudio())
  const [hasVoice,setHasVoice] = useState(()=>audio.hasLocalVoice())
  const [spokenFeedback,setSpokenFeedback] = useState('')
  const [saved] = useState(loadInitial)
  const [progress,setProgress] = useState<Progress>(saved.kind==='ready' ? saved.progress : blankProgress())
  const [storageNotice, setStorageNotice] = useState(saved.kind==='invalid'||saved.kind==='unsupported')
  const [run,setRun] = useState(()=>createRun(postalLesson.id,progress.settings.mode))
  const runLive = useRef(run)
  const progressLive = useRef(progress)
  const leaveDialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [hint,setHint] = useState(false)
  const [answer,setAnswer] = useState<boolean|null>(null)
  const { task,card } = getCard(run.taskIndex, run.difficulty)
  const lesson=getLesson(run.lessonId)
  const current=lesson.tasks[run.taskIndex]
  const stamps=current?.genre==='find-stamps'?findStampsSchema.parse(current.config):null
  const parcel=current?.genre==='sort-mail'?sortMailSchema.parse(current.config):null
  const lights=current?.genre==='light-sequence'?lightSequenceSchema.parse(current.config):null
  const windows=current?.genre==='find-change'?findChangeSchema.parse(current.config):null
  const route=current?.genre==='route-path'?routePathSchema.parse(current.config):null
  const sign=current?.genre==='rotate-sign'?rotateSignSchema.parse(current.config):null
  const alternate=stamps||parcel||lights||windows||route||sign
  const context:TaskContext={mode:run.mode,difficulty:run.difficulty,attempt:run.attempt,signal:new AbortController().signal}

  useEffect(()=>{heading.current?.focus();audio.stop()},[audio,run.phase,run.taskIndex])
  useEffect(()=>audio.onVoicesChanged(()=>setHasVoice(audio.hasLocalVoice())),[audio])
  useEffect(()=>{audio.setEffectsEnabled(progress.settings.sound)},[audio,progress.settings.sound])

  function save(next: Progress) {
    progressLive.current=next
    setProgress(next)
    if (saved.kind==='invalid'||saved.kind==='unsupported') return
    try { writeProgress(window.localStorage,next) } catch { setStorageNotice(true) }
  }
  function apply(action: Parameters<typeof runReducer>[1]) {
    const prev = runLive.current
    const next = runReducer(prev,action)
    if(next===prev) return false
    runLive.current=next; setRun(next)
    if(prev.phase!=='complete' && next.phase==='complete' && next.stars!==null)
      save(recordFinish(progressLive.current,next.lessonId,next.stars))
    return true
  }
  function start(mode: AgeMode,id=postalLesson.id) {
    save({...progressLive.current,settings:{...progressLive.current.settings,mode}})
    runLive.current=createRun(id,mode)
    setHint(false); setAnswer(null); apply({type:'start'})
  }
  function nextCard() {
    setSpokenFeedback('')
    if(apply({type:'next',taskIndex:run.taskIndex})){ setHint(false); setAnswer(null) }
  }
  function submitAnswer(result:'correct'|'retry') {
    const changed=apply({type:'answer',taskIndex:run.taskIndex,result})
    if(changed)void audio.playCue(result==='correct'?'success':'retry')
    return changed
  }
  function pick(value: boolean) {
    if(submitAnswer(value===card.answer?'correct':'retry'))setAnswer(value)
  }
  function speakPrompt() {
    const words=alternate?current.instruction+'. '+current.hint:card.statement
    const result=audio.speak(words,result=>setSpokenFeedback(result==='error'?'Озвучить не получилось. Текст остаётся на экране.':''))
    setSpokenFeedback(result==='started'?'':'Локальный русский голос недоступен. Текст остаётся на экране.')
  }
  function backToMap() {
    leaveDialog.current?.close(); setHint(false); setAnswer(null); apply({type:'leave'})
  }
  function checkStamps(ids:readonly string[]) {
    if(!stamps)return
    const checked=findStampsTask.validate(stamps,ids,context)
    submitAnswer(checked.kind)
  }
  function checkTray(id:string) {
    if(!parcel)return
    submitAnswer(sortMailTask.validate(parcel,id,context).kind)
  }
  function checkLights(ids:readonly LightId[]) {
    if(!lights)return
    submitAnswer(lightSequenceTask.validate(lights,ids,context).kind)
  }
  function checkWindows(ids:readonly string[]) {
    if(!windows)return
    submitAnswer(findChangeTask.validate(windows,ids,context).kind)
  }
  function checkRoute(steps:readonly RouteDirection[]) {
    if(!route)return
    submitAnswer(routePathTask.validate(route,steps,context).kind)
  }
  function checkSign(angle:Rotation) {
    if(!sign)return
    submitAnswer(rotateSignTask.validate(sign,angle,context).kind)
  }
  const best = progress.completed[postalLesson.id]??0
  const second=curriculum[1]
  const stampBest=progress.completed[second.id]??0
  const third=curriculum[2],sortBest=progress.completed[third.id]??0
  const fourth=curriculum[3],memoryBest=progress.completed[fourth.id]??0
  const fifth=curriculum[4],windowsBest=progress.completed[fifth.id]??0
  const sixth=curriculum[5],routeBest=progress.completed[sixth.id]??0
  const seventh=curriculum[6],turnBest=progress.completed[seventh.id]??0
  return <div className="course">
    <header className="course-header">
      <span className="wordmark"><span aria-hidden="true">✦</span> Почта островов ветра</span>
      <span className="series" aria-label={'Дней занятий подряд: '+progress.streak.days}>✧ {progress.streak.days} <span>дн.</span></span>
    </header>
    <details className="course-audio"><summary>Звук</summary><div>
      <button type="button" className="quiet" aria-pressed={progress.settings.sound} onClick={()=>{
        const current=progressLive.current
        save({...current,settings:{...current.settings,sound:!current.settings.sound}})
      }}>{progress.settings.sound?'Звуковые сигналы включены':'Звуковые сигналы выключены'}</button>
      {hasVoice?<button type="button" className="quiet" aria-pressed={progress.settings.narration} onClick={()=>{
        const current=progressLive.current
        save({...current,settings:{...current.settings,narration:!current.settings.narration}})
        if(current.settings.narration)audio.stop()
      }}>{progress.settings.narration?'Озвучка включена':'Озвучка выключена'}</button>:<p>Локального русского голоса нет. Все инструкции видны на экране.</p>}
    </div></details>
    {storageNotice && <p className="storage-note" role="status">Не удалось сохранить прогресс на этом устройстве. Занятие можно пройти, прежние данные не изменятся.</p>}
    <main>
      {run.phase==='intro' && <div className="map">
        <section className="map-lead" aria-labelledby="map-title">
          <div className="map-copy"><span className="eyebrow">ПЕРВАЯ ДОСТАВКА</span>
            <h1 id="map-title" ref={heading} tabIndex={-1}>Отправляемся<br/>на Причал меток</h1>
            <p>{postalLesson.intro}</p>
          </div><Jay/>
        </section>
        <section className="island-card" aria-labelledby="intro-title">
          <span className="island-number" aria-hidden="true">01</span>
          <div className="island-info"><div className="eyebrow dark">ПРИЧАЛ МЕТОК · ВВОДНОЕ ЗАНЯТИЕ</div>
            <h2 id="intro-title">{postalLesson.title}</h2><p>8 карточек · около 5 минут · без таймера</p>
            {best>0 && <p className="best">Лучший результат: {best} из 3 звёзд</p>}
          </div>
          <div className="level-select" aria-label="Начальная сложность">
            <button type="button" className="primary" onClick={()=>start('junior')}>Играть<span>6–7 лет</span></button>
            <button type="button" className="secondary" onClick={()=>start('senior')}>Играть<span>8–10 лет</span></button>
          </div>
        </section>
        <section className="island-card" aria-labelledby="stamp-title">
          <span className="island-number" aria-hidden="true">02</span>
          <div className="island-info"><div className="eyebrow dark">ПРИЧАЛ МЕТОК · УРОК 1</div>
            <h2 id="stamp-title">{second.title}</h2><p>{best?'Проверь форму и рисунок почтовых марок.':'Откроется после вводного занятия.'}</p>
            {stampBest>0 && <p className="best">Лучший результат за «Форму марки»: {stampBest} из 3 звёзд</p>}
          </div>
          {best>0 && <div className="level-select"><button className="primary" type="button" onClick={()=>start(progress.settings.mode,second.id)}>Играть: Форма марки</button></div>}
        </section>
        <section className="island-card" aria-labelledby="sort-title">
          <span className="island-number" aria-hidden="true">03</span>
          <div className="island-info"><div className="eyebrow dark">ПРИЧАЛ МЕТОК · УРОК 2</div>
            <h2 id="sort-title">{third.title}</h2><p>{stampBest?'Найди нужный лоток для посылки.':'Откроется после урока «Форма марки».'}</p>
            {sortBest>0 && <p className="best">Лучший результат за «Сверяем адреса»: {sortBest} из 3 звёзд</p>}
          </div>
          {stampBest>0 && <div className="level-select"><button className="primary" type="button" onClick={()=>start(progress.settings.mode,third.id)}>Играть: Сверяем адреса</button></div>}
        </section>
        <section className="island-card" aria-labelledby="light-title">
          <span className="island-number" aria-hidden="true">04</span>
          <div className="island-info"><div className="eyebrow dark">ДВОР ФОНАРЕЙ · УРОК 1</div>
            <h2 id="light-title">{fourth.title}</h2><p>{best?'Проверь, как ты запоминаешь порядок маячков.':'Откроется после вводного занятия.'}</p>
            {memoryBest>0 && <p className="best">Лучший результат за «Два маячка»: {memoryBest} из 3 звёзд</p>}
          </div>
          {best>0 && <div className="level-select"><button className="primary" type="button" onClick={()=>start(progress.settings.mode,fourth.id)}>Играть: Два маячка</button></div>}
        </section>
        <section className="island-card" aria-labelledby="window-title">
          <span className="island-number" aria-hidden="true">05</span>
          <div className="island-info"><div className="eyebrow dark">ДВОР ФОНАРЕЙ · УРОК 2</div>
            <h2 id="window-title">{fifth.title}</h2><p>{memoryBest?'Посмотри, что поменялось в окнах.':'Откроется после урока «Два маячка».'}</p>
            {windowsBest>0 && <p className="best">Лучший результат за «Кто погас»: {windowsBest} из 3 звёзд</p>}
          </div>
          {memoryBest>0 && <div className="level-select"><button className="primary" type="button" onClick={()=>start(progress.settings.mode,fifth.id)}>Играть: Кто погас</button></div>}
        </section>
        <section className="island-card" aria-labelledby="route-title">
          <span className="island-number" aria-hidden="true">06</span>
          <div className="island-info"><div className="eyebrow dark">ТРОПЫ МЕЛЬНИЦ · УРОК 1</div>
            <h2 id="route-title">{sixth.title}</h2><p>{best?'Проведи почтальона от причала к ящику.':'Откроется после вводного занятия.'}</p>
            {routeBest>0 && <p className="best">Лучший результат за «Клетка за клеткой»: {routeBest} из 3 звёзд</p>}
          </div>
          {best>0 && <div className="level-select"><button className="primary" type="button" onClick={()=>start(progress.settings.mode,sixth.id)}>Играть: Клетка за клеткой</button></div>}
        </section>
        <section className="island-card" aria-labelledby="turn-title">
          <span className="island-number" aria-hidden="true">07</span>
          <div className="island-info"><div className="eyebrow dark">ТРОПЫ МЕЛЬНИЦ · УРОК 2</div>
            <h2 id="turn-title">{seventh.title}</h2><p>{routeBest?'Поверни свою табличку так, чтобы она совпала с образцом.':'Откроется после урока «Клетка за клеткой».'}</p>
            {turnBest>0 && <p className="best">Лучший результат за «Поверни табличку»: {turnBest} из 3 звёзд</p>}
          </div>
          {routeBest>0 && <div className="level-select"><button className="primary" type="button" onClick={()=>start(progress.settings.mode,seventh.id)}>Играть: Поверни табличку</button></div>}
        </section>
        <p className="map-caption">♥ Без аккаунта. Результаты остаются на этом устройстве.</p>
      </div>}
      {run.phase==='playing' && <section className="session" aria-labelledby="card-title">
        <div className="session-top">
          <button type="button" className="quiet" onClick={()=>leaveDialog.current?.showModal()}>← На карту</button>
          <progress aria-label="Карточки занятия" value={run.taskIndex+1} max={TASKS_PER_LESSON}/>
          <span className="fraction" aria-label={`Карточка ${run.taskIndex+1} из ${TASKS_PER_LESSON}`}>{run.taskIndex+1}/{TASKS_PER_LESSON}</span>
        </div>
        <div className="task-card">
          <p className="eyebrow dark">{run.taskIndex===0?'РАЗМИНКА':'ПОЧТОВАЯ КАРТОЧКА'}</p>
          <p className="instruction">{alternate?current.instruction:task.instruction}</p>
          <h1 id="card-title" ref={heading} tabIndex={-1}>{stamps?'Найди подходящие марки':parcel?'Найди лоток для посылки':lights?'Повтори порядок огней':windows?'Проверь, какие окна изменились':route?'Проложи маршрут':sign?'Поверни табличку как на образце':card.statement}</h1>
          {alternate?<div key={current.id} className="stamp-panel" inert={run.feedback==='correct'}>
             {stamps?findStampsTask.render(stamps,context,checkStamps):parcel?sortMailTask.render(parcel,context,checkTray):lights?lightSequenceTask.render(lights,context,checkLights):windows?findChangeTask.render(windows,context,checkWindows):route?routePathTask.render(route,context,checkRoute):sign?rotateSignTask.render(sign,context,checkSign):null}
          </div>:<>
          {card.rule && <p className="rule">{card.rule}</p>}
          <Board items={card.board} arrows={task.id==='path'||task.id==='order'}/>
          <div className="answers">
            {([true,false] as const).map(value=><button type="button" key={String(value)}
              disabled={run.feedback==='correct'} className={'answer'+(answer===value?' answer--picked':'')}
              onClick={()=>pick(value)}><span aria-hidden="true">{value?'✓':'≠'}</span>{value?'Правда':'Ложь'}</button>)}
          </div></>}
          <div className="feedback" aria-live="polite">
            {run.feedback==='correct' ? <p><strong>Верно!</strong> {stamps?'Ты отметил все подходящие марки.':parcel?'Этот лоток подходит для посылки.':lights?'Огни загорелись в нужном порядке.':windows?'Найдены все изменившиеся окна.':route?'Почтальон добрался до ящика.':sign?'Клетки совпали с образцом.':card.why}</p> :
              run.feedback==='retry' || hint ? <p><strong>{run.feedback==='retry'?'Попробуй ещё раз.':'Подсказка.'}</strong> {stamps?findStampsTask.hint(stamps,context):parcel?sortMailTask.hint(parcel,context):lights?lightSequenceTask.hint(lights,context):windows?findChangeTask.hint(windows,context):route?routePathTask.hint(route,context):sign?rotateSignTask.hint(sign,context):card.hint}</p> :
              <p>{run.taskIndex===0?'На разминке можно сразу открыть подсказку.':'Выбирай без спешки.'}</p>}
          </div>
          <div className="task-controls">
            {hasVoice&&progress.settings.narration&&<button className="quiet" type="button" onClick={speakPrompt}>Послушать инструкцию</button>}
            {spokenFeedback&&<p role="status">{spokenFeedback}</p>}
            {run.feedback==='correct'
              ? <button className="primary" type="button" onClick={nextCard}>{run.taskIndex===TASKS_PER_LESSON-1?'К результату':'Дальше →'}</button>
              : <button className="secondary" type="button" onClick={()=>{apply({type:'hint',taskIndex:run.taskIndex});setHint(true)}}>✦ Подсказка</button>}
          </div>
        </div>
      </section>}
      {run.phase==='complete' && <section className="celebration" aria-labelledby="result-title">
        <Jay/><p className="eyebrow dark">ПЕРВАЯ ДОСТАВКА</p>
        <h1 id="result-title" ref={heading} tabIndex={-1}>Почта доставлена!</h1>
        <div className="stars" aria-label={(run.stars??0)+' из 3 звёзд'}>
          {Array.from({length:3},(_,i)=><span aria-hidden="true" key={i}>{i<(run.stars??0)?'★':'☆'}</span>)}
        </div>
        <p>Наклейка «Первая доставка» в твоей коллекции.</p>
        <div className="result-actions"><button type="button" className="primary" onClick={backToMap}>На карту</button>
          <button type="button" className="secondary" onClick={()=>start(run.mode,run.lessonId)}>Играть ещё</button></div>
      </section>}
    </main>
    <dialog ref={leaveDialog} className="leave-modal" aria-labelledby="leave-title">
      <h2 id="leave-title">Вернуться на карту?</h2>
      <p>Эту попытку нужно будет начать заново. Звёзды за прошлые занятия сохранятся.</p>
      <div className="result-actions">
        <button type="button" className="primary" autoFocus onClick={()=>leaveDialog.current?.close()}>Продолжить</button>
        <button type="button" className="secondary" onClick={backToMap}>Вернуться</button>
      </div>
    </dialog>
  </div>
}
