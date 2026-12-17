/* W601 Stage 2 V1.0. Pure snapshot analysis; no live question-bank lookups. */
(function(root){'use strict';
const colors=[['#E1ECFF','#2458A6'],['#DDF4EF','#147D69'],['#F0E5FC','#7842AB'],['#FFF0D9','#B66B08'],['#FCE4E4','#B93838'],['#E1F3D9','#437D28']];
const lessons=['幹部角色','工作掌握','帶人教導','品質意識','紀律與5S安全','報表與會議'];
const warnings={normal:'一般｜Normal',yellow:'黃色｜Yellow',red:'紅色｜Red',gray:'樣本不足｜Small sample',unknown:'版本待確認｜Version unknown'};
const norm=s=>String(s??'').normalize('NFC').replace(/\r\n?/g,'\n').trim();
const optionKey=o=>JSON.stringify(o.map(norm));
function warning(wrong,n){return n<5?'gray':wrong/n>=.5?'red':wrong/n>=.3?'yellow':'normal';}
function original(q){return q&&Number.isInteger(q.questionNo)&&q.questionNo>=1&&q.questionNo<=60&&typeof q.questionEn==='string'&&q.questionEn.trim()&&typeof q.questionZh==='string'&&q.questionZh.trim()&&Array.isArray(q.options)&&q.options.length===4&&q.options.every(o=>Array.isArray(o)&&o.length===2&&o.every(s=>typeof s==='string'&&s.trim()))&&Number.isInteger(q.correctIndex)&&q.correctIndex>=0&&q.correctIndex<=3&&(q.selectedIndex===null||(Number.isInteger(q.selectedIndex)&&q.selectedIndex>=0&&q.selectedIndex<=3))&&q.status===(q.selectedIndex===null?'unanswered':q.selectedIndex===q.correctIndex?'correct':'incorrect');}
function verified(r){if(r.detailStatus!=='AVAILABLE'||!Array.isArray(r.questionDetails)||r.questionDetails.length!==25)return false;const qs=r.questionDetails;return qs.every(original)&&new Set(qs.map(q=>q.questionNo)).size===25&&qs.filter(q=>q.status==='correct').length===Number(r.correct)&&Number(r.score)===Number(r.correct)*4;}
function advice(category){return({HIGH_FULL:['維持目前學習方式，可安排進階情境訓練。','Maintain your learning approach and try advanced scenarios.'],HIGH_LOW:['鼓勵完整複習60題，補足知識涵蓋範圍。','Review all 60 questions to broaden coverage.'],LOW_FULL:['優先複習錯題觀念，安排個別輔導。','Review the concepts behind errors and arrange individual coaching.'],LOW_LOW:['增加練習量，優先複習弱項課程。','Increase practice and focus on weaker lessons.'],UNKNOWN:['資料待確認；暫不判定學習投入或能力。','Data needs confirmation; no judgement of effort or ability.']})[category]||['資料待確認。','Data needs confirmation.'];}
function teacher(g){if(!g.mergeable)return [g.n<5?'樣本不足且歷史版本未保存，不能合併警示；持續觀察。':'歷史版本未保存，不能跨考卷合併警示；先補確認來源。','The historical version was not saved; verify the source before pooling.'];if(g.n<5)return ['樣本不足，持續觀察，不直接判定教材或題目有問題。','Small sample: continue observing; do not infer a teaching or item defect.'];const tips=[];if(g.level==='red')tips.push('優先檢討教材與考題｜Prioritize teaching material and item review.');else if(g.level==='yellow')tips.push('重新說明相關觀念｜Explain the concept again.');else tips.push('維持觀察｜Continue monitoring.');const best=Math.max(...g.choices.map((c,i)=>i===g.correctIndex?0:c));if(best>g.n/2)tips.push('多數集中同一錯誤選項，可能有共同誤解；檢查教材、翻譯及選項設計。｜A majority selected one distractor: check teaching, translation and option design.');tips.push('錯誤率本身不能證明題目有誤。｜Error rate alone does not prove the item is wrong.');return tips;}
function build(records,roster,metadata,crossData,analytics,cross){
 const available=metadata?.schema==='W601_DEEP_ANALYSIS_V1'&&metadata.status==='AVAILABLE'&&Array.isArray(metadata.rows),meta=new Map(available?metadata.rows.filter(m=>m&&typeof m.rowId==='string').map(m=>[m.rowId,m]):[]);
 const validRecords=records.filter(r=>!meta.get(r.rowId)?.deleted),a=analytics.build(validRecords,roster),crossed=cross.build(a,crossData),crossMap=new Map(crossed.cases.map(c=>[c.record.rowId,c]));
 const groups=new Map(),persons=[],courses=Array.from({length:6},(_,i)=>({slot:i+1,exams:0,withDetails:0,missingExams:0,total:0,correct:0,wrong:0,unanswered:0}));
 let missingExams=0,completeExams=0;
 for(const p of a.persons){const person={employeeId:p.employeeId,name:p.name,courses:[],items:[],total:0,correct:0,wrong:0,unanswered:0,missingExams:0};
  p.records.forEach((r,i)=>{if(!r)return;const c={slot:i+1,record:r,available:verified(r),total:0,correct:0,wrong:0,unanswered:0,category:crossMap.get(r.rowId)?.category||'UNKNOWN',practice:crossMap.get(r.rowId)?.metric||null};person.courses.push(c);courses[i].exams++;
   if(!c.available){person.missingExams++;missingExams++;courses[i].missingExams++;c.advice=advice('UNKNOWN');return;}
   completeExams++;courses[i].withDetails++;const m=meta.get(r.rowId),identity=m&&m.employeeId===r.employeeId&&m.courseId===r.courseId,version=identity&&[m.bankVersion,m.paperVersion].some(v=>norm(v));
   const qmeta=new Map(identity?(Array.isArray(m.questions)?m.questions:[]).filter(Boolean).map(q=>[q.questionNo,q]):[]);
   for(const q of r.questionDetails){c.total++;if(q.status==='correct')c.correct++;else if(q.status==='incorrect')c.wrong++;else c.unanswered++;
    const qm=qmeta.get(q.questionNo)||{},en=norm(qm.explanationEn),zh=norm(qm.explanationZh),item={...q,slot:i+1,rowId:r.rowId,finishedAt:r.finishedAt,bankVersion:identity?norm(m.bankVersion):'',paperVersion:identity?norm(m.paperVersion):'',versionKnown:!!version,explanationEn:en,explanationZh:zh};
    if(q.status!=='correct')person.items.push(item);
    const keyed=q.options.map((o,index)=>({key:optionKey(o),o,index}));const distinct=new Set(keyed.map(o=>o.key)).size===4;
    const mergeable=available&&!!version&&distinct;
    const content=JSON.stringify([r.courseId,q.questionNo,norm(q.questionEn),norm(q.questionZh),keyed.map(x=>x.key).sort(),optionKey(q.options[q.correctIndex])]);
    const key=JSON.stringify([mergeable?[norm(m.bankVersion),norm(m.paperVersion)]:['UNMERGEABLE',r.rowId],content]);
    if(!groups.has(key)){const sorted=keyed;groups.set(key,{key,slot:i+1,questionNo:q.questionNo,questionEn:q.questionEn,questionZh:q.questionZh,options:sorted.map(x=>x.o),correctIndex:sorted.findIndex(x=>x.index===q.correctIndex),choices:[0,0,0,0],n:0,correct:0,wrong:0,unanswered:0,anomalous:0,seen:new Set(),mergeable,bankVersion:item.bankVersion,paperVersion:item.paperVersion,explanationEn:en,explanationZh:zh,explanationVariants:new Set([JSON.stringify([en,zh])])});}
    const g=groups.get(key);if(g.seen.has(p.employeeId)){g.anomalous++;continue;}g.seen.add(p.employeeId);g.explanationVariants.add(JSON.stringify([en,zh]));
    if(q.selectedIndex===null){g.unanswered++;continue;}if(!distinct){g.anomalous++;continue;}const selected=optionKey(q.options[q.selectedIndex]),canonical=g.options.findIndex(o=>optionKey(o)===selected);if(canonical<0){g.anomalous++;continue;}g.choices[canonical]++;g.n++;if(q.status==='correct')g.correct++;else g.wrong++;
   }
   c.accuracy=c.correct/c.total*100;c.errorRate=c.total?c.wrong/c.total*100:null;c.advice=advice(c.category);
   for(const k of ['total','correct','wrong','unanswered']){person[k]+=c[k];courses[i][k]+=c[k];}
  });
  person.accuracy=person.total?person.correct/person.total*100:null;person.priority=person.courses.filter(c=>c.available&&(c.wrong||c.unanswered)).sort((a,b)=>(b.wrong+b.unanswered)/b.total-(a.wrong+a.unanswered)/a.total||a.slot-b.slot);persons.push(person);
 }
 const questions=[...groups.values()].map(g=>{g.rate=g.n?g.wrong/g.n*100:null;g.level=g.n<5?'gray':g.mergeable?warning(g.wrong,g.n):'unknown';g.choiceRates=g.choices.map(n=>g.n?n/g.n*100:null);g.teacher=teacher(g);if(g.explanationVariants.size>1){g.explanationEn='';g.explanationZh='';g.explanationConflict=true;}delete g.explanationVariants;delete g.seen;return g;}).sort((a,b)=>(b.rate??-1)-(a.rate??-1)||b.n-a.n||a.slot-b.slot||a.questionNo-b.questionNo);
 return{available,persons,courses,questions,ranking:questions.filter(g=>g.mergeable&&g.n>=5),effectiveExams:a.effectiveCount,completeExams,missingExams,excluded:a.excluded,issues:questions.filter(g=>!g.mergeable).length};
}
const api={build,warning,verified,advice,teacher,colors,lessons,warnings};if(typeof module==='object'&&module.exports)module.exports=api;else root.FormalLearning=api;
})(typeof window!=='undefined'?window:this);
