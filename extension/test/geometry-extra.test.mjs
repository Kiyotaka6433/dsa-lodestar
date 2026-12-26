import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../media/visualizer.js';

const run = (id, inputs) => core.runAlgorithm(id, inputs);
const solve = (id, points, args = {}) => run(id, { xy: JSON.stringify(points), ...args }).result;
const near = (a, b) => assert.ok(Math.abs(a-b)<1e-6, a+' differs from '+b);
const distance = ([x,y],[u,v]) => Math.hypot(x-u,y-v);
const area = p => Math.abs(p.reduce((sum,[x,y],i) => {
  const [u,v] = p[(i+1)%p.length];
  return sum + x*v-y*u;
},0))/2;
const square = [[-2,-2],[2,-2],[2,2],[-2,2]];

test('Cartesian traces have finite, independent snapshots and visible code anchors', () => {
  let count=0;
  for (const a of core.algorithms.filter(a=>a.group==='Geometry')) {
    const { steps } = run(a.id);
    if (!steps[0].view.some(v=>v.t==='geometry')) continue;
    count++;
    for (const s of steps) {
      assert.ok(s.line>=1 && s.line<=a.code.lines.length,a.id);
      const scene=s.view.find(v=>v.t==='geometry');
      assert.ok(scene,a.id);
      const check=p=>assert.ok(p.length===2 && p.every(Number.isFinite),a.id);
      scene.points.concat(scene.marks).forEach(check);
      for (const [u,v] of scene.segments) { check(u); check(v); }
      for (const [c,r] of scene.circles) { check(c); assert.ok(Number.isFinite(r)&&r>=0); }
      assert.ok(scene.focus.every(i=>i>=0&&i<scene.points.length));
    }
  }
  assert.ok(count>=27);
  const {steps} = run('minimum-circle');
  assert.equal(steps[0].view[0].circles[0][1],0);
  assert.ok(steps[steps.length-1].view[0].circles[0][1]>0);
  assert.equal(run('lattice-scan').steps[0].view[0].marks.length,0);
});

test('clamped projections, triple products and singular normal systems',()=>{
  assert.deepEqual(solve('projection',[[0,0],[2,0],[1,3]]),[1,0]);
  assert.deepEqual(solve('projection',[[0,0],[2,0],[3,3]]),[2,0]);
  assert.deepEqual(solve('projection',[[0,0],[2,0],[-3,3]]),[0,0]);
  assert.deepEqual(solve('projection',[[1,2],[1,2],[-3,3]]),[1,2]);
  assert.equal(run('vectors-3d').result,48);
  assert.equal(run('vectors-3d',{c:'2 3 0'}).result,0);
  assert.deepEqual(run('three-planes').result,[[1,2,3]]);
  assert.deepEqual(run('three-planes',{c:'2 3 0'}).result,[]);
  assert.throws(()=>run('three-planes',{a:'0 0 0'}),core.InputError);
  assert.throws(()=>run('three-planes',{a:'1 2'}),core.InputError);
  assert.throws(()=>run('vectors-3d',{c:'1 2 101'}),core.InputError);
});

test('orientation, line and closed-segment degeneracies',()=>{
  assert.equal(solve('orientation',[[0,0],[0,1],[2,0]]),-1);
  assert.equal(solve('orientation',[[1,1],[1,1],[1,2]]),0);
  const [A,B,C]=solve('line-equation',[[2,-4],[2,6]]);
  near(2*A+B+C,0);
  assert.deepEqual(solve('line-intersection',[[0,0],[1,0],[0,1],[1,1]]),[]);
  assert.deepEqual(solve('line-intersection',[[0,0],[1,0],[2,1],[2,-1]]),[[2,0]]);
  for(const [p,out] of [
    [[[3,0],[0,0],[2,0],[4,0]],[[2,0],[3,0]]],
    [[[0,0],[0,1],[0,2],[0,3]],[]],
    [[[0,0],[1,1],[1,1],[2,0]],[[1,1]]],
    [[[0,0],[0,0],[-1,0],[1,0]],[[0,0]]],
    [[[0,0],[1,1],[0,1],[1,0]],[[0.5,0.5]]],
  ]) {
    assert.equal(solve('segment-intersection',p),out.length>0);
    assert.deepEqual(solve('segment-overlap',p),out);
    assert.equal(solve('segment-sweep',p)[0]>=0,out.length>0);
  }
  assert.throws(()=>solve('line-equation',[[0,1],[0,1]]),core.InputError);
});

test('circle intersections, tangency, concentric circles and support sets',()=>{
  for(const [d,count] of [[1,0],[2,1],[4,2],[6,1],[7,0]]) {
    const p=[[0,0],[d,0]];
    const cuts=solve('circle-circle',p,{r:4,s:2});
    assert.equal(cuts.length,count);
    for(const q of cuts) { near(distance(q,p[0]),4); near(distance(q,p[1]),2); }
  }
  assert.equal(solve('circle-circle',[[1,2],[1,2]],{r:3,s:3}),null);
  assert.deepEqual(solve('circle-circle',[[1,2],[1,2]],{r:3,s:4}),[]);
  for(const [d,count] of [[1,0],[2,1],[4,2],[6,3],[7,4]]) {
    const p=[[0,0],[d,0]];
    const tangents=solve('circle-tangents',p,{r:4,s:2});
    assert.equal(tangents.length,count);
    for(const [a,b] of tangents) {
      near(distance(a,p[0]),4); near(distance(b,p[1]),2);
      near(a[0]*(b[0]-a[0])+a[1]*(b[1]-a[1]),0);
    }
  }
  assert.equal(solve('circle-line',[[0,0],[-1,2],[1,2]],{r:2}).length,1);
  assert.equal(solve('circle-line',[[0,0],[-1,3],[1,3]],{r:2}).length,0);
  near(solve('minimum-circle',square)[1],Math.sqrt(8));
  near(solve('minimum-circle',[[1,0],[3,0],[5,0]])[1],2);
  near(solve('minimum-circle',[[4,5]])[1],0);
});

test('convex, lattice, slab and planar subdivision queries include boundaries',()=>{
  assert.equal(solve('pick',square),9);
  assert.equal(solve('pick',[...square].reverse()),9);
  assert.equal(solve('lattice-scan',square,{den:2}),9);
  assert.equal(solve('lattice-scan',[[1,1],[5,1],[5,5],[1,5]],{den:2}),4);
  assert.equal(run('vertical-decomposition').result,26);
  assert.throws(()=>solve('pick',[[0,0],[1,1],[0,1],[1,0]]),core.InputError);
  assert.throws(()=>solve('convex-location',[...square].reverse()),core.InputError);
  for(let x=-3;x<=3;x++) for(let y=-3;y<=3;y++) {
    const radius=Math.max(Math.abs(x),Math.abs(y));
    assert.equal(solve('convex-location',square,{x,y}),radius<=2);
    const region=solve('planar-location',square,{x,y});
    if(radius>2) assert.equal(region,0);
    else if(radius===2||x===y) assert.equal(region,-1);
    else assert.equal(region,y<x?1:2);
  }
  assert.equal(solve('planar-faces',square).length,2);
  assert.equal(solve('planar-faces',square,{edges:'[[0,1],[1,2],[2,3]]'}).length,0);
  assert.throws(()=>solve('planar-faces',square,{edges:'[[0,1],[0,2],[1,3]]'}),core.InputError);
  near(area(solve('minkowski',square,{other:JSON.stringify(square)})),64);
});

test('clipped regions, partition area and Delaunay safeguards',()=>{
  near(area(run('half-planes').result),40);
  assert.deepEqual(solve('half-planes',[[0,2],[1,2],[1,0],[0,0]]),[]);
  const sites=[[-2,0],[2,0]];
  const polys=solve('voronoi',sites);
  for (const polygon of polys) near(area(polygon),200);
  near(run('voronoi').result.map(area).reduce((a,b)=>a+b),400);
  assert.throws(()=>solve('delaunay',square),core.InputError);
  assert.equal(run('delaunay').result.length,4);
  assert.equal(solve('delaunay',[[0,0],[2,0],[0,2]]).length,1);
});

test('seeded pair and lower-envelope queries agree with exhaustive search',()=>{
  let seed=247;
  const random=()=>{seed=seed*16807%2147483647; return seed%17-8;};
  for(let it=0;it<35;it++) {
    const p=Array.from({length:9},()=>[random(),random()]);
    let nearest=Infinity,diameter=0;
    p.forEach(([x,y],i)=>p.slice(i+1).forEach(([u,v])=>{
      nearest=Math.min(nearest,Math.hypot(x-u,y-v));
      diameter=Math.max(diameter,Math.abs(x-u)+Math.abs(y-v));
    }));
    near(solve('closest-pair',p),nearest);
    assert.equal(solve('manhattan',p),diameter);
    for(const x of [-10,-1,0,random(),10]) {
      const best=Math.min(...p.map(([m,b])=>m*x+b));
      for(const id of ['li-chao','convex-hull-trick']) assert.equal(solve(id,p,{x}),best);
    }
  }
});

