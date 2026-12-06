/* Optional developer smoke tests: node tests/store.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "..", "store.js"), "utf8");
const storage = new Map();
const localStorage = { getItem: k => storage.get(k) || null, setItem: (k,v) => storage.set(k,v) };
const load = () => new Function("localStorage", source + ";return Store;")(localStorage);
const store = load();
assert.equal(store.shift("2026-12-31", 1), "2027-01-01");
assert.equal(store.shift("2028-03-01", -1), "2028-02-29");
assert.equal(store.minutes("2026-12-06T23:30", "2026-12-07T01:00"), 90);
store.change(d => {
  d.tasks.push({id:"test-1",day:"2026-12-06",title:"Test task",done:false});
  d.feeds.push({id:"test-2",at:"2026-12-06T14:00",type:"Bottle",side:"",amount:50,unit:"ml",minutes:null,note:""});
  d.events.push({id:"test-3",day:"2026-12-06",time:"16:00",title:"Feed",note:"",category:"Feed"});
});
assert.equal(load().data.feeds[0].amount, 50);
assert.equal(load().data.events[0].category, "Feed");
const backup = JSON.parse(JSON.stringify(store.data));
assert.throws(() => store.validate({...backup,feeds:[{...backup.feeds[0],amount:-1}]}));
assert.throws(() => store.validate({...backup,events:[{...backup.events[0],category:"Invalid"}]}));
store.restore(backup);
assert.equal(store.data.tasks.length, 1);
console.log("Store smoke tests passed.");
