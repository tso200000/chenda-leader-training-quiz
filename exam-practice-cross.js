/* W601 cross analysis: aggregate records only; no embedded student data. */
(function(root){'use strict';
const labels={HIGH_FULL:'高分／練習充分',HIGH_LOW:'高分／線上練習偏少',LOW_FULL:'未達90分／練習充分',LOW_LOW:'未達90分／線上練習偏少',UNKNOWN:'資料待確認'};
function classify(score,m){if(!m||m.invalidTime||m.invalidAnswer)return 'UNKNOWN';return(score>=90?'HIGH':'LOW')+'_'+(m.uniqueQuestions===60?'FULL':'LOW');}
function build(a,data){const available=data?.schema==='W601_EXAM_PRACTICE_V1'&&data.status==='AVAILABLE'&&Array.isArray(data.rows);const map=new Map(available?data.rows.map(m=>[m.rowId,m]):[]),cases=[],people=[];
 for(const p of a.persons){let highLow=0,maxConsecutive=0,streak=0;const courses=p.records.map((r,i)=>{if(!r){streak=0;return null}const m=map.get(r.rowId),matched=m&&m.employeeId===r.employeeId&&m.courseId===r.courseId&&m.cutoff===r.finishedAt?m:null;const category=classify(p.scores[i],matched);if(category==='HIGH_LOW'){highLow++;streak++;maxConsecutive=Math.max(maxConsecutive,streak)}else streak=0;const c={employeeId:p.employeeId,name:p.name,slot:i+1,record:r,metric:matched,category,score:p.scores[i]};cases.push(c);return c});people.push({employeeId:p.employeeId,name:p.name,highLow,maxConsecutive,courses});}
 return{available,cases,people,counts:Object.fromEntries(Object.keys(labels).map(k=>[k,cases.filter(c=>c.category===k).length]))};}
const api={labels,classify,build};if(typeof module==='object'&&module.exports)module.exports=api;else root.ExamPracticeCross=api;
})(typeof window!=='undefined'?window:this);
