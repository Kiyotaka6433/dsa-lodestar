import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../media/visualizer.js';

const run = (id, input) => core.runAlgorithm(id, input);
const result = (id, input) => run(id, input).result;
const encode = JSON.stringify;
const sum = values => values.reduce((s, x) => s + x, 0);
const array = (n, make) => Array.from({length:n}, (_,i) => make(i));
let seed = 52981;
const random = n => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(seed * n / 4294967296);
};

test('partition and Knuth optimizations agree with exhaustive splits on small inputs', () => {
  function partition(a, k) {
    if (k === 1) return sum(a) ** 2;
    let best = Infinity;
    for (let i = 1; i <= a.length-k+1; i++) {
      best = Math.min(best, sum(a.slice(0,i)) ** 2 + partition(a.slice(i), k-1));
    }
    return best;
  }
  const merge = a => {
    if (a.length === 1) return 0;
    let best = Infinity;
    for (let k=1;k<a.length;k++)
      best = Math.min(best, sum(a) + merge(a.slice(0,k)) + merge(a.slice(k)));
    return best;
  };
  for (let trial = 0; trial < 30; trial++) {
    const n = 1 + random(8);
    const a = array(n, () => trial % 5 ? random(6) : 0);
    const nums = encode(a);
    for (let k = 1; k <= n; k++)
      assert.equal(result('divide-conquer-dp', {nums,k}), partition(a,k), nums);
    assert.equal(result('knuth-dp', {nums}), merge(a));
  }
  assert.throws(() => run('divide-conquer-dp', {nums:'1 2',k:3}),core.InputError);
  assert.throws(() => run('knuth-dp', {nums:'1 -1'}),core.InputError);
  assert.throws(() => run('knuth-dp', {nums:'1001'}),core.InputError);
});

test('domino profiles, digit prefixes and zero rectangles agree with enumeration', () => {
  for (const [rows,cols,count] of [[1,1,0],[1,2,1],[2,2,2],[2,4,5],[3,4,11],[4,3,11],[4,4,36],[5,5,0],[6,6,6728]])
    assert.equal(result('profile-tiling',{rows,cols}),count);
  for (const n of [0,1,10,75,302]) {
    for (let target = 0; target <= 14; target++) {
      const expected = array(n+1, i => i).filter(i => sum([...String(i)].map(Number)) === target).length;
      assert.equal(result('digit-dp',{n,target}),expected);
    }
  }
  assert.equal(result('digit-dp',{n:999999,target:54}),1);
  for (let mask = 0; mask < 64; mask++) {
    const edges = [];
    let best = 0;
    for (let i = 0; i < 6; i++) if (mask & (1 << i)) edges.push([Math.floor(i/3),i%3]);
    for (let t=0;t<2;t++) for (let b=t;b<2;b++)
      for (let l=0;l<3;l++) for (let r=l;r<3;r++) {
        if (!edges.some(([i,j]) => i>=t && i<=b && j>=l && j<=r))
          best = Math.max(best, (b-t+1)*(r-l+1));
      }
    assert.equal(result('zero-rectangle',{rows:2,cols:3,edges:encode(edges)}),best);
  }
  assert.throws(()=>run('zero-rectangle',{rows:1,cols:1,edges:'[[0,1]]'}),core.InputError);
});

test('sqrt tree handles every interval through sixteen entries including padded blocks', () => {
  for (let n=1;n<=16;n++) {
    const a=array(n,i=>i%2?-i:i+1);
    for (let l=0;l<n;l++) for (let r=l;r<n;r++)
      assert.equal(result('sqrt-tree',{nums:encode(a),l,r}),sum(a.slice(l,r+1)),encode({n,l,r}));
  }
});

test('lazy range updates, historical persistent roots and Fenwick edits match plain arrays', () => {
  for (let trial=0;trial<32;trial++) {
    const n=1+random(16),a=array(n,()=>random(31)-15);
    const nums=encode(a),l=random(n),r=l+random(n-l);
    const updates=array(4,()=>random(11)-5),deltas=encode(updates);
    const at=array(4,()=>random(n)),positions=encode(at);
    const plain=a.slice();
    const pointInput={nums,l,r,deltas,positions};
    for (let version=0;version<=updates.length;version++) {
      if (version) plain[at[version-1]]+=updates[version-1];
      assert.equal(result('persistent-tree',{...pointInput,version}),sum(plain.slice(l,r+1)));
    }
    assert.equal(result('fenwick-updates',pointInput),sum(plain.slice(l,r+1)));
    const ranges=at.map(i=>[i,i+random(n-i)]);
    ranges.forEach(([x,y],j)=>{ for(let i=x;i<=y;i++) a[i]+=updates[j]; });
    assert.equal(result('lazy-segment-tree',{nums,l,r,deltas,edges:encode(ranges)}),sum(a.slice(l,r+1)));
  }
  const trace=run('lazy-segment-tree',{nums:'1 2 3 4',l:1,r:2,edges:'[[0,3]]',deltas:'5'});
  assert.equal(trace.result,15);
  assert.equal(trace.steps[0].view[0].nodes[0].v,'10');
  assert.equal(trace.steps[1].view[0].nodes[0].v,'30');
  const push=core.byId.get('lazy-segment-tree').code.tags.get('push');
  assert.ok(trace.steps.some(s=>s.line===push));
  assert.throws(()=>run('persistent-tree',{version:4}),core.InputError);
  assert.throws(()=>run('lazy-segment-tree',{edges:'[[2,1]]',deltas:'0'}),core.InputError);
  assert.throws(()=>run('fenwick-updates',{positions:'0 9 1'}),core.InputError);
});

test('rolling back unions agrees with rebuilding each time slice, even with repeated edges', () => {
  for(let trial=0;trial<24;trial++) {
    const n=1+random(6),times=1+random(8);
    const edges=array(8,()=>[random(n),random(n)]);
    const spans=edges.map(()=>{ const l=random(times); return [l,l+random(times-l)]; });
    const expect=array(times,t=>{
      const groups=array(n,i=>i);
      edges.forEach(([a,b],i)=>{
        if (spans[i][0]<=t && t<=spans[i][1]) {
          const old=groups[b],next=groups[a];
          for(let j=0;j<n;j++) if(groups[j]===old) groups[j]=next;
        }
      });
      return new Set(groups).size;
    });
    const trace=run('offline-deletion',{n,times,edges:encode(edges),spans:encode(spans)});
    assert.deepEqual(trace.result,expect);
    assert.equal(Object.fromEntries(trace.steps.at(-1).vars).count,String(n));
  }
  assert.deepEqual(result('offline-deletion',{n:3,times:2,edges:'[]',spans:'[]'}),[3,3]);
  assert.throws(()=>run('offline-deletion',{spans:'[]'}),core.InputError);
});

test('linear probing wraps, repeated keys do not consume slots and unlinking handles endpoints', () => {
  assert.deepEqual(result('hash-probing',{nums:'-1 3 7 3',m:4}),[3,7,null,-1]);
  assert.deepEqual(result('hash-probing',{nums:'2 2',m:1}),[2]);
  assert.equal(result('hash-probing',{nums:'2 4',m:1}),null);
  for (const a of [[2],[1,2],[4,2,1,1,5]]) a.forEach((_,index)=>{
    const trace=run('doubly-linked-list',{nums:encode(a),index});
    assert.deepEqual(trace.result,a.filter((_,i)=>i!==index));
    const last=trace.steps.at(-1),vars=Object.fromEntries(last.vars);
    const forward=last.view[2].a.map(Number),reverse=last.view[1].a.map(Number);
    assert.equal(forward[index],-1);
    assert.equal(reverse[index],-1);
    if(a.length===1) assert.equal(vars.head, '-1');
    for(let i=0;i<a.length;i++) if(forward[i]>=0) assert.equal(reverse[forward[i]],i);
  });
});

test('AVL rotations preserve BST order and stored heights, seeded meld heaps drain in sorted order', () => {
  const examples=[[1],[1,1],[1,2,3],[3,2,1],[3,1,2],[1,3,2],...array(30,()=>array(14,()=>random(40)-20))];
  for(const a of examples) {
    const nums=encode(a);
    const {nodes,root}=result('avl',{nums}),seen=new Set();
    function visit(i,lo,hi) {
      if(i<0) return 0;
      assert.ok(!seen.has(i));
      seen.add(i);
      const {x,l,r,h}=nodes[i];
      assert.ok(lo<x&&x<hi);
      const lh=visit(l,lo,x),rh=visit(r,x,hi);
      assert.ok(Math.abs(lh-rh)<=1);
      assert.equal(h,1+Math.max(lh,rh));
      return h;
    }
    visit(root,-Infinity,Infinity);
    assert.equal(seen.size,new Set(a).size);
    assert.equal(nodes.length,seen.size);
    const trace=run('randomized-heap',{nums,seed:1+random(100000)});
    assert.deepEqual(trace.result,a.slice().sort((x,y)=>x-y));
    const push=core.byId.get('randomized-heap').code.tags.get('push');
    for (const s of trace.steps.filter(s=>s.line===push)) {
      const tree=s.view[0];
      for(const edge of tree.edges) assert.ok(Number(tree.nodes[edge.a].v)<=Number(tree.nodes[edge.b].v));
    }
  }
});

test('Mo query answers and rectangular Fenwick sums preserve input order and boundaries',()=>{
  for(let trial=0;trial<24;trial++) {
    const n=1+random(22),a=array(n,()=>random(5)-2);
    const queries=array(8,()=>{const i=random(n); return [i,i+random(n-i)];});
    const expected=queries.map(([l,r])=>new Set(a.slice(l,r+1)).size);
    const trace=run('mos-algorithm',{nums:encode(a),edges:encode(queries)});
    assert.deepEqual(trace.result,expected);
    for(const s of trace.steps.slice(0,-1)) {
      const {l,r,count}=Object.fromEntries(s.vars);
      assert.equal(Number(count),new Set(a.slice(+l,+r+1)).size);
    }

    const rows=random(6)+1,cols=random(6)+1;
    const edges=array(8,()=>[random(rows),random(cols)]),deltas=array(8,()=>random(31)-15);
    const top=random(rows),left=random(cols),bottom=top+random(rows-top),right=left+random(cols-left);
    const answer=sum(edges.map(([i,j],k)=>i>=top&&i<=bottom&&j>=left&&j<=right?deltas[k]:0));
    assert.equal(result('fenwick-2d',{rows,cols,edges:encode(edges),deltas:encode(deltas),
      corners:encode([[top,left],[bottom,right]])}),answer);
  }
  assert.deepEqual(result('mos-algorithm',{edges:'[]'}),[]);
  assert.throws(()=>run('mos-algorithm',{edges:'[[4,2]]'}),core.InputError);
  assert.throws(()=>run('fenwick-2d',{corners:'[[1,2]]'}),core.InputError);
  assert.throws(()=>run('fenwick-2d',{corners:'[[2,1],[1,4]]'}),core.InputError);
});

test('Smith, Johnson and deadline admission match exhaustive small schedules',()=>{
  for(let n=1;n<=6;n++) for(let trial=0;trial<6;trial++) {
    const jobs=array(n,()=>[1+random(8),1+random(12)]);
    let leastWait=Infinity,earliest=Infinity,mostOnTime=0;
    function visit(mask,a,b,wait,onTime) {
      if(mask===(1<<n)-1) {
        leastWait=Math.min(leastWait,wait);
        earliest=Math.min(earliest,b);
        mostOnTime=Math.max(mostOnTime,onTime);
        return;
      }
      for(let i=0;i<n;i++) if(!(mask&(1<<i))) {
        const [x,y]=jobs[i];
        visit(mask|(1<<i),a+x,Math.max(a+x,b)+y,wait+a*y,onTime+Number(a+x<=y));
      }
    }
    visit(0,0,0,0,0);
    const input={edges:encode(jobs)};
    assert.equal(result('smith-rule',input),leastWait);
    assert.equal(result('johnson-rule',input),earliest);
    const accepted=result('deadline-admission',input);
    assert.equal(new Set(accepted).size,mostOnTime);
    assert.equal(accepted.length,mostOnTime);
    let elapsed=0;
    for(const id of accepted) {
      elapsed+=jobs[id][0];
      assert.ok(elapsed<=jobs[id][1]);
    }
  }
  assert.deepEqual(result('deadline-admission',{edges:'[[6,2],[4,1]]'}),[]);
  assert.throws(()=>run('smith-rule',{edges:'[[1,0]]'}),core.InputError);
  assert.throws(()=>run('johnson-rule',{edges:'[]'}),core.InputError);
});


