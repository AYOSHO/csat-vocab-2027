(() => {
  const modules = window.QUIZ_MODULES || [];
  const app = document.querySelector('#app');
  const storeKey = 'yurisma-csat-vocab-progress-v1';
  const letters = ['①', '②', '③', '④', '⑤'];
  let progress = readProgress();
  let session = null;

  function readProgress() {
    try { return JSON.parse(localStorage.getItem(storeKey)) || {}; }
    catch { return {}; }
  }
  function saveProgress() {
    localStorage.setItem(storeKey, JSON.stringify(progress));
  }
  function moduleProgress(id) {
    return progress[id] || { seen: [], wrong: [] };
  }
  function shuffle(items) {
    const a = [...items];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function wordClass(entry) {
    const word = entry.word.toLowerCase();
    const definition = entry.definition.toLowerCase();
    const verbs = new Set(['gain an edge','rely upon','wipe clean']);
    const nouns = new Set(['competitive advantage','genetic line','close-up','monopoly']);
    const adverbs = new Set(['for its own sake']);
    if (verbs.has(word)) return 'verb';
    if (nouns.has(word)) return 'noun';
    if (adverbs.has(word)) return 'adverb';
    if (definition.startsWith('to ')) return 'verb';
    if (word.endsWith('ly')) return 'adverb';
    if (definition.startsWith('in a way ') || definition.startsWith('as can be ') || definition.startsWith('inevitably ') || definition.startsWith('approximately ') || definition.startsWith('naturally, ') || definition.startsWith('one after another, ') || definition.startsWith('in terms of ')) return 'adverb';
    if (/^(a|an|the)\b/.test(definition) || definition.startsWith('something ') || definition.startsWith('behavior ') || definition.startsWith('the act ') || definition.startsWith('a person ') || definition.startsWith('the power ') || definition.startsWith('the state ')) return 'noun';
    if (/^(related to|not likely to|able to|unable to|having |created to|designed or trained|interesting and |very |clear and |complete and |basic and |necessary or |not equal |not enough |known and accepted|believed or accepted|centered on|lower in rank|showing small|forceful and |producing more money|traditional or )/.test(definition)) return 'adjective';
    return 'adjective';
  }
  function answerClass(item, entry) {
    const beforeBlank = item.stem.split(/_{4,}/)[0].trim();
    const afterBlank = item.stem.split(/_{4,}/).slice(1).join('_').trim();
    if (/\b(to|can|could|will|would|should|must|may)\s*$/i.test(beforeBlank)) return 'verb';
    if (/\b(help|helps|helped)\s+(?:it\s+)?$/i.test(beforeBlank)) return 'verb';
    if (/^\s+[a-z]+\b/i.test(afterBlank) && /\b(a|an|the|very|more|less)\s*$/i.test(beforeBlank)) return 'adjective';
    return wordClass(entry);
  }
  function prepareItems(mod, items, wordPool = mod.words, strictSameClass = false) {
    return items.map(item => {
      const answerEntry = mod.words.find(w => w.word === item.answer);
      const targetClass = answerEntry ? answerClass(item, answerEntry) : null;
      const pool = wordPool.filter(w => w.word.toLowerCase() !== item.answer.toLowerCase());
      const sameClass = targetClass ? shuffle(pool.filter(w => wordClass(w) === targetClass)) : [];
      const otherClass = shuffle(pool.filter(w => !targetClass || wordClass(w) !== targetClass));
      const distractors = (strictSameClass ? sameClass : [...sameClass, ...otherClass]).slice(0, 4).map(w => w.word);
      return { ...item, choices: shuffle([item.answer, ...distractors]) };
    });
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function progressFor(mod) {
    const p = moduleProgress(mod.id);
    return Math.min(100, Math.round((new Set(p.seen).size / mod.count) * 100));
  }
  function renderHome() {
    session = null;
    const totalQuestions = modules.reduce((n, m) => n + m.count, 0);
    const done = modules.reduce((n, m) => n + new Set(moduleProgress(m.id).seen).size, 0);
    const missed = modules.reduce((n, m) => n + moduleProgress(m.id).wrong.length, 0);
    app.innerHTML = `
      <section class="hero">
        <div>
          <p class="eyebrow">YURISMA · 실전수능 어휘</p>
          <h1>27학년도 수능<br>단어 연습</h1>
          <p class="hero-copy">시험 문항별 단어 리스트로 풀어보는 객관식 퀴즈입니다.<br>문장과 뜻 단서를 함께 읽고, 정답 하나를 골라보세요.</p>
        </div>
        <div class="hero-stat"><strong>${done}<small> / ${totalQuestions}</small></strong><span>푼 문제 · 오답 ${missed}개</span></div>
      </section>
      <section aria-labelledby="module-title">
        <div class="section-heading">
          <div><h2 id="module-title">문항별 단어 리스트</h2><p>원하는 수능 문항을 선택해 시작하세요.</p></div>
          <span class="question-count">${modules.length} SETS · ${totalQuestions} QUESTIONS</span>
        </div>
        <div class="module-grid">
          ${modules.map(m => `
            <article class="module-card">
              <div class="module-no">${m.id}</div>
              <div class="module-info">
                <h3>${m.title}</h3>
                <p>${m.count}개 어휘 문제 · 진행 ${progressFor(m)}%</p>
                <div class="module-progress"><span style="width:${progressFor(m)}%"></span></div>
              </div>
              <button class="module-action" data-start="${m.id}">풀기 <span aria-hidden="true">→</span></button>
            </article>`).join('')}
        </div>
        <div class="home-actions">
          <button class="primary-button" data-start-all>전체 문항 섞어 풀기</button>
          <button class="secondary-button" data-review ${missed ? '' : 'disabled'}>오답 ${missed}개 다시 풀기</button>
        </div>
      </section>`;
    app.querySelectorAll('[data-start]').forEach(button => button.addEventListener('click', () => startModule(Number(button.dataset.start))));
    app.querySelector('[data-start-all]').addEventListener('click', startAll);
    app.querySelector('[data-review]').addEventListener('click', event => { if (!event.currentTarget.disabled) startReview(); });
  }
  function startModule(id) {
    const mod = modules.find(m => m.id === id);
    if (!mod) return;
    session = { title: mod.title, module: mod, items: prepareItems(mod, mod.items), index: 0, correct: 0, review: false };
    renderQuestion();
  }
  function startAll() {
    const allWords = [...new Map(modules.flatMap(mod => mod.words).map(entry => [entry.word.toLowerCase(), entry])).values()];
    const items = modules.flatMap(mod => prepareItems(mod, mod.items, allWords, true).map(item => ({...item, module:mod})));
    session = { title: '전체 문항', module: null, items: shuffle(items), index: 0, correct: 0, review: false };
    renderQuestion();
  }
  function startReview() {
    const items = [];
    modules.forEach(mod => {
      const ids = new Set(moduleProgress(mod.id).wrong);
      if (ids.size) items.push(...prepareItems(mod, mod.items.filter(item => ids.has(item.id))).map(item => ({...item,module:mod})));
    });
    if (!items.length) return renderHome();
    session = { title: '오답 복습', module: null, items: shuffle(items), index: 0, correct: 0, review: true };
    renderQuestion();
  }
  function currentModule(item) { return item.module || session.module; }
  function renderQuestion() {
    if (!session || session.index >= session.items.length) return renderResult();
    const item = session.items[session.index];
    const mod = currentModule(item);
    const count = session.items.length;
    const chosen = session.index + 1;
    app.innerHTML = `
      <div class="quiz-shell">
        <div class="quiz-top">
          <button class="back-button" data-home>← 문항 선택</button>
          <span class="quiz-label">${escapeHtml(session.title)}${session.review ? '' : ` · ${mod.title}`}</span>
        </div>
        <div class="quiz-progress" aria-label="진행률"><span style="width:${Math.round(((chosen-1)/count)*100)}%"></span></div>
        <section class="question-card">
          <div class="question-meta"><span class="question-chip">수능 ${mod.id}번 단어</span><span class="question-count">${chosen} / ${count}</span></div>
          <h2>빈칸에 들어갈 알맞은 단어는?</h2>
          <p class="stem">${escapeHtml(item.stem).replace(/_{4,}/g, '<span class="blank">________</span>')}</p>
          <div class="clue-box"><strong>뜻 단서</strong>${escapeHtml(item.clue)}</div>
          <div class="choices" role="group" aria-label="정답 선택">
            ${item.choices.map((word,index)=>`<button class="choice" data-choice="${index}"><span class="choice-letter">${letters[index]}</span><span class="choice-word">${escapeHtml(word)}</span><span></span></button>`).join('')}
          </div>
          <div class="feedback" role="status"></div>
          <div class="question-footer"><span class="score-note">선택지를 누르면 정답과 뜻을 확인할 수 있어요.</span><button class="primary-button next-button" data-next>다음 문제 <span aria-hidden="true">→</span></button></div>
        </section>
      </div>`;
    app.querySelector('[data-home]').addEventListener('click', renderHome);
    app.querySelectorAll('[data-choice]').forEach(button => button.addEventListener('click', () => answer(item, mod, Number(button.dataset.choice))));
    app.querySelector('[data-next]').addEventListener('click', () => { session.index++; renderQuestion(); });
  }
  function answer(item, mod, choiceIndex) {
    const correct = item.choices[choiceIndex] === item.answer;
    const p = moduleProgress(mod.id);
    if (!p.seen.includes(item.id)) p.seen.push(item.id);
    if (correct) {
      session.correct++;
      p.wrong = p.wrong.filter(id => id !== item.id);
    } else if (!p.wrong.includes(item.id)) p.wrong.push(item.id);
    progress[mod.id] = p;
    saveProgress();
    app.querySelectorAll('[data-choice]').forEach((button,index) => {
      const word = item.choices[index];
      button.disabled = true;
      if (word === item.answer) button.classList.add('correct');
      if (index === choiceIndex && !correct) button.classList.add('wrong');
    });
    const feedback = app.querySelector('.feedback');
    feedback.className = `feedback show ${correct ? 'is-correct' : 'is-wrong'}`;
    feedback.innerHTML = `<strong>${correct ? '정답입니다.' : `아쉬워요. 정답은 ${escapeHtml(item.answer)}입니다.`}</strong>${escapeHtml(item.definition)}`;
    app.querySelector('.score-note').textContent = correct ? '잘했어요. 다음 문제로 넘어가세요.' : '정답과 단서를 확인한 뒤 다음 문제로 넘어가세요.';
    app.querySelector('[data-next]').classList.add('show');
  }
  function renderResult() {
    const total = session.items.length;
    const score = session.correct;
    const rate = Math.round((score / total) * 100);
    app.innerHTML = `
      <section class="result-card">
        <div class="result-icon" aria-hidden="true">✓</div>
        <p class="eyebrow">${escapeHtml(session.title)} 완료</p>
        <h2>한 세트 끝!</h2>
        <div class="result-score">${score}<small> / ${total}</small></div>
        <p>정답률 ${rate}% · 틀린 문제는 오답 복습에 모아두었습니다.</p>
        <div class="result-actions">
          <button class="primary-button" data-again>다시 풀기</button>
          <button class="secondary-button" data-home>문항 선택</button>
        </div>
      </section>`;
    app.querySelector('[data-home]').addEventListener('click', renderHome);
    app.querySelector('[data-again]').addEventListener('click', () => {
      if (session.review) startReview();
      else if (session.module) startModule(session.module.id);
      else startAll();
    });
  }
  renderHome();
})();
