/* Screens and interactions. Store.change is the only normal write path. */
(() => {
  const $ = sel => document.querySelector(sel);
  const main=$("#main"), dialog=$("#editor"), form=$("#edit-form");
  const esc = x => String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let page="today", selected=Store.day(), pending=null, toastTimer;
  const data=()=>Store.data;
  const dateLabel = d => new Date(d+"T12:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"});
  const clock = dt=>dt.slice(11);
  const dateTime = dt=>dateLabel(dt.slice(0,10))+" · "+clock(dt);
  const todayTime=()=>selected+"T"+Store.time();
  const byTime=(a,b)=>a.localeCompare(b);
  const action=(a,label,cls="small",id="",extra="")=>'<button type="button" class="'+cls+'" data-action="'+a+'" data-id="'+esc(id)+'" '+extra+'>'+label+'</button>';
  const card=(title,body,button="")=>'<section class="card"><div class="card-head"><h2>'+esc(title)+'</h2>'+button+'</div>'+body+'</section>';
  const empty=t=>'<p class="empty">'+esc(t)+'</p>';
  const stat=(value,label)=>'<div class="stat"><strong>'+esc(value)+'</strong><span>'+esc(label)+'</span></div>';
  const intro=(k,title,sub)=>'<div class="intro"><span class="eyeline">'+esc(k)+'</span><h2>'+esc(title)+'</h2><p class="subtle">'+esc(sub)+'</p></div>';
  function notify(message){$("#toast").textContent=message; clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("#toast").textContent="",4000);}
  function mutate(fn,message="Saved"){try{Store.change(fn);render();notify(message);return true;}catch(e){notify(e.message);return false;}}
  const editBtns=(kind,id,group="")=>'<div class="row-actions">'+action("edit-"+kind,"✎","icon-button",id,'aria-label="Edit" data-group="'+esc(group)+'"')+action("delete-"+kind,"×","icon-button",id,'aria-label="Delete" data-group="'+esc(group)+'"')+'</div>';
  const item=(title,meta,buttons="",check="",done=false)=>'<div class="row-item'+(done?" done":"")+'">'+check+'<div class="item-content"><div class="item-title">'+esc(title)+'</div>'+(meta?'<div class="item-meta">'+esc(meta)+'</div>':"")+'</div>'+buttons+'</div>';
  const checkbox=(kind,x,group="")=>'<input type="checkbox" aria-label="'+esc(x.title)+'" data-toggle="'+kind+'" data-id="'+esc(x.id)+'" data-group="'+esc(group)+'" '+(x.done?"checked":"")+'>';
  const datebar=()=>'<div class="card datebar">'+action("prev-day","‹","", "",'aria-label="Previous day"')+'<input id="day-picker" type="date" aria-label="Selected date" value="'+selected+'">'+action("next-day","›","", "",'aria-label="Next day"')+action("today","Today","small")+'</div>';
  const quick=(a,icon,label)=>action(a,'<span aria-hidden="true">'+icon+'</span>'+label,"quick");
  function summary() {
    const feeds=data().feeds.filter(x=>x.at.startsWith(selected)), nappies=data().nappies.filter(x=>x.at.startsWith(selected));
    const totals={ml:0,oz:0}; let measured=false;
    feeds.forEach(f=>{if(f.amount!==null){totals[f.unit]+=f.amount; measured=true;}});
    const rounded=n=>String(Math.round(n*100)/100);
    const amounts=Object.entries(totals).filter(([u])=>feeds.some(f=>f.amount!==null&&f.unit===u)).map(([u,n])=>rounded(n)+" "+u).join(" + ");
    const start=selected+"T00:00", end=Store.shift(selected,1)+"T00:00";
    const sleep=data().sleeps.reduce((n,x)=>{
      const lo=x.start>start?x.start:start, hi=(x.end||Store.day()+"T"+Store.time())<end?(x.end||Store.day()+"T"+Store.time()):end;
      return n+(hi>lo?Store.minutes(lo,hi):0);
    },0);
    return '<div class="stats">'+stat(feeds.length,"Feeds")+stat(measured?amounts:"—","Recorded milk")+stat(nappies.length,"Nappies")+stat(Store.duration(sleep),"Sleep logged")+'</div>';
  }
  function feedMeta(x){return [x.side,x.amount===null?"":x.amount+" "+x.unit,x.minutes===null?"":x.minutes+" min",x.note].filter(Boolean).join(" · ");}
  function latestFeed(){
    const now=Store.day()+"T"+Store.time();
    const f=data().feeds.filter(x=>x.at<=now).sort((a,b)=>byTime(b.at,a.at))[0];
    return f?dateTime(f.at)+" · "+f.type+" · "+Store.duration(Store.minutes(f.at,now))+" ago"+(feedMeta(f)?" · "+feedMeta(f):""):"No feeds logged yet.";
  }
  function today(){
    const s=data(), tasks=s.tasks.filter(x=>x.day===selected), done=tasks.filter(x=>x.done).length;
    const agenda=s.events.filter(x=>x.day===selected).sort((a,b)=>byTime(a.time,b.time));
    return intro(selected===Store.day()?"TODAY":"YOUR DAY",dateLabel(selected),"A little space for everything that matters.")+datebar()+
      card("Quick log",'<div class="quick-grid">'+quick("add-feed","🍼","Feed")+quick("add-nappy","♡","Nappy")+quick("add-sleep","☾","Sleep")+quick("add-event","◷","Plan")+'</div>')+
      card("Baby at a glance",summary()+'<p class="help" data-last-feed style="margin-top:12px">Last feed: '+esc(latestFeed())+'</p>',action("open-baby","View log"))+
      card("To-do list",'<p class="help">'+done+' of '+tasks.length+' completed</p><div class="progress" role="progressbar" aria-label="Tasks complete" aria-valuenow="'+done+'" aria-valuemax="'+Math.max(tasks.length,1)+'"><span style="width:'+(tasks.length?done/tasks.length*100:0)+'%"></span></div>'+
        (tasks.map(x=>item(x.title,"",editBtns("task",x.id),checkbox("task",x),x.done)).join("")||empty("Nothing planned yet. Add something small."))+
        '<div class="inline" style="margin-top:10px">'+(tasks.some(x=>!x.done)?action("move-tasks","Move unfinished to tomorrow"):"")+(s.tasks.some(x=>x.day===Store.shift(selected,-1))?action("copy-tasks","Copy yesterday’s tasks"):"")+'</div>',action("add-task","+ Task"))+
      card("Schedule",agenda.map(x=>item(x.time+" · "+x.title,x.note,editBtns("event",x.id))).join("")||empty("No appointments or plans for this day."),action("add-event","+ Plan"))+
      card("Notes",s.notes[selected]?'<p class="item-content" style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(s.notes[selected])+'</p>':empty("Anything you want to remember."),action("edit-note","Edit"));
  }
  function baby(){
    const s=data(), feeds=s.feeds.filter(x=>x.at.startsWith(selected)).sort((a,b)=>byTime(b.at,a.at));
    const nappies=s.nappies.filter(x=>x.at.startsWith(selected)).sort((a,b)=>byTime(b.at,a.at));
    const sleeps=s.sleeps.filter(x=>x.start<Store.shift(selected,1)+"T00:00"&&(!x.end||x.end>selected+"T00:00")).sort((a,b)=>byTime(b.start,a.start));
    const running=s.sleeps.find(x=>!x.end);
    const planned=s.events.filter(x=>x.day===selected&&x.category==="Feed").sort((a,b)=>byTime(a.time,b.time));
    return intro("BABY CARE",s.profile.baby?s.profile.baby+"'s diary":"Baby diary","Record what happened, whenever it suits you.")+datebar()+card("Daily totals",summary())+
      card("Feeding log",'<p class="help" data-last-feed style="margin-bottom:10px">Last feed: '+esc(latestFeed())+'</p>'+(feeds.map(x=>item(clock(x.at)+" · "+x.type,feedMeta(x),editBtns("feed",x.id))).join("")||empty("No feeds recorded for this day.")),action("add-feed","+ Feed"))+
      card("Feeding plans",'<p class="help" style="margin-bottom:10px">Optional reminders you choose yourself. Actual feeds belong in the log above.</p>'+(planned.map(x=>item(x.time+" · "+x.title,x.note,editBtns("event",x.id))).join("")||empty("No feeds planned for this day.")),action("plan-feed","+ Plan feed"))+
      card("Nappies",nappies.map(x=>item(clock(x.at)+" · "+x.type,x.note,editBtns("nappy",x.id))).join("")||empty("No nappies recorded for this day."),action("add-nappy","+ Nappy"))+
      card("Sleep",(running?'<div class="stack" style="margin-bottom:12px"><p class="help">Ongoing sleep since '+esc(dateTime(running.start))+'</p>'+action("end-sleep","End sleep now","primary",running.id)+'</div>':"")+
        (sleeps.map(x=>item(dateTime(x.start),x.end?dateTime(x.end)+" · "+Store.duration(Store.minutes(x.start,x.end))+(x.note?" · "+x.note:""):"In progress"+(x.note?" · "+x.note:""),editBtns("sleep",x.id))).join("")||empty("No sleep recorded for this day.")),action("add-sleep","+ Sleep"))+
      '<p class="help">Totals reflect records entered here, not recommended feeding or sleep targets. Use your midwife or health visitor’s advice for care decisions.</p>';
  }
  function lists(){
    const ls=data().lists;
    return intro("LITTLE LISTS","Everything else","Shopping, errands, packing or anything you like.")+
      '<div>'+action("add-list","+ New list","primary")+'</div>'+
      (ls.map(l=>card(l.name,'<div class="inline" style="margin-bottom:8px">'+action("edit-list","Rename","small",l.id)+action("delete-list","Delete list","small",l.id)+(l.items.some(x=>x.done)?action("clear-list","Clear checked","small",l.id):"")+'</div>'+
        (l.items.map(x=>item(x.title,"",editBtns("listitem",x.id,l.id),checkbox("listitem",x,l.id),x.done)).join("")||empty("This list is empty.")),action("add-listitem","+ Item","small",l.id))).join("")||card("Your lists",empty("Create a list to get started.")));
  }
  function settings(){
    const p=data().profile;
    return intro("MAKE IT YOURS","Settings","A few little details, and your data.")+
      card("Personalise",'<form id="profile-form" class="form-grid"><label>Your name<input name="name" maxlength="60" required value="'+esc(p.name)+'"></label><label>Baby’s name (optional)<input name="baby" maxlength="60" value="'+esc(p.baby)+'"></label><label>Default milk unit<select name="unit"><option value="ml" '+(p.unit==="ml"?"selected":"")+'>Millilitres (ml)</option><option value="oz" '+(p.unit==="oz"?"selected":"")+'>Fluid ounces (oz)</option></select></label><button class="primary">Save preferences</button></form>')+
      card("Backup & privacy",'<div class="stack"><p class="help">Records are saved on this browser only. They are not uploaded to GitHub and do not sync between devices. Clearing browser data can remove them. Export regularly and keep backups somewhere private.</p>'+action("export","Export backup","secondary")+action("import","Restore backup","secondary")+'<input id="import-file" type="file" accept=".json,application/json" hidden>'+action("reset","Delete all records","danger")+'</div>')+
      card("Keep it handy",'<p class="help">In Chrome, use the menu → Add to Home screen or Install app. On iPhone, use Safari → Share → Add to Home Screen. After the first successful load, the app can work offline.</p>')+
      '<p class="help">Alice’s Day · A simple personal planner, not a medical device.</p>';
  }
  function render(){
    $("#brand").textContent=(data().profile.name||"Alice")+"'s Day";
    document.title=$("#brand").textContent;
    main.innerHTML=(Store.error?'<div class="card error" role="alert">'+esc(Store.error)+'</div>':"")+({today,baby,lists,settings}[page]());
    document.querySelectorAll(".tabs button").forEach(b=>b.dataset.page===page?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
  }
  function navigate(p){page=p;render();window.scrollTo(0,0);main.focus({preventScroll:true});}
  const input=(name,label,value="",type="text",attr="")=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attr+'></label>';
  const select=(name,label,value,options)=>'<label>'+label+'<select name="'+name+'">'+options.map(o=>'<option value="'+esc(o)+'" '+(o===value?"selected":"")+'>'+esc(o||"Not recorded")+'</option>').join("")+'</select></label>';
  const textarea=(name,label,value="",max=2000)=>'<label>'+label+'<textarea name="'+name+'" maxlength="'+max+'" rows="3">'+esc(value)+'</textarea></label>';
  const titleField=(v="")=>input("title","Title",v,"text",'required maxlength="200"');
  function open(title,fields,onSave){$("#editor-title").textContent=title;$("#fields").innerHTML='<div class="form-grid">'+fields+'</div>';$("#form-error").textContent="";pending=onSave;dialog.showModal();}
  const number=v=>v===""?null:Number(v);
  const required=v=>{if(!v.trim())throw Error("Please enter a name or title.");return v.trim();};
  function editor(kind,id="",group=""){
    const s=data(), editing=!!id;
    let x, fields, label, apply;
    function record(collection,values){const v={id:id||Store.id(),...values};return d=>{if(editing)d[collection]=d[collection].map(a=>a.id===id?v:a);else d[collection].push(v);};}
    if(kind==="task"){
      x=s.tasks.find(t=>t.id===id);label="task";fields=titleField(x?.title)+input("day","Day",x?.day||selected,"date","required");
      apply=v=>record("tasks",{title:required(v.title),day:v.day,done:x?.done||false});
    }else if(kind==="event"){
      x=s.events.find(t=>t.id===id);label="plan";fields=titleField(x?.title||(group==="feed"?"Feed":""))+select("category","Category",x?.category||(group==="feed"?"Feed":"Other"),["Other","Feed","Appointment","Reminder"])+input("day","Day",x?.day||selected,"date","required")+input("time","Time",x?.time||Store.time(),"time","required")+textarea("note","Details (optional)",x?.note);
      apply=v=>record("events",{title:required(v.title),day:v.day,time:v.time,note:v.note,category:v.category});
    }else if(kind==="feed"){
      x=s.feeds.find(t=>t.id===id);label="feed";
      fields=input("at","Feeding date & time",x?.at||todayTime(),"datetime-local","required")+select("type","Feeding type",x?.type||"Breast",["Breast","Bottle","Expressed milk","Other"])+select("side","Breast side (optional)",x?.side||"",["","Left","Right","Both"])+input("amount","Milk amount (optional)",x?.amount??"","number",'min="0" step="any" inputmode="decimal"')+select("unit","Amount unit",x?.unit||s.profile.unit,["ml","oz"])+input("minutes","Duration in minutes (optional)",x?.minutes??"","number",'min="0" step="1" inputmode="numeric"')+textarea("note","Notes (optional)",x?.note);
      apply=v=>record("feeds",{at:v.at,type:v.type,side:v.side,amount:number(v.amount),unit:v.unit,minutes:number(v.minutes),note:v.note});
    }else if(kind==="nappy"){
      x=s.nappies.find(t=>t.id===id);label="nappy";fields=input("at","Date & time",x?.at||todayTime(),"datetime-local","required")+select("type","Type",x?.type||"Wet",["Wet","Dirty","Both","Dry"])+textarea("note","Notes (optional)",x?.note);
      apply=v=>record("nappies",{at:v.at,type:v.type,note:v.note});
    }else if(kind==="sleep"){
      x=s.sleeps.find(t=>t.id===id);label="sleep";fields=input("start","Start",x?.start||todayTime(),"datetime-local","required")+input("end","End (leave empty if still sleeping)",x?.end||"","datetime-local")+textarea("note","Notes (optional)",x?.note);
      apply=v=>{if(v.end&&new Date(v.end)<=new Date(v.start))throw Error("End must be after start.");if(!v.end&&s.sleeps.some(a=>a.id!==id&&!a.end))throw Error("End the existing sleep first.");return record("sleeps",{start:v.start,end:v.end||null,note:v.note});};
    }else if(kind==="list"){
      x=s.lists.find(t=>t.id===id);label="list";fields=input("name","List name",x?.name||"","text",'required maxlength="100"');
      apply=v=>record("lists",{name:required(v.name),items:x?.items||[]});
    }else if(kind==="listitem"){
      const list=s.lists.find(t=>t.id===group);if(!list)return;
      x=list.items.find(t=>t.id===id);label="item";fields=titleField(x?.title);
      apply=v=>{const title=required(v.title);return d=>{const l=d.lists.find(t=>t.id===group);if(editing)l.items=l.items.map(i=>i.id===id?{...i,title}:i);else l.items.push({id:Store.id(),title,done:false});};};
    }else return;
    if(editing&&!x)return;
    open((editing?"Edit ":"Add ")+label,fields,v=>Store.change(apply(v)));
  }
  const collections={task:"tasks",event:"events",feed:"feeds",nappy:"nappies",sleep:"sleeps",list:"lists"};
  function remove(kind,id,group){
    if(!confirm(kind==="list"?"Delete this list and all its items?":"Delete this entry?"))return;
    mutate(d=>{if(kind==="listitem"){const l=d.lists.find(x=>x.id===group);l.items=l.items.filter(x=>x.id!==id);}else d[collections[kind]]=d[collections[kind]].filter(x=>x.id!==id);},"Deleted");
  }
  function exportData(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(data(),null,2)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="alices-day-"+Store.day()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    notify("Backup exported");
  }
  document.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b)return;
    if(b.dataset.page){navigate(b.dataset.page);return;}
    const a=b.dataset.action;if(!a)return;
    const id=b.dataset.id||"", group=b.dataset.group||"";
    if(a==="close"){dialog.close();return;}
    if(a==="prev-day"||a==="next-day"||a==="today"){selected=a==="today"?Store.day():Store.shift(selected,a==="prev-day"?-1:1);render();return;}
    if(a==="open-baby"){navigate("baby");return;}
    if(a==="plan-feed"){editor("event","","feed");return;}
    if(a==="copy-tasks"){mutate(d=>{
      const existing=new Set(d.tasks.filter(x=>x.day===selected).map(x=>x.title.toLowerCase()));
      d.tasks.filter(x=>x.day===Store.shift(selected,-1)).forEach(x=>{const key=x.title.toLowerCase();if(!existing.has(key)){d.tasks.push({id:Store.id(),day:selected,title:x.title,done:false});existing.add(key);}});
    },"Copied yesterday’s tasks");return;}
    if(a==="edit-note"){open("Daily notes",textarea("note","Notes",data().notes[selected],5000),v=>Store.change(d=>{if(v.note.trim())d.notes[selected]=v.note;else delete d.notes[selected];}));return;}
    if(a==="move-tasks"){if(confirm("Move all unfinished tasks to tomorrow?"))mutate(d=>d.tasks.forEach(x=>{if(x.day===selected&&!x.done)x.day=Store.shift(selected,1);}),"Moved to tomorrow");return;}
    if(a==="end-sleep"){const now=Store.day()+"T"+Store.time();const x=data().sleeps.find(x=>x.id===id);if(!x||now<=x.start){notify("End time must be after start. Edit the sleep to adjust it.");return;}mutate(d=>{d.sleeps.find(x=>x.id===id).end=now;});return;}
    if(a==="clear-list"){if(confirm("Remove all checked items from this list?"))mutate(d=>{const l=d.lists.find(x=>x.id===id);l.items=l.items.filter(x=>!x.done);});return;}
    if(a==="export"){exportData();return;}
    if(a==="import"){$("#import-file").click();return;}
    if(a==="reset"){if(confirm("Delete all records, lists and preferences on this device? This cannot be undone without a backup.")){try{Store.restore(Store.fresh());render();notify("All records deleted");}catch(e){notify(e.message);}}return;}
    const [verb,kind]=a.split("-");
    if(verb==="add"){editor(kind,"",kind==="listitem"?id:"");return;}
    if(verb==="edit"){editor(kind,id,group);return;}
    if(verb==="delete"){remove(kind,id,group);}
  });
  document.addEventListener("change",async e=>{
    const t=e.target;
    if(t.id==="day-picker"){if(t.value){selected=t.value;render();}return;}
    if(t.dataset.toggle){
      const checked=t.checked,id=t.dataset.id,group=t.dataset.group;
      if(!mutate(d=>{const a=t.dataset.toggle==="task"?d.tasks:d.lists.find(x=>x.id===group).items;a.find(x=>x.id===id).done=checked;}))t.checked=!checked;
      return;
    }
    if(t.id==="import-file"&&t.files[0]){
      try{const file=t.files[0];if(file.size>20*1024*1024)throw Error("Backup is too large.");const next=Store.validate(JSON.parse(await file.text()));if(confirm("Replace all current data with this backup?")){Store.restore(next);render();notify("Backup restored");}}catch(e){notify(e.message);}finally{t.value="";}
    }
  });
  form.addEventListener("submit",e=>{e.preventDefault();try{pending(Object.fromEntries(new FormData(form)));dialog.close();render();notify("Saved");}catch(e){$("#form-error").textContent=e.message;}});
  document.addEventListener("submit",e=>{if(e.target.id!=="profile-form")return;e.preventDefault();const p=Object.fromEntries(new FormData(e.target));mutate(d=>{d.profile={name:p.name.trim()||"Alice",baby:p.baby.trim(),unit:p.unit};});});
  dialog.addEventListener("close",()=>{pending=null;});
  // Avoid stale totals when returning after midnight or after a long sleep.
  let lastToday=Store.day();
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!dialog.open&&page!=="settings"){if(selected===lastToday)selected=Store.day();lastToday=Store.day();render();}});
  render();
  setInterval(()=>{if(!document.hidden)document.querySelectorAll("[data-last-feed]").forEach(el=>{el.textContent="Last feed: "+latestFeed();});},60000);
  if("serviceWorker" in navigator && location.protocol==="https:")navigator.serviceWorker.register("./sw.js").catch(()=>{});
})();
