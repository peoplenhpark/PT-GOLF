/* URL and session history are independent of screen rendering. */
window.AppNavigation = (() => {
  const encode = encodeURIComponent;
  function hashFor(v) {
    let path = '#home';
    const p = new URLSearchParams();
    if (v.name === 'part') { path = '#' + v.part; if(v.cat) p.set('cat',v.cat); if(v.part==='ht'&&['today','library'].includes(v.htStart))p.set('start',v.htStart); }
    if(v.name==='coach'){path='#'+v.part+'/'+(v.coachTab||'now');if(v.coachId)p.set('criterion',v.coachId);if(v.coachSource)p.set('source',v.coachSource);if(v.coachRecord)p.set('record',v.coachRecord);if(v.coachTopic)p.set('topic',v.coachTopic);if(v.coachTab==='now'&&v.coachStart==='recent')p.set('start','recent');if(v.part==='golf'&&v.coachTab==='now'&&['backswing','downswing','impact','follow-through'].includes(v.coachStage))p.set('stage',v.coachStage);}
    if (v.name === 'detail') path = '#exercise/' + encode(v.id);
    if (v.name === 'favorites') path = '#favorites';
    if (v.name === 'calendar') { path='#calendar'; if(Number.isInteger(v.calYear)) p.set('year',v.calYear); if(Number.isInteger(v.calMonth)) p.set('month',v.calMonth); }
    if (v.name === 'search') { path='#search'; if(v.q) p.set('q',v.q); if(v.scope) p.set('scope',v.scope); }
    if (v.name === 'golf-hub') {
      path = v.golfGroup && v.golfTab==='videos' && !v.golfId ? '#golf/group/'+encode(v.golfGroup) :
        '#golf/'+(v.golfTab || 'lessons')+(v.golfId?'/'+encode(v.golfId):'');
      for (const key of ['golfQuery','golfTopic','golfClub','golfArchive','golfSeen','cat','sourceKind','sourceId']) if(v[key]) p.set(key,v[key]);
    }
    return path + (p.size ? '?' + p : '');
  }
  function fromHash(hash) {
    const [raw,query] = (hash || '#home').split('?');
    const p = new URLSearchParams(query || '');
    let parts; try { parts=raw.slice(1).split('/').map(decodeURIComponent); } catch { return {name:'home'}; }
    const [a,b,c] = parts;
    if(['pt','golf'].includes(a)&&b==='standards')return {name:'coach',part:a,coachTab:'now'};
    if(['pt','golf'].includes(a)&&b==='now')return {name:'coach',part:a,coachTab:b,coachId:p.get('criterion'),coachSource:p.get('source'),coachRecord:p.get('record'),coachTopic:p.get('topic'),...(b==='now'&&p.get('start')==='recent'?{coachStart:'recent'}:{}),...(a==='golf'&&b==='now'&&['backswing','downswing','impact','follow-through'].includes(p.get('stage'))?{coachStage:p.get('stage')}:{})};
    if(['pt','golf'].includes(a)&&b==='questions')return {name:'coach',part:a,coachTab:'questions',coachSource:p.get('source')};
    if(a==='golf'&&!b)return {name:'coach',part:'golf',coachTab:'now'};
    if(a==='exercise' && b) return {name:'detail',id:b};
    if(a==='pt'||a==='ht') return {name:'part',part:a,cat:p.get('cat'),...(a==='ht'&&['today','library'].includes(p.get('start'))?{htStart:p.get('start')}:{})};
    if(a==='favorites') return {name:'favorites'};
    if(a==='calendar') return {name:'calendar',calYear:p.has('year')?Number(p.get('year')):undefined,calMonth:p.has('month')?Number(p.get('month')):undefined};
    if(a==='search') return {name:'search',q:p.get('q')||'',scope:p.get('scope')||'all'};
    if(a==='golf') {
      const v={name:'golf-hub',part:'golf',golfTab:b||'lessons',golfId:c||null,golfGroup:null,golfQuery:'',golfTopic:null,golfClub:null,golfSeen:null,cat:null,sourceKind:null,sourceId:null};
      if(b==='group') Object.assign(v,{golfTab:'videos',golfId:null,golfGroup:c});
      for(const k of ['golfQuery','golfTopic','golfClub','golfArchive','golfSeen','cat','sourceKind','sourceId']) if(p.has(k))v[k]=p.get(k);
      if(!['all','unseen','seen'].includes(v.golfSeen))v.golfSeen=null;
      if(!['iron','driver','both','putter','unknown','trainer','wood','short','mixed','general'].includes(v.golfClub))v.golfClub=null;
      if(['only','include'].includes(v.golfArchive))v.golfArchive='only';else delete v.golfArchive;
      return v;
    }
    return {name:'home'};
  }
  function create() {
    const key='ptgolf_navigation_v1';
    let session; try { session=JSON.parse(sessionStorage.getItem(key)||'null'); } catch {}
    let token=history.state?.ptgolfSession || String(Date.now())+'-'+Math.random();
    let index=Number.isInteger(history.state?.ptgolfIndex)?history.state.ptgolfIndex:0;
    let max=session?.token===token?Math.max(index,session.max||0):index;
    let positions=session?.token===token?(session.positions||{}):{},restoring=false,restoreId=0,started=false;
    const lastVideos=session?.lastVideos&&typeof session.lastVideos==='object'&&!Array.isArray(session.lastVideos)?session.lastVideos:{};
    let externalReturn=session?.externalReturn;
    if(!externalReturn||typeof externalReturn.hash!=='string'||!Number.isFinite(externalReturn.position?.scrollY)||!Number.isFinite(externalReturn.position?.scrollTop))externalReturn=null;
    function saveSession(){try{sessionStorage.setItem(key,JSON.stringify({token,max,positions,externalReturn,lastVideos}));}catch{}}
    function trainingReturn(){
      const saved=positions[index]?.training;
      return saved?.hash===location.hash && Array.isArray(saved.open) ? saved : null;
    }
    function trainingState(link){
      const routine=document.querySelector('#ht-routine');
      return {
        hash:location.hash,
        day:routine?.querySelector('.ht-routine-days [aria-pressed="true"]')?.dataset.htDay,
        date:routine?.dataset.routineDate,
        basic:document.querySelector('#ht-routine-basic')?.open,
        open:Array.from(document.querySelectorAll('.list-guide[open]'),d=>d.dataset.guideId),
        anchor:link && {id:link.closest('.list-guide').dataset.guideId,href:link.href,top:link.getBoundingClientRect().top}
      };
    }
    function restoreTraining(saved){
      if(!saved)return null;
      const routine=document.querySelector('#ht-routine');
      if(saved.day && (saved.date!==routine?.dataset.routineDate ||
         saved.day!==routine?.querySelector('.ht-routine-days [aria-pressed="true"]')?.dataset.htDay))return null;
      const basic=document.querySelector('#ht-routine-basic');
      if(basic && typeof saved.basic==='boolean')basic.open=saved.basic;
      let target=null;
      for(const d of document.querySelectorAll('.list-guide')){
        d.open=saved.open.includes(d.dataset.guideId);
        if(d.open && d.dataset.guideId===saved.anchor?.id)
          target=Array.from(d.querySelectorAll('a')).find(a=>a.href===saved.anchor.href);
      }
      return target;
    }
    function saveScroll() {
      const s=history.state;
      if(s?.ptgolfSession!==token)return;
      if(restoring)return;
      positions[index]=externalReturn?.token===token&&externalReturn.index===index&&externalReturn.hash===location.hash?{...externalReturn.position}:{scrollY:window.scrollY||0,scrollTop:document.querySelector('.scr')?.scrollTop||0,...(trainingReturn()?{training:trainingState()}:{})};saveSession();
      history.replaceState({...s,...positions[index]},'',location.href);
    }
    const libraryKey='ptgolf_library_view_v1';
    const isLibrary=v=>v?.name==='golf-hub'&&['videos','field','screen','video-favorites','key-messages','topic'].includes(v.golfTab)&&(!v.golfId||v.golfTab==='topic');
    function savedLibrary(){
      try{const raw=JSON.parse(localStorage.getItem(libraryKey)||'null');if(typeof raw?.hash!=='string'||raw.hash.length>2000||!raw.hash.startsWith('#golf/'))return null;const v=fromHash(raw.hash);if(!isLibrary(v))return null;
        if(v.golfGroup&&!/^[a-z0-9-]{1,80}$/.test(v.golfGroup))return null;
        if(v.golfGroup&&window.GolfContent){const c=window.GolfContent,known=['all','recent','recommended','priority','first','demo','channel',...(c.videoSections||[]).map(x=>x.id),...(c.videoGroups||[]).map(x=>x.id),...Object.keys(c.videoCollections||{}),...Object.keys(c.groupAliases||{})];if(!known.includes(v.golfGroup))return null;}
        if(v.golfTab==='topic'&&window.GolfContent&&!([...(window.GolfContent.topics||[]),...(window.GolfContent.videoTags||[])].includes(v.golfId)))return null;
        return {...v,golfSeen:v.golfSeen||'unseen'};
      }catch{return null;}
    }
    const filterKey=v=>v.golfGroup||v.golfTab;
    function librarySettings(){
      try{return JSON.parse(localStorage.getItem(libraryKey))||{};}catch{return {};}
    }
    const repeat=v=>['priority','first','demo','field'].includes(v.golfGroup||v.golfTab);
    function resolveLibrary(v){
      if(v?.name!=='golf-hub'||v.golfSeen||(!isLibrary(v)&&v.golfTab!=='added'))return v;
      let choice;
      choice=librarySettings().modes?.[filterKey(v)];
      if(!['seen','unseen','all'].includes(choice)){
        const prev=savedLibrary();
        choice=repeat(v)?'all':v.golfTab==='added'||['recommended','videos'].includes(filterKey(v))||!prev?'unseen':prev.golfSeen;
      }
      return {...v,golfSeen:choice};
    }
    document.addEventListener('click',ev=>{
      const link=ev.target.closest?.('a[data-g-seen]');
      if(!link||ev.ctrlKey||ev.metaKey||ev.altKey||ev.shiftKey)return;
      const v=fromHash(link.hash);
      if(v.golfSeen)try{
        const settings=librarySettings();
        localStorage.setItem(libraryKey,JSON.stringify({...settings,modes:{...settings.modes,[filterKey(v)]:v.golfSeen}}));
      }catch{}
    },true);
    function saveLibrary(v){
      if(!isLibrary(v))return;
      const stored={...v,golfId:v.golfTab==='topic'?v.golfId:null};
      try{const raw=JSON.stringify({hash:hashFor(stored),modes:librarySettings().modes});if(localStorage.getItem(libraryKey)!==raw)localStorage.setItem(libraryKey,raw);}catch{}
    }
    function initialView(){const v=read();return (!location.hash||location.hash==='#golf/videos')?(savedLibrary()||v):v;}
    const isVideoList=v=>v?.name==='golf-hub'&&(v.golfTab==='topic'||!v.golfId&&['videos','video-favorites','field','screen','key-messages','added','lessons','notes'].includes(v.golfTab));
    function videoListReturn(){
      const origin=history.state?.ptgolfVideoOrigin;
      return origin?.token===token&&Number.isInteger(origin.index)&&origin.index>=0&&origin.index<index&&isVideoList(origin.view)&&origin.hash===hashFor(origin.view)?origin:null;
    }
    function applyLastVideo(){
      const id=lastVideos[location.hash];
      document.querySelectorAll('.g-summary-row').forEach(row=>{
        const source=row.querySelector('.g-summary-title[data-video-source]');if(!source)return;
        const active=source.dataset.videoSource===id&&(window.GolfHub?.isSeen?.(id)??true),markerId='g-last-video-'+source.dataset.videoSource;
        row.classList.toggle('g-last-video',active);
        let marker=row.querySelector('.g-last-video-marker');
        if(active){
          if(!marker){marker=document.createElement('span');marker.className='g-last-video-marker';marker.id=markerId;marker.textContent='방금 본 영상';marker.title='마지막으로 연 영상';(row.querySelector('.g-seen-control')||row).append(marker);}
          source.setAttribute('aria-describedby',markerId);
        }else{marker?.remove();if(source.getAttribute('aria-describedby')===markerId)source.removeAttribute('aria-describedby');}
      });
    }
    function rememberVideo(link){
      const id=link.dataset.videoSource||link.closest('[data-video-id]')?.dataset.videoId||document.querySelector('[data-g-form="video"]')?.dataset.id;
      if(id)window.GolfHub?.recordVideoOpen?.(id);
      const origin=videoListReturn(),hash=origin?.hash||(isVideoList(history.state?.ptgolfView)?location.hash:null);
      if(!hash||!id||!/^[-\w]{1,100}$/.test(id))return;
      delete lastVideos[hash];lastVideos[hash]=id;
      const keys=Object.keys(lastVideos);if(keys.length>100)delete lastVideos[keys[0]];
      saveSession();applyLastVideo();
    }
    function returnToVideoList(){const origin=videoListReturn();if(!origin)return false;history.go(origin.index-index);return true;}
    function write(v,mode='push') {
      saveLibrary(v);saveScroll();
      const old=history.state,detail=v.name==='golf-hub'&&v.golfId&&['videos','video-edit'].includes(v.golfTab);
      const origin=detail?(isVideoList(old?.ptgolfView)&&old.ptgolfHash===location.hash?{token,index,view:old.ptgolfView,hash:old.ptgolfHash}:videoListReturn()):null;
      externalReturn=null;
      if(mode==='push'){index++;max=index;positions[index]={scrollY:0,scrollTop:0};Object.keys(positions).filter(k=>Number(k)>index).forEach(k=>delete positions[k]);}
      const previous=mode==='replace'?history.state:{};
      history[mode==='push'?'pushState':'replaceState']({...previous,ptgolfView:{...v},ptgolfIndex:index,ptgolfSession:token,ptgolfHash:hashFor(v),ptgolfVideoOrigin:origin,...(mode==='push'?{scrollY:0,scrollTop:0}:{})},'',location.pathname+location.search+hashFor(v));
      saveSession();
    }
    function read(state=history.state) {
      if(state?.ptgolfSession)token=state.ptgolfSession;
      index=Number.isInteger(state?.ptgolfIndex)?state.ptgolfIndex:index;
      max=Math.max(max,index);saveSession();
      const v=resolveLibrary(state?.ptgolfView&&(!state.ptgolfHash||state.ptgolfHash===location.hash)?{...state.ptgolfView}:fromHash(location.hash));if(arguments.length)saveLibrary(v);return v;
    }
    function restoreScroll(){
      const s=positions[index]||history.state,id=++restoreId;restoring=true;
      const training=trainingReturn(),target=restoreTraining(training);
      requestAnimationFrame(()=>{
        if(id!==restoreId)return;
        const el=document.querySelector('.scr');
        if(el)el.scrollTop=s?.scrollTop||0;
        // Align the tapped link after the expanded cards have reflowed.
        const a=s?.anchor;
        const row=a&&/^[\w-]{1,100}$/.test(a.id)&&Number.isFinite(a.top)
          ? document.querySelector('.g-summary-row[data-summary-id="'+a.id+'"]') : null;
        let y=s?.scrollY||0;
        if(row)y=window.scrollY+row.getBoundingClientRect().top-a.top;
        if(target?.isConnected && target.getClientRects().length && Number.isFinite(training.anchor.top))
          y=window.scrollY+target.getBoundingClientRect().top-training.anchor.top;
        window.scrollTo(0,Math.max(0,y));
        requestAnimationFrame(()=>{if(id===restoreId)restoring=false;});
      });
    }
    function takeExternal(boot=false){
      const saved=externalReturn;if(!saved)return false;
      const valid=saved.hash===location.hash&&(boot||saved.token===token&&saved.index===index)&&Number.isFinite(saved.position?.scrollY)&&saved.position.scrollY>=0&&Number.isFinite(saved.position?.scrollTop)&&saved.position.scrollTop>=0;
      externalReturn=null;if(valid)positions[index]={...saved.position};saveSession();return valid;
    }
    function resumeExternal(){if(started&&takeExternal()){window.GolfHub?.refreshSeenList?.();applyLastVideo();restoreScroll();}}
    document.addEventListener('click',event=>{
      const link=event.target.closest?.('a[href]');
      if(link?.matches('.list-guide .list-video-title,.list-guide .pt-video-moment')){
        const position={scrollY:window.scrollY||0,scrollTop:document.querySelector('.scr')?.scrollTop||0,training:trainingState(link)};
        externalReturn={token,index,hash:location.hash,position};
        positions[index]=position;
        saveSession();
        return;
      }
      if(!link||link.target!=='_blank'||!link.closest('.g-hub,.g-stage-overview')||link.getAttribute('href')?.startsWith('#'))return;
      rememberVideo(link);saveScroll();const row=link.closest('.g-summary-row'),anchor=row?{id:row.dataset.summaryId,top:row.getBoundingClientRect().top}:null;externalReturn={token,index,hash:location.hash,position:{scrollY:window.scrollY||0,scrollTop:document.querySelector('.scr')?.scrollTop||0,...(anchor?{anchor}:{})}};saveSession();
    },true);
    window.addEventListener('ptgolf-screen-rendered',applyLastVideo);
    window.addEventListener('pagehide',saveScroll);
    window.addEventListener('beforeunload',saveScroll);
    window.addEventListener('pageshow',resumeExternal);
    window.addEventListener('focus',resumeExternal);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)saveScroll();else resumeExternal();});
    // Resizing reflows title/channel lines and can trigger browser scroll anchoring.
    // Keep the outgoing video checkpoint through that layout pass.
    let resizeFrame=0;
    window.addEventListener('resize',()=>{
      if(!externalReturn)return;
      cancelAnimationFrame(resizeFrame);
      resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;});
    });
    document.addEventListener('scroll',event=>{
      if(event?.target?.matches?.('.g-club-filters,.g-video-categories,.g-subsections'))return;
      if(restoring)return;
      if(externalReturn&&!resizeFrame&&!document.hidden&&document.hasFocus?.()&&Math.abs((window.scrollY||0)-externalReturn.position.scrollY)>1)externalReturn=null;
      saveScroll();
    },{capture:true,passive:true});
    if('scrollRestoration' in history)history.scrollRestoration='manual';
    function sync(v){history.replaceState({...history.state,ptgolfView:{...v},ptgolfHash:hashFor(v)},'',location.pathname+location.search+hashFor(v));}
    function start(v){saveLibrary(v);window.GolfHub?.importOpenedVideos?.(Object.values(lastVideos));started=true;takeExternal(true);restoring=true;history.replaceState({...history.state,ptgolfView:{...v},ptgolfIndex:index,ptgolfSession:token,ptgolfHash:hashFor(v),...(positions[index]||{})},'',location.pathname+location.search+hashFor(v));saveSession();}
    return {trainingReturn,write,read,initialView,resolveLibrary,sync,start,saveScroll,restoreScroll,videoListReturn,returnToVideoList,videoOpened:id=>{if(typeof id==='string')rememberVideo({dataset:{videoSource:id}});},get index(){return index},get max(){return max}};
  }
  return {hashFor,fromHash,create};
})();
