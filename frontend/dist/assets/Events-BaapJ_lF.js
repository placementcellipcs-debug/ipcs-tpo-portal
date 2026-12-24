import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-D65ibrDb.js";import{G as r,U as i,W as a,h as o,k as s,t as c}from"./Layout-Ciu_GESa.js";import{t as l}from"./CalendarBlank.es-BalArfP_.js";import{t as u}from"./CircleNotch.es-D9HzU3om.js";import{t as d}from"./Clock.es-B8uBfsQ-.js";import{t as ee}from"./Image.es-DZs7bYGC.js";import{t as te}from"./Plus.es-CfGzeYZx.js";import{S as f,i as p,l as m,m as h,p as ne,u as g}from"./index-CZliC-fL.js";import{a as re,r as _,t as v}from"./dateFormat-CoxrKfhZ.js";import{t as y}from"./DateInput-DT4awRHC.js";var b=e(t(),1),x=e(f(),1),S=n(),ie=[`Information technology (IT)`,`BMS AND CCTV`,`Embedded and IoT`,`Industrial Automation`,`Digital Marketing`],C=[{title:`Orientation, Goal Setting & Career Awareness`,items:[`Understanding the Placement Process`,`Placement Readiness: Qualification vs. Employability`,`Industry Overview`,`Personal Goal Setting: The SMART Way`]},{title:`Basics of Communication & Confidence Building`,items:[`The Power of Communication in the Workplace`,`The 7 C’s of Professional Communication`,`Verbal vs. Non-Verbal Communication`,`Overcoming Stage Fear & Barriers`]},{title:`Grammar, Vocabulary & Professional English`,items:[`The Importance of Professional English`,`Tenses in a Professional Context`,`Power Words for Resumes & Interviews`,`Email Writing Structure`]},{title:`Public Speaking & Presentation Skills`,items:[`The Importance of Public Speaking`,`The Speech Structure Pyramid`,`Handling Nervousness & Audience Engagement`,`Mastering the Q&A Session`]},{title:`Resume Writing & Profile Building`,items:[`The Purpose of a Resume`,`Resume Layout Comparison: Modern vs. Traditional`,`Anatomy of a Winning Resume: The Sections`,`Beating the ATS (Applicant Tracking System)`,`LinkedIn Profile Basics`]},{title:`Self-Introduction & Personal Branding`,items:[`The Art of the Self-Introduction`,`Self-Introduction Formats: Tailor Your Pitch`,`Framing Strengths & Weaknesses`,`Personal Branding: Who Are You Professionally?`]},{title:`Interview Fundamentals & HR Questions`,items:[`Understanding the Interview Process`,`The STAR Method Breakdown`,`Common HR Questions & Framing Answers`,`Researching the Company: Pro Tips`]},{title:`Technical Interview Readiness`,items:[`Technical Interview Expectations`,`The Project Explanation Structure`,`Basics Revision Strategy`,`Handling “I Don’t Know” Questions`]},{title:`Aptitude – Quantitative & Logical Reasoning`,items:[`The Importance of Aptitude`,`Fast-Track Formula & Shortcut Trick Sheet`,`Common Pattern Chart for Logical Reasoning`,`Time Management for Online Tests`]},{title:`Mock Interviews & Group Discussions`,items:[`Real Interview Simulation`,`Group Discussion (GD) Dynamics`,`Common GD Topics`,`25 General Mock Interview Questions & Sample Answers`,`Group Discussion Topics`]},{title:`Workplace Etiquette, Grooming & Ethics`,items:[`Professional Behavior & Office Etiquette`,`Email & Meeting Etiquette`,`Grooming Standards: The Visual Resume`,`Work Ethics & Integrity`]},{title:`Final Assessments & Placement Readiness`,items:[`The Final Placement Checklist`,`Interview Follow-Up Etiquette`,`Handling Rejection & The Career Mindset`,`Final Self-Evaluation Worksheet`]}],w=[...C.flatMap((e,t)=>e.items.map((e,n)=>`${t}-${n}`)),`job-search-tracker`,`aptitude-test`],T=e=>re(e),ae=e=>(Array.isArray(e)?e:String(e||``).split(/[\n,;|]+/)).map(e=>String(e||``).trim()).find(e=>e&&!/^all(?:\s+branches)?$/i.test(e))||``,E=e=>String(e||``).trim().toLowerCase().replace(/\bbranches?\b/g,``).replace(/[^a-z0-9]/g,``);function D(){let e=localStorage.getItem(`tpoData`),t=e?JSON.parse(e):null,n=String(t?.role||``).toUpperCase(),f=[`DESIGN`,`MEDIA`,`CREATIVE`].some(e=>n.includes(e)),re=ne(t),D=h(t)||re,oe=ae(t?.assignedBranchesArray||t?.assignedBranches||t?.sittingBranch),[O,k]=(0,b.useState)([]),[se,ce]=(0,b.useState)([]),[le,ue]=(0,b.useState)(!0),[A,j]=(0,b.useState)(new Date),[M,N]=(0,b.useState)(null),[P,F]=(0,b.useState)(!1),[I,L]=(0,b.useState)(null),[R,z]=(0,b.useState)(!1),[B,V]=(0,b.useState)(null),[H,U]=(0,b.useState)(!1),[W,G]=(0,b.useState)(null),[K,q]=(0,b.useState)({date:``,time:``,branch:`All Branches`,type:`Placement Drive`,title:``,description:``,location:``,meetingLink:``,course:``,attendanceMode:`Offline`,includeTalentinoContent:!1,selectedTalentinoContent:[]}),[J,Y]=(0,b.useState)(null);(0,b.useEffect)(()=>{if(!P&&!I)return;let e=document.body.style.overflow;return document.body.style.overflow=`hidden`,()=>{document.body.style.overflow=e}},[P,I]);let X=async()=>{try{ue(!0);let e=await g.get(`${m}/api/tpo/events`);e.data.success&&k(e.data.events||[])}catch(e){console.error(`Failed to fetch events`,e)}finally{ue(!1)}},de=async e=>{if(e){for(let t=0;t<12;t+=1){await new Promise(e=>window.setTimeout(e,5e3));try{let t=((await g.get(`https://api-placement.ipcstalenzo.com/api/tpo/events`)).data?.events||[]).find(t=>t.eventId===e),n=String(t?.mailStatus||``).toUpperCase();if(n===`SENT`){G({type:`success`,message:`Event saved. The email provider accepted the notification; inbox delivery is not confirmed.`});return}if(n===`FAILED`){G({type:`warning`,message:`Event saved, but the email service could not accept the notification: ${t.mailError||`Check the event mail status.`}`});return}if(n===`QUEUED`){G({type:`warning`,message:`Event saved. Its notification email is queued and will retry automatically.`});return}}catch(e){console.warn(`Could not check event notification status:`,e);return}}G({type:`warning`,message:`Event saved. The email status is still pending; check again later. A provider acceptance does not confirm inbox delivery.`})}},fe=async()=>{try{let e=await g.get(`${m}/api/tpo/branches`);if(e.data.success){let t=[...new Set(e.data.branches.map(e=>e.branch).filter(e=>!!e&&![`all`,`all branches`].includes(String(e).trim().toLowerCase())))].sort((e,t)=>e.localeCompare(t));ce(t)}}catch(e){console.error(`Failed to fetch branches`,e)}};(0,b.useEffect)(()=>{X(),D&&fe()},[D]);let pe=async()=>{if(!K.title||!K.date||!K.type||K.type===`Placement Drive`&&!K.course)return alert(`Please fill in the Event Title, Date, Event Type, and Course for placement drives.`);if(K.type===`Talentino`&&K.attendanceMode===`Online`&&(!K.branch||/^all(?:\s+branches)?$/i.test(String(K.branch).trim())))return alert(`Choose a specific branch for an online Talentino session.`);if(K.type===`Talentino`&&K.attendanceMode===`Online`&&!/^https?:\/\//i.test(String(K.meetingLink||``).trim()))return alert(`Enter the online session meeting link, starting with https://`);G(null),z(!0);try{let e=new FormData;e.append(`tpo`,t?.name||`Unknown`);let n={...K};/^all(?:\s+branches)?$/i.test(String(n.branch||``).trim())&&(n.branch=`All Branches`),Object.keys(n).forEach(t=>{let r=n[t];e.append(t,Array.isArray(r)?JSON.stringify(r):r)}),J&&e.append(`posterFile`,J);let r=await g.post(`${m}/api/tpo/events/add`,e,{headers:{"Content-Type":`multipart/form-data`}});if(!r.data?.success)throw Error(r.data?.message||`The event could not be saved.`);r.data.success&&(F(!1),G({type:r.data.mailStatus===`FAILED`?`warning`:`success`,message:r.data.message||`Event saved.`}),q({date:``,time:``,branch:`All Branches`,type:`Placement Drive`,title:``,description:``,location:``,meetingLink:``,course:``,attendanceMode:`Offline`,includeTalentinoContent:!1,selectedTalentinoContent:[]}),Y(null),X(),r.data.mailStatus===`PENDING`&&de(r.data.eventId))}catch(e){let t=e.response?.data?.message||e.message||`The event could not be saved.`;G({type:`error`,message:`Event save failed: ${t}`})}finally{z(!1)}},me=e=>{let t=T(I?.date),n=t&&!Number.isNaN(t.getTime())?`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,`0`)}-${String(t.getDate()).padStart(2,`0`)}`:``,r=String(I?.time||``).trim();V({action:e,newDate:n,time:r?_(r,``):``,reason:``}),G(null)},he=async()=>{if(B&&I?.eventKey){if(B.action===`reschedule`&&!B.newDate)G({type:`error`,message:`Choose the new event date before saving.`});else{U(!0);try{let e=B.action===`cancel`?`cancel`:`reschedule`,t={reason:B.reason};e===`reschedule`&&(t.date=B.newDate,t.time=B.time);let n=await g.post(`${m}/api/tpo/events/${encodeURIComponent(I.eventKey)}/${e}`,t);if(!n.data?.success)throw Error(n.data?.message||`The event could not be updated.`);let r=n.data.event;r&&(k(e=>e.map(e=>e.eventKey===r.eventKey?r:e)),L(r)),V(null),G({type:n.data.emailSent?`success`:`warning`,message:n.data.message||`Event updated.`})}catch(e){G({type:`error`,message:e.response?.data?.message||e.message||`The event could not be updated.`})}finally{U(!1)}}}},Z=e=>{if(!e)return`var(--accent-primary)`;let t=String(e).toLowerCase();return t.includes(`talentino`)?`#a855f7`:t.includes(`placement drive`)?`#ef4444`:`#10b981`},ge=()=>{let e=new Date(A);e.setMonth(e.getMonth()+1),j(e),N(null)},_e=()=>{let e=new Date(A);e.setMonth(e.getMonth()-1),j(e),N(null)},Q=e=>{let n=h(t);if(f||n)return!0;let r=e=>String(e||``).trim().toLocaleLowerCase(`en-US`).replace(/\s+/g,` `),i=r(t?.email),a=r(t?.name);if(i&&r(e.schedulerEmail)===i||a&&r(e.tpo)===a||(e.type||``).toLowerCase().includes(`placement drive`))return!0;let o=(Array.isArray(t?.assignedBranchesArray)&&t.assignedBranchesArray.length?t.assignedBranchesArray:[t?.assignedBranchesArray||t?.assignedBranches||t?.sittingBranch||``]).flatMap(e=>String(e||``).split(/[\n,;|]+/)).map(E).filter(Boolean);if(o.some(e=>[`all`,`global`,`globalscope`].includes(e)))return!0;if((e.type||``).toLowerCase().includes(`talentino`)){let t=E(e.branch);return[`all`,`global`,`globalscope`].includes(t)?!0:!!(t&&o.includes(t))}return!0},ve=()=>{let e=A.getFullYear(),t=A.getMonth(),n=new Date(e,t,1).getDay(),r=new Date(e,t+1,0).getDate(),i=new Map;O.forEach(n=>{if(!Q(n))return;let r=T(n.date);if(!r||r.getFullYear()!==e||r.getMonth()!==t)return;let a=i.get(r.getDate())||[];a.push(n),i.set(r.getDate(),a)});let a=[],o=Math.ceil((n+r)/7)*7;for(let s=0;s<o;s+=1){let o=s-n+1;if(o<1||o>r){a.push((0,S.jsx)(`div`,{className:`neo-cell empty`,"aria-hidden":`true`},`empty-${s}`));continue}let c=new Date(e,t,o),l=o===new Date().getDate()&&t===new Date().getMonth()&&e===new Date().getFullYear(),u=M&&c.toDateString()===M.toDateString(),d=i.get(o)||[];a.push((0,S.jsxs)(`div`,{className:`neo-cell ${u?`selected`:``} ${l?`is-today`:``}`,children:[(0,S.jsxs)(`button`,{type:`button`,className:`neo-date-num ${l&&!u?`today`:``}`,onClick:()=>N(c),"aria-label":`${c.toLocaleDateString(void 0,{weekday:`long`,month:`long`,day:`numeric`,year:`numeric`})}${d.length?`, ${d.length} ${d.length===1?`event`:`events`}`:``}`,"aria-pressed":!!u,children:[(0,S.jsx)(`span`,{children:o}),d.length>0&&(0,S.jsx)(`span`,{className:`neo-date-count`,children:d.length})]}),(0,S.jsxs)(`div`,{className:`neo-events`,children:[d.slice(0,3).map((e,t)=>(0,S.jsxs)(`button`,{type:`button`,className:`neo-event-indicator hover-lift`,onClick:()=>L(e),"aria-label":`View ${e.title}`,children:[(0,S.jsx)(`span`,{className:`neo-event-bar`,style:{background:String(e.status||``).toLowerCase()===`cancelled`?`#ef4444`:String(e.status||``).toLowerCase()===`rescheduled`?`#f59e0b`:Z(e.type)}}),(0,S.jsx)(`span`,{className:`neo-event-title`,style:{textDecoration:String(e.status||``).toLowerCase()===`cancelled`?`line-through`:`none`},children:e.title})]},t)),d.length>3&&(0,S.jsxs)(`div`,{className:`neo-event-more`,children:[`+`,d.length-3,` more`]})]})]},o))}return a},ye=M?O.filter(e=>{if(!Q(e))return!1;let t=T(e.date);return t&&t.toDateString()===M.toDateString()}):[],be=Array.from({length:12},(e,t)=>new Date(2020,t,1).toLocaleString(void 0,{month:`long`})),$=O.filter(e=>{if(!Q(e))return!1;let t=T(e.date);return t&&t.getFullYear()===A.getFullYear()&&t.getMonth()===A.getMonth()}).length,xe=Array.from(new Set([...Array.from({length:9},(e,t)=>new Date().getFullYear()-3+t),...O.map(e=>T(e.date)?.getFullYear()).filter(Number.isFinite),A.getFullYear()])).sort((e,t)=>e-t),Se=e=>{j(new Date(A.getFullYear(),Number(e),1)),N(null)},Ce=e=>{j(new Date(Number(e),A.getMonth(),1)),N(null)};return(0,S.jsxs)(c,{children:[(0,S.jsxs)(`div`,{className:`page-container`,style:{padding:0},children:[W&&!I&&(0,S.jsx)(`div`,{role:W.type===`error`?`alert`:`status`,style:{marginBottom:`16px`,padding:`13px 16px`,borderRadius:`12px`,border:`1px solid ${W.type===`error`?`rgba(248,113,113,.35)`:W.type===`warning`?`rgba(251,191,36,.35)`:`rgba(52,211,153,.35)`}`,background:W.type===`error`?`rgba(127,29,29,.2)`:W.type===`warning`?`rgba(120,53,15,.2)`:`rgba(6,78,59,.22)`,color:W.type===`error`?`#fecaca`:W.type===`warning`?`#fde68a`:`#a7f3d0`},children:W.message}),(0,S.jsxs)(`div`,{style:{display:`flex`,justifyContent:`space-between`,alignItems:`center`,marginBottom:`1.5rem`,flexWrap:`wrap`,gap:`15px`},children:[(0,S.jsxs)(`div`,{children:[(0,S.jsxs)(`h1`,{style:{fontSize:`2rem`,margin:`0 0 5px 0`,color:`#fff`},children:[`Morning, `,String(t?.name||`Alex`).split(` `)[0],`!`]}),(0,S.jsx)(`p`,{style:{color:`#94a3b8`,margin:0,fontSize:`1.05rem`},children:`Here's what's on your agenda today.`})]}),D&&(0,S.jsxs)(`button`,{className:`btn-action`,style:{width:`auto`,borderRadius:`12px`,display:`flex`,alignItems:`center`,gap:`8px`,padding:`12px 20px`,background:`var(--accent-primary)`,color:`#0f172a`},onClick:()=>F(!0),children:[(0,S.jsx)(te,{weight:`bold`}),` Add Event`]})]}),(0,S.jsxs)(`div`,{className:`neo-layout`,children:[(0,S.jsxs)(`div`,{className:`neo-calendar-section`,children:[(0,S.jsxs)(`div`,{className:`neo-toolbar`,children:[(0,S.jsxs)(`div`,{className:`neo-month-controls`,"aria-label":`Calendar month and year`,children:[(0,S.jsxs)(`label`,{className:`neo-select-wrap`,children:[(0,S.jsx)(`span`,{className:`neo-sr-only`,children:`Month`}),(0,S.jsx)(`select`,{"aria-label":`Month`,value:A.getMonth(),onChange:e=>Se(e.target.value),children:be.map((e,t)=>(0,S.jsx)(`option`,{value:t,children:e},e))}),(0,S.jsx)(r,{size:15,weight:`bold`,"aria-hidden":`true`})]}),(0,S.jsxs)(`label`,{className:`neo-select-wrap neo-year-select`,children:[(0,S.jsx)(`span`,{className:`neo-sr-only`,children:`Year`}),(0,S.jsx)(`select`,{"aria-label":`Year`,value:A.getFullYear(),onChange:e=>Ce(e.target.value),children:xe.map(e=>(0,S.jsx)(`option`,{value:e,children:e},e))}),(0,S.jsx)(r,{size:15,weight:`bold`,"aria-hidden":`true`})]})]}),(0,S.jsxs)(`div`,{className:`neo-toolbar-actions`,children:[(0,S.jsxs)(`span`,{className:`neo-month-summary`,children:[(0,S.jsx)(`span`,{"aria-hidden":`true`}),$,` `,$===1?`event`:`events`]}),(0,S.jsx)(`button`,{type:`button`,className:`neo-today-button`,onClick:()=>{let e=new Date;j(e),N(e)},children:`Today`}),(0,S.jsxs)(`div`,{className:`neo-nav-arrows`,children:[(0,S.jsx)(`button`,{type:`button`,"aria-label":`Previous month`,onClick:_e,children:(0,S.jsx)(a,{size:17,weight:`bold`})}),(0,S.jsx)(`button`,{type:`button`,"aria-label":`Next month`,onClick:ge,children:(0,S.jsx)(i,{size:17,weight:`bold`})})]})]})]}),(0,S.jsx)(`div`,{className:`neo-days-header`,children:[`Sun`,`Mon`,`Tue`,`Wed`,`Thu`,`Fri`,`Sat`].map(e=>(0,S.jsx)(`div`,{children:e},e))}),(0,S.jsx)(`div`,{className:`neo-grid`,children:le?(0,S.jsx)(`div`,{style:{gridColumn:`1 / -1`,textAlign:`center`,padding:`5rem`,color:`var(--accent-primary)`},children:(0,S.jsx)(u,{size:48,className:`ph-spin`})}):ve()})]}),M&&(0,S.jsxs)(`div`,{className:`neo-agenda-section`,children:[(0,S.jsxs)(`div`,{className:`neo-agenda-header`,style:{display:`flex`,justifyContent:`space-between`,alignItems:`flex-start`},children:[(0,S.jsxs)(`div`,{children:[(0,S.jsx)(`h3`,{children:`Scheduled`}),(0,S.jsx)(`div`,{className:`neo-agenda-date`,children:v(M)})]}),(0,S.jsx)(`button`,{onClick:()=>N(null),style:{background:`rgba(255,255,255,0.05)`,border:`none`,color:`#94a3b8`,padding:`6px`,borderRadius:`50%`,cursor:`pointer`,display:`flex`,transition:`0.2s`},title:`Close Agenda`,children:(0,S.jsx)(p,{size:18,weight:`bold`})})]}),(0,S.jsx)(`div`,{className:`neo-agenda-list`,children:ye.length===0?(0,S.jsxs)(`div`,{style:{color:`#64748b`,fontSize:`0.9rem`,textAlign:`center`,marginTop:`2rem`},children:[(0,S.jsx)(l,{size:32,style:{opacity:.5,marginBottom:`10px`}}),(0,S.jsx)(`br`,{}),`No events scheduled for this day.`]}):ye.map((e,t)=>(0,S.jsxs)(`div`,{className:`neo-agenda-card hover-lift`,onClick:()=>L(e),style:{cursor:`pointer`},children:[(0,S.jsx)(`div`,{className:`neo-ac-accent`,style:{background:Z(e.type)}}),(0,S.jsx)(`div`,{className:`neo-ac-time-row`,children:(0,S.jsx)(`span`,{style:{color:`#fff`,fontWeight:`bold`},children:_(e.time,`09:00:00`)})}),(0,S.jsxs)(`div`,{className:`neo-ac-content`,children:[(0,S.jsx)(`h4`,{className:`neo-ac-title`,children:e.title}),(0,S.jsxs)(`p`,{className:`neo-ac-desc`,children:[e.type,e.course?` • ${e.course}`:``]}),String(e.status||`Scheduled`).toLowerCase()!==`scheduled`&&(0,S.jsx)(`span`,{className:`event-status-pill ${String(e.status).toLowerCase()===`cancelled`?`cancelled`:`rescheduled`}`,children:e.status}),(0,S.jsxs)(`div`,{className:`neo-ac-footer`,children:[(0,S.jsxs)(`div`,{className:`neo-ac-detail`,children:[(0,S.jsx)(d,{size:14}),` `,e.time?_(e.time):`All Day`]}),(0,S.jsxs)(`div`,{className:`neo-ac-detail`,children:[(0,S.jsx)(s,{size:14}),` `,e.location||`Online`]})]}),(0,S.jsxs)(`div`,{className:`neo-ac-members`,children:[(0,S.jsx)(`div`,{className:`neo-avatar`,children:(0,S.jsx)(o,{size:14})}),(0,S.jsxs)(`span`,{style:{fontSize:`0.8rem`,color:`#cbd5e1`},children:[e.tpo||`System`,` • `,e.branch===`All Branches`?`Global`:e.branch]})]})]})]},t))})]})]})]}),P&&(0,x.createPortal)((0,S.jsx)(`div`,{className:`event-modal-backdrop`,onClick:e=>{e.target===e.currentTarget&&F(!1)},children:(0,S.jsxs)(`div`,{className:`event-modal-dialog`,style:{maxWidth:`600px`},children:[(0,S.jsxs)(`div`,{style:{display:`flex`,justifyContent:`space-between`,alignItems:`center`,marginBottom:`1.5rem`,borderBottom:`1px solid #1e293b`,paddingBottom:`15px`},children:[(0,S.jsx)(`h3`,{style:{margin:0,fontSize:`1.4rem`,color:`#fff`},children:`Add New Event`}),(0,S.jsx)(p,{size:24,style:{cursor:`pointer`,color:`#94a3b8`},onClick:()=>F(!1)})]}),(0,S.jsxs)(`div`,{className:`form-group`,style:{marginBottom:`15px`},children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`#94a3b8`,marginBottom:`5px`,fontWeight:`bold`},children:`Event Title`}),(0,S.jsx)(`input`,{type:`text`,className:`sleek-input`,style:{width:`100%`},value:K.title,onChange:e=>q({...K,title:e.target.value}),placeholder:`e.g. Wipro Placement Drive`})]}),(0,S.jsxs)(`div`,{className:`event-form-grid`,style:{display:`grid`,gridTemplateColumns:`repeat(2, minmax(0, 1fr))`,gap:`15px`,marginBottom:`15px`},children:[(0,S.jsxs)(`div`,{className:`form-group`,children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`#94a3b8`,marginBottom:`5px`,fontWeight:`bold`},children:`Date *`}),(0,S.jsx)(y,{className:`sleek-input`,style:{width:`100%`},value:K.date,onChange:e=>q({...K,date:e.target.value})})]}),(0,S.jsxs)(`div`,{className:`form-group`,children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`#94a3b8`,marginBottom:`5px`,fontWeight:`bold`},children:`Time`}),(0,S.jsx)(`input`,{type:`time`,step:`1`,className:`sleek-input`,style:{width:`100%`},value:K.time,onChange:e=>q({...K,time:e.target.value})})]})]}),(0,S.jsxs)(`div`,{className:`event-form-grid`,style:{display:`grid`,gridTemplateColumns:`repeat(2, minmax(0, 1fr))`,gap:`15px`,marginBottom:`15px`},children:[(0,S.jsxs)(`div`,{className:`form-group`,children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`#94a3b8`,marginBottom:`5px`,fontWeight:`bold`},children:`Event Type *`}),(0,S.jsxs)(`select`,{className:`sleek-input`,style:{width:`100%`},value:K.type,onChange:e=>{let t=e.target.value;q(e=>({...e,type:t,attendanceMode:`Offline`,course:t===`Placement Drive`?e.course:``,branch:t===`Talentino`&&/^all(?:\s+branches)?$/i.test(String(e.branch||``).trim())&&oe||e.branch}))},children:[(0,S.jsx)(`option`,{value:`Placement Drive`,children:`Placement Drive`}),(0,S.jsx)(`option`,{value:`Talentino`,children:`Talentino`})]})]}),(0,S.jsxs)(`div`,{className:`form-group`,children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`#94a3b8`,marginBottom:`5px`,fontWeight:`bold`},children:`Event Location`}),(0,S.jsx)(`input`,{type:`text`,className:`sleek-input`,style:{width:`100%`},value:K.location,onChange:e=>q({...K,location:e.target.value}),placeholder:K.type===`Talentino`&&K.attendanceMode===`Online`?`Online platform (e.g. Google Meet)`:`e.g. Bangalore Branch`})]})]}),K.type===`Talentino`&&(0,S.jsxs)(`div`,{className:`form-group`,style:{marginBottom:`15px`},children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`#94a3b8`,marginBottom:`5px`,fontWeight:`bold`},children:`Session Mode`}),(0,S.jsxs)(`select`,{className:`sleek-input`,style:{width:`100%`},value:K.attendanceMode,onChange:e=>q(t=>({...t,attendanceMode:e.target.value})),children:[(0,S.jsx)(`option`,{value:`Offline`,children:`Offline · existing branch attendance`}),(0,S.jsx)(`option`,{value:`Online`,children:`Online · student check-in for TPO review`})]})]}),K.type===`Talentino`&&K.attendanceMode===`Online`&&(0,S.jsxs)(`div`,{className:`form-group`,style:{marginBottom:`15px`},children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`#94a3b8`,marginBottom:`5px`,fontWeight:`bold`},children:`Meeting Link *`}),(0,S.jsx)(`input`,{type:`url`,className:`sleek-input`,style:{width:`100%`},value:K.meetingLink,onChange:e=>q(t=>({...t,meetingLink:e.target.value})),placeholder:`https://meet.google.com/...`,required:!0}),(0,S.jsx)(`small`,{style:{display:`block`,color:`#94a3b8`,marginTop:`5px`},children:`This link will appear in the event details, student Talentino page, and notification email.`})]}),K.type===`Placement Drive`&&(0,S.jsxs)(`div`,{className:`form-group`,style:{marginBottom:`15px`},children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`#94a3b8`,marginBottom:`5px`,fontWeight:`bold`},children:`Eligible Course *`}),(0,S.jsxs)(`select`,{className:`sleek-input`,style:{width:`100%`},value:K.course,onChange:e=>q({...K,course:e.target.value}),required:!0,children:[(0,S.jsx)(`option`,{value:``,children:`Select a course`}),ie.map(e=>(0,S.jsx)(`option`,{value:e,children:e},e))]})]}),(0,S.jsxs)(`div`,{className:`form-group`,style:{marginBottom:`15px`},children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`#94a3b8`,marginBottom:`5px`,fontWeight:`bold`},children:`Eligible Branch`}),(0,S.jsxs)(`select`,{className:`sleek-input`,style:{width:`100%`},value:K.branch,onChange:e=>q({...K,branch:e.target.value}),children:[(K.type!==`Talentino`||K.attendanceMode!==`Online`)&&(0,S.jsx)(`option`,{value:`All Branches`,children:`All Branches`}),se.map((e,t)=>(0,S.jsx)(`option`,{value:e,children:e},t))]})]}),K.type===`Talentino`&&(0,S.jsxs)(`div`,{style:{marginBottom:`15px`,padding:`13px 14px`,borderRadius:`10px`,border:`1px solid rgba(168, 85, 247, .35)`,background:`rgba(168, 85, 247, .08)`,color:`#e2e8f0`},children:[(0,S.jsxs)(`label`,{style:{display:`flex`,alignItems:`center`,gap:`11px`,padding:`10px 12px`,borderRadius:`8px`,background:`rgba(168, 85, 247, .17)`,cursor:`pointer`},children:[(0,S.jsx)(`input`,{type:`checkbox`,checked:K.selectedTalentinoContent.length===w.length,onChange:e=>q(t=>{let n=e.target.checked?w:[];return{...t,selectedTalentinoContent:n,includeTalentinoContent:n.length>0}}),style:{width:`19px`,height:`19px`,flex:`0 0 19px`,accentColor:`#a855f7`,cursor:`pointer`}}),(0,S.jsxs)(`span`,{children:[(0,S.jsx)(`strong`,{style:{display:`block`,fontSize:`.92rem`},children:`Select all content for the email`}),(0,S.jsx)(`small`,{style:{display:`block`,marginTop:`3px`,color:`#d8c8ef`,lineHeight:1.4},children:`Tick this to include every topic, or select only the sections being covered below.`})]})]}),(0,S.jsxs)(`div`,{"aria-label":`Select Talentino program content`,style:{marginTop:`12px`,padding:`12px`,maxHeight:`340px`,overflowY:`auto`,borderRadius:`8px`,background:`rgba(2, 6, 23, .48)`,border:`1px solid rgba(168, 85, 247, .2)`},children:[C.map((e,t)=>(0,S.jsxs)(`div`,{style:{marginBottom:`12px`},children:[(0,S.jsxs)(`strong`,{style:{display:`block`,padding:`7px 5px 4px`,color:`#f3e8ff`,fontSize:`.82rem`},children:[t+1,`. `,e.title]}),(0,S.jsx)(`div`,{style:{paddingLeft:`10px`},children:e.items.map((e,n)=>{let r=`${t}-${n}`;return(0,S.jsxs)(`label`,{style:{display:`flex`,alignItems:`flex-start`,gap:`9px`,padding:`4px 5px`,color:`#cbd5e1`,fontSize:`.78rem`,lineHeight:1.45,cursor:`pointer`},children:[(0,S.jsx)(`input`,{type:`checkbox`,checked:K.selectedTalentinoContent.includes(r),onChange:e=>q(t=>{let n=new Set(t.selectedTalentinoContent);e.target.checked?n.add(r):n.delete(r);let i=[...n];return{...t,selectedTalentinoContent:i,includeTalentinoContent:i.length>0}}),style:{width:`16px`,height:`16px`,flex:`0 0 16px`,marginTop:`1px`,accentColor:`#a855f7`,cursor:`pointer`}}),(0,S.jsxs)(`span`,{children:[t+1,`.`,n+1,` `,e]})]},r)})})]},e.title)),(0,S.jsx)(`strong`,{style:{display:`block`,padding:`7px 5px 4px`,color:`#f3e8ff`,fontSize:`.82rem`},children:`Additional Resources`}),[[`job-search-tracker`,`The Job Search Tracker`],[`aptitude-test`,`Aptitude Test`]].map(([e,t])=>(0,S.jsxs)(`label`,{style:{display:`flex`,alignItems:`center`,gap:`9px`,padding:`7px 5px`,color:`#f3e8ff`,fontSize:`.82rem`,fontWeight:800,cursor:`pointer`},children:[(0,S.jsx)(`input`,{type:`checkbox`,checked:K.selectedTalentinoContent.includes(e),onChange:t=>q(n=>{let r=new Set(n.selectedTalentinoContent);t.target.checked?r.add(e):r.delete(e);let i=[...r];return{...n,selectedTalentinoContent:i,includeTalentinoContent:i.length>0}}),style:{width:`17px`,height:`17px`,accentColor:`#a855f7`,cursor:`pointer`}}),t]},e))]})]}),(0,S.jsxs)(`div`,{className:`form-group`,style:{marginBottom:`20px`},children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`#94a3b8`,marginBottom:`5px`,fontWeight:`bold`},children:`Description`}),(0,S.jsx)(`textarea`,{className:`sleek-input`,style:{width:`100%`,minHeight:`80px`,resize:`vertical`},value:K.description,onChange:e=>q({...K,description:e.target.value}),placeholder:`Add instructions or meeting links...`})]}),K.type===`Placement Drive`&&(0,S.jsxs)(`div`,{className:`form-group`,style:{marginBottom:`25px`,background:`rgba(56, 189, 248, 0.05)`,padding:`15px`,borderRadius:`12px`,border:`1px dashed var(--accent-primary)`},children:[(0,S.jsx)(`label`,{style:{display:`block`,fontSize:`0.8rem`,color:`var(--accent-primary)`,marginBottom:`8px`,fontWeight:`bold`},children:`Upload Drive Poster (Optional)`}),(0,S.jsx)(`input`,{type:`file`,accept:`image/*`,className:`sleek-input`,style:{width:`100%`,padding:`8px`},onChange:e=>Y(e.target.files[0])})]}),W?.type===`error`&&(0,S.jsx)(`div`,{role:`alert`,style:{marginBottom:`16px`,padding:`12px 14px`,borderRadius:`10px`,border:`1px solid rgba(248,113,113,.35)`,background:`rgba(127,29,29,.2)`,color:`#fecaca`},children:W.message}),(0,S.jsxs)(`div`,{style:{display:`flex`,justifyContent:`flex-end`,gap:`10px`,borderTop:`1px solid #1e293b`,paddingTop:`1.5rem`},children:[(0,S.jsx)(`button`,{className:`btn-secondary`,style:{background:`transparent`,border:`1px solid #334155`,color:`#f8fafc`,padding:`10px 20px`,borderRadius:`10px`,cursor:`pointer`,fontWeight:`bold`},onClick:()=>F(!1),children:`Cancel`}),(0,S.jsx)(`button`,{className:`btn-action`,style:{background:`var(--accent-primary)`,color:`#0f172a`,padding:`10px 20px`,borderRadius:`10px`,cursor:`pointer`,fontWeight:`bold`,border:`none`},onClick:pe,disabled:R,children:R?(0,S.jsx)(u,{size:18,className:`ph-spin`}):`Save Event`})]})]})}),document.body),I&&(0,x.createPortal)((0,S.jsx)(`div`,{className:`event-modal-backdrop`,onClick:e=>{e.target===e.currentTarget&&L(null)},children:(0,S.jsxs)(`div`,{className:`event-modal-dialog`,style:{maxWidth:`680px`},children:[(0,S.jsxs)(`div`,{style:{borderBottom:`1px solid #1e293b`,paddingBottom:`15px`,marginBottom:`20px`,display:`flex`,justifyContent:`space-between`,alignItems:`flex-start`},children:[(0,S.jsxs)(`div`,{children:[(0,S.jsx)(`span`,{style:{background:`rgba(255,255,255,0.05)`,color:Z(I.type),padding:`6px 12px`,borderRadius:`8px`,fontSize:`0.75rem`,fontWeight:`bold`,display:`inline-block`,marginBottom:`10px`},children:String(I.type||`Event`)}),(0,S.jsx)(`h2`,{style:{margin:`0 0 5px 0`,fontSize:`1.6rem`,color:`#fff`},children:String(I.title||`Untitled Event`)}),I.eventId&&(0,S.jsxs)(`div`,{style:{color:`var(--accent-primary)`,fontSize:`0.85rem`,fontWeight:`bold`},children:[`Event ID: `,String(I.eventId)]}),(0,S.jsx)(`span`,{className:`event-status-pill ${String(I.status||`Scheduled`).toLowerCase()===`cancelled`?`cancelled`:String(I.status||`Scheduled`).toLowerCase()===`rescheduled`?`rescheduled`:`scheduled`}`,children:String(I.status||`Scheduled`)})]}),(0,S.jsx)(`button`,{style:{background:`rgba(255,255,255,0.05)`,border:`none`,color:`#94a3b8`,padding:`8px`,borderRadius:`50%`,cursor:`pointer`,display:`flex`,transition:`0.2s`},onClick:()=>L(null),title:`Close`,children:(0,S.jsx)(p,{size:20,weight:`bold`})})]}),(0,S.jsxs)(`div`,{className:`event-detail-grid`,style:{display:`grid`,gridTemplateColumns:`repeat(2, minmax(0, 1fr))`,gap:`15px`,marginBottom:`20px`},children:[(0,S.jsxs)(`div`,{style:{background:`#1e293b`,padding:`15px`,borderRadius:`12px`},children:[(0,S.jsx)(`div`,{style:{fontSize:`0.7rem`,color:`#94a3b8`,textTransform:`uppercase`,fontWeight:`bold`,marginBottom:`5px`},children:`Date & Time`}),(0,S.jsxs)(`div`,{style:{color:`#fff`,fontSize:`0.95rem`,fontWeight:600,display:`flex`,alignItems:`center`,gap:`6px`},children:[(0,S.jsx)(d,{size:16,color:`var(--accent-primary)`}),` `,v(I.date,`TBD`),` • `,_(I.time,`TBD`)]})]}),(0,S.jsxs)(`div`,{style:{background:`#1e293b`,padding:`15px`,borderRadius:`12px`},children:[(0,S.jsx)(`div`,{style:{fontSize:`0.7rem`,color:`#94a3b8`,textTransform:`uppercase`,fontWeight:`bold`,marginBottom:`5px`},children:`Location & Branch`}),(0,S.jsxs)(`div`,{style:{color:`#fff`,fontSize:`0.95rem`,fontWeight:600,display:`flex`,alignItems:`center`,gap:`6px`},children:[(0,S.jsx)(s,{size:16,color:`#f59e0b`}),` `,String(I.location||`Online`)]}),(0,S.jsxs)(`div`,{style:{color:`#cbd5e1`,fontSize:`0.85rem`,marginTop:`4px`},children:[`Branch: `,String(I.branch||`Global`)]})]}),I.meetingLink&&/^https?:\/\//i.test(String(I.meetingLink))&&(0,S.jsxs)(`div`,{style:{background:`#1e293b`,padding:`15px`,borderRadius:`12px`,gridColumn:`1 / -1`},children:[(0,S.jsx)(`div`,{style:{fontSize:`0.7rem`,color:`#94a3b8`,textTransform:`uppercase`,fontWeight:`bold`,marginBottom:`5px`},children:`Online Meeting Link`}),(0,S.jsx)(`a`,{href:String(I.meetingLink),target:`_blank`,rel:`noreferrer`,style:{color:`#7dd3fc`,overflowWrap:`anywhere`},children:`Join meeting`})]}),I.course&&(0,S.jsxs)(`div`,{style:{background:`#1e293b`,padding:`15px`,borderRadius:`12px`},children:[(0,S.jsx)(`div`,{style:{fontSize:`0.7rem`,color:`#94a3b8`,textTransform:`uppercase`,fontWeight:`bold`,marginBottom:`5px`},children:`Eligible Course`}),(0,S.jsx)(`div`,{style:{color:`#fff`,fontSize:`0.95rem`,fontWeight:600},children:String(I.course)})]})]}),I.description&&(0,S.jsxs)(`div`,{style:{background:`rgba(255,255,255,0.02)`,padding:`20px`,borderRadius:`12px`,border:`1px solid rgba(255,255,255,0.05)`,marginBottom:`20px`},children:[(0,S.jsx)(`div`,{style:{fontSize:`0.75rem`,color:`#94a3b8`,textTransform:`uppercase`,fontWeight:`bold`,marginBottom:`8px`},children:`Description`}),(0,S.jsx)(`div`,{style:{color:`#e2e8f0`,fontSize:`0.95rem`,lineHeight:`1.6`,whiteSpace:`pre-wrap`},children:String(I.description)})]}),I.poster&&I.poster!==`N/A`&&(0,S.jsxs)(`div`,{style:{marginTop:`20px`},children:[(0,S.jsx)(`div`,{style:{fontSize:`0.75rem`,color:`#94a3b8`,textTransform:`uppercase`,fontWeight:`bold`,marginBottom:`10px`},children:`Event Poster Attached`}),(0,S.jsxs)(`button`,{className:`btn-secondary hover-lift`,style:{background:`rgba(56, 189, 248, 0.1)`,border:`1px solid rgba(56, 189, 248, 0.3)`,color:`var(--accent-primary)`,width:`100%`,padding:`15px`,borderRadius:`12px`,cursor:`pointer`,display:`flex`,justifyContent:`center`,alignItems:`center`,gap:`8px`,fontWeight:`bold`,fontSize:`1rem`,transition:`0.2s`},onClick:()=>window.open(I.poster,`_blank`),children:[(0,S.jsx)(ee,{size:22,weight:`fill`}),` View Full Event Poster`]})]}),I.statusReason&&(0,S.jsxs)(`div`,{style:{marginTop:`16px`,padding:`12px 14px`,background:`rgba(255,255,255,0.04)`,border:`1px solid rgba(148,163,184,.15)`,borderRadius:`10px`,color:`#cbd5e1`,fontSize:`.9rem`},children:[(0,S.jsx)(`strong`,{style:{color:`#94a3b8`},children:`Latest update:`}),` `,String(I.statusReason)]}),W&&(0,S.jsx)(`div`,{role:W.type===`error`?`alert`:`status`,style:{marginTop:`16px`,padding:`12px 14px`,borderRadius:`10px`,border:`1px solid ${W.type===`error`?`rgba(248,113,113,.35)`:W.type===`warning`?`rgba(251,191,36,.35)`:`rgba(52,211,153,.35)`}`,background:W.type===`error`?`rgba(127,29,29,.2)`:W.type===`warning`?`rgba(120,53,15,.2)`:`rgba(6,78,59,.22)`,color:W.type===`error`?`#fecaca`:W.type===`warning`?`#fde68a`:`#a7f3d0`},children:W.message}),D&&String(I.status||``).toLowerCase()!==`cancelled`&&(0,S.jsxs)(`div`,{className:`event-action-row`,children:[(0,S.jsxs)(`button`,{type:`button`,onClick:()=>me(`reschedule`),disabled:H,className:`event-reschedule-button`,children:[(0,S.jsx)(l,{size:18}),` Reschedule Event`]}),(0,S.jsxs)(`button`,{type:`button`,onClick:()=>me(`cancel`),disabled:H,className:`event-cancel-button`,children:[(0,S.jsx)(p,{size:18}),` Cancel Event`]})]})]})}),document.body),B&&I&&(0,x.createPortal)((0,S.jsx)(`div`,{className:`event-modal-backdrop event-action-layer`,onClick:e=>{e.target===e.currentTarget&&!H&&V(null)},children:(0,S.jsxs)(`div`,{className:`event-modal-dialog event-action-dialog`,role:`dialog`,"aria-modal":`true`,"aria-labelledby":`event-action-title`,children:[(0,S.jsxs)(`div`,{style:{display:`flex`,justifyContent:`space-between`,gap:`16px`,alignItems:`flex-start`,marginBottom:`18px`},children:[(0,S.jsxs)(`div`,{children:[(0,S.jsx)(`span`,{className:`event-status-pill ${B.action===`cancel`?`cancelled`:`rescheduled`}`,children:B.action===`cancel`?`Cancellation notice`:`Schedule update`}),(0,S.jsx)(`h2`,{id:`event-action-title`,style:{color:`#fff`,margin:`8px 0 0`,fontSize:`1.35rem`},children:B.action===`cancel`?`Cancel this event?`:`Reschedule this event`}),(0,S.jsx)(`div`,{style:{color:`#94a3b8`,marginTop:`5px`},children:String(I.title||`Untitled Event`)})]}),(0,S.jsx)(`button`,{type:`button`,"aria-label":`Close`,onClick:()=>!H&&V(null),style:{border:0,background:`transparent`,color:`#94a3b8`,cursor:`pointer`},children:(0,S.jsx)(p,{size:22})})]}),B.action===`reschedule`&&(0,S.jsxs)(`div`,{className:`event-form-grid`,style:{display:`grid`,gridTemplateColumns:`repeat(2, minmax(0, 1fr))`,gap:`14px`,marginBottom:`14px`},children:[(0,S.jsxs)(`label`,{style:{color:`#cbd5e1`,fontSize:`.82rem`,fontWeight:700},children:[`New date *`,(0,S.jsx)(y,{className:`sleek-input`,value:B.newDate,onChange:e=>V(t=>({...t,newDate:e.target.value})),required:!0})]}),(0,S.jsxs)(`label`,{style:{color:`#cbd5e1`,fontSize:`.82rem`,fontWeight:700},children:[`New time`,(0,S.jsx)(`input`,{type:`time`,step:`1`,className:`sleek-input`,value:B.time,onChange:e=>V(t=>({...t,time:e.target.value}))})]})]}),(0,S.jsx)(`label`,{style:{display:`block`,color:`#cbd5e1`,fontSize:`.82rem`,fontWeight:700,marginBottom:`8px`},children:B.action===`cancel`?`Reason for cancellation (optional)`:`Message for recipients (optional)`}),(0,S.jsx)(`textarea`,{className:`sleek-input`,rows:3,maxLength:1e3,value:B.reason,onChange:e=>V(t=>({...t,reason:e.target.value})),placeholder:B.action===`cancel`?`Add a short explanation for the cancellation…`:`Add any instructions or context for the revised schedule…`}),(0,S.jsx)(`div`,{className:`event-audience-note`,children:`The notice will be sent to the recipients assigned to this event type and branch.`}),W&&(0,S.jsx)(`div`,{role:W.type===`error`?`alert`:`status`,style:{marginTop:`12px`,padding:`11px 12px`,borderRadius:`9px`,border:`1px solid ${W.type===`error`?`rgba(248,113,113,.35)`:W.type===`warning`?`rgba(251,191,36,.35)`:`rgba(52,211,153,.35)`}`,background:W.type===`error`?`rgba(127,29,29,.2)`:W.type===`warning`?`rgba(120,53,15,.2)`:`rgba(6,78,59,.22)`,color:W.type===`error`?`#fecaca`:W.type===`warning`?`#fde68a`:`#a7f3d0`,fontSize:`.88rem`},children:W.message}),(0,S.jsxs)(`div`,{style:{display:`flex`,justifyContent:`flex-end`,gap:`10px`,marginTop:`20px`,paddingTop:`16px`,borderTop:`1px solid #253247`},children:[(0,S.jsx)(`button`,{type:`button`,className:`event-action-secondary`,disabled:H,onClick:()=>V(null),children:`Back`}),(0,S.jsx)(`button`,{type:`button`,className:B.action===`cancel`?`event-action-confirm-cancel`:`event-action-confirm-reschedule`,disabled:H,onClick:he,children:H?(0,S.jsx)(u,{size:18,className:`ph-spin`}):B.action===`cancel`?`Cancel Event & Notify`:`Save New Schedule & Notify`})]})]})}),document.body),(0,S.jsx)(`style`,{children:`
        .event-modal-backdrop { position: fixed; inset: 0; z-index: 99999; display: flex; justify-content: center; align-items: center; overflow-y: auto; overscroll-behavior: contain; box-sizing: border-box; padding: 16px; background: rgba(0,0,0,0.82); backdrop-filter: blur(6px); }
        .event-modal-dialog { width: 100%; max-height: calc(100dvh - 32px); min-height: 0; overflow-y: auto; overscroll-behavior: contain; box-sizing: border-box; margin: auto 0; position: relative; background: #0f172a; border: 1px solid #334155; border-radius: 24px; padding: clamp(18px, 3vw, 32px); box-shadow: 0 25px 50px rgba(0,0,0,0.55); scrollbar-width: thin; scrollbar-color: #475569 transparent; }
        .event-modal-dialog::-webkit-scrollbar { width: 8px; }
        .event-modal-dialog::-webkit-scrollbar-track { background: transparent; }
        .event-modal-dialog::-webkit-scrollbar-thumb { background: #475569; border-radius: 8px; }
        .event-modal-dialog input, .event-modal-dialog select, .event-modal-dialog textarea { width: 100%; max-width: 100%; box-sizing: border-box; }
        .event-action-layer { z-index: 100001; background: rgba(2,6,23,.72); }
        .event-status-pill { display: inline-flex; align-items: center; width: fit-content; margin-top: 7px; padding: 5px 9px; border-radius: 999px; font-size: .68rem; line-height: 1.2; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }
        .event-status-pill.scheduled { color: #a7f3d0; background: rgba(16,185,129,.14); border: 1px solid rgba(16,185,129,.28); }
        .event-status-pill.cancelled { color: #fecaca; background: rgba(239,68,68,.14); border: 1px solid rgba(239,68,68,.28); }
        .event-status-pill.rescheduled { color: #fde68a; background: rgba(245,158,11,.14); border: 1px solid rgba(245,158,11,.28); }
        .event-action-row { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 10px; margin-top: 22px; padding-top: 18px; border-top: 1px solid #253247; }
        .event-reschedule-button, .event-cancel-button, .event-action-secondary, .event-action-confirm-cancel, .event-action-confirm-reschedule { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding: 10px 15px; border-radius: 10px; font-weight: 700; cursor: pointer; }
        .event-reschedule-button { background: rgba(245,158,11,.12); border: 1px solid rgba(245,158,11,.32); color: #fde68a; }
        .event-cancel-button, .event-action-confirm-cancel { background: rgba(239,68,68,.14); border: 1px solid rgba(239,68,68,.38); color: #fecaca; }
        .event-action-secondary { background: transparent; border: 1px solid #475569; color: #cbd5e1; }
        .event-action-confirm-reschedule { background: #7c3aed; border: 1px solid #8b5cf6; color: #fff; }
        .event-reschedule-button:disabled, .event-cancel-button:disabled, .event-action-secondary:disabled, .event-action-confirm-cancel:disabled, .event-action-confirm-reschedule:disabled { opacity: .6; cursor: wait; }
        .event-action-dialog { max-width: 560px; }
        .event-action-dialog input { display: block; margin-top: 7px; }
        .event-action-dialog textarea { min-height: 84px; resize: vertical; }
        .event-audience-note { color: #94a3b8; font-size: .8rem; margin-top: 9px; }
        @media (max-width: 600px) {
          .event-modal-backdrop { padding: 10px; }
          .event-modal-dialog { max-height: calc(100dvh - 20px); border-radius: 18px; }
          .event-form-grid, .event-detail-grid { grid-template-columns: minmax(0, 1fr) !important; }
          .event-modal-dialog h2 { font-size: 1.3rem !important; overflow-wrap: anywhere; }
        }
        /* Global Reset For This Page */
        .hover-lift:hover { transform: translateY(-4px); border-color: rgba(255,255,255,0.1); background: #1e293b; }
        
        /* The Main Wrapper */
        .neo-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          gap: 30px;
          align-items: start;
          margin-top: 15px;
          background: #0b1121; 
          padding: 25px;
          border-radius: 24px;
          border: 1px solid #1e293b;
        }

        /* LEFT SIDE: CALENDAR GRID */
        .neo-calendar-section {
          width: 100%;
          min-width: 0;
        }

        .neo-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 30px;
        }

        .neo-month-display {
          color: #fff;
          font-size: 1.6rem;
          font-weight: 500;
          display: flex;
          align-items: center;
        }
        .neo-month-display span {
          color: #94a3b8;
          margin-left: 10px;
        }

        .neo-nav-arrows {
          display: flex;
          gap: 12px;
        }
        .neo-nav-arrows button {
          background: #1e293b;
          border: 1px solid #334155;
          color: #cbd5e1;
          width: 38px;
          height: 38px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: 0.2s;
        }
        .neo-nav-arrows button:hover {
          background: #334155;
          color: #fff;
          border-color: #475569;
        }

        .neo-days-header {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          gap: 15px;
          margin-bottom: 15px;
        }
        .neo-days-header div {
          color: #64748b;
          font-size: 0.8rem;
          font-weight: 600;
          text-transform: capitalize;
          padding-left: 15px;
        }

        .neo-grid {
          display: grid;
          grid-template-columns: repeat(7, minmax(0, 1fr));
          gap: 15px; 
        }

        .neo-cell {
          background: #1e293b;
          border-radius: 12px;
          min-height: 120px;
          padding: 12px;
          cursor: pointer;
          transition: 0.2s ease;
          border: 1px solid transparent;
          display: flex;
          flex-direction: column;
          min-width: 0;
          overflow: hidden;
        }
        .neo-cell.empty {
          background: transparent;
          cursor: default;
        }
        .neo-cell:not(.empty):hover {
          background: #27354c;
        }
        
        .neo-cell.selected {
          background: #2563eb;
          box-shadow: 0 10px 25px rgba(37, 99, 235, 0.4);
          transform: translateY(-2px);
        }

        .neo-date-num {
          color: #e2e8f0;
          font-size: 1.1rem;
          font-weight: 500;
          margin-bottom: 10px;
        }
        .neo-date-num.today {
          color: var(--accent-primary);
          font-weight: 900;
        }
        .neo-cell.selected .neo-date-num { color: #fff; }

        .neo-events {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
          width: 100%;
        }
        .neo-event-indicator {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0; 
          width: 100%;
        }
        .neo-event-bar {
          width: 3px;
          height: 12px;
          border-radius: 2px;
          flex-shrink: 0;
        }
        .neo-event-title {
          color: #cbd5e1;
          font-size: 0.75rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          flex: 1; 
          min-width: 0;
        }
        .neo-cell.selected .neo-event-title {
          color: rgba(255,255,255,0.9);
        }
        .neo-event-more {
          color: #64748b;
          font-size: 0.7rem;
          font-weight: bold;
          margin-top: 4px;
        }

        /* RIGHT SIDE: AGENDA SIDEBAR */
        .neo-agenda-section {
          width: 360px;
          background: rgba(15, 23, 42, 0.5);
          border: 1px solid #1e293b;
          border-radius: 20px;
          padding: 25px;
          display: flex;
          flex-direction: column;
          max-height: 800px;
          flex-shrink: 0;
          box-sizing: border-box;
        }

        .neo-agenda-header {
          margin-bottom: 30px;
        }
        .neo-agenda-header h3 {
          margin: 0 0 5px 0;
          color: #fff;
          font-size: 1.6rem;
          font-weight: 500;
        }
        .neo-agenda-date {
          color: #94a3b8;
          font-size: 0.9rem;
        }

        .neo-agenda-list {
          display: flex;
          flex-direction: column;
          gap: 20px;
          overflow-y: auto;
          padding-right: 10px;
        }
        
        .neo-agenda-list::-webkit-scrollbar { width: 6px; }
        .neo-agenda-list::-webkit-scrollbar-track { background: transparent; }
        .neo-agenda-list::-webkit-scrollbar-thumb { background: #334155; border-radius: 10px; }

        .neo-agenda-card {
          width: 100%;
          box-sizing: border-box;
          background: #111827; 
          border-radius: 16px;
          padding: 20px;
          display: flex;
          flex-direction: column;
          position: relative;
          border: 1px solid #1e293b;
          overflow: hidden; 
        }

        .neo-ac-accent {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 4px;
          border-top-left-radius: 16px;
          border-top-right-radius: 16px;
        }

        .neo-ac-time-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
          font-size: 0.85rem;
        }

        .neo-ac-content {
          display: flex;
          flex-direction: column;
          min-width: 0; 
        }

        .neo-ac-title {
          margin: 0 0 6px 0;
          color: #fff;
          font-size: 1.05rem;
          font-weight: 600;
          white-space: normal;
          word-wrap: break-word; 
        }
        
        .neo-ac-desc {
          margin: 0 0 15px 0;
          color: #94a3b8;
          font-size: 0.85rem;
        }
        
        .neo-ac-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.8rem;
          color: #64748b;
          margin-bottom: 15px;
          padding-bottom: 15px;
          border-bottom: 1px solid #1e293b;
        }
        .neo-ac-detail {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .neo-ac-members {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .neo-avatar {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: rgba(56, 189, 248, 0.1);
          color: var(--accent-primary);
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid #0284c7;
        }

        /* RESPONSIVE FLUIDITY */
        @media (max-width: 1150px) {
          .neo-layout { flex-direction: column; padding: 15px; }
          .neo-agenda-section { width: 100%; max-height: none; margin-top: 20px; }
          .neo-days-header div { font-size: 0.7rem; padding-left: 5px; }
        }
        @media (max-width: 600px) {
          .neo-grid { gap: 8px; }
          .neo-cell { padding: 8px; min-height: 90px; border-radius: 10px; }
          .neo-date-num { font-size: 0.9rem; margin-bottom: 4px; }
          .neo-event-title { display: none; } 
          .neo-event-bar { height: 6px; width: 6px; border-radius: 50%; }
        }

        /* Premium calendar surface and controls */
        .neo-layout {
          grid-template-columns: minmax(0, 1fr) auto;
          gap: 22px;
          margin-top: 18px;
          padding: clamp(16px, 2.5vw, 30px);
          background: radial-gradient(ellipse at 14% 0%, rgba(56, 189, 248, .08), transparent 38%), #0b1121;
          border-color: rgba(148, 163, 184, .16);
          box-shadow: 0 24px 70px rgba(0, 0, 0, .22), inset 0 1px rgba(255, 255, 255, .035);
        }
        .neo-toolbar {
          gap: 16px;
          margin-bottom: 24px;
          padding-bottom: 20px;
          border-bottom: 1px solid rgba(148, 163, 184, .13);
        }
        .neo-month-controls, .neo-toolbar-actions, .neo-nav-arrows { display: flex; align-items: center; }
        .neo-month-controls { gap: 8px; min-width: 0; }
        .neo-select-wrap {
          position: relative;
          display: inline-flex;
          align-items: center;
          min-width: 145px;
          color: #f8fafc;
          background: rgba(15, 23, 42, .78);
          border: 1px solid rgba(148, 163, 184, .2);
          border-radius: 12px;
          transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .neo-select-wrap:hover, .neo-select-wrap:focus-within {
          border-color: rgba(56, 189, 248, .6);
          background: rgba(15, 23, 42, .98);
          box-shadow: 0 0 0 3px rgba(56, 189, 248, .1);
        }
        .neo-select-wrap select {
          appearance: none;
          width: 100%;
          min-width: 0;
          padding: 11px 38px 11px 14px;
          color: inherit;
          font: inherit;
          font-size: 1.08rem;
          font-weight: 650;
          background: transparent;
          border: 0;
          outline: 0;
          cursor: pointer;
        }
        .neo-select-wrap select option { color: #e2e8f0; background: #0f172a; }
        .neo-select-wrap > svg { position: absolute; right: 13px; color: #7c8da8; pointer-events: none; }
        .neo-year-select { min-width: 106px; }
        .neo-year-select select { font-weight: 550; }
        .neo-toolbar-actions { gap: 10px; }
        .neo-month-summary {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-right: 4px;
          padding: 8px 12px;
          border: 1px solid rgba(148, 163, 184, .14);
          border-radius: 999px;
          color: #aab8cc;
          background: rgba(15, 23, 42, .55);
          font-size: .78rem;
          font-weight: 600;
          white-space: nowrap;
        }
        .neo-month-summary > span { width: 7px; height: 7px; border-radius: 50%; background: #38bdf8; box-shadow: 0 0 12px rgba(56, 189, 248, .7); }
        .neo-today-button {
          padding: 9px 14px;
          color: #d8f5ff;
          font-size: .82rem;
          font-weight: 650;
          background: rgba(14, 116, 144, .16);
          border: 1px solid rgba(56, 189, 248, .28);
          border-radius: 11px;
          cursor: pointer;
          transition: .18s ease;
        }
        .neo-today-button:hover { color: #fff; background: rgba(14, 116, 144, .3); border-color: rgba(56, 189, 248, .65); }
        .neo-nav-arrows { gap: 7px; }
        .neo-nav-arrows button { width: 38px; height: 38px; border-radius: 12px; background: rgba(30, 41, 59, .78); }
        .neo-nav-arrows button:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(0, 0, 0, .2); }
        .neo-days-header { gap: 10px; margin-bottom: 9px; }
        .neo-days-header div {
          padding: 0 10px 5px;
          color: #7d8da5;
          font-size: .72rem;
          font-weight: 700;
          letter-spacing: .09em;
          text-transform: uppercase;
        }
        .neo-grid { gap: 10px; }
        .neo-cell {
          min-height: 124px;
          padding: 11px;
          gap: 6px;
          background: linear-gradient(155deg, rgba(30, 41, 59, .92), rgba(20, 31, 49, .92));
          border: 1px solid rgba(148, 163, 184, .1);
          border-radius: 15px;
          box-shadow: inset 0 1px rgba(255, 255, 255, .018);
        }
        .neo-cell.empty { min-height: 124px; background: rgba(15, 23, 42, .18); border-color: transparent; box-shadow: none; }
        .neo-cell:not(.empty):hover { background: linear-gradient(155deg, rgba(40, 54, 77, .98), rgba(25, 39, 61, .98)); border-color: rgba(148, 163, 184, .25); }
        .neo-cell.is-today { border-color: rgba(56, 189, 248, .3); }
        .neo-cell.selected { background: linear-gradient(145deg, rgba(14, 116, 144, .3), rgba(30, 41, 59, .98)); border-color: rgba(56, 189, 248, .72); box-shadow: 0 12px 28px rgba(2, 132, 199, .16), inset 0 1px rgba(255, 255, 255, .06); transform: none; }
        .neo-date-num {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          margin: 0 0 2px;
          padding: 0;
          color: #dbe7f5;
          font: inherit;
          font-size: .93rem;
          font-weight: 650;
          line-height: 1;
          background: transparent;
          border: 0;
          cursor: pointer;
          text-align: left;
        }
        .neo-date-num > span:first-child { display: inline-grid; width: 28px; height: 28px; place-items: center; border-radius: 9px; }
        .neo-date-num:hover > span:first-child { color: #fff; background: rgba(148, 163, 184, .14); }
        .neo-date-num.today > span:first-child { color: #08121f; background: #67e8f9; box-shadow: 0 4px 13px rgba(34, 211, 238, .22); }
        .neo-cell.selected .neo-date-num { color: #fff; }
        .neo-cell.selected .neo-date-num.today > span:first-child { color: #08121f; }
        .neo-date-count { display: inline-grid; min-width: 20px; height: 20px; padding: 0 5px; place-items: center; color: #b9eaff; background: rgba(14, 116, 144, .28); border: 1px solid rgba(56, 189, 248, .18); border-radius: 999px; font-size: .68rem; }
        .neo-events { gap: 5px; }
        .neo-event-indicator {
          padding: 4px 6px;
          color: #cbd5e1;
          background: rgba(8, 15, 28, .4);
          border: 1px solid rgba(148, 163, 184, .09);
          border-radius: 7px;
          text-align: left;
          transition: background .16s ease, border-color .16s ease, transform .16s ease;
        }
        .neo-event-indicator:hover { background: rgba(8, 15, 28, .75); border-color: rgba(148, 163, 184, .22); transform: translateY(-1px); }
        .neo-event-bar { height: 14px; width: 3px; }
        .neo-event-title { font-size: .69rem; font-weight: 550; }
        .neo-event-more { padding-left: 5px; color: #93a4ba; font-size: .67rem; font-weight: 650; }
        .neo-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
        @media (max-width: 1150px) {
          .neo-layout { grid-template-columns: minmax(0, 1fr); }
          .neo-agenda-section { width: 100%; }
        }
        @media (max-width: 700px) {
          .neo-toolbar { align-items: flex-start; flex-direction: column; gap: 14px; }
          .neo-toolbar-actions { width: 100%; justify-content: space-between; }
          .neo-month-summary { margin-right: auto; }
          .neo-days-header, .neo-grid { gap: 5px; }
          .neo-days-header div { padding: 0 2px 5px; text-align: center; font-size: .62rem; letter-spacing: .04em; }
          .neo-cell, .neo-cell.empty { min-height: 82px; padding: 6px 5px; border-radius: 10px; }
          .neo-date-num { font-size: .8rem; }
          .neo-date-num > span:first-child { width: 24px; height: 24px; border-radius: 7px; }
          .neo-date-count { min-width: 17px; height: 17px; padding: 0 3px; font-size: .6rem; }
          .neo-events { align-items: center; gap: 3px; }
          .neo-event-indicator { width: auto; padding: 3px; border: 0; background: transparent; }
          .neo-event-indicator:hover { background: rgba(8, 15, 28, .5); }
          .neo-event-title, .neo-event-more { display: none; }
          .neo-event-bar { height: 7px; width: 7px; border-radius: 50%; }
          .neo-select-wrap { min-width: 130px; }
          .neo-year-select { min-width: 94px; }
        }
      `})]})}export{D as default};