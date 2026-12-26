const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');const html=fs.readFileSync('tailoring.html','utf8'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1];function setup(){const c={window:{}};vm.createContext(c);vm.runInContext(script.slice(0,script.indexOf('const KEY=')),c);return c.window.TailoringPlanner;}
test('Actual BS stylesheet and shareable navigation',()=>{assert.ok(html.includes(fs.readFileSync('blacksmithing.html','utf8').match(/<style>([\s\S]*?)<\/style>/)[1]));assert.ok(fs.readFileSync('index.html','utf8').includes('href="tailoring.html"'));});
test('Full ordinary source route, bolts counted once and extra cloth preparation',()=>{const a=setup(),s={...a.defaults(),target:300},p=a.calculate(s);assert.equal(p.rows.length,19);assert.equal(p.rows.at(-1).b,300);assert.equal(p.purchases[2589],60);assert.equal(p.purchases[2592],111);assert.equal(p.purchases[4306],812);assert.equal(p.purchases[4338],720);assert.equal(p.purchases[14047],3485);assert.equal(p.rows.find(r=>r.a===140).id,'3865');assert.equal(p.rows.find(r=>r.a===185).id,'12049');assert.ok(p.rows.at(-1).warnings.length);});
test('Own bolts consumed once, stock never substitutes required skill crafts',()=>{const a=setup(),s=a.defaults();s.current=150;s.target=185;const p=a.calculate(s);assert.equal(p.purchases[4306],592);s.stock[4305]=100;assert.equal(a.calculate(s).purchases[4306],192);s.stock[4305]=148;assert.equal(a.calculate(s).purchases[4306],undefined);s.current=100;s.target=120;assert.equal(a.calculate(s).purchases[4306],220);});
test('Reserve and alts only on net purchases; zero, unknown, complete',()=>{const a=setup(),s=a.defaults();s.current=150;s.target=171;s.stock[4305]=80;s.reserve=10;s.alts=3;s.prices[4306]='0';let p=a.calculate(s);assert.equal(p.shopping[4306].base,16);assert.equal(p.shopping[4306].reserve,2);assert.equal(p.shopping[4306].batch,54);assert.equal(a.price(s,4306),0);assert.equal(a.price(s,8170),null);s.current=300;s.target=300;p=a.calculate(s);assert.equal(p.cash,0);assert.equal(p.rankcost,0);assert.equal(p.rows.length,0);});
test('Invalid input/storage; gates retain route; end choices',()=>{const a=setup(),s={...a.defaults(),target:300};s.level=1;s.endStatus='no';assert.equal(a.calculate(s).rows.at(-1).b,300);s.end='turban';assert.equal(a.calculate(s).rows.at(-1).id,'18450');assert.ok(a.calculate(s).patternUnknown);s.prices[2589]=-1;assert.ok(a.validate(s));for(const bad of ['{','[]','{"stock":null}','{"current":0}','{"alts":51}'])assert.equal(a.load({getItem:()=>bad}).current,1);});
test('Full route fees, batch totals and proportional boundary crafts',()=>{
 const a=setup(),s={...a.defaults(),target:300};s.alts=3;
 const p=a.calculate(s);
 assert.equal(p.trainerCost,4.555);assert.equal(p.rankcost,5.55);
 assert.equal(p.batchTotal,(p.cash+5.55+4.555)*3);
 assert.equal(p.purchases[14227],157);
 assert.deepEqual(Array.from(p.rows.slice(-2),r=>[r.a,r.b,r.count]),[[250,270,21],[270,300,68]]);
 Object.assign(s,{current:260,target:285,end:'turban'});
 const part=a.calculate(s);
 assert.deepEqual(Array.from(part.rows,r=>r.count),[11,34]);
 assert.equal(part.trainerCost,0);assert.equal(part.purchases[11176],136);
 Object.assign(s,{current:151,target:172});
 assert.equal(a.calculate(s).trainerCost,.3);
 s.current=150;assert.equal(a.calculate(s).trainerCost,.525);
});
test('Vendor defaults, cheaper listings, overrides and owned BOP patterns',()=>{
 const a=setup(),s={...a.defaults(),target:300};s.reserve=50;
 for(const [id,copper] of Object.entries({2320:10,2321:100,2604:50,6260:50,4291:500,8343:2000,14341:5000})){
  a.DATA.items[id].price=2;assert.equal(a.price(s,id),copper/10000);
  a.DATA.items[id].price=.0001;assert.equal(a.price(s,id),.0001);
  s.prices[id]=3;assert.equal(a.price(s,id),3);
 }
 for(const id of [14481,254124]){
  assert.equal(a.price(s,id),id===14481?1.6:10);
  assert.equal(a.calculate(s).shopping[id].reserve,0);
  s.prices[id]='0';assert.equal(a.price(s,id),0);
  s.stock[id]=1;assert.equal(a.calculate(s).shopping[id],undefined);
 }
});
test('Turban uses one pattern per alt, manual price, known and missing',()=>{
 const a=setup(),s=Object.assign(a.defaults(),{current:270,target:300,end:'turban',alts:4,reserve:20});
 for(const id of [14047,11176,7910,14341])s.prices[id]=0;
 assert.deepEqual(Array.from(a.calculate(s).unknown),['14505']);
 a.DATA.items[14505].price=9;
 const p=a.calculate(s);assert.equal(p.shopping[14505].batch,4);assert.equal(p.batchTotal,36);
 assert.equal(p.purchases[14504],undefined);assert.equal(p.purchases[7910],68);
 s.turbanPrice='2';assert.equal(a.calculate(s).batchTotal,8);
 s.endStatus='known';assert.equal(a.calculate(s).cash,0);
 s.endStatus='buy';s.stock[14505]=1;assert.equal(a.calculate(s).cash,0);
});
test('AH unit label keeps raw copper precision independently of vendor and manual prices',()=>{
 const a=setup(),s=a.defaults();
 assert.equal(a.buyoutLabel(14505),'AH-koopprijs per stuk: onbekend');
 for(const id of [14481,254124])assert.match(a.buyoutLabel(id),/Geen AH.*BOP/);
 a.DATA.items[2320].price=.0123;
 assert.equal(a.price(s,2320),.001);
 assert.equal(a.buyoutLabel(2320),'AH-koopprijs per stuk: 0,0123 gold');
 s.prices[2320]='0';
 assert.equal(a.buyoutLabel(2320),'AH-koopprijs per stuk: 0,0123 gold');
 a.DATA.items[2320].price=.0001;
 assert.equal(a.buyoutLabel(2320),'AH-koopprijs per stuk: 0,0001 gold');
 s.turbanPrice='7';a.DATA.items[14505].price=94.51;
 assert.equal(a.price(s,14505),7);
 assert.equal(a.buyoutLabel(14505),'AH-koopprijs per stuk: 94,51 gold');
});
test('Mooncloth stops at 230 and charges one vendor pattern per alt without reserve',()=>{
 const a=setup(),s=a.defaults();
 assert.equal(s.target,230);
 const p=a.calculate(s);
 assert.equal(p.rows.at(-1).b,230);
 assert.equal(p.rows.at(-1).count,8);
 assert.equal(p.purchases[14047],120);
 for(const id of [14227,14481,254124,14504,14505,14256])assert.equal(p.shopping[id],undefined);
 Object.assign(s,{current:230,reserve:100,alts:3});
 const goal=a.calculate(s);
 assert.equal(goal.shopping[14526].reserve,0);
 assert.equal(goal.shopping[14526].batch,3);
 assert.equal(goal.total,2);assert.equal(goal.batchTotal,6);
 s.stock[14526]=1;assert.equal(a.calculate(s).total,0);
 s.stock={};
 for(s.target of [229,231,300])assert.equal(a.calculate(s).shopping[14526],undefined);
});
test('Legacy 300 migrates once through current 230 and preserves options',()=>{
 const a=setup();
 for(const current of [1,230,231]){
  const old={current,target:'300',stock:{4305:10},prices:{2589:0},end:'turban',alts:3};
  let saved=JSON.stringify(old);
  const storage={getItem:()=>saved,setItem:(key,value)=>{saved=value}};
  const s=a.load(storage);
  assert.equal(+s.target,current<=230?230:300);
  for(const key of Object.keys(old).filter(k=>k!=='target'))assert.deepEqual(JSON.parse(saved)[key],old[key]);
  saved=JSON.stringify({...JSON.parse(saved),target:300});
  assert.equal(+a.load(storage).target,300);
 }
});
