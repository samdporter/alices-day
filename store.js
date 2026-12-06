/* All persisted data lives here. Bump schema version only with a migration. */
const Store = (() => {
  const KEY = "alices-day:v1";
  const pad = n => String(n).padStart(2,"0");
  const day = (d = new Date()) => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join("-");
  const time = (d = new Date()) => pad(d.getHours())+":"+pad(d.getMinutes());
  const shift = (key,n) => {const d = new Date(key+"T12:00:00"); d.setDate(d.getDate()+n); return day(d);};
  const id = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
  const fresh = () => ({version:1,profile:{name:"Alice",baby:"",unit:"ml"},tasks:[],events:[],feeds:[],nappies:[],sleeps:[],notes:{},lists:[{id:id(),name:"Shopping",items:[]},{id:id(),name:"Baby essentials",items:[]}]});
  const isObj = x => !!x && typeof x==="object" && !Array.isArray(x);
  const str = (x,max=2000) => typeof x==="string" && x.length<=max;
  const validDay = x => str(x,10) && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(new Date(x+"T12:00:00").valueOf()) && day(new Date(x+"T12:00:00"))===x;
  const validTime = x => str(x,5) && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);
  const validDT = x => str(x,16) && validDay(x.slice(0,10)) && x[10]==="T" && validTime(x.slice(11));
  const nonneg = x => typeof x==="number" && Number.isFinite(x) && x>=0;
  const unique = arr => new Set(arr.map(x=>x.id)).size===arr.length;
  const base = x => isObj(x) && str(x.id,100) && /^[a-zA-Z0-9-]+$/.test(x.id);
  const arr = (a,check) => Array.isArray(a) && a.every(x=>base(x)&&check(x)) && unique(a);
  function validate(s) {
    if(!isObj(s)||s.version!==1||!isObj(s.profile)||!str(s.profile.name,60)||!str(s.profile.baby,60)||!["ml","oz"].includes(s.profile.unit)) throw Error("Not a supported Alice’s Day backup.");
    const checks = [
      arr(s.tasks,x=>validDay(x.day)&&str(x.title,200)&&typeof x.done==="boolean"),
      arr(s.events,x=>validDay(x.day)&&validTime(x.time)&&str(x.title,200)&&str(x.note)&&(x.category===undefined||["Other","Feed","Appointment","Reminder"].includes(x.category))),
      arr(s.feeds,x=>validDT(x.at)&&["Breast","Bottle","Expressed milk","Other"].includes(x.type)&&["","Left","Right","Both"].includes(x.side)&& (x.amount===null||nonneg(x.amount)) && ["ml","oz"].includes(x.unit)&&(x.minutes===null||nonneg(x.minutes))&&str(x.note)),
      arr(s.nappies,x=>validDT(x.at)&&["Wet","Dirty","Both","Dry"].includes(x.type)&&str(x.note)),
      arr(s.sleeps,x=>validDT(x.start)&&(x.end===null||(validDT(x.end)&&new Date(x.end)>new Date(x.start)))&&str(x.note)),
      arr(s.lists,x=>str(x.name,100)&&arr(x.items,i=>str(i.title,200)&&typeof i.done==="boolean")),
      isObj(s.notes)&&Object.entries(s.notes).every(([k,v])=>validDay(k)&&str(v,5000))
    ];
    if(checks.includes(false)) throw Error("Backup contains invalid or incomplete records.");
    return s;
  }
  let state, loadError="";
  try { const raw=localStorage.getItem(KEY); state=raw?validate(JSON.parse(raw)):fresh(); }
  catch(e) {state=fresh(); loadError="Existing data could not be opened. To avoid overwriting it, saving is disabled. Restore a backup in Settings to continue.";}
  function save(next) {
    validate(next);
    if(loadError) throw Error(loadError);
    try {localStorage.setItem(KEY,JSON.stringify(next));} catch(e){throw Error("Could not save. Storage may be full or disabled. Export a backup in Settings.");}
    state=next;
  }
  function change(fn) {const next=JSON.parse(JSON.stringify(state)); fn(next); save(next);}
  function restore(next) {validate(next); try {localStorage.setItem(KEY,JSON.stringify(next));} catch(e){throw Error("Could not restore: browser storage is unavailable.");} state=next; loadError="";}
  function minutes(start,end) {return Math.max(0, Math.round((new Date(end)-new Date(start))/60000));}
  function duration(n) {return n>=60?Math.floor(n/60)+"h "+(n%60)+"m":n+"m";}
  return {day,time,shift,id,fresh,validate,change,restore,minutes,duration,get data(){return state;},get error(){return loadError;}};
})();
