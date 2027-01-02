import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const fs=require('node:fs/promises');
const pool=require('../backend/src/mysqlPool').getPool();
const q=x=>'`'+String(x).replace(/`/g,'``')+'`';
const changes=[
 ['JOB - 10654','RAC – Royal Assets & Companies','Data Analyst','JOB - 10791'],
 ['JOB - 10655','Tamzon','DIGITAL MARKETING INTERN','JOB - 10792'],
 ['JOB - 10656','Freshlot Clothes','DIGITAL MARKETING EXECUTIVE','JOB - 10793'],
 ['JOB - 10657','LaMoon Events','DIGITAL MARKETING EXECUTIVE','JOB - 10794'],
 ['JOB - 10658','TIGRID TECHNOLOGIES (P) Ltd','Flutter Developer Trainee','JOB - 10795'],
 ['JOB - 10662','Machinery Clinic','PLC Engineer','JOB - 10796'],
 ['JOB - 10671','SARASWATHI ENTERPRISES','Project Engineer','JOB - 10797'],
 ['JOB - 10672','SARASWATHI ENTERPRISES','Marketing Executive','JOB - 10798'],
 ['JOB - 10675','SYSGREEN ENGINEERS PRIVATE LIMITED','CCTV Technician','JOB - 10799'],
 ['JOB - 10676','Software and Mob App','Digital Marketing Executive','JOB - 10800'],
];
const conn=await pool.getConnection();
(async()=>{const result=[];try{await conn.beginTransaction();
 const newIds=changes.map(x=>x[3]);
 for(const table of ['NewsLetter','Opening_Applied','TPO_Log','Placed_Students','Placed_Students_Backup']){
  const columns=table==='NewsLetter'?['JOBID','Company Name','Position']:['Job ID','Company Name','Position'];
  const [found]=await conn.execute(`SELECT COUNT(*) AS n FROM ${q(table)} WHERE ${q(columns[0])} IN (${newIds.map(()=>'?').join(',')})`,newIds);
  if(Number(found[0].n)!==0)throw new Error(`New IDs already exist in ${table}; aborting without changes.`);
 }
 for(const [oldId,company,position,newId] of changes){
  const [before]=await conn.execute(`SELECT COUNT(*) AS n FROM ${q('NewsLetter')} WHERE ${q('JOBID')}=? AND ${q('Company Name')}=? AND ${q('Position')}=?`,[oldId,company,position]);
  if(Number(before[0].n)!==1)throw new Error(`Expected exactly one vacancy for ${oldId} / ${company} / ${position}; found ${before[0].n}.`);
  const [appBefore]=await conn.execute(`SELECT COUNT(*) AS n FROM ${q('Opening_Applied')} WHERE ${q('Job ID')}=? AND ${q('Company Name')}=? AND ${q('Position')}=?`,[oldId,company,position]);
  const [logBefore]=await conn.execute(`SELECT COUNT(*) AS n FROM ${q('TPO_Log')} WHERE ${q('Job ID')}=? AND ${q('Company Name')}=? AND ${q('Position')}=?`,[oldId,company,position]);
  const [vac]=await conn.execute(`UPDATE ${q('NewsLetter')} SET ${q('JOBID')}=? WHERE ${q('JOBID')}=? AND ${q('Company Name')}=? AND ${q('Position')}=?`,[newId,oldId,company,position]);
  if(Number(vac.affectedRows)!==1)throw new Error(`Vacancy update did not affect exactly one row for ${oldId}.`);
  const [app]=await conn.execute(`UPDATE ${q('Opening_Applied')} SET ${q('Job ID')}=? WHERE ${q('Job ID')}=? AND ${q('Company Name')}=? AND ${q('Position')}=?`,[newId,oldId,company,position]);
  const [log]=await conn.execute(`UPDATE ${q('TPO_Log')} SET ${q('Job ID')}=? WHERE ${q('Job ID')}=? AND ${q('Company Name')}=? AND ${q('Position')}=?`,[newId,oldId,company,position]);
  result.push({oldId,newId,company,position,vacancyRows:Number(vac.affectedRows),applicationRows:Number(app.affectedRows),tpoLogRows:Number(log.affectedRows),expectedApplicationRows:Number(appBefore[0].n),expectedTpoLogRows:Number(logBefore[0].n)});
 }
 const [remaining]=await conn.execute(`SELECT ${q('JOBID')} AS jobId, COUNT(*) AS n FROM ${q('NewsLetter')} GROUP BY ${q('JOBID')} HAVING COUNT(*)>1`);
 if(remaining.length)throw new Error(`Duplicate Job IDs remain after update: ${JSON.stringify(remaining)}`);
 await conn.commit();
 await fs.writeFile('../outputs/vacancy-report-2026/jobid-correction-audit.json',JSON.stringify({updatedAt:new Date().toISOString(),changes:result,totalVacancyRows:result.reduce((n,x)=>n+x.vacancyRows,0),totalApplicationRows:result.reduce((n,x)=>n+x.applicationRows,0),totalTpoLogRows:result.reduce((n,x)=>n+x.tpoLogRows,0)},null,2));
 console.log(JSON.stringify({success:true,changes:result,totalVacancyRows:result.reduce((n,x)=>n+x.vacancyRows,0),totalApplicationRows:result.reduce((n,x)=>n+x.applicationRows,0),totalTpoLogRows:result.reduce((n,x)=>n+x.tpoLogRows,0),remainingDuplicateIds:remaining.length}));
 }catch(e){await conn.rollback().catch(()=>{});throw e;}})().finally(()=>{conn.release();pool.end().catch(()=>{});});

