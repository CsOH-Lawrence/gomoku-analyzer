// Run with: node verify-engine.cjs
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '五子棋胜率分析.html'), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const context = vm.createContext({performance});
new vm.Script(source).runInContext(context);
const engine = context.GomokuEngine();
const empty = () => Array(225).fill(0);
const index = (r,c) => r*15+c;
let cases = 0;
function test(name, fn) { fn(); cases++; console.log('PASS', name); }
function analyze(b,p,budget=70) {
 const before = b.slice(); const r = engine.analyze(b,p,budget);
 assert.deepEqual(b,before,'Search must not mutate the caller board');
 assert.ok(r.moves.every(m => b[m.i]===0 && Number.isFinite(m.score) && m.rate>=0 && m.rate<=100));
 for(let k=1;k<r.moves.length;k++) assert.ok(r.moves[k-1].score>=r.moves[k].score);
 return r;
}
test('empty board recommends H8 for both sides',()=>{
 const rates=[];for(const p of [1,2]){const r=analyze(empty(),p);assert.equal(r.moves[0].i,112);assert.ok(r.moves[0].rate>=50&&r.moves[0].rate<55);rates.push(r.moves[0].rate);}assert.equal(rates[0],rates[1]);
});
for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]) for(const p of [1,2]) {
 test(`immediate five: direction ${dr},${dc}, side ${p}`,()=>{
  const b=empty(),r=3,c=dc<0?9:3;for(let k=0;k<4;k++)b[index(r+dr*k,c+dc*k)]=p;
  const result=analyze(b,p);assert.equal(result.moves[0].rate,100);
  const next=b.slice();next[result.moves[0].i]=p;assert.equal(engine.winner(next),p);
 });
}
test('broken four is completed in the gap',()=>{
 const b=empty();for(const c of [3,4,6,7])b[index(7,c)]=1;
 assert.equal(analyze(b,1).moves[0].i,index(7,5));
});
test('single immediate threat must be blocked',()=>{
 const b=empty();b[index(7,2)]=1;for(let c=3;c<=6;c++)b[index(7,c)]=2;
 const r=analyze(b,1);assert.equal(r.moves[0].i,index(7,7));
 assert.ok(r.moves.filter(m=>m.i!==index(7,7)).every(m=>m.rate===0));
});
test('two immediate threats are losing unless own five wins now',()=>{
 const b=empty();for(let c=3;c<=6;c++)b[index(7,c)]=2;
 assert.ok(analyze(b,1).moves.every(m=>m.rate===0));
 for(let c=2;c<=5;c++)b[index(2,c)]=1;
 assert.equal(analyze(b,1).moves[0].rate,100);
});
test('open four attack is recognized as a forced continuation',()=>{
 const b=empty();for(let c=5;c<=7;c++)b[index(7,c)]=1;b[index(5,5)]=2;
 const r=analyze(b,1,180);assert.ok(r.depth>=2);assert.ok(r.moves[0].rate>=99.9);
});
test('edge diagonal and long chain winner detection',()=>{
 const b=empty();for(let k=0;k<6;k++)b[index(k,14-k)]=2;assert.equal(engine.winner(b),2);
});
test('draw has no legal moves',()=>{
 const b=Array(225).fill(1);const r=analyze(b,2);assert.equal(r.moves.length,0);
});
test('timeout and repeated searches preserve state',()=>{
 const b=empty();for(const [r,c,p] of [[7,7,1],[7,8,2],[8,6,1],[6,8,2],[9,5,1],[5,9,2]])b[index(r,c)]=p;
 for(let k=0;k<6;k++){const r=analyze(b,1,1);assert.ok(r.moves.length>0);}
 assert.equal(analyze(empty(),1).moves[0].i,112);
});
console.log(`\n${cases} tactical / state checks passed.`);
const b=empty();for(const [r,c,p] of [[7,7,1],[7,8,2],[8,6,1],[6,8,2],[8,8,1],[6,6,2],[5,7,1],[9,7,2]])b[index(r,c)]=p;
for(const budget of [120,350,1000]) {
 const start=performance.now();const black=analyze(b,1,budget),white=analyze(b,2,budget);
 console.log(JSON.stringify({budgetPerSideMs:budget,totalMs:Math.round(performance.now()-start),blackDepth:black.depth,whiteDepth:white.depth,blackNodes:black.nodes,whiteNodes:white.nodes}));
}
