'use strict';
if(typeof bank==='undefined'||typeof notes==='undefined'||typeof icons==='undefined'){
 document.querySelector('main').innerHTML='<section class="card panel"><h2>题库未加载完整</h2><p>请检查网络后刷新，已保存的进度不会被清除。</p><button class="primary full">重新加载</button></section>';
 document.querySelector('main button').onclick=()=>location.reload();
 throw Error('Missing question bank, notes or icons')
}
const $=s=>document.querySelector(s), main=$('main'), head=$('header'), dlg=$('dialog');
const sections=['导论',...'一二三四五六七'.split('').map(n=>'第'+n+'章')];
const titles=['马克思主义的创立与发展','世界的物质性及发展规律','实践与认识及其发展规律','人类社会及其发展规律','资本主义的本质及规律','资本主义的发展及其趋势','社会主义的发展及其规律','共产主义崇高理想及其最终实现'];
const symbols=['book-open','orbit','lightbulb','landmark','chart-no-axes-combined','earth','sprout','flag'];
const types=['单选题','多选题','判断题'], modes=['顺序练习','随机练习','未做题目'],letters='ABCD';
const icon=(n,size=21)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none">${icons[n]}</svg>`;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(act,label,cl='',attr='')=>`<button data-act="${act}" class="${cl}" ${attr}>${label}</button>`;
const ib=(a,i,l,on=false)=>btn(a,icon(i,22),'ib'+(on?' on':''),'aria-label="'+l+'" title="'+l+'"');
const count=n=>n.toLocaleString('en-US'), percent=(n,d)=>d?Math.floor(n*10000/d)/100:0;
const bar=(n,d)=>`<div class="bar"><i style="width:${percent(n,d)}%"></i></div>`;
const by=(c=-1,t=-1)=>bank.filter(q=>(+c===-1||q.c===+c)&&(+t===-1||q.t===+t));
const key='mayuan21:v1';
let data={log:{},saved:{},history:[],large:false,auto:false},persistent=true;
try{Object.assign(data,JSON.parse(localStorage.getItem(key)))}catch{persistent=false}
let page='home',filter=-1,scope=-1,section=-1,mode=0,kind=-1,wrongSort=0,shown=40,query='',size=50,session=null,result=null,answerPage=0,autoTimer,toastTimer;
const log=id=>data.log[id]||{}, done=q=>!!log(q.id).tries, todo=q=>!done(q), mistake=q=>log(q.id).wrong&&!log(q.id).mastered;
function toast(s){clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('show');toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2300)}
function save(){try{localStorage.setItem(key,JSON.stringify(data));persistent=true}catch{persistent=false;toast('无法保存进度，请检查浏览器存储权限')}}
function modal(title,html){
 clearTimeout(autoTimer);
 dlg.innerHTML=`<div class="flex between"><h2 id="modalTitle">${title}</h2>${ib('close','x','关闭')}</div>`+html;
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
}
dlg.onclick=e=>{if(e.target===dlg&& (e.clientY<dlg.getBoundingClientRect().top||e.clientY>dlg.getBoundingClientRect().bottom||e.clientX<dlg.getBoundingClientRect().left||e.clientX>dlg.getBoundingClientRect().right))dlg.close()};
function confirmAction(title,tip,a,label){modal(title,`<p>${tip}</p><div class="row">${btn('close','取消','secondary')}${btn(a,label,'primary')}</div>`)}
function nav(){
 head.innerHTML=`<div class="wrap top">${btn('go:home','<img src="mark.svg" alt="">马原刷题','brand')}<nav>${tabs.map(([p,i,t])=>btn('go:'+p,icon(i,20)+t,page===p?'active':'')).join('')}</nav><div class="flex tools">${ib('search','search','搜索题库')}${ib('settings','settings','学习设置')}</div></div>`;
}
function go(p,push=true){
 clearTimeout(autoTimer);dlg.close();
 if(push&&p!==page&&p!=='home')history.pushState(null,'','#'+p);
 if(p==='home'&&location.hash)history.replaceState(null,'',location.pathname+location.search);
 if(page!==p){scope=-1;shown=40;wrongKind=-1;viewMode=0}
 page=p;
 document.body.className=['quiz','result'].includes(page)?'focus':'';
 document.body.classList.toggle('large',data.large);
 nav();
 main.innerHTML=({home,exam,practice,stats,weak,cards,audit,daily:collection,wrong:collection,star:collection,search,quiz, result:report})[page]();
 if(page==='exam')updatePreview();
 if(page==='search'){$('#query').focus();$('#query').setSelectionRange(query.length,query.length)}
 window.scrollTo(0,0);
}
function home(){
 const n=bank.filter(done).length,total=bank.length,cont=data.practice;
 return `<section class="hero" data-enter><div class="art"></div><div class="intro">
 <div class="flex heading"><h1>马克思主义基本原理</h1><span>2021 年修订版</span></div>
 <div class="progress"><div class="flex between"><span>已完成 <b>${count(n)}</b> / ${count(total)} 题</span><strong>${percent(n,total)}%</strong></div>${bar(n,total)}</div>
 ${btn(cont?'resume':n&&n<total?'remaining':'begin',icon('play',17)+(cont?'继续练习':n&&n<total?'继续刷题':'开始练习'),'primary start')}
 </div></section>
 ${!persistent?'<p>浏览器存储不可用，进度仅本次有效。</p>':''}
 ${data.paper?btn('resumePaper',icon('timer')+'模拟考试进行中 · 继续答题'+icon('chevron-right'),'notice'):''}
 ${plan()}<div class="quick">${[['random','shuffle','随机练习','打乱顺序刷题'],['remaining','clock-3','未做题目','剩余 '+count(total-n)+' 题'],['go:exam','clipboard-list','模拟考试','按章节加权组卷']].map(([a,i,t,s],j)=>btn(a,`<span class="quickIcon q${j}">${icon(i,26)}</span><span><strong>${t}</strong><small>${s}</small></span>${icon('chevron-right',19)}`,'card quickItem')).join('')}</div>
 <div class="flex between sectionTitle"><h2>章节练习</h2>${btn('filter',icon('list-filter',18)+(types[filter]||'全部题型')+icon('chevron-down',16),'filter')}</div>
 <div class="chapters">${sections.map((s,j)=>{
 const qs=by(j,filter),k=qs.filter(done).length;
 return btn('section:'+j,`<div class="flex chapterText"><span class="subject c${j}">${icon(symbols[j],24)}</span><span><small>${s}</small><strong>${titles[j]}</strong></span>${icon('chevron-right',19)}</div><div class="flex chapterProgress">${bar(k,qs.length)}<small>${k} / ${qs.length} 题</small></div>`,'card chapter')
 }).join('')}</div>
 <footer>共 8 个章节 · 单选 835 题 · 多选 579 题 · 判断 320 题</footer>`;
}
function segments(act,labels,sel,start=0){
 return `<div class="segments">${labels.map((t,i)=>btn(act+':'+(i+start),t,sel===i+start?'selected':'')).join('')}</div>`
}
function selectCh(val,id,all='全部章节'){
 return `<label class="select"><select aria-label="章节范围" id="${id}">${[all,...sections].map((s,i)=>`<option value="${i-1}" ${i-1===val?'selected':''}>${s}</option>`).join('')}</select>${icon('chevron-down',16)}</label>`
}
function settings(){
 let l=Object.values(data.log),tries=l.reduce((n,v)=>n+v.tries,0),bad=l.reduce((n,v)=>n+v.wrong,0);
 modal('学习设置',`<div class="stats"><div><b>${count(tries)}</b>累计作答</div><div><b>${tries?percent(tries-bad,tries)+'%':'—'}</b>答题正确率</div><div><b>${bank.filter(mistake).length}</b>待复习</div></div>
 ${[['dark','深色模式'],['large','放大题目字号'],['auto','练习答对后自动下一题']].map(([a,t])=>btn('toggle:'+a,t+`<span class="switch ${data[a]?'yes':''}"></span>`,'setting','role="switch" aria-checked="'+data[a]+'"')).join('')}
 <p>进度和错题只保存在当前浏览器。清除网站数据或更换浏览器不会保留记录。</p>
 ${data.paper?'':`<div class="row"><input hidden type="file" id="upload" accept=".json,application/json">${btn('export',icon('download',17)+'导出备份','secondary')}${btn('import',icon('upload',17)+'恢复备份','secondary')}</div>${btn('reset',icon('rotate-ccw',17)+'重置学习记录','danger link')}`}`);
}
function empty(title,tip,i){return `<div class="empty card">${icon(i,46)}<h2>${title}</h2><p>${tip}</p>${btn('go:home','返回首页','secondary')}</div>`}
let currentList=[];
function rows(qs,source){
 currentList=qs.map(q=>q.id);
 return qs.slice(0,shown).map((q,i)=>`<article class="card item"><div class="flex between"><small>${sections[q.c]} · ${types[q.t]} ${q.num}</small>${source==='wrong'?'<b class="danger">错 '+log(q.id).wrong+' 次</b>':ib('star:'+q.id,'star',data.saved[q.id]?'取消收藏':'收藏',!!data.saved[q.id])}</div>
 ${btn('single:'+i,esc(q.q)+icon('chevron-right',18),'stem')}
 ${source==='wrong'?`<small>最近答错 ${displayTime(log(q.id).time)} · 答对 ${log(q.id).tries-log(q.id).wrong} 次</small><div class="flex between">${btn('history:'+q.id,'作答历史','link')}${log(q.id).mastered?btn('unmaster:'+q.id,'重新加入','link'):btn('master:'+q.id,icon('check-check',18)+'标为已掌握','link')}</div>`:''}</article>`).join('')+(qs.length>shown?btn('more','加载更多','secondary full'):'')
}
function search(){return `<div class="narrow"><div class="flex searchbox card">${icon('search')}<input id="query" type="search" placeholder="搜索题干、选项、知识点或编号" aria-label="搜索题干、选项、知识点或编号" value="${esc(query)}">${btn('go:home','取消','link')}</div><div id="hits">${hits()}</div></div>`}
function hits(){
 const s=query.trim().toLowerCase();
 if(!s)return '<p>输入关键词，在 1,734 道题中查找。</p>';
 const qs=bank.filter(q=>[uid(q),topic(q),q.q,...q.o].some(o=>o.toLowerCase().includes(s)));
 return `<p>找到 ${qs.length} 道相关题目</p>`+rows(qs,'search')
}
function shuffle(xs){let a=xs.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

const tabs=[['home','house','首页'],['practice','book-open','刷题'],['wrong','book-marked','错题本'],['exam','clipboard-list','模拟考试'],['stats','chart-no-axes-combined','学习统计']];
const uid=q=>'MY'+String(q.id+1).padStart(4,'0');
const localDay=(time=Date.now())=>{const d=new Date(time);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const today=()=>localDay(),daysLeft=()=>data.date?Math.round((Date.parse(data.date)-Date.parse(today()))/86400000):null;
const sum=xs=>xs.reduce((a,b)=>a+b,0),displayTime=t=>new Date(t).toLocaleString('zh-CN',{hour12:false});
const topic=q=>notes[q.id][0], tag=q=>q.c+'·'+topic(q),tags=[...new Set(bank.map(tag))].sort();
const tally=(xs,fn)=>xs.filter(fn).length;
const normalized=q=>q.q.replace(/[\s（）()，。、,.。!?！？：:]+/g,'');
const groupBy=(xs,fn)=>{let m=new Map;for(const x of xs){const k=fn(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return m};
const dup=groupBy(bank,normalized);
const repeats=[...dup.values()].filter(l=>l.length>1);
const priority=q=>{let r=log(q.id);return (r.wrong||0)*2+3/(1+Math.max(0,(Date.now()-(r.time||0))/86400000))-(r.streak||0)};
const ordered=xs=>xs.sort((a,b)=>priority(b)-priority(a));
const due=()=>ordered(bank.filter(q=>{let r=log(q.id);return done(q)&&!r.mastered&&(!r.due||r.due<=today())}));
function record(id,a,exam=false){
 const r=data.log[id]??={tries:0,wrong:0},now=Date.now(),ok=a===bank[id].a;
 if(!r.tries)r.first=ok;
 r.tries++;r.events??=[];r.events.push([now,a,+exam]);
 if(!ok){r.wrong++;r.mastered=false;r.time=now;r.streak=0}
 else{r.streak=(r.streak||0)+1;if(r.streak>=3)r.mastered=true}
 const d=new Date(now);d.setDate(d.getDate()+[0,1,3,7][Math.min(3,r.streak)]);
 r.due=localDay(d);
}
function targets(){
 const d=daysLeft(),left=bank.filter(todo).length;
 const studied=bank.filter(q=>{const r=log(q.id);return typeof r.first==='boolean'&&r.events?.length&&localDay(r.events[0][0])===today()}).length;
 const target=d===null||d<0?30:Math.ceil((left+studied)/Math.max(1,d));
 const num=Math.min(left,Math.max(0,target-studied));
 return [due().length,num];
}
function plan(){
 const [n,k]=targets(),d=daysLeft();
 return `<section class="plan card"><div class="flex between"><h2>今日复习</h2>${btn('date',icon('alarm-clock',17)+(d===null?'设置考试日期':d===0?'今天考试':d<0?'考试已结束':'距考试 '+d+' 天'),'link')}</div>
 <div class="planRows">${btn('go:daily',`<b>${n}</b> 待复习${icon('chevron-right',17)}`)}${btn('dailyNew',`<b>${k}</b> 新题待练${icon('chevron-right',17)}`,'',k?'':'disabled')}${btn('go:cards',icon('layers',20)+'考前速记')}</div>
 </section>`;
}
function setDate(){
 modal('考试倒计时',`<p>设置后，新题量按每日开始时的未做题数和考前天数分配，当天已做新题会扣除。未设置时，每天建议至多 30 道新题。</p><input aria-label="考试日期" type="date" id="date" value="${data.date||''}" class="full"><div class="row actions">${btn('unset','取消倒计时','secondary')}${btn('dateSave','保存日期','primary')}</div>`)
}
const menu=(a,i,t,s)=>btn(a,`<span class="subject c${i}">${icon(symbols[i])}</span><span><strong>${t}</strong><small>${s}</small></span>${icon('chevron-right',18)}`,'card quickItem menu');
function practice(){
 return `<div class="narrow"><h1>刷题</h1>${data.practice?btn('resume',icon('play')+'继续上次练习 · '+esc(data.practice.title),'primary full'):''}
 <div class="menuList">${menu('begin',0,'自定义练习','章节、题型、知识点和题量')}${menu('random',1,'随机练习','全题库或指定章节，不重复抽题')}${menu('remaining',2,'未做专项',bank.filter(todo).length+' 题尚未作答')}${menu('go:star',7,'我的收藏',Object.keys(data.saved).length+' 道题')}${menu('go:weak',4,'薄弱知识点','根据作答记录定位薄弱项')}${menu('go:daily',6,'间隔复习',due().length+' 题到期')}${menu('go:cards',3,'考前速记','概念辨析与背诵卡片')}${menu('go:audit',5,'题库核对','原题编号、重复题与疑点')}</div></div>`
}
let limit='',focusTag=-1,wrongKind=-1,viewMode=0;
const select=(id,items,sel)=>`<label class="select"><select aria-label="${id==='topic'?'知识点':'题型或范围'}" id="${id}">${items.map(([v,s])=>`<option value="${v}" ${+v===sel?'selected':''}>${esc(s)}</option>`).join('')}</select>${icon('chevron-down',16)}</label>`;
const typeSelect=()=>select('wrongKind',[-1,0,1,2].map(v=>[v,types[v]||'全部题型']),wrongKind);
const topicSelect=()=>select('topic',[[-1,'全部知识点'],...tags.map((t,i)=>[i,sections[+t[0]]+' · '+t.slice(2)]).filter(([i])=>section<0||+tags[i][0]===section)]);
function pool(){
 const qs=by(section,kind).filter(q=>(mode!==2||todo(q))&&(focusTag<0||tag(q)===tags[focusTag]));
 return mode===1?[...groupBy(qs,normalized).values()].map(xs=>xs[Math.floor(Math.random()*xs.length)]):qs.sort((a,b)=>a.c-b.c||a.id-b.id)
}
function setup(){
 const num=pool().length;
 modal('练习设置',`<div class="flex between setting"><b>章节范围</b>${selectCh(section,'chapter')}</div>
 <h3>题目类型</h3>${segments('kind',['全部',...types],kind,-1)}
 <h3>练习方式</h3>${segments('mode',modes,mode)}
 <h3>知识点</h3>${topicSelect()}
 <label class="setting">练习题量<input type="number" inputmode="numeric" id="limit" min="1" max="${num}" value="${limit}" placeholder="全部 ${num}"></label>
 <p>${num?'可练 '+count(num)+' 题。'+(mode===1?'同题干只抽一次。':'留空练习全部。'):'该范围没有符合条件的题目。'}</p>
 ${btn('start','开始练习','primary full',num?'':'disabled')}`);
}
function startCustom(){
 const ids=pool().map(q=>q.id),n=limit===''?ids.length:+limit;
 if(!Number.isInteger(n)||n<1||n>ids.length||$('#limit').validity.badInput){$('#limit').focus();$('#limit').reportValidity();return}
 launch((mode===1?shuffle(ids):ids).slice(0,n),(sections[section]||'全部章节')+' · '+modes[mode]);
}
function historyFor(id){
 const r=log(id),q=bank[id];
 modal(uid(q)+' 作答历史',`<p>累计正确 ${r.tries-r.wrong} 次 · 错误 ${r.wrong} 次 · 连续答对 ${r.streak||0} 次</p>${r.tries>(r.events?.length||0)?'<p>旧版仅有累计数据，未记录的作答时间和选项无法还原。</p>':''}${[...(r.events||[])].reverse().map(([time,a,test])=>`<div class="setting"><small>${displayTime(time)} · ${test?'模考':'练习'}</small><b class="${a===q.a?'':'danger'}">${fmt(a,q)} ${a===q.a?'✓':'×'}</b></div>`).join('')}`)
}
function collection(){
 const w=page==='wrong',daily=page==='daily';
 const qs=(daily?due():bank).filter(q=>(scope<0||q.c===scope)&&(wrongKind<0||q.t===wrongKind)&&(daily||(!w?data.saved[q.id]:viewMode===2?log(q.id).wrong&&log(q.id).mastered:mistake(q)&&(!viewMode||log(q.id).wrong>=2))));
 if(w)wrongSort===0?ordered(qs):qs.sort((a,b)=>wrongSort===1?log(b.id).wrong-log(a.id).wrong:log(b.id).time-log(a.id).time);
 if(!w&&!daily)qs.sort((a,b)=>data.saved[b.id]-data.saved[a.id]);
 return `<div class="narrow"><div class="flex between introTitle"><h1>${w?'错题本':daily?'今日复习':'我的收藏'} <small>${qs.length} 题</small></h1>${w?select('sort',[[0,'优先复习'],[1,'错误次数'],[2,'最近答错']],wrongSort):''}</div>
 ${daily?'<p>答错当天再练，连续答对 1 次、2 次后分别隔 1 天、3 天复习，连对 3 次标为已掌握。再次答错会重新加入。</p>':''}
 ${w?segments('view',['待掌握','高频错题','已掌握'],viewMode):''}
 <div class="flex filters">${selectCh(scope,'scope')}${typeSelect()}</div>
 ${w?'<small>高频指错两次及以上。优先复习综合错误次数、最近出错时间和连对次数排序。</small>':''}
 ${qs.length?`<div class="row actions">${btn('train',icon('play',18)+(w?'错题重练':'开始练习'),'primary')}${btn('mix',icon('shuffle',19)+'随机练习','secondary')}</div>${rows(qs,w?'wrong':daily?'daily':'star')}`:empty('暂无符合条件的题目',daily?'到期的题目会在这里出现。':w?'可切换题型、章节或掌握状态查看。':'答题时点亮星标，即可在这里复习。',w||daily?'check-check':'star')}</div>`
}
function explanation(q){
 const [topic,reason,plain,tip,flag]=notes[q.id],peers=dup.get(normalized(q)).filter(p=>p!==q);
 return `<div class="notes">${flag||peers.length?`<div class="warn">${flag?'待核对：'+esc(flag)+' ':''}${peers.length?'同题干：'+peers.map(uid).join('、')+'，选项或答案可能不同。':''}按原题库判分。</div>`:''}
 <details class="card" open><summary>标准解析 <small>${esc(topic)}</small></summary><p>${esc(reason)}</p>
 ${q.t!==2?`<div class="keylist">${q.o.map((o,i)=>`<div><b class="${q.a.includes(letters[i])?'':'muted'}">${q.a.includes(letters[i])?'选':'不选'} ${letters[i]}</b>${esc(o)}</div>`).join('')}</div>`:''}
 ${q.id===1401?'<a href="https://www.pzxy.edu.cn/szb/info/1163/2325.htm" target="_blank" rel="noopener">延伸阅读：三种斗争形式</a>':''}</details>
 <details class="card"><summary>通俗解释</summary><p>${esc(plain)}</p></details>
 <details class="card"><summary>易错提醒与速记</summary><p>${esc(tip)}</p></details>
 ${log(q.id).tries?btn('history:'+q.id,icon('history',18)+'查看作答历史','link'):''}<small>解析为补充学习材料，答案以原题库为准。</small></div>`
}
function audit(){
 const flags=bank.filter(q=>notes[q.id][4]),exact=[...groupBy(bank,q=>JSON.stringify([q.q,q.o])).values()].filter(l=>l.length>1);
 return `<div class="narrow"><h1>题库核对</h1><section class="panel card"><h2>2021 年修订版</h2><p>1,734 条原题，单选 835、多选 579、判断 320。题内答案与文末答案全部一致，没有缺项。原章节与原题号保留，MY 为全库唯一编号。知识点和解析为补充内容。</p><p>题干和选项完全相同 ${exact.length} 组；忽略空白和常见标点后的同题干共 ${repeats.length} 组。单选 381 与 537 的题干、选项相同，但答案分别为 B 和 A。练习和判分保留各自答案。</p>
 <details><summary>全部同题干组</summary>${repeats.map(lst=>`<p>${esc(lst[0].q.slice(0,40))}<br>${lst.map(q=>uid(q)+' '+fmt(q.a,q)).join(' / ')}</p>`).join('')}</details></section>
 <h2>待核对 · ${flags.length} 题</h2><p>含原文疑似错字、选项歧义及答案疑点，建议对照授课教材。</p>${flags.map(q=>`<article class="card item"><small>${uid(q)} · ${sections[q.c]} · ${types[q.t]} ${q.num}</small>${btn('inspect:'+q.id,esc(q.q)+icon('chevron-right',17),'stem')}<div class="warn">${esc(notes[q.id][4])}</div></article>`).join('')}</div>`
}
function inspect(id){
 const q=bank[id];modal(uid(q)+' · '+types[q.t]+q.num,`<p>${esc(q.q)}</p><b>原答案：${fmt(q.a,q)}</b>${explanation(q)}`)
}



const chapterTopics=sections.map((_,i)=>new Set(by(i).map(topic)).size);
const standard=sections.map((_,i)=>Math.max(1,Math.round(80*by(i).length/bank.length+20*chapterTopics[i]/sum(chapterTopics))));
function preset(n){return {counts:[n*.5,n*.3,n*.2],scores:[100/n,100/n,100/n],minutes:n===20?25:n*1.2,weights:[...standard]}}
let config=data.config?structuredClone(data.config):preset(50),preview=null;
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
const maxScore=c=>round(sum(c.counts.map((k,i)=>k*c.scores[i])));
function quotas(n,w=config.weights){
 const raw=w.map(x=>x*n/sum(w)),out=raw.map(Math.floor);
 raw.map((v,i)=>[v-out[i],i]).sort((a,b)=>b[0]-a[0]).slice(0,n-sum(out)).forEach(([,i])=>out[i]++);
 return out
}
function validate(c){
 const int=(n,m,M)=>Number.isInteger(n)&&n>=m&&n<=M;
 if(![c.counts,c.scores,c.weights].every(Array.isArray)||c.counts.length!==3||c.scores.length!==3||c.weights.length!==8)return '配置不完整';
 if(!c.counts.every(n=>int(n,0,1734))||!int(sum(c.counts),1,1734))return '总题量应为 1 至 1734 道，各题型数量为非负整数。';
 if(!c.scores.every(n=>Number.isFinite(n)&&n>0&&n<=100&&round(n)===n))return '每题分值须大于 0 且不超过 100，至多两位小数。';
 if(!int(c.minutes,1,720))return '考试时间请填写 1 至 720 分钟的整数。';
 if(!c.weights.every(n=>int(n,0,999))||!sum(c.weights))return '权重为 0 至 999 的整数，至少启用一章。';
 return ''
}
// Capacitated assignment. Each normalized stem has capacity one. Cross-chapter
// duplicates in the source always share a type (asserted when building notes).
function buildPaper(c){
 const error=validate(c);if(error)return {error};
 const n=sum(c.counts),target=quotas(n,c.weights),graph=[];
 function node(){graph.push([]);return graph.length-1}
 function link(a,b,cap){
  const e={to:b,cap,flow:0},r={to:a,cap:0,flow:0};e.rev=r;r.rev=e;graph[a].push(e);graph[b].push(r);return e
 }
 const src=node(),dest=node(),ch=sections.map(node),ty=types.map(node);
 const seats=ch.map((u,i)=>link(src,u,target[i]));
 ty.forEach((u,t)=>link(u,dest,c.counts[t]));
 const pairs=[];
 for(const list of shuffle([...dup.values()])){
  const avail=shuffle(list.filter(q=>c.weights[q.c]&&c.counts[q.t]));
  if(!avail.length)continue;
  const a=node(),b=node();link(a,b,1);
  const cs=new Map,ts=new Map;
  for(const q of avail){
   if(!cs.has(q.c))cs.set(q.c,link(ch[q.c],a,1));
   if(!ts.has(q.t))ts.set(q.t,link(b,ty[q.t],1))
  }
  pairs.push({avail,cs,ts})
 }
 function augment(){
  const prev=[],queue=[src];prev[src]=true;
  for(const u of queue){
   for(const e of graph[u])if(e.flow<e.cap&&!prev[e.to]){
    prev[e.to]=e;queue.push(e.to);
    if(e.to===dest){
     for(let v=dest;v!==src;){let edge=prev[v];edge.flow++;edge.rev.flow--;v=edge.rev.to}
     return true
    }
   }
  }
  return false
 }
 let k=0;while(k<n&&augment())k++;
 const adjusted=k<n;
 if(adjusted){
  seats.forEach((e,i)=>{if(c.weights[i])e.cap=n});
  while(k<n){
   graph[src].sort((a,b)=>(a.flow+1)/c.weights[ch.indexOf(a.to)]-(b.flow+1)/c.weights[ch.indexOf(b.to)]);
   if(!augment())break;
   k++
  }
 }
 if(k<n)return {error:'当前章节和题型在同题干去重后最多可抽 '+k+' 道。请减少题量或启用更多章节。'};
 const picked=pairs.map(({avail,cs,ts})=>avail.find(q=>cs.get(q.c).flow&&ts.get(q.t).flow)).filter(Boolean);
 const used=new Set(picked.map(normalized)),freq=new Map;
 // Keep chapter and type marginals, favor fresh topics within each cell.
 const pools=sections.map((_,i)=>types.map((_,t)=>shuffle(by(i,t))));
 const chosen=shuffle(picked).map(q=>{
  used.delete(normalized(q));
  let best=q,m=Infinity;
  for(const z of pools[q.c][q.t]){
   const f=freq.get(tag(z))||0;
   if(f<m&&!used.has(normalized(z))){best=z;m=f;if(!m)break}
  }
  used.add(normalized(best));freq.set(tag(best),m+1);return best
 });
 const ids=chosen.sort((a,b)=>a.t-b.t).map(q=>q.id);
 return {ids,actual:seats.map(e=>e.flow),adjusted,coverage:freq.size};
}
const field=(name,val,label,max=1734,step=1,min=0)=>`<input aria-label="${label}" data-num="${name}" type="number" inputmode="${step===1?'numeric':'decimal'}" min="${min}" max="${max}" step="${step}" value="${val}">`;
function exam(){
 const c=config,n=sum(c.counts);
 return `<div class="narrow"><h1>模拟考试</h1>
 <section class="card panel">${segments('size',['20 题','50 题','100 题'],[20,50,100].indexOf(n))}
 <div class="setting"><label>总题量 ${field('total',n,'总题量',1734,1,1)}</label><label>分钟 ${field('minutes',c.minutes,'分钟',720,1,1)}</label></div>
 <div class="formLine"><small>题型</small><small>数量</small><small>每题分值</small></div>
 ${types.map((t,i)=>`<div class="formLine">${t}${field('counts:'+i,c.counts[i],t+'数量')}${field('scores:'+i,c.scores[i],t+'分值',100,.01,.01)}</div>`).join('')}
 <p>修改总题量按 5:3:2 分配，修改题型数量则自动合计。多选须全部选对，未答不得分且不计错题。</p>
 <details><summary>章节权重与知识点分布</summary><p>原题只标“一般”，没有重点标记。默认按题量占比 80% 和本章知识点数占比 20% 合成相对权重，不代表真实考纲。填 0 排除该章，其他数值按比例折算。</p>
 <div class="formLine"><small>章节</small><small>知识点</small><small>权重</small></div>${sections.map((s,i)=>`<div class="formLine">${s}<span>${chapterTopics[i]}</span>${field('weights:'+i,c.weights[i],s+'权重',999)}</div>`).join('')}
 ${btn('defaults','重置章节权重','link')}</details>
 <div id="preview"></div>
 <p>开考后持续计时，离开网站也不暂停。交卷前不能回到练习区，超时自动结算。</p>
 ${btn('sit',icon('timer',19)+'开始考试','primary full')}</section>
 <h2 class="historyTitle">考试记录</h2>${pastList()}</div>`
}
function pastList(){
 return data.history.map((h,i)=>btn('past:'+i,`<span>${displayTime(h.time)}<small>${h.ids.length} 题 · 答对 ${h.right} 题</small></span><b>${h.score} / ${h.max||100}</b>${icon('chevron-right',18)}`,'card past')).join('')||'<p>交卷后可在这里回看试卷。</p>'
}
function updatePreview(){
 const c=config;
 preview=buildPaper(c);
 const el=$('#preview');
 el.innerHTML=preview.error?`<p class="warn">${preview.error}</p>`:`<div class="setting"><b>预计 ${sum(c.counts)} 题 · ${maxScore(c)} 分</b><small>覆盖 ${preview.coverage} 个考点</small></div>
 ${preview.adjusted?'<p class="warn">部分章节可用题量不足，已在非零权重章节间调剂。下方为实际分布。</p>':''}
 ${preview.actual.map((k,i)=>`<div class="flex weights">${sections[i]}${bar(k,Math.max(...preview.actual))}<b>${k} 题</b></div>`).join('')}`;
 $('[data-act="sit"]').disabled=!!preview.error;
 if(!preview.error){data.config=structuredClone(c);save()}
}
function changeExam(input){
 const [k,i]=input.dataset.num.split(':'),n=input.value===''?NaN:+input.value;
 if(k==='total'){
  config.counts=Number.isInteger(n)&&n>0&&n<=1734?quotas(n,[5,3,2]):[NaN,0,0];
  config.counts.forEach((x,t)=>$(`[data-num="counts:${t}"]`).value=Number.isFinite(x)?x:'')
 }else if(k==='minutes')config.minutes=n;
 else{config[k][+i]=n;if(k==='counts')$('[data-num="total"]').value=Number.isFinite(sum(config.counts))?sum(config.counts):''}
 updatePreview()
}
function detailReport(s){
 const wrong=s.ids.filter(i=>s.answers[i]&&s.answers[i]!==bank[i].a),typesList=types.map((t,j)=>{
 const ids=s.ids.filter(i=>bank[i].t===j),num=ids.length,k=ids.filter(i=>s.answers[i]===bank[i].a).length,unit=s.scores?.[j]??(100/s.ids.length);
 return !num?'':`<div class="setting">${t}<small>${k} / ${num} 题正确</small><b>${s.test?round(k*unit)+' / '+round(num*unit)+' 分':percent(k,num)+'%'}</b></div>`}).join('');
 return `<section class="card panel"><h2>题型表现</h2>${typesList}</section>
 <section class="card panel"><h2>章节正确率</h2>${sections.map((c,j)=>{const qs=s.ids.filter(i=>bank[i].c===j),k=qs.filter(i=>bank[i].a===s.answers[i]).length;return qs.length?`<div class="setting">${c}<small>${k} / ${qs.length} 题</small><b>${percent(k,qs.length)}%</b></div>`:''}).join('')}<small>未答按未得分计入分母。</small></section>
 ${wrong.length?`<section class="card panel"><h2>薄弱知识点与错题</h2>${[...groupBy(wrong,i=>tag(bank[i]))].sort((a,b)=>b[1].length-a[1].length).map(([tag,ids])=>`<h3>${esc(tag.slice(2))} · 错 ${ids.length} 题</h3>${ids.map(id=>btn('look:'+s.ids.indexOf(id),esc(bank[id].q)+icon('chevron-right',18),'stem')).join('')}`).join('')}</section>`:''}`
}



const comparisons=[
 ['主要矛盾','矛盾的主要方面','多个矛盾中对发展起决定作用的那个矛盾。','同一矛盾的双方中居支配地位、起主导作用的一方。','选复习的首要任务，是在多个问题间找重点；看一项政策总体利大还是弊大，是在同一个问题内看主流。'],
 ['物质','意识','不依赖于人的意识、能为人的意识所反映的客观实在。','人脑的机能，是客观世界的主观映象。','设计图离不开现实材料和人的经验；建成房子还要经过实践。'],
 ['可能性','现实性','事物发展过程中潜在的趋势。','已经实现的可能性，是客观存在的现实事物。','具备发芽可能的种子，需要水分、温度等条件，才会长出幼苗。'],
 ['量变','质变','在原有性质范围内数量增减或次序变动。','越过度的界限，事物的根本性质发生变化。','常压下升高水温与液态变为气态是两个层次，变化快慢并非唯一标准。'],
 ['感性认识','理性认识','感觉、知觉、表象，直接反映事物的现象和外部联系。','概念、判断、推理，反映事物的本质和规律。','看见苹果落地是观察现象，理解万有引力则要经过思维加工。'],
 ['真理的绝对性','真理的相对性','正确认识中的客观内容及认识不断深化的可能性。','具体真理在广度、深度上受到历史条件的限制。','科学理论在适用范围内有效，不等于能解释一切。两者是同一真理的两种属性。'],
 ['生产力','生产关系','人们在生产中改造自然的现实力量。','人们在物质生产过程中形成的社会关系。','车间使用什么机器、工人掌握什么技能，和车间归谁、成果怎么分，不是一回事。'],
 ['经济基础','上层建筑','由一定发展阶段的生产力决定的占统治地位的生产关系的总和。','建立在经济基础上的意识形态以及相应制度、组织和设施。','所有制关系属于前者，为其提供保障的政治法律制度属于后者。'],
 ['具体劳动','抽象劳动','有特定形式的有用劳动，创造使用价值。','撇开劳动具体形式的一般人类劳动，形成商品价值。','缝衣与做鞋是两种具体活，把它们都看成脑力体力耗费，就是从抽象劳动角度考察。'],
 ['不变资本','可变资本','用于购买生产资料的资本，原有价值转移到产品中。','用于购买劳动力的资本，活劳动创造的新价值可超过劳动力价值。','区分依据是价值增殖中的作用，不是机器寿命或周转快慢。'],
 ['绝对剩余价值','相对剩余价值','必要劳动时间不变，通过延长工作日增加剩余劳动时间。','工作日不变，通过社会劳动生产率提升缩短必要劳动时间。','一个延长整段工时，一个改变同一工作日的内部比例。'],
 ['共同理想','远大理想','中国特色社会主义，当前阶段的奋斗方向。','共产主义，长远的最终奋斗目标。','当前阶段为长远目标创造条件，二者不能等同，也不能割裂。']
];
let cardMode=0,cardPos=0,cardChapter=-1;
function cards(){
 const concepts=[...groupBy(by(cardChapter),tag).values()].map(xs=>xs[0]);
 const len=cardMode?concepts.length:comparisons.length;
 cardPos=(cardPos+len)%len;
 const q=concepts[cardPos],pair=comparisons[cardPos];
 return `<div class="narrow"><h1>考前速记</h1>${segments('deck',['易混辨析','知识点背诵'],cardMode)}
 <div class="setting">${cardMode?selectCh(cardChapter,'deckChapter'):'先默想，再展开对照'}<small>${cardPos+1} / ${len}</small></div>
 <div class="card panel flash">${cardMode?`<small>${sections[q.c]} · ${uid(q)}</small><h2>${esc(topic(q))}</h2><p>${esc(q.q)}</p><details><summary>展开背诵要点</summary><p>${esc(notes[q.id][1])}</p><div class="warn">${esc(notes[q.id][3])}</div>${notes[q.id][4]?`<p>待核对：${esc(notes[q.id][4])}</p>`:''}</details>${btn('special:'+tags.indexOf(tag(q)),'练习这个知识点','link')}`:`<h2>${pair[0]} <small>与</small> ${pair[1]}</h2><details><summary>查看区别和例子</summary><h3>${pair[0]}</h3><p>${pair[2]}</p><h3>${pair[1]}</h3><p>${pair[3]}</p><div class="warn">${pair[4]}</div></details>`}</div>
 <div class="row">${btn('flip:-1','上一张','secondary')}${btn('flip:1','下一张','primary')}</div></div>`
}
const rate=(n,d)=>d?(n/d<.01||n/d>.99?percent(n,d):Math.round(n*1000/d)/10)+'%':'—';
const nums=items=>`<div class="stats">${items.map(([x,title])=>`<div><b>${x}</b>${title}</div>`).join('')}</div>`;
function weakList(max=Infinity){
 const groups=[...groupBy(bank.filter(done),tag)].map(([t,xs])=>{
 const l=xs.map(q=>log(q.id)),tries=sum(l.map(r=>r.tries)),wrong=sum(l.map(r=>r.wrong));
 return {t,wrong,tries,active:xs.filter(mistake).length}
 }).filter(x=>x.wrong&&x.active).sort((a,b)=>b.active-a.active||b.wrong/b.tries-a.wrong/a.tries);
 return groups.length?groups.slice(0,max).map(({t,wrong,tries,active})=>btn('special:'+tags.indexOf(t),`<span>${esc(t.slice(2))}<small>${sections[+t[0]]} · 待掌握 ${active} 题 · 共错 ${wrong} / ${tries} 次</small></span>${icon('chevron-right',18)}`,'setting weak')).join(''):'<p>暂无未掌握的错题，作答后会按记录更新。</p>'
}
function weak(){return `<div class="narrow"><h1>薄弱知识点</h1><section class="card panel"><p>按待掌握错题数排序，数量相同时优先练习错误率高的知识点。点击可设置专项练习。</p>${weakList()}</section></div>`}
function stats(){
 const logs=Object.values(data.log),n=logs.length,attempts=sum(logs.map(x=>x.tries)),bad=sum(logs.map(x=>x.wrong));
 let first=0,firstOk=0,again=0,againOk=0,legacy=false;
 const week=Array.from({length:7},(_,i)=>{let d=new Date();d.setDate(d.getDate()+i-6);return {day:localDay(d),n:0,ok:0}});
 bank.filter(done).forEach(q=>{
 const r=log(q.id),ev=r.events||[];
 if(typeof r.first==='boolean'){first++;firstOk+=+r.first}else legacy=true;
 ev.forEach(([time,a],i)=>{
  const hit=a===q.a;
  if(i||typeof r.first!=='boolean'){again++;againOk+=+hit}
  const w=week.find(w=>w.day===localDay(time));if(w){w.n++;w.ok+=+hit}
 })
 });
 return `<div class="narrow"><div class="flex between introTitle"><h1>学习统计</h1>${btn('settings',icon('settings',18)+'备份与设置','link')}</div>
 <section class="panel card"><h2>题库覆盖率 · ${rate(n,bank.length)}</h2>${bar(n,bank.length)}
 ${nums([[1734,'总题数'],[n,'已做'],[1734-n,'未做']])}
 ${nums([[logs.filter(x=>x.wrong).length,'曾错题数'],[bank.filter(mistake).length,'待掌握错题'],[attempts,'累计作答']])}
 ${nums([[rate(attempts-bad,attempts),'总体正确率'],[rate(firstOk,first),'首次正确率'],[rate(againOk,again),'重练正确率']])}
 <small>首次 ${first} 次 · 重练 ${again} 次${legacy?'。旧版只保存累计数，缺失明细不纳入首次、重练和趋势。':''}</small></section>
 <section class="panel card"><h2>近七天作答</h2><div class="trend">${week.map(w=>`<div><small>${w.n} 次</small><div><i style="height:${100*w.n/Math.max(1,...week.map(d=>d.n))}%"></i></div><small>${w.day.slice(5).replace('-','/')}</small><b>${rate(w.ok,w.n)}</b></div>`).join('')}</div><small>柱高表示作答次数，下方为当天正确率。</small></section>
 <section class="panel card"><h2>章节进度</h2>${sections.map((s,i)=>{
 const xs=by(i),r=xs.filter(done).map(q=>log(q.id)),n=sum(r.map(l=>l.tries));
 return `<div class="sectionStat"><div class="flex between"><b>${s}</b><small>已做 ${r.length}/${xs.length} · 已掌握 ${r.filter(l=>l.mastered).length} · 正确率 ${rate(n-sum(r.map(l=>l.wrong)),n)}</small></div>${bar(r.length,xs.length)}</div>`
 }).join('')}</section>
 <section class="card panel"><div class="flex between"><h2>薄弱知识点</h2>${btn('go:weak','全部','link')}</div>${weakList(4)}</section><h2 class="historyTitle">模拟考试成绩</h2>${pastList()}</div>`
}
function exportBackup(){
 save();
 const a=document.createElement('a'),uri=URL.createObjectURL(new Blob([JSON.stringify({version:'MY-2021-v2',time:Date.now(),data})],{type:'application/json'}));
 a.href=uri;a.download='马原复习备份-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(uri),30000)
}
function validateBackup(text){
 const body=JSON.parse(text),d=body.data;
 function check(ok){if(!ok)throw Error('格式或数据无效')}
 const nat=n=>Number.isSafeInteger(n)&&n>=0;
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const day=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s));
 const id=x=>nat(+x)&&!!bank[x];
 function answer(i,a){return typeof a==='string'&&(bank[i].t===1?/^[ABCD]{1,4}$/:bank[i].t===2?/^[AB]$/:/^[ABCD]$/).test(a)&&a===[...new Set(a)].sort().join('')}
 check(body.version==='MY-2021-v2'&&obj(d)&&obj(d.log)&&obj(d.saved)&&Array.isArray(d.history));
 if(d.date)check(day(d.date));
 if(d.config)check(!validate(d.config));
 for(const [k,v] of Object.entries(d.saved))check(id(k)&&nat(v));
 for(const [k,r] of Object.entries(d.log)){
  check(id(k)&&obj(r)&&nat(r.tries)&&nat(r.wrong)&&r.tries>=r.wrong&&(!r.wrong||nat(r.time)));
  check((!r.streak||nat(r.streak))&&(!r.due||day(r.due))&&(!r.events||Array.isArray(r.events)));
  for(const e of r.events||[])check(Array.isArray(e)&&nat(e[0])&&answer(k,e[1])&&[0,1].includes(e[2]))
 }
 function validSession(h,past){
  check(obj(h)&&Array.isArray(h.ids)&&h.ids.length&&h.ids.every(i=>nat(i)&&id(i))&&new Set(h.ids).size===h.ids.length&&obj(h.answers));
  check(['home','practice','wrong','star','daily','exam','search','result','cards','weak','stats'].includes(h.from)&&typeof h.title==='string');
  for(const [k,a] of Object.entries(h.answers))check(h.ids.includes(+k)&&answer(k,a));
  if(h.scores)check(Array.isArray(h.scores)&&h.scores.length===3&&h.scores.every(x=>Number.isFinite(x)&&x>0&&x<=100));
  if(h.max)check(Number.isFinite(h.max));
  if(past)check(Number.isFinite(h.score)&&nat(h.time)&&nat(h.right));
  else{
   check(nat(h.pos)&&h.pos<h.ids.length&&!h.review&&typeof h.draft==='string');
   if(h.test)check(nat(h.end));
   if(h.drafts)check(obj(h.drafts)&&Object.values(h.drafts).every(x=>typeof x==='string'));
  }
 }
 d.history.forEach(h=>validSession(h,true));
 if(d.practice){check(!d.practice.test);validSession(d.practice,false)}
 if(d.paper){check(d.paper.test===true);validSession(d.paper,false)}
 return d
}
let imported;
async function readBackup(file){
 if(!file)return;
 try{
  imported=validateBackup(await file.text());
  confirmAction('恢复学习备份？',`备份含 ${Object.keys(imported.log).length} 道已做题、${imported.history.length} 次考试。恢复将覆盖本机记录，建议先导出当前数据。`,'applyBackup','确认恢复')
 }catch{modal('无法恢复','<p>文件格式或题库版本不匹配，当前数据未改变。</p>')}
}
function applyBackup(){
 try{localStorage.setItem(key,JSON.stringify(imported));location.reload()}catch{modal('恢复失败','<p>浏览器存储空间不足或权限被关闭，原数据已保留。</p>')}
}
function theme(){document.documentElement.classList.toggle('dark',!!data.dark);$('meta[name=theme-color]').content=data.dark?'#121d1a':'#f5f8f7'}



function v2Action(a,i,v){
 switch(a){
 case 'date':setDate();break;
 case 'dateSave':if(!$('#date').value){$('#date').focus();return}data.date=$('#date').value;save();go('home');break;
 case 'unset':delete data.date;save();go('home');break;
 case 'dailyNew':launch(shuffle(bank.filter(todo)).slice(0,targets()[1]).map(q=>q.id),'今日新题');break;
 case 'inspect':inspect(i);break;
 case 'view':viewMode=i;shown=40;main.innerHTML=collection();break;
 case 'history':historyFor(i);break;
 case 'unmaster':log(i).mastered=false;log(i).streak=0;log(i).due=today();save();main.innerHTML=collection();break;
 case 'special':section=+tags[i][0];kind=-1;mode=0;limit='';focusTag=i;setup();break;
 case 'deck':cardMode=i;cardPos=0;go('cards',false);break;
 case 'flip':cardPos+=i;go('cards',false);break;
 case 'defaults':config.weights=standard.slice();standard.forEach((w,i)=>$(`[data-num="weights:${i}"]`).value=w);updatePreview();break;
 case 'flag':session.mark??={};if(session.mark[i])delete session.mark[i];else session.mark[i]=true;save();refreshQuiz();break;
 case 'checkNext':{const p=session.ids.findIndex((id,j)=>j>session.pos&&session.mark?.[id]),k=p<0?session.ids.findIndex(id=>session.mark?.[id]):p;if(k>=0)jump(k);break}
 case 'look':review(result,i);break;
 case 'export':exportBackup();break;
 case 'import':$('#upload').click();break;
 case 'applyBackup':applyBackup();break;
 }
}
document.addEventListener('input',e=>{
 if(e.target.id==='limit')limit=e.target.value;
 if(e.target.dataset.num)changeExam(e.target)
});
document.addEventListener('change',e=>{
 const k=e.target.id,i=+e.target.value;
 if(k==='topic'){focusTag=i;limit='';setup()}
 if(k==='deckChapter'){cardChapter=i;cardPos=0;go('cards',false)}
 if(k==='sort'||k==='wrongKind'){if(k==='sort')wrongSort=i;else wrongKind=i;shown=40;main.innerHTML=collection()}
 if(k==='upload')readBackup(e.target.files[0]);
});
window.addEventListener('storage',e=>{if(e.key===key&&e.newValue&&e.newValue!==JSON.stringify(data)){try{const d=JSON.parse(e.newValue);if(d&&d.log){location.reload()}}catch{}}});


function launch(ids,title,test=false,at=0){
 if(!ids.length){toast('没有可练习的题目');return}
 if(!test&&data.practice&&!dlg.dataset.replace&&Object.keys(data.practice.answers).length<data.practice.ids.length){
  pending=()=>launch(ids,title,test,at);
  confirmAction('开始新的练习？','当前练习的答题位置将被替换，已做进度、错题和收藏都会保留。','replace','开始新练习');return;
 }
 delete dlg.dataset.replace;
 const now=Date.now();
 session={title,ids,pos:at,answers:{},draft:'',test,started:now,from:page};
 if(test){session.end=now+config.minutes*60000;session.scores=config.scores.slice();session.max=maxScore(config);session.mark={};data.paper=session}else data.practice=session;
 save();go('quiz')
}
function resume(s){if(!s)return;session=s;go('quiz');tick()}
function review(r,idx=0){
 session={...r,review:true,pos:idx,from:'result'};
 go('quiz')
}
function refreshQuiz(scroll=false){
 clearTimeout(autoTimer);main.innerHTML=quiz();
 if(scroll)window.scrollTo(0,0)
}
function clock(end){
 const s=Math.max(0,Math.ceil((end-Date.now())/1000));
 return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
function tick(){
 const p=data.paper;if(!p)return;
 if(p.end<=Date.now()){
  const viewing=page==='quiz'&&session===p;
  finish(p,viewing);
  if(!viewing){if(!dlg.open&&['home','exam'].includes(page))go(page,false);toast('考试时间到，已交卷。可在考试记录查看。')}
 }else if($('#clock'))$('#clock').textContent=clock(p.end)
}
setInterval(tick,1000);
document.addEventListener('visibilitychange',tick);
const fmt=(a,q)=>a?q.t===2?q.o[letters.indexOf(a)]:a.split('').join('、'):'未作答';
function quiz(){
 const s=session,id=s.ids[s.pos],q=bank[id],a=s.answers[id]||'',n=s.ids.length;
 const checking=!!(s.review||(!s.test&&a)),chosen=s.test||checking?a:s.draft,correct=a===q.a;
 let bottom=s.review?'结束回看':s.test?'交卷':'完成练习',submit=!checking&&!s.test&&q.t===1;
 return `<div class="reader">
 <div class="readerBar flex between">${ib('back','chevron-left','返回')}<strong>${s.review?'答案回看':esc(s.title)}</strong>${s.test&&!checking?`<span id="clock">${clock(s.end)}</span>`:''}${ib('settings','settings','学习设置')}</div>
 <div class="flex between path"><span><b>${s.pos+1}</b> / ${n}</span>${s.test&&!s.review?btn('flag:'+id,icon('flag',17)+(s.mark?.[id]?'已标记':'待检查'),s.mark?.[id]?'link danger':'link'):''}${btn('sheet',icon('layout-grid',18)+'答题卡','link')}</div>
 ${bar(s.pos+1,n)}
 <section class="card question"><div class="flex between"><div class="flex"><span class="badge">${types[q.t]}</span><small>${sections[q.c]} · 原题 ${q.num}</small></div>${ib('star:'+id,'star',data.saved[id]?'取消收藏':'收藏',!!data.saved[id])}</div>
 <small class="uid">${uid(q)}${!s.test||checking?notes[q.id][4]?' · 待核对':dup.get(normalized(q)).length>1?' · 同题干':'':''}</small><h2>${esc(q.q)}${q.t!==2&&!q.q.includes('（ ）')?'（　）':''}</h2>
 ${q.o.map((o,i)=>{
 const l=letters[i],sel=chosen.includes(l),right=checking&&q.a.includes(l),err=checking&&!right&&sel;
 return btn('answer:'+l,`<span class="letter ${q.t===1?'square':''}">${l}</span><span>${esc(o)}</span>${right||err?icon(right?'circle-check':'circle-x',20):''}`,'option '+(right?'right':err?'error':sel?'chosen':''),checking?'disabled':'aria-pressed="'+sel+'"')
 }).join('')}
 ${checking?`<div class="feedback ${correct?'good':''}"><b>${!a?'未作答':correct?'回答正确':'回答错误'}</b><div>题库答案：${fmt(q.a,q)}　你的答案：${fmt(a,q)}</div>
 ${log(id).wrong?`<div class="flex between"><small>累计答错 ${log(id).wrong} 次</small>${log(id).mastered?'已掌握':btn('master:'+id,'标为已掌握','link')}</div>`:''}</div>`:q.t===1?'<small>多选题，选全所有正确选项才得分。</small>':''}</section>
 ${checking?explanation(q):''}
 <div class="dock"><div class="row">${btn('prev','上一题','secondary',s.pos?'':'disabled')}
 ${s.test&&!checking&&s.pos<n-1?btn('end','交卷','secondary'):''}
 ${submit?btn(s.pos<n-1?'next':'end',s.pos<n-1?'跳过':'结束练习','secondary'):''}
 ${btn(submit?'submit':s.pos===n-1?'end':'next',submit?'确认答案':s.pos===n-1?bottom:'下一题','primary',submit&&!chosen?'disabled':'')}</div></div></div>`
}
function pick(l){
 const s=session,id=s.ids[s.pos],q=bank[id];
 if(s.review||!s.test&&s.answers[id])return;
 if(s.test&&Date.now()>=s.end){tick();return}
 const orig=s.test?s.answers[id]||'':s.draft;
 const a=q.t===1?orig.includes(l)?orig.replace(l,''):(orig+l).split('').sort().join(''):l;
 if(!s.test&&q.t!==1)return grade(a);
 if(!s.test)s.draft=a;
 else if(a)s.answers[id]=a;else delete s.answers[id];
 save();refreshQuiz()
}
function grade(a){
 const s=session,id=s.ids[s.pos];if(!a||s.test||s.review||s.answers[id])return;
 s.answers[id]=a;s.draft='';record(id,a);save();refreshQuiz();
 if(data.auto&&a===bank[id].a&&s.pos<s.ids.length-1)autoTimer=setTimeout(()=>jump(s.pos+1),750)
}
function jump(i){if(i<0||i>=session.ids.length)return;session.drafts??={};session.drafts[session.pos]=session.draft;session.pos=i;session.draft=session.drafts[i]||'';dlg.close();save();refreshQuiz(true)}
function sheet(first){
 const s=session,n=s.ids.length;
 if(first)answerPage=Math.floor(s.pos/100);
 const lo=answerPage*100,hi=Math.min(lo+100,n);
 modal('答题卡',`<p>已答 ${Object.keys(s.answers).length} / ${n} 题${!s.test||s.review?' · 绿色正确，红色错误':''}</p>
 ${n>100?`<div class="row pagination">${btn('slice:-1','上一组','secondary',lo?'':'disabled')}${lo+1} – ${hi}${btn('slice:1','下一组','secondary',hi<n?'':'disabled')}</div>`:''}
 ${s.test&&Object.keys(s.mark||{}).length?btn('checkNext',icon('flag',17)+'跳到标记题 · '+Object.keys(s.mark).length+' 题','link danger'):''}<div class="numbers">${s.ids.slice(lo,hi).map((id,i)=>{let a=s.answers[id];return btn('jump:'+(lo+i),lo+i+1,(s.mark?.[id]?'marked ':'')+(lo+i===s.pos?'here ':'')+(!a?'':s.test&&!s.review?'chosen':a===bank[id].a?'right':'error'))}).join('')}</div>
 <div class="row">${btn('blank','定位未答题','secondary')}${btn('end',s.review?'结束回看':s.test?'交卷':'完成练习','primary')}</div>`)
}
function finish(s,display=true){
 const ids=s.ids,answers=s.answers,answered=ids.filter(id=>answers[id]),right=answered.filter(id=>answers[id]===bank[id].a).length;
 const r={ids,answers,right,mark:s.mark,max:s.max||100,scores:s.scores,score:s.scores?round(sum(answered.map(id=>answers[id]===bank[id].a?s.scores[bank[id].t]:0))):Math.round(100*right/ids.length),test:s.test,time:Date.now(),from:s.from,title:s.title};
 if(s.test){
  if(s!==data.paper)return;
  answered.forEach(id=>record(id,answers[id],true));
  data.history.unshift(r);delete data.paper
 }else delete data.practice;
 save();
 if(display){result=r;go('result')}
}
function report(){
 const s=result,total=s.ids.length,num=Object.keys(s.answers).length;
 return `<div class="narrow"><section class="card panel report"><h2>${s.test?'模拟考试成绩':'练习结果'}</h2>
 <div class="score">${s.test?s.score+' <small>分</small>':percent(s.right,num)+'%'}</div>${s.test?'满分 '+(s.max||100)+' 分':'已答题正确率'}
 <div class="stats"><div><b>${s.right}</b>答对</div><div><b class="danger">${num-s.right}</b>答错</div><div><b>${total-num}</b>未答</div></div>
 <div class="row">${btn('review','回看答案','secondary')}${num>s.right?btn('retry','重练错题','primary'):''}</div>${btn('back',s.test?'返回模拟考试':'返回练习页','link')}</section>
 ${detailReport(s)}</div>`
}
function back(){
 if(page==='quiz'&&session===data.paper){modal('考试进行中','<p>关闭网页不会暂停计时，再次进入可继续作答。交卷后才能回到练习区。</p><div class="row">'+btn('close','继续考试','primary')+btn('end','交卷','secondary')+'</div>');return}
 if(page==='quiz'&&session===data.practice){save()}
 if(page==='quiz')go(session.review?'result':session.from==='result'?'home':session.from,false);
 else if(page==='result')go(result.test?'exam':result.from==='result'?'home':result.from,false);
 else go('home',false)
}
window.addEventListener('popstate',()=>{if(dlg.open)dlg.close();else back()});
let pending;
document.addEventListener('change',e=>{
 if(e.target.id==='chapter'){section=+e.target.value;limit='';focusTag=-1;setup()}
 if(e.target.id==='scope'){scope=+e.target.value;shown=40;go(page,false)}
});
document.addEventListener('input',e=>{if(e.target.id==='query'){query=e.target.value;shown=40;$('#hits').innerHTML=hits()}});
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');if(!b||b.disabled)return;
 const [a,v]=b.dataset.act.split(':'),i=+v;
 if(page==='quiz'&&session===data.paper&&Date.now()>=session.end){tick();return}
 switch(a){
 case 'go':go(v);break;
 case 'close':dlg.close();break;
 case 'back':back();break;
 case 'settings':settings();break;
 case 'toggle':data[v]=!data[v];save();theme();document.body.classList.toggle('large',data.large);settings();break;
 case 'reset':confirmAction('重置学习记录？','将清除所有进度、错题、收藏和考试记录，无法撤销。','clear','确认清除');break;
 case 'clear':data={log:{},saved:{},history:[]};save();location.reload();break;
 case 'search':query='';go('search');break;
 case 'filter':modal('题型筛选',segments('filterSet',['全部',...types],filter,-1));break;
 case 'filterSet':filter=i;dlg.close();main.innerHTML=home();break;
 case 'begin':case 'section':case 'random':
  focusTag=-1;limit='';section=a==='section'?i:-1;kind=a==='section'?filter:-1;mode=a==='random'?1:0;setup();break;
 case 'remaining':focusTag=-1;limit='';section=-1;kind=-1;mode=2;setup();break;
 case 'kind':kind=i;limit='';setup();break;
 case 'mode':mode=i;limit='';setup();break;
 case 'start':startCustom();break;
 case 'replace':dlg.dataset.replace='yes';pending();break;
 case 'resume':resume(data.practice);break;
 case 'resumePaper':resume(data.paper);break;
 case 'size':config={...preset([20,50,100][i]),weights:config.weights};go('exam',false);break;
 case 'sit':if(!data.paper&&preview?.ids)launch(preview.ids,'模拟考试',true);break;
 case 'past':result=data.history[i];go('result');break;
 case 'review':review(result);break;
 case 'retry':launch(result.ids.filter(j=>result.answers[j]&&bank[j].a!==result.answers[j]),'错题重练');break;
 case 'answer':pick(v);break;
 case 'submit':grade(session.draft);break;
 case 'next':jump(session.pos+1);break;
 case 'prev':jump(session.pos-1);break;
 case 'jump':jump(i);break;
 case 'sheet':sheet(true);break;
 case 'slice':answerPage+=i;sheet(false);break;
 case 'blank':{let k=session.ids.findIndex(id=>!session.answers[id]);if(k>=0)jump(k);else{dlg.close();toast('已全部作答')}break}
 case 'end':{
  if(session.review){go('result',false);break}
  const left=session.ids.length-Object.keys(session.answers).length;
  if(session.test||left)confirmAction(session.test?'确认交卷？':'结束本次练习？',(Object.keys(session.mark||{}).length?'有 '+Object.keys(session.mark).length+' 题标记待检查。':'')+(left?'还有 '+left+' 题未答，'+(session.test?'未答题不得分。':'结束后将不再保留本次答题位置。'):'已全部作答，交卷后不能修改答案。'),'finish',session.test?'确认交卷':'结束练习');
  else finish(session);break}
 case 'finish':finish(session);break;
 case 'star':{
  if(data.saved[i])delete data.saved[i];else data.saved[i]=Date.now();
  save();toast(data.saved[i]?'已加入收藏':'已取消收藏');
  if(page==='quiz')refreshQuiz();else if(page==='search')$('#hits').innerHTML=hits();else main.innerHTML=collection();break}
 case 'master':log(i).mastered=true;save();toast('已标记掌握，历史记录保留');if(page==='quiz')refreshQuiz();else main.innerHTML=collection();break;
 case 'sort':wrongSort=i;main.innerHTML=collection();break;
 case 'more':shown+=40;if(page==='search')$('#hits').innerHTML=hits();else main.innerHTML=collection();break;
 default:v2Action(a,i,v);break;
 case 'single':case 'train':case 'mix':launch(a==='mix'?shuffle(currentList):currentList,page==='wrong'?'错题重练':page==='star'?'收藏练习':page==='daily'?'间隔复习':'搜索练习',false,a==='single'?i:0);break
 }
});
theme();if(data.paper)resume(data.paper);else go('home',false);tick();

