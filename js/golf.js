/* 골프: 기존 노트 + 날짜별 개인 레슨 + 영상. 운동 overlay와 분리해 보존. */
window.GolfHub = (() => {
  const KEY = 'ptgolf_learning_v1';
  const content = window.GolfContent;
  const keyMessage=id=>window.SourceReviews?.keyMessage(id)||content.keyMessages?.[id];
  let api, current, state, loadError = false, unsubscribe;
  const empty = () => ({lessons: [], questions: [], focus: [], videoNotes: {}});
  const validState = value => !!value && ['lessons','questions','focus'].every(k => Array.isArray(value[k])) && !!value.videoNotes && typeof value.videoNotes === 'object' && !Array.isArray(value.videoNotes);
  let persistence;
  try {
    persistence = window.Persistence?.open(KEY, {defaults:empty, validate:value=>validState(value)&&(!window.Persistence.validators?.[KEY]||window.Persistence.validators[KEY](value))});
    const raw = persistence ? null : localStorage.getItem(KEY);
    state = persistence ? persistence.read() : raw ? JSON.parse(raw) : empty();
    if (!validState(state) || (persistence && !persistence.status().ok)) throw new Error('invalid golf data');
  } catch { state = empty(); loadError = true; }
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = () => 'g_' + crypto.randomUUID();
  const isVideoDeleted = id => (content.removedVideoIds||[]).includes(id) || (state.deletedVideoIds || []).includes(id) || !!Store.isDeleted?.('video',id);
  const videoNote = id => state.videoNotes[id] || {};
  const isArchived = id => videoNote(id).archived ?? (content.archivedVideoIds||[]).includes(id);
  const allVideos = () => content.videos.filter(v=>!isVideoDeleted(v.id)).map(v=>window.ReferenceCopy?.golf(v)||v);
  const videos = () => allVideos().filter(v=>!isArchived(v.id));
  const isSeen=id=>videoNote(id).seen===true;
  const seenMatches=v=>current?.golfSeen==='unseen'?!isSeen(v.id):current?.golfSeen==='seen'?isSeen(v.id):true;
  const listedVideos = () => (current?.golfArchive==='only' ? allVideos().filter(v=>isArchived(v.id)) : videos()).filter(seenMatches);
  const archiveBadge = v => isArchived(v.id)?'<span class="g-archive-badge">보관</span>':'';
  const videoTitle = v => videoNote(v.id).title || v.title;
  const displayVideo = v => v ? {...v,title:videoTitle(v)} : v;
  const lessons = () => [...new Map([...content.lessons, ...state.lessons].map(l => [l.id,l])).values()].sort((a,b) => b.date.localeCompare(a.date));
  const notes = () => Store.getByPart('golf');
  const topics = id => content.noteTopics[id] || [];
  const video = id => displayVideo(allVideos().find(v => v.id === id || content.sourceIdFor(v) === id || (v.alternateSources||[]).some(a=>a.id===id)));
  const activeVideo = id => { const v=video(id); return v&&!isArchived(v.id)?v:null; };
  const selectedClub = () => current?.golfClub || '';
  const clubMatches = v => !selectedClub() || content.clubFor(v).value===selectedClub();
  function clubBadge(v) {
    const review=content.clubFor(v);
    return `<span class="g-club-badge" data-club="${e(review.value)}" title="${e(review.reason)}">${e(content.clubLabels[review.value])}</span>`;
  }
  function archiveFilter(view=current) {
    const only=view.golfArchive==='only',count=allVideos().filter(v=>isArchived(v.id)).length;
    return `<button type="button" class="g-btn g-archive-filter" data-g="archive-filter">${only?'‹ 연습 영상':'보관영상 · '+count}</button>`;
  }
  function clubLinks(view,list,pathOverride,compact=false,extraCount=0) {
    const path=pathOverride||(view.golfTab==='key-messages'?'#golf/key-messages':view.golfTab==='video-favorites'?'#golf/video-favorites':view.golfTab==='screen'?'#golf/screen':view.golfGroup?groupHref(view.golfGroup):'#golf/group/all');
    const options=[['','전체'],...Object.entries(content.clubLabels)];
    return `<nav class="g-club-filters${compact?" g-quick-clubs":""}" aria-label="클럽 적용 필터">${options.map(([value,label])=>{
      const params=[['golfQuery',view.golfQuery],['golfTopic',view.golfTopic],['golfClub',value],['golfArchive',view.golfArchive],['cat',view.cat],['sourceId',view.sourceId],['sourceKind',view.sourceKind]].filter(([,v])=>v).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
      const count=value?list.filter(v=>content.clubFor(v).value===value).length:list.length+extraCount;
      if((compact||value==="unknown")&&value&&count===0&&selectedClub()!==value)return '';
      return `<a data-g-club="${value}" href="${e(path+(params?'?'+params:''))}" ${selectedClub()===value?'aria-current="page"':''}>${label} <small>${count}</small></a>`;
    }).join('')}</nav>`;
  }
  function clubFilters(view,list,pathOverride) {
    return clubLinks(view,list,pathOverride)+clubExtras(view);
  }
  function clubExtras(view){
    return `${archiveFilter(view)}<p class="g-club-help">공통 적용은 아이언과 드라이버에 같은 동작을 적용하는 영상입니다. 여러 클럽은 종류별 비교나 복수 시범, 동작 중심은 클럽을 특정하기 어려운 자세·그립 설명입니다.</p>`;
  }
  function preserveClubLinks(html) {
    if(!selectedClub()&&current?.golfArchive!=='only')return html;
    return html.replace(/<a\b[^>]*>/g,tag=>tag.replace(/href="(#golf\/(?:group\/[a-z0-9-]+|videos(?:\/[A-Za-z0-9_-]+)?|video-favorites|key-messages)(?:\?[^"<>]*)?)"/,(_,value)=>{
      if(value.startsWith('#golf/group/channel?'))return 'href="'+value+'"';
      const [route,query]=value.replace(/&amp;/g,'&').split('?');let params=(query||'').split('&').filter(Boolean);
      const set=(key,value)=>{params=params.filter(p=>!p.startsWith(key+'='));params.push(key+'='+encodeURIComponent(value));};
      if(selectedClub()&&!tag.includes('data-g-club='))set('golfClub',selectedClub());
      if(current?.golfArchive==='only')set('golfArchive','only');
      return 'href="'+e(route+(params.length?'?'+params.join('&'):''))+'"';
    }));
  }

  const lesson = id => lessons().find(l => l.id === id);
  const source = (kind,id) => kind === 'videos' ? video(id) : kind === 'lessons' ? lesson(id) : Store.getById(id);
  const sourceTitle = (kind,id) => { const x = source(kind,id); return x?.title || x?.name || '원본 항목'; };
  const relatedVideos = id => {
    const note = Store.getById(id);
    return note ? content.relatedFor(note,{topics:topics(id),videoIds:relatedLessons(id).flatMap(l=>l.videoIds||[])}).filter(item=>!isVideoDeleted(item.video.id)&&!isArchived(item.video.id)).map(item=>({...item,video:window.ReferenceCopy?.golf(item.video)||item.video})) : [];
  };
  const relatedLessons = id => lessons().filter(l => (l.noteIds || []).includes(id));
  const stamp = () => new Date().toISOString();
  const dateLabel = value => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric'}).format(new Date(value)) : '날짜 미확인';
  const registrationDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
  function summaryMeta(v){
    const date=summaryDate(v);
    const active=current?.golfGroup==='channel'&&current.cat===v.channel;
    const channel=!v.channel?'':active?'<bdi class="g-video-channel">'+e(v.channel)+'</bdi>':
      '<a class="g-video-channel" href="#golf/group/channel?cat='+encodeURIComponent(v.channel)+'&amp;golfSeen='+(current?.golfSeen||'unseen')+'" aria-label="'+e(v.channel)+' 등록 영상 보기"><bdi>'+e(v.channel)+'</bdi></a>';
    return channel||date?'<span class="g-video-meta">'+channel+date+'</span>':'';
  }
  function summaryDate(v){
    const stamp=Date.parse(v.addedAt);
    if(!Number.isFinite(stamp))return '';
    const day=registrationDate.format(stamp),label=v.originalAddedAt?'재등록':'등록';
    return '<time class="g-registration" datetime="'+day+'" title="앱 '+label+'일 · '+day+'">'+label+' '+day.slice(2).replaceAll('-','.')+'</time>';
  }
  const publishedLabel = v => `<time datetime="${e(v.publishedAt||'')}" title="YouTube 공개일 · 한국 시간">공개 ${e(dateLabel(v.publishedAt))}</time>`;
  const addedLabel = v => `<time datetime="${e(v.addedAt||'')}" title="${v.originalAddedAt ? `앱 재등록일 · 최초 등록 ${e(dateLabel(v.originalAddedAt))} · 한국 시간` : '앱 최초 등록일 · 한국 시간'}">${v.originalAddedAt ? '재등록' : '등록'} ${e(dateLabel(v.addedAt))}</time>${v.submissionCount>1?` · <span class="g-duplicate-count">중복 ${e(v.submissionCount)}회</span>`:''}`;
  function previousPersonalPractice() {
    const pin=content.personalPracticePin;if(!pin)return '';
    return `<section class="g-personal-priority g-previous-personal" aria-label="이전 개인 연습 감각"><div class="g-personal-priority-head"><h2>${e(pin.dateLabel)} · ${e(pin.club)} · 내 감각</h2><span>혼자 연습한 기록</span></div><ol>${pin.steps.map(step=>`<li>${e(step)}</li>`).join('')}</ol></section>`;
  }
  function lessonPracticeReference(l) {
    const ref=l?.practiceReference,v=ref&&activeVideo(ref.videoId);
    if(!v||!(l.videoIds||[]).includes(v.id))return '';
    return `<section class="g-lesson-video-focus" aria-label="10.30 레슨 힘 빼기 보강"><h3>${e(ref.title)}</h3><p class="g-meta">${e(v.channel)} · ${e(ref.range)}</p><p><b>우선할 감각</b> · ${e(ref.cue)}</p><h4>확인 3가지</h4><ul>${ref.checks.map(check=>`<li>${e(check)}</li>`).join('')}</ul><div class="g-daily-actions"><a data-video-source="${e(v.id)}" href="${e(sourceHref(v,e(ref.start)))}" target="_blank" rel="noopener noreferrer">▶ ${e(ref.range)} 참고</a><a href="${href('videos',v.id)}">영상 상세 ›</a></div><p class="g-meta">${e(ref.scope)}</p></section>`;
  }
  function personalPracticePin() {
    const l=lesson(content.pinnedLessonId),q=l?.quickReview;if(!q)return previousPersonalPractice();
    return `<section class="g-personal-priority g-lesson-priority" aria-labelledby="g-personal-priority-title"><div class="g-personal-priority-head"><h2 id="g-personal-priority-title">10.30 · 드라이버 레슨</h2><span>항상 먼저 · 반복 연습</span></div><p class="g-priority-feel"><b>${e(q.action)}</b></p><div class="g-priority-columns"><div><h3>연습 3단계</h3><ol>${q.steps.map(step=>`<li>${e(step)}</li>`).join('')}</ol></div><div><h3>확인 3가지</h3><ul>${q.checks.map(check=>`<li>${e(check)}</li>`).join('')}</ul></div></div><p class="g-priority-note">이번 개인 레슨의 교정 기준 · ‘0.1초 전’은 직전 이완 감각으로 참고</p><a href="#golf/lessons/${e(l.id)}">레슨 상세 ›</a> · <a href="#golf/notes">이전 내 감각 ›</a></section>${lessonPracticeReference(l)}`;
  }
  const pinnedSequenceSteps=['백스윙(일정구간 낮게 끌고 몸통 회전, 오른쪽 옆구리 밀착 여부 체크)','골반 회전(체중이동 + 타격자세 만들기)','임팩트에 집중','피니시 시에 채가 어깨 위를 넘기도록 힘 빼기(빈스윙으로 체크)'];
  function pinnedSequence(){return '<section class="g-pinned-sequence" aria-labelledby="g-pinned-sequence-title"><div class="g-pinned-sequence-head"><h2 id="g-pinned-sequence-title">스윙 순서</h2><span>고정 · 내 감각</span></div><ol>'+pinnedSequenceSteps.map(t=>'<li>'+e(t)+'</li>').join('')+'</ol></section>';}
  function change(fn) {
    if (loadError) { api.toast('저장된 골프 기록을 읽지 못했습니다. 기존 기록을 보호하기 위해 저장을 멈췄습니다.'); return false; }
    try {
      const next = JSON.parse(JSON.stringify(state)); fn(next);
      if (persistence) state = persistence.commit(next);
      else { localStorage.setItem(KEY, JSON.stringify(next)); state = next; }
      return true;
    } catch (error) {
      api.toast(error.code === 'CONFLICT' ? '다른 탭에서 같은 기록을 수정했습니다. 현재 입력은 유지하고 있습니다. 내용을 복사한 뒤 최신 기록을 확인해 주세요.' : '저장하지 못했습니다. 입력 내용을 복사해 보관해 주세요.');
      return false;
    }
  }
  function seenControl(v,detail=false){const seen=isSeen(v.id);return '<button type="button" class="g-seen-control'+(detail?' g-seen-detail':'')+'" data-g="toggle-seen" data-id="'+e(v.id)+'" aria-pressed="'+seen+'" aria-label="'+e(videoTitle(v))+' · '+(seen?'안 본 영상으로 바꾸기':'본 영상으로 바꾸기')+'"><span class="g-seen-label">'+(seen?'✓ 본 영상':'○ 안 본 영상')+'</span></button>';}
  function updateSeenButtons(){api?.app.querySelectorAll('.g-seen-control').forEach(b=>{const v=video(b.dataset.id);if(!v)return;const seen=isSeen(v.id);b.setAttribute('aria-pressed',String(seen));b.setAttribute('aria-label',videoTitle(v)+' · '+(seen?'안 본 영상으로 바꾸기':'본 영상으로 바꾸기'));const label=b.querySelector('.g-seen-label');if(label)label.textContent=seen?'✓ 본 영상':'○ 안 본 영상';});}
  function recordVideoOpen(id){const v=video(id);if(!v)return false;if(isSeen(v.id))return true;const saved=change(s=>{s.videoNotes[v.id]={...s.videoNotes[v.id],seen:true};});if(saved)updateSeenButtons();return saved;}
  function importOpenedVideos(ids){const list=[...new Set(ids)].map(video).filter(v=>v&&videoNote(v.id).seen===undefined);if(list.length)change(s=>{for(const v of list)s.videoNotes[v.id]={...s.videoNotes[v.id],seen:true};});}
  function refreshSeenList(){if(current?.golfSeen==='unseen'&&(!current.golfId||current.golfTab==='topic'))api.refresh();}
  function seenFilter(){
    const v=current||{},base=v.golfGroup?'#golf/group/'+encodeURIComponent(v.golfGroup):'#golf/'+(v.golfTab||'videos')+(v.golfId?'/'+encodeURIComponent(v.golfId):'');
    const modes=v.golfTab==='added'?[['unseen','안 본 영상만'],['all','전체']]:[['all','전체'],['unseen','안 본 영상만'],['seen','본 영상']];
    const links=modes.map(([mode,label])=>{const params=['golfClub','golfArchive','golfQuery','golfTopic','cat','sourceKind','sourceId'].filter(k=>v[k]).map(k=>k+'='+encodeURIComponent(v[k]));if(mode)params.push('golfSeen='+mode);return '<a data-g-seen="'+(mode||'all')+'" href="'+e(base+(params.length?'?'+params.join('&'):''))+'" '+((v.golfSeen||'unseen')===mode?'aria-current="page"':'')+'>'+label+'</a>';}).join('');
    return '<nav class="g-seen-filter" aria-label="영상 보기">'+links+'</nav><p class="g-seen-help">영상 열기 기준 · 표시를 눌러 변경</p>';
  }
  function preserveSeenLinks(html){
    if(!current?.golfSeen)return html;
    return html.replace(/<a\b[^>]*>/g,tag=>tag.includes('data-g-seen=')?tag:tag.replace(/href="(#golf\/(?:group\/[^?"<>]+|videos(?:\/[^?"<>]+)?|added|field|screen|video-favorites|key-messages|topic\/[^?"<>]+)(?:\?[^"<>]*)?)"/,(_,value)=>{const [path,query]=value.replace(/&amp;/g,'&').split('?'),parts=(query||'').split('&').filter(p=>p&&!p.startsWith('golfSeen='));const category=path.split('/').pop();
      const target=path.startsWith('#golf/group/')||['field','added','videos','screen'].includes(category);
      const changed=target && category!==(current.golfGroup||current.golfTab);
      if(changed && (['first','priority','demo','field','recommended','added','videos'].includes(category)||['first','priority','demo','field'].includes(current.golfGroup||current.golfTab)))return 'href="'+value+'"';
      if(current.golfSeen==='all'&&current.golfTab!=='added')return 'href="'+value+'"';
      parts.push('golfSeen='+current.golfSeen);return 'href="'+e(path+'?'+parts.join('&'))+'"';}));
  }
  function finishSaved(form,message) {
    let cleared=true;
    try { cleared=window.AppDrafts?.clear(form)!==false; } catch { cleared=false; }
    api.toast(cleared?message:'기록은 저장됐습니다. 초안을 정리하지 못해 이 화면을 유지합니다.');
    return cleared;
  }
  function go(tab='lessons',id=null,extra={}) { api.go('golf-hub',{part:'golf',golfTab:tab,golfId:id,golfGroup:null,...extra}); }
  function href(kind,id) { return kind === 'notes' ? '#exercise/' + encodeURIComponent(id) : '#golf/' + kind + '/' + encodeURIComponent(id); }
  const link = (kind,id,label) => `<a class="g-link" href="${href(kind,id)}">${e(label || sourceTitle(kind,id))} ›</a>`;
  const button = (action,label,attrs='') => `<button type="button" class="g-btn" data-g="${action}" ${attrs}>${e(label)}</button>`;
  const deleteButton = v => `<button type="button" class="g-delete-video" data-g="delete-video" data-id="${e(v.id)}" aria-label="${e(v.title)} · 삭제">삭제</button>`;
  const favoriteButton = v => {
    const favorite=!!videoNote(v.id).favorite;
    return `<button type="button" class="icon-btn fav ${favorite?'on':''}" data-g="favorite-video" data-id="${e(v.id)}" title="즐겨찾기" aria-label="${e(v.title)} · ${favorite?'즐겨찾기 해제':'즐겨찾기 추가'}" aria-pressed="${favorite}">${favorite?'★':'☆'}</button>`;
  };
  function deletionRequests() { return Store.getDeletionRequests?.('video') || []; }
  function pendingDeletions() {
    const pending=deletionRequests();
    if(!pending.length)return '';
    return `<section class="g-deletion-panel" aria-labelledby="g-deletion-title"><h2 id="g-deletion-title">삭제 요청 관리 <span>${pending.length}건</span></h2><p>이 기기에서는 숨겼습니다. 삭제만을 위한 새 버전은 만들지 않고, 삭제 건을 대화에서 알려주시면 지정한 대상을 전체 목록에 반영합니다. 메모는 보존됩니다.</p>${pending.map(request=>`<article class="g-deletion-item"><h3>${e(request.title)}</h3><p class="g-meta">요청 초안 보관됨 · 사이트 반영 여부는 GitHub에서 확인하세요.</p><div class="g-actions"><button type="button" class="g-btn" data-g="restore-video" data-id="${e(request.contentId)}">요청 취소 · 이 기기에 복원</button><button type="button" class="g-btn" data-g="resubmit-deletion" data-id="${e(request.id)}">GitHub 요청 열기 ↗</button></div></article>`).join('')}<p class="g-meta">이미 GitHub에 등록한 요청은 취소 버튼으로 닫히지 않습니다. 해당 요청도 직접 취소해 주세요.</p></section>`;
  }
  function requestVideoDeletion(id) {
    const v=video(id); if(!v)return;
    const item={kind:'video',contentId:v.id,title:v.title};
    api.confirmDeletion(item,()=>{
      if (!change(next => {
        next.deletedVideoIds = [...new Set([...(next.deletedVideoIds || []), v.id])];
        delete next.videoNotes[v.id];
      })) return;
      api.toast('이 기기에서 영상을 삭제했습니다.');
      go('videos');
    });
  }
  const chips = ts => `<div class="g-tags">${ts.map(t=>`<a href="#golf/topic/${encodeURIComponent(t)}" class="g-topic">${e(t)}</a>`).join('')}</div>`;
  const block = (title,body) => `<section class="g-section"><h2>${e(title)}</h2>${body}</section>`;
  const paras = text => `<p class="g-pre">${e(text)}</p>`;
  const practical = v => {
    const original=content.practicalFor(window.ReferenceCopy?.golf(v)||v),base=window.ReferenceCopy?.practical(original)||original,custom=videoNote(v.id);
    return {...base,...Object.fromEntries(['action','feel','check'].filter(key=>typeof custom[key]==='string'&&custom[key].trim()).map(key=>[key,custom[key]]))};
  };
  function practicalSummary(v) {
    const p=practical(v);
    const custom=videoNote(v.id);
    const pinned=v.id===content.practicePin?.id||!!v.soloPractice;
    const guide=content.practiceGuides?.[v.id];
    const scope=guide?'원본 구간 확인':content.evidenceFor(v).label;
    const caution=practicePriority(v.id)||v.backswingGuide?.caution||(!guide||p.kind!=='metadata'?p.caution:'');
    const rows=!pinned&&guide?practiceLines(v):(v.soloPractice||pinned)?
      [...['action','feel'].filter(key=>typeof custom[key]==='string'&&custom[key].trim()).map(key=>[key==='action'?'내가 수정한 방법':'내가 수정한 확인점',p[key]]),['레슨에서 확인',p.check]]:
      v.backswingGuide?[['좋은 기준',v.backswingGuide.criterion],['해보는 방법',p.action],['스스로 확인',p.feel],['레슨에서 확인',p.check]]:[[p.labels[0],p.action],[p.labels[1],p.feel],[p.labels[2],p.check]];
    return `<section class="g-practical-summary" aria-label="${e(v.title)} 적용 요약">
      <div class="g-practical-head"><h2>${pinned?'내 적용·레슨 질문':'한눈에 적용'}</h2><span>${e(scope)}</span></div>
      <dl>${rows.map(([label,text])=>`<div><dt>${e(label)}</dt><dd>${e(text)}</dd></div>`).join('')}</dl>
      ${pinned||!caution?'':`<p class="g-practical-caution">${e(caution)}</p>`}
    </section>`;
  }
  function sourceDetail(v) {
    const evidence=content.evidenceFor(v);
    if(v.sourceReview?.status==='private')return '<p class="g-source-status" role="status">'+e(v.sourceReview.reason)+'</p>'+ '<details class="g-source-detail"><summary>기존 요약 보기</summary>'+paras(v.summary)+'</details>';
    if(v.scopeReview)return '<details class="g-source-detail"><summary>분류 근거와 확인 구간 보기</summary><p>'+e(v.scopeReview.reason)+'</p><p class="g-meta">'+e(v.scopeReview.range)+' · '+e(v.scopeReview.basis)+'</p></details>';
    const body=evidence.kind==='metadata'
      ? paras(v.summary)
      : paras(v.summary)+`<ul>${v.points.map(point=>`<li>${e(point)}</li>`).join('')}</ul>`;
    return `<details class="g-source-detail"><summary>${e(evidence.heading)} 보기</summary><div>${body}${(v.alternateSources||[]).filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x.id)).map(x=>`<p><a href="https://www.youtube.com/watch?v=${x.id}" target="_blank" rel="noopener noreferrer">${e(x.label)} ↗</a></p>`).join('')}${v.classificationReview||v.sourceReview?`<p class="g-meta">${e(v.evidence)}</p>`:''}</div></details>`;
  }
  function noteSummary(note) {
    const summary=note.practicalSummary||{};
    return `<div class="g-note-summary"><div><b>오늘 한 가지</b><span>${e(summary.action||note.spec||'한 가지 감각을 정해 연습')}</span></div><div><b>느껴볼 것</b><span>${e(summary.feel||note.focus?.feel||'결과를 메모하고 레슨에서 확인')}</span></div></div>`;
  }
  const activeFocus = id => state.focus.filter(f => f.active && (!id || f.noteId === id) && Store.getById(f.noteId));
  const focusRow = f => `<div class="g-focus-item"><p>${e(f.text)}</p><div class="g-meta">${link('notes',f.noteId)} · 출처 ${link(f.kind,f.sourceId)}</div>${button('unpin','집중 항목 해제',`data-id="${e(f.id)}"`)}</div>`;
  const originalSourceUrl=v=>v.sourceUrl||'https://www.youtube.com/watch?v='+content.sourceIdFor(v);
  const sourceHref=(v,seconds)=>v.platform==='tiktok'&&v.localSource?'media/golf-videos/player.html?video='+encodeURIComponent(v.id)+(seconds===undefined?'':'&start='+seconds):originalSourceUrl(v)+(seconds===undefined?'':'&t='+seconds+'s');
  const sourceName=v=>v.platform==='tiktok'?'저장 영상':'YouTube 원본';
  const savedOptions=v=>v.localSource?'<div class="g-saved-options"><a href="'+e(v.localSource)+'" target="_blank" rel="noopener noreferrer">저장본 재생 ↗</a><a href="'+e(v.localSource)+'" download>저장본 받기 ↓</a></div>':'';
  function viewOptions(v,compact=false) {
    return `<div class="g-view-options ${compact?'g-view-compact':''}" role="group" aria-label="${e(v.title)} 원본 영상">
      <a class="g-view-option" href="${e(originalSourceUrl(v))}" target="_blank" rel="noopener noreferrer"><strong>${v.platform==='tiktok'?'TikTok 출처':'YouTube 원본'} ↗</strong></a>
    ${savedOptions(v)}</div>`;
  }
  const groupHref = id => id==='field'?'#golf/field':'#golf/group/' + encodeURIComponent(id);
  function videoGroups() {
    const groups=content.videoGroups;
    const remaining=videos().filter(v=>!content.videoGroupFor(v));
    return remaining.length?[...groups,{id:'other',title:'기타 영상',description:'새로 추가된 영상을 확인하세요.',videoIds:remaining.map(v=>v.id)}]:groups;
  }
  const librarySections = content.videoSections;
  const libraryPages=['all','recent','recommended','priority','first','demo',...librarySections.map(s=>s.id),...Object.keys(content.videoCollections)];
  const recommendedChannels=content.recommendedChannels||[{name:'하와이골프 [박형준프로]'},{name:'툭스장인 정용훈'}];
  const recommendedVideoIds=content.videos.filter(v=>recommendedChannels.some(c=>c.name===v.channel)||(content.recommendedVideoIds||[]).includes(v.id)).map(v=>v.id);
  const newestFirst=(a,b)=>(Date.parse(b.addedAt)||0)-(Date.parse(a.addedAt)||0);
  const batchIds=key=>[...new Set((content.referenceCollections||[]).flatMap(batch=>batch[key]||[]))];
  const priorityIds=batchIds('practice'),firstIds=batchIds('first');
  // 원본 등록 자료는 유지하고 앱에서 등록 제목을 기준으로 누락된 시범 태그를 보완한다.
  const hasDemoTag=v=>v.tags?.some(tag=>tag.includes('시범'));
  for(const video of content.videos){
    if(video.title?.includes('시범')&&!hasDemoTag(video)){
      video.tags=[...(video.tags||[]),'시범'];
    }
  }
  const demoIds=content.videos.filter(hasDemoTag).map(v=>v.id);
  const collectionFor=id=>id==='demo'?demoIds:id==='first'?firstIds:id==='priority'?priorityIds:id==='recommended'?recommendedVideoIds:content.videoCollections[id];
  const canonicalGroup = id => content.groupAliases[id] || id;
  const sectionFor = id => librarySections.find(section=>section.id===id||section.groups.includes(id));
  const groupIdsFor = id => librarySections.find(section=>section.id===id)?.groups || [id];
  const groupCount = ids => listedVideos().filter(v=>clubMatches(v)&&videoGroups().some(g=>ids.includes(g.id)&&g.videoIds.includes(v.id))).length;
  const leftArmFocusTitle = '왼팔 힘 빼기';
  function leftArmFocusLink() {
    return `<div class="g-actions"><a class="g-link" href="${groupHref('left-arm-relax')}">특별 연습 · ${leftArmFocusTitle} ›</a></div>`;
  }
  function videoGroupNav(selected,clubControls='') {
    const parent=sectionFor(selected),home=!selected;
    const title=parent?.title||({'left-arm-relax':leftArmFocusTitle,all:'전체 영상',recommended:'추천',priority:'우선 연습',first:'우선 노출',demo:'시범',recent:'최근 등록',favorites:'즐겨찾기',common:'여러 구간 연결',review:'미분류 · 사용자 판단',shots:'실전 샷',wood:'우드','short-game':'어프로치','pro-swings':'스윙 시범'}[selected])||'영상 모아보기';
    const subgroups=parent&&parent.groups.length>1?parent.groups.map(id=>videoGroups().find(g=>g.id===id)).filter(Boolean):[];
    const pin=selected!=='favorites'&&[null,'all','recent','common'].includes(selected)&&!current.golfTopic&&!(current.golfQuery||'').trim()?dailyPracticePin(true):'';
    return (subgroups.length?'<nav class="g-subsections" aria-label="'+e(parent.title)+' 하위 섹션"><a href="'+groupHref(parent.id)+'" '+(parent.id===selected?'aria-current="page"':'')+'>'+e(parent.title)+' 전체</a>'+subgroups.map((g,i)=>'<a href="'+groupHref(g.id)+'" '+(g.id===selected?'aria-current="page"':'')+'><span class="g-step-number">'+(i+1)+'</span>'+e(g.title)+' <small>'+groupCount([g.id])+'편</small></a>').join('')+'</nav>':'')+'<details class="g-category-tools"><summary>설명·필터·찾기'+(selectedClub()?' · '+e(content.clubLabels[selectedClub()]||selectedClub()):'')+'</summary>'+pin+'<div class="g-library-heading"><h2>영상 모아보기</h2><p>현재 레슨을 기준으로 필요한 자료를 골라 보세요.</p></div>'+
      clubControls+
      (home?'':'<nav class="g-breadcrumb" aria-label="현재 영상 위치"><a href="#golf/videos">영상</a><span aria-hidden="true">›</span><a href="'+(parent?groupHref(parent.id):selected==='favorites'?'#golf/video-favorites':groupHref(selected))+'">'+e(title)+'</a>'+(parent&&parent.id!==selected?'<span aria-hidden="true">›</span><span aria-current="page">'+e(videoGroups().find(g=>g.id===selected)?.title||'')+'</span>':'')+'</nav>')+filters(current)+'</details>';
  }

  function practiceFocus(g) {
    const p=g?.practice;if(!p?.today||!p?.check)return '';
    return `<dl class="g-practice-focus"><div><dt>오늘 할 것</dt><dd>${e(p.today)}</dd></div><div><dt>확인할 것</dt><dd>${e(p.check)}</dd></div></dl>`;
  }
  function practiceGuide(g,withTitle=false,title='') {
    const p=g?.practice;if(!p)return '';
    const sources=p.sourceIds.map(video).filter(Boolean);
    if(!sources.length)return '';
    const body=`<div class="g-practice-columns"><div><h3>연습 3단계</h3><ol>${p.steps.map(t=>`<li>${e(t)}</li>`).join('')}</ol></div><div><h3>확인 3가지</h3><ul>${p.checks.map(t=>`<li>${e(t)}</li>`).join('')}</ul></div></div><details class="g-practice-sources"><summary>안내 근거 영상 ${sources.length}편</summary>${sources.map(v=>link('videos',v.id)).join('')}</details>`;
    return `<section class="g-practice-guide" aria-label="${e(g.title)} 연습과 확인">${withTitle?`<h3 class="g-practice-title">${e(title||g.title)}</h3>`:''}${p.compact?`<p class="g-practice-cue"><b>우선할 감각</b> · ${e(p.cue)}</p>${p.scope?`<p class="g-meta">${e(p.scope)}</p>`:''}`:practiceFocus(g)}${body}</section>`;
  }
  function stagePractice() {
    const summary={backswing:'힘 빼고 기울기 유지',downswing:'지지 이동 → 회전',impact:'힘보다 편한 접촉','follow-through':'정한 크기로 편하게'};
    const cards=librarySections.map((section,index)=>{
      const title=String(index+1).padStart(2,'0')+' · '+section.title;
      const target='g-stage-'+section.id;
      const related=`<a class="g-link g-stage-videos" href="${groupHref(section.id)}">${e(section.title)} 관련 영상 ›</a>`;
      if(section.id==='backswing'){
        const v=video('2tam4sbJQtM');
        return v?.soloPractice?soloPractice(v,true).replace('class="g-solo-practice"','class="g-solo-practice g-stage-card"').replace('백스윙 · 혼자 연습 핵심',e(title)).replace('<section ',`<section id="${target}" tabindex="-1" `).replace('</section>',related+'</section>'):'';
      }
      return practiceGuide(videoGroups().find(g=>g.id===section.practiceGroup),true,title).replace('class="g-practice-guide"','class="g-practice-guide g-stage-card"').replace('<section ',`<section id="${target}" tabindex="-1" `).replace('</section>',related+'</section>');
    }).join('');
    return `<section class="g-stage-practice g-stage-overview" aria-label="스윙 네 구간"><h2>스윙 네 구간 · 연습과 확인</h2><nav class="g-stage-links" aria-label="구간별 연습 바로가기">${librarySections.map(s=>`<button type="button" data-g="stage-jump" aria-controls="g-stage-${e(s.id)}"><strong>${e(s.title)} ↓</strong><span>${e(summary[s.id])}</span></button>`).join('')}</nav><div class="g-stage-grid">${cards}</div></section>`;
  }
  function placement(v,compact=false) {
    const g=content.videoGroupFor(v);if(!g)return '';
    const s=sectionFor(g.id),metadata=content.evidenceFor(v).kind==='metadata';
    const club=content.clubFor(v);
    const shared=g.id==='common'?librarySections.filter(s=>(v.sharedSections||[]).includes(s.id)):[];
    return `<p class="g-placement"><a href="${groupHref(g.id)}">${e(s?s.title+' / '+g.title:g.title)}</a>${clubBadge(v)}${metadata?'<span>주제는 제목 기준 임시 분류</span>':''}</p>${compact?'':`<p class="g-club-note">적용 근거 · ${e(club.reason)}</p>`}${shared.length?`<nav class="g-related-groups" aria-label="이 여러 구간 영상의 관련 구간">${shared.map(s=>`<a href="${groupHref(s.id)}">${e(s.title)} ↗</a>`).join('')}</nav>`:''}${v.classificationReview?.status==='user-decision'?`<p class="g-review-memo"><b>검토 완료 · 사용자 판단 대기</b> ${e(compact?(v.classificationReview.shortReason||v.classificationReview.reason):v.classificationReview.reason)}</p>`:''}`;
  }
  const leftArmSteps=[
    {id:'H812yJ69XOA',title:'왼손 하프스윙',check:'왼팔로 밀지 않아도 헤드가 무게로 툭 내려오는지.'},
    {id:'gWcMsUxtyFU',title:'양손 L-to-L 하프스윙',check:'오른손을 다시 얹어도 왼팔이 굳지 않고 헤드가 지나가는지.'},
    {id:'o-CKjTv5u2c',title:'드라이버에 연결',check:'작은 빈스윙에서 팔꿈치가 부드럽게 접히고 펴지는지.'}
  ];
  function leftArmFocusCards(items, compact=false) {
    return leftArmSteps.map((step,index)=>{
      const v=items.find(item=>item.id===step.id);
      if(!v)return '';
      const chapter=v.chapters?.find(chapter=>chapter.title==='힘 빼는 방법');
      const playback=chapter?` <a class="g-link" data-video-source="${e(v.id)}" href="${e(sourceHref(v,chapter.start))}" target="_blank" rel="noopener noreferrer">8:36 힘 빼기부터 보기 ↗</a>`:'';
      if(compact)return `<li><a href="${href('videos',v.id)}"><strong>${index+1}. ${e(step.title)}</strong></a>${playback}<p class="g-meta">${e(step.check)}</p></li>`;
      return `<div><h3>${index+1}. ${e(step.title)}</h3><p class="g-meta"><strong>확인</strong> · ${e(step.check)}</p>${playback}${compactCard(v)}</div>`;
    }).join('');
  }
  // A new selection starts a new preference scope. Keep the old picks intact.
  const focusKey='ptgolf_today_picks_20270102';
  const lessonPicks=new Map([
    ['rVwvfivzyos',['출발','아이언 빈스윙 5회','배꼽과 그립 끝을 함께 돌려 허리 높이까지만 올리세요.','오른팔꿈치가 먼저 접히면 폭을 줄이세요.']],
    ['e9Qdk7xU5Z4',['이완','드라이버 하프스윙 5회','허리 높이로 반스윙하며 공에 닿기 훨씬 전부터 왼손 힘을 줄이세요.','공 앞에서 다시 꽉 쥐지 않고 헤드가 지나가나요?']],
    ['NRJIeKIw7c4',['하강','느린 빈스윙 5회','손목을 부드럽게 두고 팔이 허리까지 내려올 때 몸통 회전을 이어 가세요.','손이 몸 뒤에 갇히면 가슴을 조금 늦게 돌리세요.']],
    ['ww2CYf7myCI',['전환','드라이버 가볍게 5구','백스윙 끝에서 오른어깨가 공 쪽으로 덮이지 않게 채가 먼저 내려올 틈을 주세요.','왼어깨가 공 쪽으로 쏠리지 않고 타격 후 몸통이 계속 도나요?']],
    ['5f-Ctscz97c',['통과','한 손 3회 → 양손 5구','드라이버를 한 손으로 작게 흔들어 헤드 무게를 느낀 뒤 양손으로 왼팔을 넓게 보내세요.','손목을 억지로 돌리지 않아도 채가 반대 어깨로 넘어가나요?']]
  ]);
  const practiceClubs=['driver','iron','short','putter','wood'];
  function practicePool(){
    const ids=new Set(priorityIds);
    return videos().filter(v=>ids.has(v.id)).sort(newestFirst);
  }
  function picks(pool){
    let ids=[...lessonPicks.keys()];
    try{
      const saved=JSON.parse(localStorage.getItem(focusKey));
      if(Array.isArray(saved)&&saved.length>=3&&saved.length<=5)ids=saved;
    }catch{}
    const byId=new Map(pool.map(v=>[v.id,v]));
    if(ids.length===lessonPicks.size && ids.every(id=>lessonPicks.has(id)))ids=[...lessonPicks.keys()];
    const chosen=[...new Set(ids)].map(id=>byId.get(id)).filter(Boolean);
    for(const v of pool)if(chosen.length<3&&!chosen.includes(v))chosen.push(v);
    return chosen;
  }
  const practiceSource=(v,label=videoTitle(v))=>'<a class="today-source" data-video-source="'+e(v.id)+'" href="'+e(sourceHref(v))+'" target="_blank" rel="noopener noreferrer">'+e(label)+' ↗</a>';
  function focusPanel(){
    const pool=practicePool(),selected=picks(pool);
    const planned=selected.length===lessonPicks.size&&selected.every(v=>lessonPicks.has(v.id));
    const links=selected.map((v,i)=>{
      const drill=lessonPicks.get(v.id);
      if(!drill)return practiceSource(v);
      const [step,count,action,check]=drill;
      return '<div class="today-drill">'+practiceSource(v,(i+1)+'. '+step+' · '+count)+
        '<div><b>방법</b>'+e(action)+'</div><div><b>확인</b>'+e(check)+'</div></div>';
    }).join('');
    return '<div class="today-heading"><h3>집중 영상</h3><a href="#golf/group/priority">우선 연습 '+pool.length+'편 ›</a></div>'+
      (planned?'<p class="g-meta">11.11 개인 레슨 기준 · 권장 연습량<br>출발 → 이완 → 하강 → 전환 → 통과<br>② 왼손 힘 빼기와 ③ 자연스러운 하강에 집중하세요.</p>':'')+
      (links||'<p>현재 우선 연습 영상이 없습니다.</p>')+
      (pool.length>3?'<details class="today-picker"><summary>집중 영상 변경 · 3~5편</summary>'+
      [...selected,...pool.filter(v=>!selected.includes(v))].map(v=>'<label><input type="checkbox" value="'+e(v.id)+'" '+(selected.includes(v)?'checked':'')+'>'+e(videoTitle(v))+'</label>').join('')+
      '<div class="today-save"><span role="status">'+selected.length+'편 선택</span><button type="button" data-pick-save>저장</button></div></details>':'');
  }
  function clubPanel(id){
    const label=content.clubLabels[id],group=notes().filter(n=>n.category===label || id==='short'&&n.id==='golf_ironp');
    const related=lessons().filter(l=>group.some(n=>l.noteIds?.includes(n.id)));
    const list=videos().filter(v=>content.clubFor(v).value===id).sort(newestFirst);
    const priority=list.filter(v=>priorityIds.includes(v.id));
    const demo=list.filter(v=>demoIds.includes(v.id));
    const line=(kind,x,text)=>'<a href="'+e(href(kind,x.id))+'">'+e(x.title||x.name)+' ›</a>'+(text?'<p>'+e(text)+'</p>':'');
    return '<h4>개인 레슨</h4>'+(related.length?line('lessons',related[0],related[0].practiceCue||related[0].correction)+
      (related.length>1?'<details><summary>이전 레슨 '+(related.length-1)+'개</summary>'+related.slice(1).map(l=>line('lessons',l,l.practiceCue)).join('')+'</details>':''):'<p>연결된 레슨이 없습니다.</p>')+
      '<h4>내 감각</h4>'+(group.map(n=>line('notes',n,n.practicalSummary?.action||n.spec)).join('')||'<p>연결된 감각 노트가 없습니다.</p>')+
      '<h4>우선 연습</h4>'+(priority.slice(0,2).map(v=>practiceSource(v)).join('')||'<p>지정한 영상이 없습니다.</p>')+
      '<div class="today-links">'+(priority.length?'<a href="#golf/group/priority?golfClub='+id+'&amp;golfSeen=all">우선 연습 '+priority.length+'</a>':'')+
      (demo.length?'<a href="#golf/group/demo?golfClub='+id+'&amp;golfSeen=all">시범 '+demo.length+'</a>':'')+
      '<a href="#golf/videos?golfClub='+id+'&amp;golfSeen=all">'+e(label)+' 전체 '+list.length+'편 ›</a></div>';
  }
  function todayTools(){
    return '<div class="today-tools"><div class="today-clubs" role="group" aria-label="클럽별 연습">'+
      practiceClubs.map(id=>'<button type="button" aria-expanded="false" aria-controls="today-club" data-today-club="'+id+'">'+e(id==='short'?'어프로치':content.clubLabels[id])+'</button>').join('')+
      '</div><div id="today-club" hidden></div><div class="today-focus">'+focusPanel()+'</div>'+
      '<nav class="today-links" aria-label="연습 자료"><a href="#golf/field">실전</a><a href="#golf/group/demo">시범</a><a href="#golf/group/recommended">추천</a></nav></div>';
  }
  function bindToday(root){
    root.addEventListener('change',ev=>{
      const box=ev.target.closest('.today-picker');
      if(box)box.querySelector('[role=status]').textContent=box.querySelectorAll('input:checked').length+'편 선택';
    });
    root.addEventListener('click',ev=>{
      const club=ev.target.closest('[data-today-club]');
      if(club){
        const show=club.getAttribute('aria-expanded')!=='true',panel=root.querySelector('#today-club');
        root.querySelectorAll('[data-today-club]').forEach(b=>b.setAttribute('aria-expanded',String(show&&b===club)));
        panel.hidden=!show;
        panel.innerHTML=show?clubPanel(club.dataset.todayClub):'';
      }
      const save=ev.target.closest('[data-pick-save]');
      if(!save)return;
      const panel=save.closest('.today-focus'),ids=[...panel.querySelectorAll('input:checked')].map(x=>x.value);
      if(ids.length<3||ids.length>5){api.toast('3~5편을 선택하세요.');return;}
      try{localStorage.setItem(focusKey,JSON.stringify(ids));}catch{api.toast('선택을 저장하지 못했습니다.');return;}
      panel.innerHTML=focusPanel();
      panel.scrollIntoView({block:'nearest'});
      api.toast('집중 영상 '+ids.length+'편을 저장했습니다.');
    });
  }


  function finalLessonPracticeNow() {
    const plan=content.finalLessonPractice;
    const source=lesson(plan.lessonId);
    if(!source)return todayTools();
    const rows=plan.steps.map((step,index)=>{
      const v=activeVideo(step.videoId);
      if(!v)return '';
      const seconds=Math.floor(step.start);
      const time=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      const stage={0:'backswing',1:'downswing',2:'impact',4:'follow-through'}[step.criterion];
      return `<li data-criterion="${step.criterion+1}"${stage?` id="g-stage-${stage}" tabindex="-1"`:''}><a href="${href('videos',v.id)}"><strong>${index+1}. ${e(step.title)}</strong></a><p class="g-meta">${e(step.check)}</p><a class="g-link" data-video-source="${e(v.id)}" href="${e(sourceHref(v,step.start))}" target="_blank" rel="noopener noreferrer">${time} · ${e(videoTitle(v))} ↗</a>${step.note?`<p class="g-meta">${e(step.note)}</p>`:''}</li>`;
    }).join('');
    return `<section class="g-section g-left-arm-pin g-final-lesson-practice g-stage-overview" aria-labelledby="g-final-practice-title"><h2 id="g-final-practice-title">오늘 연습</h2><nav class="today-links" aria-label="골프 자료"><a href="#golf/lessons">레슨</a><a href="#golf/notes">감각 노트</a><a href="#golf/videos">영상</a><a href="#golf/screen">스크린</a></nav><p class="today-cue"><b>빈스윙 한 번에 한 가지</b><br>몸통으로 가볍게 시작하세요. 다음 스윙에서는 공을 맞히기 훨씬 전에 왼손 힘을 풀어 보세요.</p><nav class="today-links" aria-label="스윙 단계"><a href="#golf/now?stage=backswing" data-g="stage-jump" aria-controls="g-stage-backswing">백스윙</a><a href="#golf/now?stage=downswing" data-g="stage-jump" aria-controls="g-stage-downswing">다운스윙</a><a href="#golf/now?stage=impact" data-g="stage-jump" aria-controls="g-stage-impact">임팩트</a><a href="#golf/now?stage=follow-through" data-g="stage-jump" aria-controls="g-stage-follow-through">팔로우</a></nav>${todayTools()}<h3>11.11 마지막 레슨 · 연습 순서와 추천 영상</h3><p class="g-meta">백스윙 → 일찍 왼손 이완 → 편안한 하강 → 임팩트 → 넓은 통과. 한 번에 한 가지씩 확인하세요.</p><ol class="g-final-practice-steps" style="list-style:none;padding:0">${rows}</ol><a class="g-link" href="${href('lessons',source.id)}">마지막 레슨의 다섯 가지 기준 보기 ›</a></section>`;
  }
  const recommendedChannel=()=>recommendedChannels.find(c=>c.name===current?.cat)?.name||'';
  function channelFilters(){
    const selected=recommendedChannel();
    const options=['',...recommendedChannels.map(c=>c.name)];
    return '<nav class="g-channel-filter" aria-label="추천 채널">'+options.map(name=>{
      const params=new URLSearchParams({golfSeen:current.golfSeen||'unseen'});
      if(name)params.set('cat',name);
      return '<a href="#golf/group/recommended?'+e(params.toString())+'" '+(selected===name?'aria-current="page"':'')+'>'+e(name||'추천 전체')+'</a>';
    }).join('')+'</nav>';
  }
  function recommendedGuide() {return '<details class="g-category-guide g-recommendation-guide"><summary>추천 기준</summary><p>사용자 우선 채널과 직접 지정한 영상입니다. 원래 분류도 유지합니다.</p><ul class="g-recommended-sources">'+recommendedChannels.map(c=>'<li>'+(c.url?'<a href="'+e(c.url)+'" target="_blank" rel="noopener noreferrer">'+e(c.name)+' 채널 ↗</a>':e(c.name))+(c.site?' · <a href="'+e(c.site)+'" target="_blank" rel="noopener noreferrer">원본에 연결된 사이트 ↗</a>':'')+'</li>').join('')+'</ul></details>';}
  function groupedVideos(list,selected) {
    const collection=collectionFor(selected);
    if(selected==='priority'||selected==='first'||selected==='demo'){
      const title=selected==='demo'?'시범':selected==='first'?'우선 노출':'우선 연습';
      const items=collection.map(id=>list.find(v=>v.id===id)).filter(Boolean);
      return '<section class="g-video-section g-'+selected+'"><h2>'+title+' <small>'+items.length+'편</small></h2>'+threeLineList(videoSummaryRows(items))+(items.length?'':'<p role="status">현재 조건에 맞는 '+title+' 영상이 없습니다.</p>')+'</section>';
    }
    if(selected==='recommended'){
      const channel=recommendedChannel();
      const items=collection.map(id=>list.find(v=>v.id===id))
        .filter(v=>v&&(!channel||v.channel===channel));
      return '<section class="g-video-section g-recommended"><h2>추천 <small>'+items.length+'편</small></h2>'+threeLineList(videoSummaryRows(items))+(items.length?'':'<p role="status">현재 조건에 맞는 추천 영상이 없습니다.</p>')+'</section>';
    }
    if(selected==='left-arm-relax'){
      const items=collection.map(id=>list.find(v=>v.id===id)).filter(Boolean);
      return `<section class="g-video-section"><h2>${leftArmFocusTitle} <small>${items.length}편</small></h2>${threeLineList(videoSummaryRows(items))}${items.length?`<details class="g-category-guide"><summary>연습 순서·확인</summary><ol>${leftArmFocusCards(items,true)}</ol></details>`:'<p class="g-muted">조건에 맞는 영상이 없습니다.</p>'}</section>`;
    }
    const shared=sectionFor(selected)?list.filter(v=>content.videoGroupFor(v)?.id==='common'&&[...(v.sharedSections||[]),...(v.sharedGroups||[])].includes(selected)):[];
    // Collect before sorting so a later subgroup can supply the newest video.
    const combined=new Map();
    const sharedIds=new Set(shared.map(v=>v.id));
    const groupsHtml=videoGroups().filter(g=>!selected||collection||['all','recent'].includes(selected)||groupIdsFor(selected).includes(g.id)).map(g=>{
      const items=g.videoIds.map(id=>list.find(v=>v.id===id&&(!collection||collection.includes(v.id)))).filter(Boolean);
      if(!items.length)return '';
      for(const v of items)combined.set(v.id,v);
      const focused=!!sectionFor(selected),rep=items.find(v=>v.id===g.videoIds[0]);
      const guide=focused?(rep?.id==='2tam4sbJQtM'?practiceFocus(g)+soloPractice(rep,true):practiceGuide(g)):'';
      const related=focused?(g.relatedGroups||[]).map(id=>videoGroups().find(x=>x.id===id)).filter(Boolean):[];
      return `<section class="g-video-section" aria-labelledby="g-group-${e(g.id)}"><header><h2 id="g-group-${e(g.id)}">${e(g.title)} <span>${items.length}편</span></h2>${(!selected||selected!==g.id)?`<a href="${groupHref(g.id)}">이 항목 연습하기 ›</a>`:''}</header>${chips([...new Set(items.flatMap(v=>v.tags||[]))])}${guide?`<details class="g-category-guide"><summary>연습 방법·확인</summary>${guide}</details>`:''}${related.length?`<nav class="g-related-groups" aria-label="함께 확인할 구간">${related.map(x=>`<a href="${groupHref(x.id)}">함께 확인 · ${e(x.title)} ›</a>`).join('')}</nav>`:''}</section>`;
    }).join('');
    const empty=selected==='review'&&!groupCount(['review'])?'<section class="g-video-section"><h2 id="g-group-review">미분류 · 사용자 판단</h2><p class="g-muted">현재 미분류 영상이 없습니다. 내용이 명확하지 않은 자료는 이곳에 남겨 판단합니다.</p></section>':'<p class="g-muted">조건에 맞는 영상이 없습니다.</p>';
    for(const v of shared)combined.set(v.id,v);
    if(!combined.size)return empty;
    const rows=videoSummaryRows([...combined.values()]);
    for(const row of rows){
      if(sharedIds.has(row.id))row.links='<span class="g-shared-row">'+row.links+' <a href="'+groupHref('common')+'">여러 구간 연결 ›</a></span>';
    }
    return threeLineList(rows)+groupsHtml;
  }
  function frames(v) {
    const items=window.GolfFrames?.[v.id]||[];
    if(items.length!==2)return '';
    return '<div class="g-frame-pair">'+items.map((f,i)=>{
      const t=Math.floor(f.time),label=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
      return `<a class="g-frame" data-video-source="${e(v.id)}" href="${e(sourceHref(v,t))}" target="_blank" rel="noopener noreferrer" aria-label="${e(videoTitle(v))} · ${label} 장면 ${i+1} 원본 보기"><img src="${e(f.src)}" alt="${e(videoTitle(v))} 실제 장면 ${i+1}" width="${f.width}" height="${f.height}" style="aspect-ratio:${f.width}/${f.height}" loading="lazy" decoding="async"><span>${label}</span></a>`;
    }).join('')+'</div>';
  }
  const videoStatus = v => videoNote(v.id).status || '참고 중';
  function videoReview(v) {
    if(!v.tags?.length)return '';
    const n=videoNote(v.id);
    return '<div class="g-video-review">'+(v.scopeReview?'<span class="g-source-priority">'+(v.scopeReview.priority==='existing'?'기존 영상 · 먼저 보기':'추가 참고')+'</span>':'')+chips(v.tags)+'<p class="g-meta">확인 상태 · '+e(videoStatus(v))+'</p>'+(n.memo?'<p class="g-review-memo"><b>내 기록</b> '+e(n.memo.slice(0,100))+(n.memo.length>100?'…':'')+'</p>':'')+'<a class="g-review-edit" href="'+href('videos',v.id)+'">확인 상태·내 기록 관리 ›</a></div>';
  }
  function lessonConnection(v) {return v.lessonConnection?'<p class="g-video-connection"><b>레슨과 연결</b> '+e(v.lessonConnection)+'</p>':'';}
  function referenceCategory(v) {const label=content.referenceCategories?.[v.id];return label?`<span class="g-reference-category">분류 · ${e(label)}</span>`:"";}
  function card(v) {
    const n = state.videoNotes[v.id] || {};
    const p=practical(v);
    const useConnection=v.lessonConnection&&!(typeof n.action==='string'&&n.action.trim());
    return `<article class="g-video-card">${frames(v)}${referenceCategory(v)}${clubBadge(v)}${archiveBadge(v)}<div class="g-meta">${e(v.channel)} · ${e(v.duration)} · ${addedLabel(v)} · ${publishedLabel(v)}${n.status ? ' · '+ e(n.status) : ''}</div><a class="g-card-title" href="${href('videos',v.id)}">${n.favorite?'<span class="g-favorite-indicator" aria-label="즐겨찾기">★</span> ':''}${e(videoTitle(v))} <span>›</span></a>${v.soloPractice&&!(typeof n.action==='string'&&n.action.trim())?'':`<p class="g-card-takeaway"><strong>${e(useConnection?"레슨과 연결":p.labels[0])}</strong>${e(useConnection?v.lessonConnection:p.action)}</p>`}${soloPractice(v)}${videoReview(v)}${chips(v.topics)}${viewOptions(displayVideo(v),true)}</article>`;
  }
  function soloPractice(v,compact=false) {
    const s=v.soloPractice;
    if(!s)return '';
    return `<section class="g-solo-practice" aria-label="혼자 연습 · 순서와 확인"><h3>${compact?'백스윙 · 혼자 연습 핵심':'혼자 연습 · 바로 참고'}</h3><p class="g-solo-cue"><b>우선할 감각</b> · ${e(s.cue)}</p><h4>연습 3단계</h4><ol class="g-solo-steps">${s.steps.map(step=>`<li><b>${e(step.title)}</b><span>${e(step.text)}</span></li>`).join('')}</ol><h4>확인 3가지</h4><ul>${s.checks.map(check=>`<li>${e(check)}</li>`).join('')}</ul><small>${e(s.tip)}<br>${e(s.basis)}</small>${compact?`<a class="g-link" href="${href('videos',v.id)}">${isArchived(v.id)?'보관한 출처':'상단 고정 영상'} · 자세한 방법 보기 ›</a>`:''}</section>`;
  }
  function practicePriority(id) {
    const latest=lessons()[0];
    return content.lessons.includes(latest)?latest.videoPriority?.[id]||'':'';
  }
  function dailyPracticeContent() {
    const pin=content.practicePin;
    return `<div class="g-practice-columns"><div><h3>우선할 감각 · 연습 3단계</h3><ol>${pin.steps.map(x=>`<li>${e(x)}</li>`).join('')}</ol></div><div><h3>확인 3가지</h3><ul>${pin.checks.map(x=>`<li>${e(x)}</li>`).join('')}</ul></div></div><p class="g-meta">${e(practicePriority(pin.id)||pin.basis)}</p>`;
  }
  function dailyPracticePin(compact=false) {
    const pin=content.practicePin,v=pin&&activeVideo(pin.id);
    if(!v||(compact&&!clubMatches(v)))return '';
    return `<section class="g-daily-pin" aria-label="상시 연습 고정 영상"><p class="g-meta">상단 고정 · 드라이버 참고</p><h2>${e(pin.title)}</h2><a class="g-daily-title" href="${href('videos',v.id)}">${e(videoTitle(v))} ›</a><div class="g-daily-actions"><a data-video-source="${e(v.id)}" href="${e(sourceHref(v))}" target="_blank" rel="noopener noreferrer">▶ 원본 보기 · ${e(v.duration)}</a><a href="${compact?'#golf/now':href('videos',v.id)}">${compact?'현재 연습 순서':'영상 설명·내 메모'} ›</a></div>${compact?'':dailyPracticeContent()}</section>`;
  }
  function referencePracticePin(v,title,className,label) {
    if(!v||isArchived(v.id))return '';
    const p=practical(v);
    return `<section class="${e(className)}" aria-label="${e(title)}"><p class="g-meta">상단 고정 · ${e(label)}</p><h2>${e(title)}</h2><a class="g-daily-title" href="${href('videos',v.id)}">${e(videoTitle(v))} ›</a><div class="g-daily-actions"><a data-video-source="${e(v.id)}" href="${e(sourceHref(v))}" target="_blank" rel="noopener noreferrer">▶ 원본 보기 · ${e(v.duration)}</a><a href="${href('videos',v.id)}">영상 설명·내 메모 ›</a></div><dl class="g-practice-focus"><div><dt>해볼 것</dt><dd>${e(p.action)}</dd></div><div><dt>확인할 것</dt><dd>${e(p.feel)}</dd></div></dl><p class="g-meta">${e(practicePriority(v.id)||v.practiceCaution)}</p></section>`;
  }
  function ironRelaxPracticePin() {
    const pin=content.ironRelaxPracticePin;
    return pin?referencePracticePin(video(pin.id),pin.title,'g-iron-relax-practice-pin','아이언'):'';
  }
  function rightArmPracticePin() {
    const pin=content.rightArmPracticePin;
    return pin?referencePracticePin(video(pin.id),pin.title,'g-right-arm-practice-pin','드라이버'):'';
  }
  function basicPracticePin() {
    return referencePracticePin(video(content.featuredVideoId),content.basicPracticeTitle||'상시 연습 · 기본영상','g-basic-practice-pin','기본영상');
  }
  function secondaryPracticePin() {
    const pin=content.secondaryPracticePin;
    return pin?referencePracticePin(video(pin.id),pin.title,'g-secondary-practice-pin','드라이버 참고'):'';
  }
  function dailyPracticeDetail(v) {
    if(v.id!==content.practicePin?.id)return '';
    return `<section class="g-daily-pin g-daily-detail" aria-label="상시 연습 핵심"><h2>지금 할 것 · 연습 핵심</h2>${dailyPracticeContent()}<a class="g-link" href="#golf/now">지금 할 것에서 보기 ›</a></section>`;
  }
  function pinnedPractice() {
    const v=activeVideo('2tam4sbJQtM');
    return v?.soloPractice?soloPractice(v,true):'';
  }
  function recentPractice() {
    // Reviewed v150 additions: optional references, never adopted as personal criteria automatically.
    const references=[
      {id:'j1USTUwFnRI',title:'편한 연결 · 양손 간격 드릴',action:'공 없이 오른손을 내려 잡고 작게 회전한 뒤, 평소 그립으로 연결합니다.',check:'몸통과 클럽이 함께 움직이고, 옆구리를 억지로 꺾지 않아도 편한가요?'},
      {id:'4DyoF3OQKww',title:'편한 통과 · 릴리스 방향',action:'작은 빈스윙에서 아래로 급히 풀 때와 옆으로 보내는 감각을 비교합니다.',check:'손목을 억지로 꺾거나 몸통을 멈추지 않고 통과하나요?'},
      {id:'4Eof_tmI0Ag',title:'일관된 조건 · 클럽 구분',action:'사용할 클럽을 정하고, 영상에서 아이언 또는 드라이버 장면만 참고합니다.',check:'드라이버의 뒤에 남는 감각을 아이언에 그대로 옮기지 않았나요?'}
    ].map(r=>({...r,video:activeVideo(r.id)})).filter(r=>r.video);
    if(!references.length)return '';
    return `<section class="g-recent-practice" aria-labelledby="g-recent-practice-title"><h2 id="g-recent-practice-title">새 영상 · 편안함과 일관성</h2><div class="g-recent-practice-grid">${references.map(r=>{
      const custom=videoNote(r.id),action=custom.action?.trim()?custom.action:r.action,check=custom.feel?.trim()?custom.feel:r.check;
      return `<article><h3>${e(r.title)}</h3><dl class="g-practice-focus"><div><dt>해볼 것</dt><dd>${e(action)}</dd></div><div><dt>확인할 것</dt><dd>${e(check)}</dd></div></dl><a class="g-link" href="${href('videos',r.id)}" aria-label="${e(videoTitle(r.video))} · 영상과 내 기록 보기">영상과 내 기록 보기 ›</a></article>`;
    }).join('')}</div></section>`;
  }
  function backswingGuide(v) {
    if(!v.backswingGuide||v.soloPractice)return '';
    const p=practical(v),g=v.backswingGuide;
    return '<details class="g-backswing-guide"><summary>기준 · 방법 · 확인</summary><dl>'+[['좋은 기준',g.criterion],['해보는 방법',p.action],['스스로 확인',p.feel]].map(([label,text])=>'<div><dt>'+e(label)+'</dt><dd>'+e(text)+'</dd></div>').join('')+'</dl><p class="g-meta">'+e(g.range)+'</p><p class="g-meta">'+e(g.caution)+'</p></details>';
  }
  function compactCard(v) {
    const n = state.videoNotes[v.id] || {};
    const p=practical(v);
    return `<article class="g-video-card g-video-mini${v.soloPractice?' g-solo-card':''}">${frames(v)}${referenceCategory(v)}${placement(v,true)}${archiveBadge(v)}<a class="g-mini-detail" href="${href('videos',v.id)}"><span class="g-mini-title">${n.favorite?'<span class="g-favorite-indicator" aria-label="즐겨찾기">★</span> ':''}${e(videoTitle(v))} <span aria-hidden="true">›</span></span>${v.soloPractice&&!(typeof n.action==='string'&&n.action.trim())?'':`<span class="g-mini-takeaway"><b>${e(v.backswingGuide?.role||(v.lessonConnection?'레슨과 연결':p.labels[0]))}</b>${e(v.backswingGuide?p.action:(v.lessonConnection||p.action))}</span>`}<span class="g-mini-meta">${e(v.channel)} · ${e(v.duration)}${n.status?' · '+e(n.status):''}</span><span class="g-mini-date">${addedLabel(v)} · ${publishedLabel(v)}</span></a>${soloPractice(v)}${backswingGuide(v)}${videoReview(v)}<a class="g-mini-play" data-video-source="${e(v.id)}" href="${e(sourceHref(v))}" target="_blank" rel="noopener noreferrer" aria-label="${e(videoTitle(v))} · ${sourceName(v)} 재생 (새 탭)"><span aria-hidden="true">▶</span><span>${v.platform==='tiktok'?'저장 영상':'원본'} ↗</span></a>${savedOptions(v)}</article>`;
  }
  function lessonRow(l) { return `<article class="g-lesson-row"><div class="g-meta">${e(l.date)}${l.coach?' · '+e(l.coach):''}</div><a class="g-card-title" href="${href('lessons',l.id)}">${e(l.title)} ›</a><p>${e(l.practiceCue || l.correction || l.problem || '')}</p>${chips(l.topics || [])}</article>`; }
  function allQuestions() {
    return [...new Map([...(content.starterQuestions || []), ...state.questions].map(q => [q.id,q])).values()];
  }
  function savedQuestionsHtml() {
    const questions = allQuestions().slice().reverse();
    return block('내 골프 질문', '<a class="g-link" href="#golf/question-edit">질문 남기기 ›</a>' +
      (questionRows(questions) || '<p class="g-muted">저장한 질문이 여기에 표시됩니다.</p>'));
  }
  function questionRows(list) {
    return list.map(q => `<div class="g-question"><p>${e(q.text)}</p><div class="g-meta">${q.sourceId&&source(q.kind,q.sourceId)?link(q.kind,q.sourceId,'질문 출처 보기'):''}${q.lessonId?link('lessons',q.lessonId,'답변 레슨'):''}</div>${q.lessonId?'':button('question-edit','질문 수정',`data-id="${e(q.id)}"`)}</div>`).join('');
  }
  function questionShortcut(){
    const latest=lessons()[0],native=state.questions.filter(q=>!q.lessonId),stored=window.CoachDesk?.read(),older=[...(stored?.records||[]).filter(r=>r.part==='golf'),...(stored?.golfQuestions?.records||[])].filter(r=>r.question&&!r.answer);
    const draftId=native.find(q=>q.kind==='lessons'&&q.sourceId===latest?.id)?.id;
    const target=latest?'#golf/question-edit'+(draftId?'/'+encodeURIComponent(draftId):'?sourceKind=lessons&sourceId='+encodeURIComponent(latest.id)):'#golf/lessons';
    return `<section class="g-question-shortcut"><h2>다음 레슨에서 물어볼 것</h2><a class="g-link" href="${target}">필요할 때 질문 한 줄 남기기 ›</a>${native.length||older.length?`<details class="coach-fold"><summary>남겨둔 질문 ${native.length+older.length}개</summary>${native.map(q=>`<a class="coach-source" href="#golf/question-edit/${encodeURIComponent(q.id)}">${e(q.text)} ›</a>`).join('')}${older.map(r=>`<a class="coach-source" href="#golf/now?record=${encodeURIComponent(r.id)}">${e(r.question)} ›</a>`).join('')}</details>`:''}</section>`;
  }
  function categoryTabs(selected) {
    const v=current||{},link=(url,label,on,attrs='')=>'<a href="'+e(url)+'" '+(on?'aria-current="page"':'')+' '+attrs+'>'+e(label)+'</a>';
    let body='',categoryClass='g-category-tabs';
    if(selected==='lessons') {
      const all=lessons(),present=new Set(all.flatMap(l=>l.topics||[])),values=[...new Set([...content.topics,...present])].filter(t=>present.has(t));
      body=link('#golf/lessons','전체',!v.golfTopic)+values.map(t=>link('#golf/lessons?golfTopic='+encodeURIComponent(t),t,v.golfTopic===t)).join('');
    } else if(selected==='notes') {
      body=['',...Store.getCategories('golf')].map(c=>link('#golf/notes'+(c?'?cat='+encodeURIComponent(c):''),c||'전체',!c?!v.cat:v.cat===c)).join('');
    } else if(selected==='screen') {
      const ids=content.videoGroups.find(g=>g.id==='screen')?.videoIds||[],scope=listedVideos().filter(x=>ids.includes(x.id));
      body='<div class="g-club-filters">'+[['','전체'],...Object.entries(content.clubLabels).filter(([id])=>scope.some(x=>content.clubFor(x).value===id))].map(([id,label])=>link('#golf/screen'+(id?'?golfClub='+id:''),id==='unknown'?'종합·기타':label,selectedClub()===id,'data-g-club="'+id+'"')).join('')+'</div>';
    } else {
      categoryClass+=' g-video-categories';
      const core=v.golfTab==='key-messages',chosen=canonicalGroup(core?v.cat:v.golfGroup||(v.golfTab==='field'?'field':null)),parent=sectionFor(chosen);
      const route=id=>core?'#golf/key-messages'+(id?'?cat='+id:''):id?groupHref(id):'#golf/videos';
      body='<div class="g-category-extra">'+link(route(''),'전체',core?!v.cat:!chosen||chosen==='all')+link(groupHref('recommended'),'추천',chosen==='recommended')+link(groupHref('priority'),'우선 연습',chosen==='priority')+link(groupHref('first'),'우선 노출',chosen==='first')+link(groupHref('channel'),'채널',chosen==='channel')+link(route('field'),'실전',v.golfTab==='field'||chosen==='field')+link(route('common'),'여러 구간',chosen==='common')+(groupCount(['review'])?link(groupHref('review'),'미분류',chosen==='review'):'')+'</div>';
      body+='<div class="g-video-groups '+(!chosen?'g-library-cards':'g-library-compact')+'">'+librarySections.map(sec=>'<a href="'+e(route(sec.id))+'" '+((core?v.cat===sec.id:parent?.id===sec.id)?'aria-current="'+(!core&&chosen!==sec.id?'location':'page')+'"':'')+'><strong>'+e(sec.title)+'</strong></a>').join('')+link(groupHref('demo'),'시범',chosen==='demo')+'</div>';
    }
    return '<nav class="'+categoryClass+'" aria-label="'+({lessons:'레슨',notes:'감각 노트',screen:'스크린',videos:'영상'}[selected]||'영상')+' 카테고리">'+preserveClubLinks(body)+'</nav>';
  }
  function tabs(selected) {
    const archive=current?.golfArchive==='only',activeTab=selected==='field'?'videos':selected;
    return `<nav class="coach-tabs" aria-label="골프 활용"><a href="#golf/now">오늘 연습</a></nav><div class="g-category-header"><nav class="g-tabs" aria-label="골프 자료">${[['lessons','레슨'],['notes','감각 노트'],['videos',archive?'보관영상':'영상'],['screen','스크린']].map(([id,label]) => `<a href="${id==='videos'&&archive?'#golf/key-messages?golfArchive=only':'#golf/'+id}" ${activeTab===id?'aria-current="page"':''}>${label}</a>`).join('')}</nav>${categoryTabs(selected)}</div>`;
  }
  function revealSelectedFilters(){
    // Move each strip independently without changing the list's vertical position.
    for(const selector of ['.g-video-categories','.g-subsections','.g-club-filters']){
      const strip=api.app.querySelector(selector);
      if(!strip||strip.scrollWidth<=strip.clientWidth)continue;
      const active=strip.querySelector('a[aria-current]');
      if(!active)continue;
      const left=active.getBoundingClientRect().left-strip.getBoundingClientRect().left;
      strip.scrollLeft+=left+(active.offsetWidth-strip.clientWidth)/2;
    }
  }
  function layout(body, selected='videos') {
    if(current?.golfTab==='added'){api.app.innerHTML='<div class="scr g-hub batch-screen"><a class="back" href="#home">‹ 오늘 운동</a>'+preserveSeenLinks(body)+'</div>'+api.tabbar('golf');revealSelectedFilters();return;}

    api.app.innerHTML = `<div class="scr g-hub" data-part="golf">${current?.golfId?'<button class="back" data-nav="home">‹ 홈</button>':''}<div class="hd"><h1>골프</h1></div>${preserveSeenLinks(tabs(selected))}${(!current?.golfId||current?.golfTab==='topic')&&['videos','video-favorites','field','screen','topic','key-messages'].includes(current?.golfTab)&&!(current.golfGroup==='channel'&&!current.cat)?seenFilter():''}${loadError?'<p role="alert">이 기기의 골프 기록을 불러오지 못했습니다. 새로고침해 다시 확인해 주세요.</p>':''}${preserveSeenLinks(preserveClubLinks(body))}</div>${api.tabbar('golf')}`;
    revealSelectedFilters();
    window.AppDrafts?.bind(api.app);
  }
  function visibleFields(x) {
    const p=x.channel&&Array.isArray(x.points)?practical(x):null;
    return Object.entries({제목:x.title||x.name,원본제목:x.originalTitle,사용자분류:content.referenceCategories?.[x.id],채널:x.channel,등록일:x.addedAt?[dateLabel(x.addedAt),x.addedAt].join(' '):'',공개일:x.publishedAt?[dateLabel(x.publishedAt),x.publishedAt].join(' '):'',클럽:x.category,주제:[...(x.topics||[]),...(x.tags||[])].join(' '),설명:[keyMessage(x.id)?.text,x.summary,x.soloPractice?.cue,...(x.soloPractice?.steps||[]).map(s=>s.title+' '+s.text),...(x.soloPractice?.checks||[]),x.soloPractice?.tip,x.soloPractice?.goal,...(x.points||[]),x.connection,p?.action,p?.feel,p?.check,p?.caution,x.practicalSummary?.action,x.practicalSummary?.feel,x.spec,x.focus?.muscle,x.focus?.move,x.focus?.feel,...(x.cues||[]),...(x.reminders||[]),...(x.prep||[]),...(x.steps||[])].filter(Boolean).join(' '),메모:x.memo,레슨:[x.coach,x.problem,x.correction,x.homework,x.difference,x.result].filter(Boolean).join(' '),상태:x.status}).filter(([,value])=>typeof value==='string'&&value.trim());
  }
  const termsFor = query => (query||'').trim().toLocaleLowerCase('ko').split(/\s+/).filter(Boolean);
  function matches(x,view) {
    const hay = visibleFields(x).map(([,value])=>value).join(' ').toLocaleLowerCase('ko');
    return (!view.golfTopic || [...(x.topics||[]),...(x.tags||[])].includes(view.golfTopic)) && termsFor(view.golfQuery).every(w=>hay.includes(w));
  }
  function searchRecords(query) {
    const terms = termsFor(query);
    if (!terms.length) return [];
    return [
      ...notes().map(x=>({x:{...x,topics:topics(x.id)},type:'note',kind:'notes'})),
      ...lessons().map(x=>({x,type:'lesson',kind:'lessons'})),
      ...videos().map(x=>({x:{...x,...state.videoNotes[x.id]},type:'video',kind:'videos'}))
    ].filter(({x})=>matches(x,{golfQuery:query})).map(({x,type,kind})=>{
      const fields = visibleFields(x).filter(([,value])=>terms.some(t=>value.toLocaleLowerCase('ko').includes(t)));
      return {id:x.id,type,title:x.title||x.name,href:href(kind,x.id),excerpt:(fields[0]?.[1]||'').slice(0,180),matchedFields:fields.map(([label])=>label)};
    });
  }
  function filters(view) {
    return `<form class="g-search" data-g-form="search"><label for="g-search">전체 검색</label><div class="g-actions"><input id="g-search" name="q" data-no-draft value="${e(view.golfQuery||'')}" placeholder="운동·영상·레슨·메모"><button class="g-btn">검색</button></div></form>${view.golfTopic?`<div class="g-actions"><span>${e(view.golfTopic)}</span>${button('clear-filter','주제 해제')}</div>`:''}`;
  }
  function threeLineList(rows,batch=false) {
    return '<ol class="g-summary-list">'+rows.map(row=>'<li class="g-summary-row'+(batch?' batch-video':'')+'"'+(row.videoId?' data-practice-guide':'')+' data-summary-id="'+e(row.id)+'"'+(batch?' data-'+(row.videoId?'video':'exercise')+'-id="'+e(row.id)+'"':'')+'><div class="g-summary-heading">'+summaryMeta(row)+'<a class="g-summary-title" href="'+e(row.href)+'" '+(row.external?'target="_blank" rel="noopener noreferrer"':'')+(row.videoId?' data-video-source="'+e(row.videoId)+'"':'')+'>'+(row.favorite?'<span class="g-favorite-indicator" aria-label="즐겨찾기">★</span> ':'')+e(row.title)+(row.external?' ↗':' ›')+'</a></div><div class="summary-disclosure" role="button" tabindex="0" aria-expanded="false" aria-label="3줄 요약 전체 펼치기"><dl>'+row.lines.map(([label,text])=>'<div><dt>'+e(label)+'</dt><dd title="'+e(text)+'">'+e(text)+'</dd></div>').join('')+'</dl><span class="summary-disclosure-hint" aria-hidden="true">요약 펼치기 ⌄</span></div>'+row.links+'</li>').join('')+'</ol>';
  }
  function practiceLines(v){
    const guide=content.practiceGuides?.[v.id],custom=videoNote(v.id);
    const base=guide||practical(v);
    const pick=(key,value)=>custom[key]?.trim()||value;
    return [['핵심',pick('action',guide?.action||keyMessage(v.id)?.text||v.summary)],
      ['내용',pick('feel',base.feel)],['확인',pick('check',base.check)]];
  }
  function videoSummaryRows(list,keepOrder=false) {
    // Stable sort preserves the original display order for equal app registration dates.
    if(!keepOrder)list=[...list].sort(newestFirst);
    return list.map(v=>{return {id:v.id,videoId:v.id,addedAt:v.addedAt,originalAddedAt:v.originalAddedAt,channel:v.channel,title:videoTitle(v),href:sourceHref(v),external:true,favorite:!!videoNote(v.id).favorite,lines:practiceLines(v),links:'<a class="g-summary-detail" href="'+href('videos',v.id)+'">전체 설명·내 메모 ›</a>'+seenControl(v)};});
  }
  const exerciseSummaryRow=x=>({id:x.id,addedAt:x.sourceVideo?.registeredAt,channel:x.sourceVideo?.channel,title:'HT · '+x.name,href:x.sourceVideo?.youtubeId?'https://www.youtube.com/watch?v='+encodeURIComponent(x.sourceVideo.youtubeId):'#exercise/'+encodeURIComponent(x.id),external:!!x.sourceVideo?.youtubeId,lines:[['핵심',x.practiceGuide?.core||x.spec],['동작',x.spec],['확인',x.practiceGuide?.caution||x.reminders?.[0]||'기존 수업 코칭과 비교해 확인합니다.']],links:'<a class="g-summary-detail" href="#exercise/'+e(x.id)+'">전체 설명·내 메모 ›</a>'});
  function channelDirectory(){
    const counts=new Map();
    for(const {channel} of videos()){
      if(channel)counts.set(channel,(counts.get(channel)||0)+1);
    }
    const collator=new Intl.Collator('ko',{numeric:true});
    const entries=[...counts].sort(([a],[b])=>collator.compare(a,b));
    const links=entries.map(([name,count])=>
      '<a href="#golf/group/channel?cat='+encodeURIComponent(name)+'&amp;golfSeen='+(current.golfSeen||'unseen')+'"><bdi>'+e(name)+'</bdi><strong>'+count+'편</strong></a>'
    ).join('');
    return layout('<section class="g-channel-directory"><h2>채널 <small>'+entries.length+'개 · 등록 '+entries.reduce((sum,[,n])=>sum+n,0)+'편</small></h2><div>'+links+'</div></section>');
  }
  function channelPage(name){
    if(!name)return channelDirectory();
    const scope=listedVideos().filter(v=>v.channel===name);
    const rows=videoSummaryRows(scope.filter(clubMatches)),exercises=[];
    const ids=new Set((content.referenceCollections||[]).flatMap(b=>b.exerciseIds||[]));
    for(const id of ids){
      const x=Store.getById(id);
      if(x?.sourceVideo?.channel===name&&seenMatches(x))exercises.push(exerciseSummaryRow(x));
    }
    if(!selectedClub())rows.push(...exercises);
    rows.sort(newestFirst);
    const empty=rows.length?'':'<p role="status">현재 조건에 맞는 영상이 없습니다.</p>';
    return layout('<section class="g-channel-page"><h2><bdi>'+e(name||'채널')+'</bdi> <small>'+rows.length+'편</small></h2>'+(scope.length||selectedClub()?clubLinks(current,scope,'#golf/group/channel',true,exercises.length):'')+threeLineList(rows)+empty+'</section>');
  }
  function summaryVideoPage(view,screen=false) {
    const ids=screen?content.videoGroups.find(g=>g.id==='screen')?.videoIds:undefined;
    const scope=listedVideos().filter(v=>(!ids||ids.includes(v.id))&&matches({...v,...videoNote(v.id)},view)),list=scope.filter(clubMatches);
    const pinned=new Map(firstIds.map((id,i)=>[id,i]));
    if(!screen)list.sort((a,b)=>{
      const aPin=pinned.has(a.id),bPin=pinned.has(b.id);
      if(aPin!==bPin)return aPin?-1:1;
      return newestFirst(a,b)||(aPin?pinned.get(a.id)-pinned.get(b.id):0);
    });
    const controls=screen?archiveFilter():clubExtras(view)+'<a class="g-link" href="#golf/group/all">구간별 영상 목록 보기 ›</a>';
    return layout('<section class="g-summary-page '+(screen?'g-screen-page':'')+'"><h2>'+(screen?'스크린':'전체 영상')+' <small>'+list.length+'편</small></h2>'+(screen?'':clubLinks(view,scope,'#golf/videos',true))+threeLineList(videoSummaryRows(list,!screen))+(list.length?'':'<p role="status">조건에 맞는 영상이 없습니다.</p>')+'<details class="g-summary-tools"><summary>찾기·분류·보관</summary>'+controls+filters(view)+'</details></section>',screen?'screen':'videos');
  }
  function linkedSummaryVideos(ids) {
    const list=[...new Set(ids)].map(activeVideo).filter(Boolean);
    return list.length?'<details class="g-summary-related"><summary>연결 영상 '+list.length+'편</summary><ul>'+list.map(v=>'<li>'+summaryMeta(v)+'<a data-video-source="'+e(v.id)+'" href="'+e(sourceHref(v))+'" target="_blank" rel="noopener noreferrer">'+e(videoTitle(v))+' ↗</a></li>').join('')+'</ul></details>':'';
  }
  function summaryRecordPage(view,kind) {
    let rows=[],actions='';
    if(kind==='lessons') {
      rows=lessons().filter(l=>matches(l,view)).map(l=>({id:l.id,title:l.date+' · '+l.title,href:href('lessons',l.id),lines:[['문제',l.problem||'레슨 기록에서 확인'],['교정',l.practiceCue||l.correction||'기록한 교정 없음'],['숙제',l.homework||'기록한 숙제 없음']],links:linkedSummaryVideos(l.videoIds||[])}));
      actions=button('lesson-new','레슨 기록하기');
    } else {
      const pin=content.personalPracticePin,sequence=pinnedSequenceSteps;
      const candidates=[...(pin?[{id:'personal-practice',name:pin.dateLabel+' · '+pin.club+' · 내 감각',category:pin.club,summary:pin.steps,href:'#golf/notes/personal-practice'}]:[]),...(sequence?[{id:'sequence',name:'스윙 순서 · 고정한 내 감각',summary:[sequence[0],sequence[1],sequence.slice(2).join(' · ')],href:'#golf/notes/sequence'}]:[]),...Object.entries(window.GolfPractice.notes).sort(([a],[b])=>b.localeCompare(a)).map(([id,n])=>({id,name:n.date+' · '+n.title,category:'아이언',summary:[n.cue,n.original,n.question],href:'#golf/notes/'+encodeURIComponent(id)})),...notes().map(n=>({...n,topics:topics(n.id),summary:[n.practicalSummary?.action||n.spec,n.practicalSummary?.feel||n.focus?.feel,n.memo||'개인 연습 감각 · 현재 레슨과 비교해 확인'],href:'#exercise/'+encodeURIComponent(n.id),videos:relatedVideos(n.id).map(x=>x.video.id)}))];
      rows=candidates.filter(n=>(!view.cat||n.category===view.cat)&&matches({...n,title:n.name,summary:n.summary.join(' ')},view)).map(n=>({id:n.id,title:n.name,href:n.href,lines:['방법','감각','확인'].map((label,i)=>[label,n.summary[i]||'개인 기록 상세에서 확인']),links:linkedSummaryVideos(n.videos||[])}));
      actions='<button type="button" class="g-btn" data-act="add">스윙 노트 추가</button>';
    }
    return layout('<section class="g-summary-page"><h2>'+(kind==='lessons'?'레슨':'감각 노트')+' <small>'+rows.length+'개</small></h2>'+threeLineList(rows)+(rows.length?'':'<p role="status">조건에 맞는 기록이 없습니다.</p>')+'<details class="g-summary-tools"><summary>찾기·기록 관리</summary>'+filters(view)+'<div class="g-actions">'+actions+'</div></details></section>',kind);
  }
  function render(view,config) {
    api=config; view={...view,golfClub:Object.hasOwn(content.clubLabels,view.golfClub)?view.golfClub:null,golfArchive:['only','include'].includes(view.golfArchive)?'only':null}; current=view;
    const tab=view.golfTab||'lessons', id=view.golfId;
    if(view.golfArchive==='only'&&!id&&['videos','video-favorites','field','screen'].includes(tab))return keyMessagePage({...view,golfTab:'key-messages',...(tab==='screen'?{cat:'screen'}:{})});
    if(tab==='added')return addedPage(view);
    if(tab==='videos'&&!id&&view.golfGroup==='channel')return channelPage(view.cat);
    if(['lessons','notes'].includes(tab)&&!id)return summaryRecordPage(view,tab);
    if(tab==='notes'&&['personal-practice','sequence'].includes(id))return layout('<a class="back" href="#golf/notes">‹ 감각 노트 목록</a>'+(id==='personal-practice'?previousPersonalPractice():pinnedSequence()),'notes');
    if(tab==='videos'&&!id&&!view.golfGroup)return summaryVideoPage(view);
    if(tab==='screen'||(tab==='videos'&&view.golfGroup==='screen'))return screenPage();
    if(tab==='field'||(tab==='videos'&&view.golfGroup==='field'))return fieldPage();
    if(tab==='key-messages')return keyMessagePage(view);
    if(tab==='today')return api.go('coach',{part:'golf',coachTab:'now',__historyMode:'replace'});
    if (tab==='videos' && id) return videoDetail(id);
    if (tab==='video-edit' && id) return videoEditor(id);
    if (tab==='lessons' && id) return lessonDetail(id);
    if (tab==='lesson-edit') return lessonEditor(id);
    if (tab==='question-edit') return questionEditor(view);
    if (tab==='adopt') return adoptionEditor(view);
    if (tab==='topic') return topicPage(id);
    if (tab==='search') return searchPage(view);
    const favoriteOnly=tab==='video-favorites';
    const requestedGroup=canonicalGroup(view.golfGroup);
    const selectedGroup=videoGroups().some(g=>g.id===requestedGroup)||libraryPages.includes(requestedGroup)?requestedGroup:null;
    const isAllVideos=tab==='videos' && !selectedGroup && !view.golfTopic && !view.golfClub && !(view.golfQuery||'').trim();
    const featured=isAllVideos ? [...new Set([content.featuredVideoId,...(content.featuredVideoIds||[])].filter(Boolean))].map(activeVideo).filter(Boolean) : [];
    const featuredIds=new Set(featured.map(v=>v.id));
    const now=Date.now(), weekAgo=now-7*24*60*60*1000;
    const recent=content.recentVideos(now).filter(v=>listedVideos().some(x=>x.id===v.id));
    const previewRecent=recent.filter(v=>!featuredIds.has(v.id)).slice(0,3);
    const recentSection=isAllVideos?`<details class="g-video-section g-recent-section" aria-labelledby="g-recent-title"><summary id="g-recent-summary">최근 추가 자료 · ${recent.length}편</summary><header><h2 id="g-recent-title">최근 등록 <span>7일 · ${recent.length}편</span></h2><a href="#golf/group/recent">더보기 ›</a></header><p class="g-date-basis">앱 등록일 기준 · ${e(dateLabel(new Date(weekAgo).toISOString()))} ~ ${e(dateLabel(new Date(now).toISOString()))}</p>${previewRecent.length?`<div class="g-video-grid">${previewRecent.map(compactCard).join('')}</div>`:recent.length?'<p class="g-muted">최근 영상은 아래 자주 보는 영상에서도 확인할 수 있습니다.</p>':'<p class="g-muted">최근 등록 영상이 없습니다.</p>'}</details>`:'';
    let body=tab==='lessons'&&!view.golfTopic?window.GolfPractice.lessonHome(state,lessons()):'';
    if(tab==='videos'||favoriteOnly){
      const collection=collectionFor(selectedGroup);
      const channel=selectedGroup==='recommended'?recommendedChannel():'';
      const scope=listedVideos().filter(v=>{
        if(favoriteOnly&&!videoNote(v.id).favorite||channel&&v.channel!==channel||!matches({...v,...state.videoNotes[v.id]},view))return false;
        if(selectedGroup==='recent')return recent.some(r=>r.id===v.id);
        if(collection)return collection.includes(v.id);
        if(!selectedGroup||selectedGroup==='all')return true;
        const group=content.videoGroupFor(v)?.id;
        return groupIdsFor(selectedGroup).includes(group)||(sectionFor(selectedGroup)&&group==='common'&&[...(v.sharedSections||[]),...(v.sharedGroups||[])].includes(selectedGroup));
      });
      if(isAllVideos)body+=leftArmFocusLink();
      if(selectedGroup==='recommended')body+=recommendedGuide();
      body+=clubLinks(view,scope,undefined,true);
      if(selectedGroup==='recommended')body+=channelFilters();
      body+=videoGroupNav(favoriteOnly?'favorites':selectedGroup,clubExtras(view));
      if(isAllVideos)body+=ironRelaxPracticePin()+rightArmPracticePin()+window.GolfPractice.lessonBridge(state,'videos');
      body+=recentSection+(featured.length?`<section class="g-featured-video" aria-labelledby="g-featured-title"><h2 id="g-featured-title">기본영상</h2><p class="g-meta">${featured.length}편${featured[0]?.id===content.featuredVideoId?' · 첫 영상 상단 고정':''}</p><div class="g-video-grid">${featured.map(compactCard).join('')}</div></section>`:'');
    }else {
      if(tab==='notes'&&!view.cat)body+=previousPersonalPractice()+pinnedSequence();
      body+=filters(view);
    }
    if (tab==='notes') {
      if(!view.cat)body+=window.GolfPractice.timeline(state,id);
      const fs=activeFocus();
      if(fs.length&&!view.cat)body+=block('이전에 모아둔 집중 항목',fs.map(focusRow).join(''));
      const list=notes().filter(n => (!view.cat || n.category===view.cat) && matches({...n,topics:topics(n.id)},view));
      body+=block('클럽별 스윙 노트',list.length?list.map(n=>`<div class="g-note-row">${api.exRow({...n,spec:(n.practicalSummary?.action||n.spec)===n.spec?'':n.spec},null,true)}${noteSummary(n)}<div class="g-meta">연결 레슨 ${relatedLessons(n.id).length}개 · 영상 ${relatedVideos(n.id).length}편</div></div>`).join(''):'<p class="g-muted">조건에 맞는 노트가 없습니다.</p>');
      body+='<div class="g-actions"><button type="button" class="g-btn" data-act="add">스윙 노트 추가</button></div>';
      body+=block('주제로 이어보기',chips(content.topics));
      if(lessons().length) body+=block('최근 레슨',lessonRow(lessons()[0]));
    } else if(tab==='videos'||favoriteOnly) {
      const list=listedVideos().filter(clubMatches).filter(v=>(selectedGroup!=='recent'||recent.some(r=>r.id===v.id))&&(!favoriteOnly||videoNote(v.id).favorite)&&matches({...v,...state.videoNotes[v.id]},view));

      body+=favoriteOnly
        ? `<section class="g-video-section g-favorites-section" aria-labelledby="g-favorites-title"><header><h2 id="g-favorites-title">즐겨찾기 <span>${list.length}편</span></h2></header>${list.length?threeLineList(videoSummaryRows(list)):'<p class="g-muted">영상 상세에서 ☆를 누르면 여기에 모입니다.</p>'}</section>${pendingDeletions()}`
        : `${isAllVideos?'':selectedGroup==='recent'?`<section class="g-video-section"><header><h2>최근 등록 <span>7일 · ${list.length}편</span></h2></header><p class="g-date-basis">앱 등록·재등록일 기준</p>${list.length?threeLineList(videoSummaryRows(list)):'<p class="g-muted">최근 등록 영상이 없습니다.</p>'}</section>`:groupedVideos(list,selectedGroup)}${pendingDeletions()}`;
    } else {
      body+=`<div class="g-actions">${button('lesson-new','레슨 기록하기')}</div>`;
      if(!view.golfTopic)body+=window.GolfPractice.lessonQuestions(lessons());
      const qs=state.questions.filter(q=>!q.lessonId);
      if(!view.golfTopic)body+=block('내가 모아둔 질문',qs.length?questionRows(qs):'<p class="g-muted">노트나 영상의 ‘레슨에서 질문’으로 질문을 모아두세요.</p>');
      const ls=lessons().filter(l=>matches(l,view));
      body+=block('레슨 기록',ls.length?ls.map(lessonRow).join(''):`<div class="g-empty"><h3>${lessons().length?'조건에 맞는 레슨이 없어요':'첫 레슨을 기다리고 있어요'}</h3><p>레슨 후 날짜·교정·숙제를 남기면 관련 스윙 노트와 영상에 함께 연결됩니다.</p></div>`);
    }
    layout(body,favoriteOnly?'videos':tab);
  }
  function keyMessageLinks(v, core) {
    const chapters = v.chapters || [];
    const verified = chapters.length ? chapters.map(({start,title})=>({s:start,label:title})) : core?.moments || [];
    if(v.sourceReview?.status==='private')return '<p class="g-source-status">원본 비공개 · 시점 재확인 보류</p>';
    const related = verified.length ? verified : v.moments.filter(m=>m.s>0);
    const links = related.map(({s,label})=>{
      const seconds = Math.floor(s);
      const time = Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      const title = label.replace(/^\d+:\d+\s*·\s*/, '');
      return `<a href="${e(sourceHref(v,s))}" data-video-source="${e(v.id)}" target="_blank" rel="noopener noreferrer">${time} ${e(title)} ↗</a>`;
    }).join('');
    return `<div class="g-key-source"><span>${verified.length?'핵심 구간':'핵심 시점 확인 필요'}${!verified.length&&links?' · 관련 장면':''}</span>${links}</div>`;
  }
  function keyMessagePage(view) {
    const only=view.golfArchive==='only';
    const sections=[...librarySections.map(s=>({id:s.id,title:s.title,groups:s.groups})),
      ...['common','field','screen','review'].map(id=>({id,title:videoGroups().find(g=>g.id===id)?.title||id,groups:[id]}))];
    const selected=sections.some(s=>s.id===view.cat)?view.cat:null;
    const sectionOf=v=>sections.find(s=>s.groups.includes(content.videoGroupFor(v)?.id));
    const query=termsFor(view.golfQuery);
    const scope=listedVideos().filter(v=>(!selected||sectionOf(v)?.id===selected)&&query.every(word=>
      [videoTitle(v),v.title,v.channel,keyMessage(v.id)?.text,content.practiceGuides?.[v.id]?.action].join(' ').toLocaleLowerCase('ko').includes(word)));
    const list=scope.filter(clubMatches);
    const row=v=>{
      const core=keyMessage(v.id);
      return `<li class="g-key-row" data-video-id="${e(v.id)}"><div class="g-key-row-head"><div>${summaryMeta(v)}<a href="${href('videos',v.id)}">${e(videoTitle(v))} ›</a></div>${only?button('restore-archived-video','복원',`data-id="${e(v.id)}" aria-label="${e(videoTitle(v))} · 다시 연습 목록으로 복원"`):''}</div><p class="g-key-text">${e(content.practiceGuides?.[v.id]?.action||core?.text||'내용 확인 필요 · 아직 핵심을 확정하지 않았습니다.')}</p>${keyMessageLinks(v,core)}<div class="g-key-source">${archiveBadge(v)}<span>${e(content.clubLabels[content.clubFor(v).value])} · ${core?.kind==='explanation'?'설명 요약':'시범·자막 요약'}</span><a data-video-source="${e(v.id)}" href="${e(sourceHref(v))}" target="_blank" rel="noopener noreferrer" aria-label="${e(videoTitle(v))} · 출처 ${e(v.channel)} · ${sourceName(v)} 새 탭">출처: ${e(v.channel)} ↗</a></div></li>`;
    };
    const groups=sections.map(section=>{
      const items=list.filter(v=>sectionOf(v)?.id===section.id);
      const subgroups=section.groups.map(id=>{
        const subset=items.filter(v=>content.videoGroupFor(v)?.id===id);
        if(!subset.length)return '';
        // PDF order: subgroup first, with the user's backswing reference at the front.
        subset.sort((a,b)=>(b.id==='2tam4sbJQtM')-(a.id==='2tam4sbJQtM'));
        const title=videoGroups().find(g=>g.id===id)?.title||id;
        return `${section.groups.length>1?`<h4 class="g-key-subgroup">${e(title)} <small>${subset.length}편</small></h4>`:''}<ol>${subset.map(row).join('')}</ol>`;
      }).join('');
      return items.length?`<section class="g-key-group" aria-labelledby="g-key-${e(section.id)}"><h3 id="g-key-${e(section.id)}">${e(section.title)} <small>${items.length}편</small></h3>${subgroups}</section>`:'';
    }).join('');
    layout(`<section class="g-key-page${only?' g-archive-only':''}" aria-labelledby="g-key-title"><header class="g-key-heading"><h2 id="g-key-title" tabindex="-1">${only?'보관영상':'전체 영상 핵심'} <small>${list.length} / ${listedVideos().length}편</small></h2>${only?'':'<a class="g-key-entry" href="#golf/group/all">영상 카드 ›</a>'}</header><p class="g-meta">제목은 상세 · 재생 시각은 해당 구간 · 출처는 원본</p>${clubFilters({...view,cat:selected},scope).replace(/<p class="g-club-help">.*?<\/p>/,'')}<form class="g-key-search" data-g-form="key-search"><label for="g-key-q">제목·핵심·채널 검색</label><div><input id="g-key-q" name="q" data-no-draft value="${e(view.golfQuery||'')}" placeholder="예: 힘 빼기, 왼어깨"><label class="sr-only" for="g-key-section">스윙 구간</label><select id="g-key-section" name="section" data-no-draft><option value="">모든 구간</option>${sections.map(s=>`<option value="${e(s.id)}" ${selected===s.id?'selected':''}>${e(s.title)}</option>`).join('')}</select><button class="g-btn">찾기</button></div></form>${groups||(only&&!allVideos().some(v=>isArchived(v.id))?'<p class="g-muted" role="status">보관한 영상이 없습니다. 습득한 영상 상세에서 보관하면 여기에 모입니다.</p>':'<p class="g-muted" role="status">조건에 맞는 영상이 없습니다. 검색어나 클럽·구간 필터를 바꿔 보세요.</p>')}</section>`,'videos');
  }
  function addedPage(view) {
    const collections=content.referenceCollections||[content.referenceCollection],batch=collections.find(b=>b?.id===view.sourceId)||content.referenceCollection;
    if(!batch)return layout('<h2>이번 추가 영상</h2><p>모아둔 영상이 없습니다.</p>');
    const filters=[['','전체'],...(batch.practice?.length?[['priority','우선 연습']]:[]),...(batch.first?.length?[['first','우선 노출']]:[]),['driver','드라이버'],['iron','아이언'],['backswing','백스윙'],['downswing','다운스윙'],['general','스윙 일반'],['impact','임팩트'],['follow','팔로우'],['approach','어프로치'],['field','실전'],['screen','스크린'],['ht','HT']];
    const filter=filters.find(([id])=>id===view.cat),selected=filter?.[0]||'',label=filter?.[1]||'';
    const terms=termsFor(view.golfQuery),search=text=>terms.every(t=>text.toLocaleLowerCase('ko').includes(t));
    const scope=batch.golfIds.map(video).filter(Boolean);
    const matchingGolf=scope.filter(v=>seenMatches(v)&&selected!=='ht'&&(!selected||(selected==='priority'?batch.practice.includes(v.id):selected==='first'?batch.first.includes(v.id):(content.referenceCategories[v.id]||'').includes(label)))&&search([videoTitle(v),v.originalTitle,v.channel,content.referenceCategories[v.id],keyMessage(v.id)?.text].join(' ')));
    const golf=matchingGolf.filter(clubMatches);
    const exercises=batch.exerciseIds.map(id=>Store.getById(id)).filter(Boolean).filter(x=>(!selected||selected==='ht')&&search('HT '+x.name+' 발 간격 하체 스쿼트'));
    const ht=selectedClub()?[]:exercises.map(exerciseSummaryRow);
    const controls='<div class="batch-controls">'+seenFilter().replace(/<p class="g-seen-help">.*?<\/p>/,'')+'<label class="batch-category-label" for="batch-category">분류<select id="batch-category" name="category" form="batch-search-form" data-no-draft>'+filters.map(([id,t])=>'<option value="'+id+'" '+(id===selected?'selected':'')+'>'+t+'</option>').join('')+'</select></label></div>';
    const tools='<details class="batch-tools"><summary>설명·검색'+(view.golfQuery?' · 검색 적용 중':'')+'</summary><p class="g-meta">'+e(batch.requestedAt.slice(5).replace('-','월 ')+'일')+' 요청 묶음 · 골프 '+scope.length+'편'+(batch.exerciseIds.length?' · HT '+batch.exerciseIds.length+'편':'')+'</p>'+(collections.length>1?'<nav class="batch-collections" aria-label="추가한 날짜">'+collections.slice().reverse().map(b=>'<a href="#golf/added?sourceId='+e(b.id)+'" '+(b.id===batch.id?'aria-current="page"':'')+'>'+e(b.requestedAt.slice(5).replace('-','.'))+' 모음</a>').join('')+'</nav>':'')+'<form id="batch-search-form" class="batch-search" data-g-form="batch-search"><label for="batch-q">이번 영상에서 찾기</label><input id="batch-q" name="q" data-no-draft value="'+e(view.golfQuery||'')+'" placeholder="예: 힘 빼기, 눌러치기"><button class="g-btn">찾기</button></form><p class="g-meta">제목은 영상 바로 열기 · 전체 설명·내 메모는 별도 확인<br>본 영상 표시는 영상 열기 기준이며 직접 변경할 수 있습니다.</p></details>';
    layout('<section class="batch-page g-summary-page" aria-labelledby="batch-title"><h2 id="batch-title">이번 추가 영상 <small>'+ (golf.length+ht.length)+'편</small></h2>'+controls+(matchingGolf.length||selectedClub()?clubLinks(view,matchingGolf,'#golf/added',true,exercises.length):'')+tools+threeLineList([...ht,...videoSummaryRows(golf,true).map(row=>({...row,title:(batch.first?.includes(row.id)?'우선 노출 · ':batch.practice?.includes(row.id)?'우선 연습 · ':'')+row.title}))],true)+(!golf.length&&!ht.length?'<p role="status">조건에 맞는 영상이 없습니다.</p>':'')+'</section>','videos');
  }
  function screenPage() {
    return summaryVideoPage(current,true);
  }
  function fieldPage() {
    const ids=content.videoGroups.find(g=>g.id==='field')?.videoIds||[];
    const scope=listedVideos().filter(v=>ids.includes(v.id)&&matches({...v,...videoNote(v.id)},current));
    const list=scope.filter(clubMatches);
    layout('<section class="g-summary-page g-field-page" aria-labelledby="g-field-title"><h2 id="g-field-title">실전 <small>'+list.length+'편</small></h2>'+clubLinks(current,scope,'#golf/field',true)+threeLineList(videoSummaryRows(list))+(list.length?'':'<p class="g-muted" role="status">현재 표시할 실전 영상이 없습니다.</p>')+'<details class="g-summary-tools"><summary>찾기·보관</summary>'+archiveFilter()+filters(current)+'</details><nav class="g-related-groups" aria-label="실전과 기본 연습 연결"><a href="#golf/group/downswing">다운스윙 기본 연습 ›</a></nav></section>','field');
  }
  function noteLinks(ids) { const links=ids.filter(id=>Store.getById(id)).map(id=>link('notes',id)).join(''); return links?`<div class="g-links">${links}</div>`:''; }
  function related(id) {
    const n=Store.getById(id); if(n?.part!=='golf') return '';
    const fs=activeFocus(id), history=state.focus.filter(f=>f.noteId===id&&!f.active);
    return `<div class="g-related" id="g-related">${block('내 연습에 반영한 핵심',fs.length?fs.map(focusRow).join(''):'<p class="g-muted">나의 연습 감각을 기록한 노트입니다. 레슨에서 확인한 내용은 출처와 함께 모아 보세요.</p>')}
      <div class="g-actions">${button('adopt','집중 항목 정하기',`data-kind="notes" data-id="${e(id)}"`)}${button('ask','레슨에서 질문',`data-kind="notes" data-id="${e(id)}"`)}</div>
      ${chips(topics(id))}${block('연결된 레슨',relatedLessons(id).map(lessonRow).join('')||'<p class="g-muted">아직 연결된 레슨이 없습니다.</p>')}${block('먼저 비교할 참고 영상',relatedVideos(id).map(({video,reason})=>`<p class="g-related-reason">${e(reason)}</p>${card(video)}`).join('')||'<p class="g-muted">아직 연결된 영상이 없습니다.</p>')}<a class="g-link" href="#golf/videos">전체 ${videos().length}편 보기</a>
      ${history.length?`<details class="g-history"><summary>이전에 집중했던 내용 (${history.length})</summary>${history.map(f=>`<p>${e(f.text)}</p><div class="g-meta">${e(f.created.slice(0,10))} · ${link(f.kind,f.sourceId)}</div>`).join('')}</details>`:''}</div>`;
  }
  function archiveControl(v) {
    const archived=isArchived(v.id);
    return `<div class="g-archive-control">${button('archive-video',archived?'다시 연습 · 복원':'습득 완료 · 보관',`data-id="${e(v.id)}" aria-pressed="${archived}"`)}<small>${archived?'보관됨 · 목록·추천·고정에서 숨김':'혼자 실행·오류 확인이 가능할 때 보관'}<br>이 기기에 저장 · 메모·레슨 연결 유지</small></div>`;
  }
  function videoChapters(v) {
    if (!v.chapters?.length) return '';
    const source = e(content.sourceIdFor(v));
    return block('구간별 연습', v.chapters.map(chapter => {
      const start = chapter.start;
      const time = Math.floor(start / 60) + ':' + String(start % 60).padStart(2, '0');
      return `<h3>${e(chapter.title)}</h3><p>${e(chapter.summary)}</p><a class="g-link" href="https://www.youtube.com/watch?v=${source}&t=${start}s" target="_blank" rel="noopener noreferrer">${e(chapter.title)} · ${time}부터 보기 ↗</a>`;
    }).join(''));
  }
  function videoDetail(id) {
    const v=video(id);
    if((content.removedVideoIds||[]).includes(id))return layout('<h2>삭제된 영상입니다</h2><a class="g-link" href="#golf/videos">영상 목록</a>','videos');
    if (!v && (state.deletedVideoIds || []).includes(id)) return layout('<h2>이 기기에서 삭제한 영상입니다</h2><a class="g-link" href="#golf/videos">영상 목록</a>','videos');
    if(!v) return layout(isVideoDeleted(id)?`<h2>이 기기에서 삭제 요청한 영상입니다</h2><p>메모는 보존되어 있습니다. 요청을 취소하면 이 기기에서 다시 볼 수 있습니다.</p><div class="g-actions">${button('restore-video','이 기기에 복원',`data-id="${e(id)}"`)}<a class="g-link" href="#golf/videos">영상 목록</a></div>${pendingDeletions()}`:'<p>찾을 수 없는 영상입니다.</p>','videos');
    id=v.id; // Resolve a source/alternate URL to the existing personal-record key.
    const n=state.videoNotes[id]||{};
    const group=content.videoGroupFor(v);
    const detailMoments=v.sourceReview?.status==='verified'?keyMessage(v.id).moments:v.moments;
    const listReturn=api.videoListReturn?.();
    const backHref=listReturn?.hash|| (current?.golfArchive==='only'?'#golf/key-messages?golfArchive=only':group?groupHref(group.id):'#golf/videos');
    const backLabel=listReturn?'보던 영상 목록':current?.golfArchive==='only'?'보관영상':group?group.title:'유튜브 목록';
    const relatedIds=notes().filter(x=>v.topics.some(t=>topics(x.id).includes(t))).map(x=>x.id);
    layout(`<a class="back" ${listReturn?'data-video-list-back':''} href="${backHref}">‹ ${e(backLabel)}</a>${group&&current?.golfArchive!=='only'?'<a class="g-all-videos" href="#golf/videos">전체 영상 보기</a>':''}<div class="g-meta">${e(v.channel)} · ${e(v.duration)} · ${addedLabel(v)} · ${publishedLabel(v)}</div><div class="g-title-row"><h2 class="g-title">${e(v.title)}</h2><div class="d-actions">${favoriteButton(v)}<button type="button" class="icon-btn edit-text" data-g="video-edit" data-id="${e(id)}" title="수정" aria-label="${e(v.title)} · 수정">✏️ 수정</button></div></div>${archiveControl(v)}${seenControl(v,true)}${placement(v)}${chips(v.topics)}${chips(v.tags||[])}${lessonConnection(v)}${v.lessonId?link('lessons',v.lessonId,'첫 레슨 복습 기준 보기'):''}${videoChapters(v)}${frames(v)}
      ${dailyPracticeDetail(v)}${['lGgedAC0KCA','kuRoseAIbtw','4Eof_tmI0Ag'].includes(v.id)?(window.TrainingQuestions?.golfLessonContext?.()||''):''}${window.GolfQuestions?.videoConnections(id)||''}${soloPractice(v)}${practicalSummary(v)}<div class="g-actions g-video-primary-actions">${button('memo-jump','메모 남기기')}${button('ask','레슨에서 질문',`data-kind="videos" data-id="${id}"`)}</div>
      ${block('내 적용 메모',`<form data-g-form="video" data-id="${id}"><label for="g-video-status">확인 상태</label><select id="g-video-status" name="status">${[...new Set(['참고 중','프로에게 질문','레슨에서 확인',...(n.status?[n.status]:[])])].map(s=>`<option ${videoStatus(v)===s?'selected':''}>${e(s)}</option>`).join('')}</select><label for="g-video-memo">느낀 점·결과</label><textarea id="g-video-memo" name="memo" rows="4" placeholder="편안함·오른팔 긴장·타점 변화와 프로에게 확인할 점">${e(n.memo||'')}</textarea><button class="g-btn g-primary">메모 저장</button></form>`)}
      <details class="g-history"><summary>기존 감각 노트에 연결</summary>${button('adopt','내 연습에 반영',`data-kind="videos" data-id="${id}"`)}</details>
      <div class="g-actions">${deleteButton(v)}</div>${viewOptions(v)}
      <div class="g-player" id="g-player">${button('play','앱에서 재생',`data-id="${e(id)}"`)}</div>
      <div class="g-moments">${detailMoments.map(m=>`<a data-video-source="${e(v.id)}" href="${e(sourceHref(v,m.s))}" target="_blank" rel="noopener noreferrer">${Math.floor(m.s/60)}:${String(Math.floor(m.s)%60).padStart(2,'0')} ${e(m.label.replace(/^\d+:\d+\s*·?\s*/,''))} ↗</a>`).join('')}</div>
      ${sourceDetail(v)}
      ${v.connection||relatedIds.length?block('내 스윙과 연결',(v.connection?paras(v.connection):'')+noteLinks(relatedIds)):''}
      ${v.relatedVideoIds?block('다음 동작으로 연결','<div class="g-related-video-links">'+v.relatedVideoIds.map(activeVideo).filter(Boolean).map(item=>'<a class="g-link" href="'+href('videos',item.id)+'"><strong>'+e(videoTitle(item))+'</strong><small>'+e(item.backswingGuide?.role||content.videoGroupFor(item)?.title||'관련 영상')+' · '+e(content.clubLabels[content.clubFor(item).value])+'</small></a>').join('')+'</div>'):''}
      ${block('연결된 레슨',lessons().filter(l=>(l.videoIds||[]).includes(id)).map(lessonRow).join('')||'<p class="g-muted">이 영상을 참고한 레슨을 기록하면 여기에 연결됩니다.</p>')}
      ${state.questions.some(q=>q.sourceId===id)?block('이 영상에서 남긴 질문',questionRows(state.questions.filter(q=>q.sourceId===id))):''}
      <details class="g-history"><summary>원본 제목</summary><p>${e(v.originalTitle)}</p></details>`,group?.id==='field'?'field':'videos');
  }
  function videoEditor(id) {
    const v=video(id); if(!v) return go('videos');
    const lines=practiceLines(v);
    const p={labels:lines.map(row=>row[0]),action:lines[0][1],feel:lines[1][1],check:lines[2][1]};
    layout(`<a class="back" href="${href('videos',id)}">‹ 취소</a><h2>영상 수정</h2><form class="g-editor" data-g-form="video-edit" data-id="${e(id)}">
      ${field('title','영상 이름',v.title,'text',true)}
      ${field('action',p.labels[0],p.action,'textarea',true)}
      ${field('feel',p.labels[1],p.feel,'textarea',true)}
      ${field('check',p.labels[2],p.check,'textarea',true)}
      <div class="g-actions"><button class="g-btn g-primary">저장</button>${button('video-reset','기본 내용 복원',`data-id="${e(id)}"`)}</div>
    </form>`,'videos');
  }
  function lessonVideoSection(l) {
    const collection=l.videoCollection, primary=(collection?.videoIds||l.videoIds||[]).filter(id=>(l.videoIds||[]).includes(id)).map(video).filter(Boolean), other=(collection?(l.videoIds||[]).filter(id=>!collection.videoIds.includes(id)):[]).map(video).filter(Boolean);
    if(collection?.placement==='top'||collection?.groups?.length){
      const card=v=>compactCard(v).replace('</article>',(l.videoReasons?.[v.id]?'<p class="g-lesson-video-reason">'+e(l.videoReasons[v.id])+'</p>':'')+'</article>');
      const seen=new Set(primary.map(v=>v.id));
      const groups=(collection.groups||[]).map(g=>{const items=(g.videoIds||[]).filter(id=>(l.videoIds||[]).includes(id)&&!seen.has(id)).map(video).filter(Boolean);items.forEach(v=>seen.add(v.id));return items.length?'<details class="g-lesson-video-more"><summary>'+e(g.title)+' · '+items.length+'편</summary><div class="g-video-grid">'+items.map(card).join('')+'</div></details>':'';}).join('');
      const remaining=other.filter(v=>!seen.has(v.id));
      return '<section class="g-video-section g-lesson-videos"><header><h2>'+e(collection.title)+'</h2></header><p>'+e(collection.intro||'')+'</p><div class="g-video-grid">'+(primary.map(card).join('')||'<p class="g-muted">연결한 영상이 없습니다.</p>')+'</div>'+groups+(remaining.length?'<details><summary>함께 연결한 보조 영상</summary><div class="g-video-grid">'+remaining.map(card).join('')+'</div></details>':'')+'<p class="g-meta">'+e(collection.footer||'')+'</p></section>';
    }
    return '<section class="g-video-section g-lesson-videos"><header><h2>'+e(collection?.title||'레슨 복습용 보조 영상')+'</h2></header><div class="g-video-grid">'+(primary.map(compactCard).join('')||'<p class="g-muted">연결한 영상이 없습니다.</p>')+'</div>'+(other.length?'<details><summary>함께 연결한 보조 영상 '+other.length+'편</summary><div class="g-video-grid">'+other.map(compactCard).join('')+'</div></details>':'')+'</section>';
  }
  function lessonDetail(id) {
    const l=lesson(id); if(!l) return layout('<p>찾을 수 없는 레슨입니다.</p>','lessons');
    layout(`<a class="back" href="#golf/lessons">‹ 레슨 목록</a><div class="g-meta">${e(l.date)}${l.coach?' · '+e(l.coach):''}</div><h2 class="g-title">${e(l.title)}</h2>${chips(l.topics||[])}
      ${l.videoCollection?.placement==='top'?lessonVideoSection(l):''}
      ${[['발견한 문제',l.problem],['코치의 교정·느껴야 할 감각',l.correction],['연습 방법·숙제',l.homework],['기존 설명과 달라진 점',l.difference],['내 연습 결과',l.result]].filter(([,s])=>s).map(([t,s])=>block(t,paras(s))).join('')}
      <div class="g-actions">${button('lesson-edit','레슨 수정',`data-id="${e(id)}"`)}</div>
      ${l.integrationSources?.length?block('마지막 레슨에 통합한 과거 코칭',l.integrationSources.map(source=>{const item=lesson(source.lessonId);return item?'<p>'+link('lessons',item.id,item.date+' · '+item.title)+'<br>'+e(source.role)+'</p>':'';}).join('')):''}
      ${window.GolfPractice.leftArmGuide(l)}${window.GolfPractice.lessonEvidence(l,state)}${block('연결된 스윙 노트',noteLinks(l.noteIds||[]))}${l.videoCollection?.placement==='top'?'':lessonVideoSection(l)}
      ${l.videoCaution?paras(l.videoCaution):''}${state.questions.some(q=>q.lessonId===id)?block('이 레슨에서 확인한 질문',questionRows(state.questions.filter(q=>q.lessonId===id))):''}`,'lessons');
  }
  function field(name,label,value='',type='textarea',required=false) {
    const props=`id="g-${name}" name="${name}" ${required?'required':''}`;
    return `<label for="g-${name}">${label}</label>${type==='textarea'?`<textarea ${props} rows="3">${e(value)}</textarea>`:`<input ${props} type="${type}" value="${e(value)}">`}`;
  }
  function choices(name,items,selected=[]) {
    return `<div class="g-choices">${items.map(x=>`<label><input id="g-${e(name)}-${e(encodeURIComponent(x.id))}" type="checkbox" name="${name}" value="${e(x.id)}" ${selected.includes(x.id)?'checked':''}> <span>${e(x.title||x.name)}</span></label>`).join('')}</div>`;
  }
  function lessonEditor(id) {
    const l=lesson(id)||{}, pending=allQuestions().filter(q=>!q.lessonId||q.lessonId===id);
    layout(`<a class="back" href="${id?href('lessons',id):'#golf/lessons'}">‹ 취소</a><h2>${id?'레슨 수정':'레슨 기록'}</h2><form class="g-editor" data-g-form="lesson" data-id="${e(id||'')}">
      ${field('date','레슨 날짜',l.date||Store.todayStr(),'date',true)}${field('title','레슨 제목',l.title||'','text',true)}${field('coach','코치',l.coach||'','text')}
      <fieldset><legend>관련 스윙 노트</legend>${choices('noteIds',notes(),l.noteIds||[])}</fieldset>
      <fieldset><legend>교정 주제</legend>${choices('topics',content.topics.map(t=>({id:t,title:t})),l.topics||[])}</fieldset>
      ${field('problem','발견한 문제',l.problem)}${field('correction','코치의 교정·감각',l.correction,'textarea',true)}${field('practiceCue','빠른 복습에 표시할 한 문장',l.practiceCue||l.correction||'','textarea',true)}${field('homework','연습 방법·숙제',l.homework)}${field('difference','기존 설명과 달라진 점',l.difference)}${field('result','내 연습 결과',l.result)}
      <fieldset><legend>함께 확인한 영상</legend>${choices('videoIds',allVideos().filter(v=>!isArchived(v.id)||(l.videoIds||[]).includes(v.id)).map(displayVideo),l.videoIds||[])}</fieldset>
      ${pending.length?`<fieldset><legend>이번에 답변받은 질문</legend>${choices('questionIds',pending.map(q=>({id:q.id,title:q.text})),pending.filter(q=>q.lessonId===id&&id).map(q=>q.id))}<p class="g-meta">답변은 위의 교정·감각에 기록하세요. 질문의 출처도 자동 연결됩니다.</p></fieldset>`:''}
      <p class="g-meta">최근 레슨은 지금 할 것의 빠른 복습에 표시됩니다.</p><button class="g-btn g-primary">레슨 저장</button></form>`,'lessons');
  }
  function questionEditor(view) {
    const q=allQuestions().find(q=>q.id===view.golfId);
    const kind=q?.kind||view.sourceKind||'general', id=q?.sourceId||view.sourceId||'';
    const origin=kind!=='general' && source(kind,id);
    const back=origin?href(kind,id):'#golf/questions';
    const backLabel=origin?sourceTitle(kind,id):'골프 질문 목록';
    const v=kind==='videos'?video(id):null;
    const suggestion=v?(practical(v).kind==='metadata'?practical(v).check:v.question||practical(v).check):'';
    layout(`<a class="back" href="${back}">‹ ${e(backLabel)}</a><h2>다음 레슨에 질문</h2><form class="g-editor" data-g-form="question" data-id="${e(q?.id||'')}" data-kind="${e(kind)}" data-source="${e(id)}">${field('text','확인하고 싶은 내용',q?.text||suggestion,'textarea',true)}<button class="g-btn g-primary">질문 저장</button></form>`,'lessons');
  }
  function adoptionEditor(view) {
    const kind=view.sourceKind,id=view.sourceId,s=source(kind,id);
    if(!s) return go();
    const defaultText=kind==='videos'?practical(s).action:kind==='lessons'?s.correction:s.spec;
    layout(`<a class="back" href="${href(kind,id)}">‹ ${e(sourceTitle(kind,id))}</a><h2>지금 집중할 것</h2><p class="g-intro">직접 적용할 한 가지를 적고 연결할 클럽을 고르세요.</p><form class="g-editor" data-g-form="adopt" data-kind="${e(kind)}" data-source="${e(id)}"><label for="g-noteId">연결할 스윙 노트</label><select name="noteId" id="g-noteId" required>${notes().map(n=>`<option value="${e(n.id)}" ${n.id===(kind==='lessons'?s.noteIds?.[0]:id)?'selected':''}>${e(n.name)}</option>`).join('')}</select>${field('text','내 연습 핵심',defaultText,'textarea',true)}<p class="g-meta">출처와 반영 이력을 남깁니다. 현재 집중 항목은 최대 3개입니다.</p><button class="g-btn g-primary">집중 항목으로 저장</button></form>`,'notes');
  }
  function topicPage(t) {
    const legacy={'오른팔 위치·벌어짐':'백스윙 시 오른팔 위치','몸통 회전·자세 유지':'백스윙 시 몸통 회전','오른팔 사용·연습 드릴':'백스윙 시 오른팔 위치'};
    if(legacy[t])return go('topic',legacy[t]);
    if((content.videoTags||[]).includes(t)){
      const items=videoGroups().filter(g=>groupIdsFor('backswing').includes(g.id)).flatMap(g=>g.videoIds).map(activeVideo).filter(v=>v&&seenMatches(v)&&(v.tags||[]).includes(t));
      return layout('<a class="back" href="#golf/group/backswing">‹ 백스윙</a><h2>'+e(t)+'</h2>'+clubLinks(current,items,'#golf/topic/'+encodeURIComponent(t),true)+'<section class="g-video-section">'+threeLineList(videoSummaryRows(items.filter(clubMatches)))+'</section>','videos');
    }
    if(!content.topics.includes(t)) return go();
    const items=videos().filter(v=>seenMatches(v)&&v.topics.includes(t));
    layout(`<a class="back" href="#golf/notes">‹ 스윙 노트</a><h2>${e(t)}</h2>${block('스윙 노트',noteLinks(notes().filter(n=>topics(n.id).includes(t)).map(n=>n.id)))}${block('개인 레슨',lessons().filter(l=>(l.topics||[]).includes(t)).map(lessonRow).join('')||'<p class="g-muted">이 주제의 개인 레슨은 아직 없습니다.</p>')}${block('참고 영상',clubLinks(current,items,'#golf/topic/'+encodeURIComponent(t),true)+threeLineList(videoSummaryRows(items.filter(clubMatches))))}`);
  }
  function searchPage(view) { return api.go('search',{q:view.golfQuery||'',scope:'all',__historyMode:'replace'}); }

  // User explicitly retired the old five-shot records. Keep every other field intact.
  function retireFiveShotRecords(){
    if(loadError||!persistence||!Object.hasOwn(state,'practiceRecords'))return;
    try{state=persistence.update(s=>{delete s.practiceRecords;});}
    catch{api.toast('5구 기록 정리를 완료하지 못했습니다. 다른 기록은 유지했으며 다음 접속 때 다시 시도합니다.');}
  }
  function retireRemovedVideos(){
    if(loadError||!persistence)return;const removed=new Set(content.removedVideoIds||[]);
    if(!removed.size||!([...removed].some(id=>Object.hasOwn(state.videoNotes,id))||state.focus.some(x=>x.kind==='videos'&&removed.has(x.sourceId))))return;
    try{state=persistence.update(next=>{for(const id of removed)delete next.videoNotes[id];next.focus=next.focus.filter(x=>!(x.kind==='videos'&&removed.has(x.sourceId)));});}catch{api.toast('삭제한 영상의 기기 기록 정리를 다음 접속 때 다시 시도합니다.');}
  }
  function configure(config) {
    bindToday(config.app);
    api=config;
    retireFiveShotRecords();
    retireRemovedVideos();
    window.GolfPractice.configure({app:api.app,change,go,toast:api.toast,finishSaved,lessons,isVideoDeleted});
    Store.completeRemovedDeletionRequests?.('video',content.videos.map(item=>item.id));
    if (persistence && !unsubscribe) unsubscribe = window.Persistence.subscribe(event=>{
      if ((event.key!==KEY && event.key!==null) || (!event.external&&!event.restored)) return;
      if ((window.AppDrafts?.activePending?.() ?? window.AppDrafts?.hasPending?.()) || window.AppDrafts?.hasUnstored?.()) {
        api.toast('다른 탭의 기록이 바뀌었습니다. 작성 중인 내용은 초안으로 유지합니다.');
        return;
      }
      state=persistence.reload(); loadError=!persistence.status().ok;
      retireFiveShotRecords();
    retireRemovedVideos();
      if(current) api.refresh();
    });
    api.app.addEventListener('click', ev=>{
      const channelLink=ev.target.closest('.g-channel-filter a');
      if(channelLink?.hash&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&!ev.altKey){
        const reveal=()=>requestAnimationFrame(()=>document.querySelector('.g-channel-filter')?.scrollIntoView({block:'start'}));
        if(channelLink.hash===location.hash)reveal();
        else window.addEventListener('ptgolf-screen-rendered',reveal,{once:true});
      }
      const b=ev.target.closest('[data-g]'); if(!b) return;
      ev.preventDefault(); ev.stopPropagation(); const id=b.dataset.id,kind=b.dataset.kind;
      if(b.dataset.g==='stage-jump'){const target=api.app.querySelector('#'+b.getAttribute('aria-controls'));if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'instant'});}return;}
      if(b.dataset.g==='memo-jump'){const field=api.app.querySelector('#g-video-memo');field?.focus({preventScroll:true});field?.scrollIntoView({block:'center'});return;}
      if(b.dataset.g==='toggle-seen'){const v=video(id);if(v&&change(s=>{s.videoNotes[v.id]={...s.videoNotes[v.id],seen:!isSeen(v.id)};})){api.refresh();api.app.querySelector('.g-seen-control[data-id="'+v.id+'"]')?.focus({preventScroll:true});}return;}
      if(b.dataset.g==='delete-video')return requestVideoDeletion(id);
      if(b.dataset.g==='archive-filter')return go('key-messages',null,{golfGroup:null,golfQuery:'',golfTopic:null,golfClub:null,cat:null,golfArchive:current.golfArchive==='only'?null:'only'});
      if(b.dataset.g==='restore-archived-video') {
        const v=video(id);if(!v)return;
        // Explicit false is idempotent even if another tab already restored this video.
        if(change(s=>{s.videoNotes[v.id]={...s.videoNotes[v.id],archived:false};})) {
          api.toast('다시 연습 목록으로 복원했습니다.');api.refresh();
          (api.app.querySelector('[data-g="restore-archived-video"]')||api.app.querySelector('#g-key-title'))?.focus({preventScroll:true});
        }
        return;
      }
      if(b.dataset.g==='archive-video') {
        const v=video(id);if(!v)return;
        const archived=!isArchived(v.id);
        if(change(s=>{s.videoNotes[v.id]={...s.videoNotes[v.id],archived};})) {
          api.toast(archived?'습득 완료 · 보관했습니다. 보관영상에서 다시 볼 수 있습니다.':'다시 연습 목록으로 복원했습니다.');api.refresh();
        }
        return;
      }
      if(b.dataset.g==='favorite-video') {
        const v=video(id); if(!v)return;
        const nextFavorite=!videoNote(id).favorite;
        if(change(s=>{
          const next={...(s.videoNotes[id]||{})};
          if(nextFavorite)next.favorite=true;else delete next.favorite;
          if(Object.keys(next).length)s.videoNotes[id]=next;else delete s.videoNotes[id];
        })) { api.toast(nextFavorite?'⭐ 즐겨찾기 추가':'즐겨찾기 해제'); api.refresh(); }
        return;
      }
      if(b.dataset.g==='video-edit')return go('video-edit',id);
      if(b.dataset.g==='video-reset') {
        const v=content.videos.find(item=>item.id===id); if(!v)return;
        if(change(s=>{
          const next={...(s.videoNotes[id]||{})};
          for(const key of ['title','action','feel','check'])delete next[key];
          if(Object.keys(next).length)s.videoNotes[id]=next;else delete s.videoNotes[id];
        })) { api.toast('기본 내용을 복원했습니다.'); go('videos',id); }
        return;
      }
      if(b.dataset.g==='restore-video') {
        if ((state.deletedVideoIds || []).includes(id)) return;
        try { Store.restoreDeleted(id,'video'); api.toast('이 기기에 영상을 복원했습니다.'); api.refresh(); }
        catch(error){api.toast(error.message||'영상을 복원하지 못했습니다.');}
        return;
      }
      if(b.dataset.g==='resubmit-deletion') {
        const request=deletionRequests().find(item=>item.id===id);
        if(request)api.openDeletionIssue?.(request);
        return;
      }
      if(b.dataset.g==='jump-related') { document.getElementById('g-related')?.scrollIntoView({block:'start'}); return; }
      if(b.dataset.g==='category') return go('notes',null,{cat:id||null});
      if(b.dataset.g==='lesson-new') return go('lesson-edit');
      if(b.dataset.g==='lesson-edit') return go('lesson-edit',id);
      if(b.dataset.g==='question-edit') return go('question-edit',id);
      if(b.dataset.g==='ask') {
        const old=state.questions.find(q=>q.kind===kind&&q.sourceId===id&&!q.lessonId);
        return go('question-edit',old?.id||null,{sourceKind:kind,sourceId:id});
      }
      if(b.dataset.g==='adopt') return go('adopt',null,{sourceKind:kind,sourceId:id});
      if(b.dataset.g==='clear-filter') return go(current.golfTab,null,{golfTopic:null});
      if(b.dataset.g==='unpin') { if(change(s=>{const f=s.focus.find(x=>x.id===id);if(f){f.active=false;f.ended=stamp();}})){api.toast('집중 항목을 해제하고 이력에 남겼습니다.');api.refresh();} return; }
      if(b.dataset.g==='play' && video(id)) {
        if(api.videoOpened)api.videoOpened(id);else recordVideoOpen(id);
        const savedVideo=video(id);if(savedVideo?.localSource){const player=document.createElement('video');player.src=savedVideo.localSource;player.controls=true;player.playsInline=true;player.autoplay=true;player.preload='metadata';document.getElementById('g-player').replaceChildren(player);return;}
        const f=document.createElement('iframe'); f.src=`https://www.youtube-nocookie.com/embed/${e(content.sourceIdFor(video(id)))}?autoplay=1&playsinline=1&rel=0`;
        f.title=video(id).title; f.allow='autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen=true;
        f.referrerPolicy='strict-origin-when-cross-origin'; document.getElementById('g-player').replaceChildren(f);
      }
    });
    api.app.addEventListener('change',ev=>{
      if(ev.target.matches('select#batch-category'))ev.target.form?.requestSubmit();
    });
    api.app.addEventListener('submit',ev=>{
      const form=ev.target.closest('[data-g-form]'); if(!form) return;
      ev.preventDefault(); const fd=new FormData(form), text=n=>String(fd.get(n)||'').trim(), all=n=>fd.getAll(n).map(String);
      if(form.dataset.gForm==='batch-search')return go('added',null,{golfQuery:text('q'),cat:text('category')||null,golfClub:null,golfArchive:null,golfSeen:current.golfSeen||'unseen',sourceId:current.sourceId||null});
      if(form.dataset.gForm==='key-search')return go('key-messages',null,{golfQuery:text('q'),cat:text('section')||null,golfClub:selectedClub()||null,golfArchive:current?.golfArchive||null});
      if(form.dataset.gForm==='search') return api.go('search',{q:text('q'),scope:'all'});
      if(form.dataset.gForm==='video') {
        if(change(s=>{s.videoNotes[form.dataset.id]={...s.videoNotes[form.dataset.id],memo:text('memo'),status:text('status')};})){finishSaved(form,'메모 저장됨');} return;
      }
      if(form.dataset.gForm==='video-edit') {
        const original=content.videos.find(v=>v.id===form.dataset.id); if(!original)return;
        const base=content.practicalFor(original), values={title:text('title'),action:text('action'),feel:text('feel'),check:text('check')};
        if(Object.values(values).some(value=>!value))return;
        if(change(s=>{
          const next={...(s.videoNotes[original.id]||{})};
          for(const [key,value] of Object.entries(values)) {
            const originalValue=key==='title'?original.title:base[key];
            if(value===originalValue)delete next[key];else next[key]=value;
          }
          if(Object.keys(next).length)s.videoNotes[original.id]=next;else delete s.videoNotes[original.id];
        })) { if(finishSaved(form,'영상 내용을 수정했습니다.'))go('videos',original.id); }
        return;
      }
      if(form.dataset.gForm==='question') {
        if(!text('text')) return;
        const id=form.dataset.id||uid();
        const previous=allQuestions().find(q=>q.id===id);
        if(change(s=>{const old=s.questions.find(q=>q.id===id);const q={id,kind:form.dataset.kind,sourceId:form.dataset.source,text:text('text'),created:previous?.created||stamp()};if(old)Object.assign(old,q);else s.questions.push(q);})){form.dataset.id=id;if(finishSaved(form,'레슨 질문에 저장했습니다.')){if(form.dataset.kind==='general')api.go('coach',{part:'golf',coachTab:'questions'});else go('lessons');}} return;
      }
      if(form.dataset.gForm==='adopt') {
        if(!text('text')||!Store.getById(text('noteId'))) return;
        if(activeFocus().length>=3&&!state.focus.some(f=>f.id===form.dataset.id)){api.toast('집중 항목 3개 중 하나를 해제한 뒤 추가하세요.');return;}
        const item={id:form.dataset.id||uid(),text:text('text'),noteId:text('noteId'),kind:form.dataset.kind,sourceId:form.dataset.source,active:true,created:stamp()};
        if(state.focus.some(f=>f.id!==item.id&&f.active&&f.noteId===item.noteId&&f.text===item.text)){api.toast('이미 같은 집중 항목이 있습니다.');return;}
        if(change(s=>{const existing=s.focus.find(f=>f.id===item.id);if(existing)Object.assign(existing,item);else s.focus.push(item);})){form.dataset.id=item.id;if(finishSaved(form,'내 연습에 반영했습니다.'))go('notes');} return;
      }
      if(form.dataset.gForm==='lesson') {
        if(!text('title')||!text('correction')||!/^\d{4}-\d{2}-\d{2}$/.test(text('date')))return;
        const selected=allQuestions().filter(q=>all('questionIds').includes(q.id));
        const ls={...(lesson(form.dataset.id)||{}),id:form.dataset.id||uid(),practiceCue:text('practiceCue')||text('correction'),practicePoints:text('correction').split(/\n/).map(t=>t.trim()).filter(Boolean).slice(0,2),practiceClubs:all('noteIds').map(id=>({golf_iron7:'7번 아이언',golf_iron5:'5번 아이언',golf_ironp:'P 아이언',golf_driver:'드라이버'})[id]).filter(Boolean),date:text('date'),title:text('title'),coach:text('coach'),problem:text('problem'),correction:text('correction'),homework:text('homework'),difference:text('difference'),result:text('result'),
          noteIds:[...new Set([...all('noteIds'),...(lesson(form.dataset.id)?.noteIds||[]).filter(id=>Store.isDeleted?.('exercise',id)),...selected.filter(q=>q.kind==='notes').map(q=>q.sourceId)])],
          videoIds:[...new Set([...all('videoIds'),...(lesson(form.dataset.id)?.videoIds||[]).filter(isVideoDeleted),...selected.filter(q=>q.kind==='videos').map(q=>q.sourceId)])],topics:all('topics'),updated:stamp()};
        if(!ls.noteIds.length){api.toast('관련 스윙 노트를 하나 이상 선택하세요.');return;}
        ls.topics=[...new Set([...ls.topics,...ls.videoIds.flatMap(id=>video(id)?.topics||[])])];
        if(change(s=>{const i=s.lessons.findIndex(l=>l.id===ls.id);if(i<0)s.lessons.push(ls);else s.lessons[i]=ls;s.practice={...s.practice,sourceKind:'lesson',lessonId:ls.id};selected.filter(q=>!s.questions.some(old=>old.id===q.id)).forEach(q=>s.questions.push({...q}));s.questions.forEach(q=>{if(all('questionIds').includes(q.id))q.lessonId=ls.id;else if(q.lessonId===ls.id)delete q.lessonId;});})){form.dataset.id=ls.id;if(finishSaved(form,'레슨을 저장했습니다.'))go('lessons',ls.id);}return;
      }
    });
  }
  function openLink(hash, historyMode='replace') {
    const groupMatch=/^#golf\/group\/([a-z0-9-]+)$/.exec(hash);
    if(groupMatch){
      const requested=canonicalGroup(groupMatch[1]),group=videoGroups().find(g=>g.id===requested);
      go('videos',null,{golfGroup:group?.id||(libraryPages.includes(requested)?requested:null),golfQuery:'',golfTopic:null,cat:null,__historyMode:historyMode});return true;
    }
    if(/^#golf\/?$/.test(hash)){go('lessons',null,{golfQuery:'',golfTopic:null,cat:null,__historyMode:historyMode});return true;}
    const m=/^#golf\/(today|notes|lessons|videos|video-edit|video-favorites|topic|field|key-messages)(?:\/([^/]+))?$/.exec(hash);if(!m)return false;
    let id;try{id=m[2]?decodeURIComponent(m[2]):null;}catch{return false;}
    go(m[1],id,{golfQuery:'',golfTopic:null,cat:null,__historyMode:historyMode});return true;
  }
  return {configure,render,related,isSeen,recordVideoOpen,importOpenedVideos,refreshSeenList,savedQuestionsHtml,openLink,searchRecords,questionShortcut,personalPracticePin,pinnedSequence,pinnedPractice,dailyPracticePin,ironRelaxPracticePin,rightArmPracticePin,finalLessonPracticeNow,basicPracticePin,secondaryPracticePin,recentPractice,stagePractice,learningSources:()=>({lessons:lessons(),notes:notes(),videos:videos().map(displayVideo),practice:window.GolfPractice.practiceSource(state)})};
})();
