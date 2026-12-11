/* W601 Formal Exam Analytics V1.0: pure calculations; no credentials or embedded records. */
(function(root){
'use strict';
const slots=['01','02','03','04','05','06'];
const isTarget=s=>Number.isFinite(s)&&s>=90;
const number=v=>v===null||v===undefined||v===''?null:(Number.isFinite(Number(v))?Number(v):null);
function stamp(v){const s=String(v||'').trim();if(!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/.test(s))return NaN;return Date.parse(s.replace(' ','T')+(/(?:Z|[+-]\d{2}:\d{2})$/.test(s)?'':'+08:00'));}
function valid(r){const s=number(r.score),c=number(r.correct);return /^FILIPINO_C0[1-6]_FORMAL$/.test(r.courseId||'')&&!r.deleted&&!r.deletedAt&&r.status!=='DELETED'&&s!==null&&s>=0&&s<=100&&Number(r.total)===25&&Number.isInteger(c)&&c>=0&&c<=25&&Math.abs(s-c*4)<0.001&&Number.isFinite(stamp(r.finishedAt));}
function tieRank(items,get){const sorted=[...items].sort((a,b)=>get(b)-get(a)||a.employeeId.localeCompare(b.employeeId,'en',{numeric:true}));let rank=0,previous;sorted.forEach((p,i)=>{const v=get(p);if(i===0||v!==previous)rank=i+1;p.rank=rank;previous=v});return sorted;}
function build(records,roster){
 const people=new Map();for(const r of roster){const id=String(r.employeeId||'').trim();if(!id||['999998','999999'].includes(id))continue;people.set(id,{employeeId:id,name:[r.englishName,r.chineseName].filter(Boolean).join(' / ')||r.name||id,scores:Array(6).fill(null),records:Array(6).fill(null),courseRanks:Array(6).fill(null),history:[],rank:null});}
 const selected=new Map();let excluded=0,validRaw=0;
 for(const r of records){const id=String(r.employeeId||'').trim(),p=people.get(id);if(!p||!valid(r)){excluded++;continue}validRaw++;p.history.push(r);const slot=r.courseId.slice(10,12); // FILIPINO_C01_FORMAL
 const key=id+'|'+slot,prev=selected.get(key);const order=x=>String(x.rowId||'').split('|').map(Number);const newer=!prev||stamp(r.finishedAt)>stamp(prev.finishedAt)||(stamp(r.finishedAt)===stamp(prev.finishedAt)&&((order(r)[1]||0)>(order(prev)[1]||0)||((order(r)[1]||0)===(order(prev)[1]||0)&&(order(r)[0]||0)>(order(prev)[0]||0))));if(newer)selected.set(key,r);
 }
 for(const r of selected.values()){const p=people.get(String(r.employeeId).trim()),i=Number(r.courseId.match(/C0([1-6])_FORMAL$/)[1])-1;p.scores[i]=Number(r.score);p.records[i]=r;}
 const persons=[...people.values()],groups=new Map();for(const p of persons){const a=p.scores.filter(v=>v!==null);p.completed=a.length;p.sum=a.reduce((s,v)=>s+v,0);p.average=a.length?p.sum/a.length:null;p.max=a.length?Math.max(...a):null;p.min=a.length?Math.min(...a):null;p.scope=p.scores.map((s,i)=>s===null?null:slots[i]).filter(Boolean).join(',');p.history.sort((a,b)=>stamp(b.finishedAt)-stamp(a.finishedAt));if(p.completed){if(!groups.has(p.scope))groups.set(p.scope,[]);groups.get(p.scope).push(p)}}
 for(const [scope,group] of groups)groups.set(scope,tieRank(group,p=>p.sum));
 const courses=slots.map((slot,i)=>{const a=persons.filter(p=>p.scores[i]!==null);const ranked=tieRank(a.map(p=>({employeeId:p.employeeId,score:p.scores[i]})),p=>p.score);for(const p of ranked)people.get(p.employeeId).courseRanks[i]=p.rank;const scores=a.map(p=>p.scores[i]),n=scores.length;return{slot,count:n,absent:persons.length-n,average:n?scores.reduce((s,v)=>s+v,0)/n:null,max:n?Math.max(...scores):null,min:n?Math.min(...scores):null,targetCount:scores.filter(isTarget).length,targetRate:n?scores.filter(isTarget).length/n*100:null};});
 const chosen=[...selected.values()],mean=chosen.length?chosen.reduce((s,r)=>s+Number(r.score),0)/chosen.length:null;
 const distribution=[['0–59',0,60],['60–69',60,70],['70–79',70,80],['80–89',80,90],['90–100',90,101]].map(([label,lo,hi])=>({label,count:persons.filter(p=>p.average!==null&&p.average>=lo&&p.average<hi).length}));
 return{persons,groups,courses,distribution,mean,effectiveCount:chosen.length,validRaw,excluded,rosterCount:persons.length};
}
const api={build,valid,isTarget,stamp,slots};if(typeof module==='object'&&module.exports)module.exports=api;else root.FormalAnalytics=api;
})(typeof window!=='undefined'?window:this);
