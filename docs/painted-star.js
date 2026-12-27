// Lodestar home playground. The star is the goal. This board never writes lesson progress.
(() => {
  let library;
  function three() {
    if (!library) library=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='three.min.js';
      script.onload=()=>resolve(window.THREE);
      script.onerror=()=>{library=null;reject(new Error('Three.js unavailable'));};
      document.head.append(script);
    });
    return library;
  }

  window.createPathBoard=({el,button})=>{
    const width=9,height=7,total=width*height;
    const start=width*5,goal=width+8;
    const cells=Array.from({length:total},(_,i)=>i);
    const walls=new Set([2,6,11,15,20,22,23,24,29,34,37,38,40,41,43,49,52,56,57]);
    const editable=i=>i>=0 && i<total && i!==start && i!==goal;
    function shortest(){
      const parent=new Map([[start,-1]]), queue=[start];
      for(const i of queue){
        if(i===goal)break;
        for(const j of [i+1,i-width,i-1,i+width]){
          if(j<0||j>=total||Math.abs(j%width-i%width)>1||walls.has(j)||parent.has(j))continue;
          parent.set(j,i);queue.push(j);
        }
      }
      const path=[];
      if(parent.has(goal))for(let j=goal;j!==-1;j=parent.get(j))path.push(j);
      return path.reverse();
    }
    let route=shortest(),yaw=-.48,tilt=.91,cursor=-1,drag=null,disposed=false,frame=0;
    const status=el('output','route-status');
    status.setAttribute('aria-live','polite');
    const canvas=el('canvas','path-board');
    canvas.tabIndex=0;
    canvas.title='From the red dot to the star. Click a tile to add or remove a wall, or drag to rotate.';
    canvas.setAttribute('aria-describedby','path-keys');
    canvas.setAttribute('aria-label','Shortest path playground. Arrow keys select a tile, Space changes a wall, Q and E rotate.');
    const tip=el('span','route-tip','Tap tiles to change walls · Drag to rotate');
    tip.id='path-keys';
    const shuffle=button('','Shuffle',()=>{
      const previous=[...walls].sort().join();
      for(let attempt=0;attempt<50;attempt++){
        walls.clear();
        for(const i of cells)if(editable(i)&&Math.random()<.29)walls.add(i);
        if(shortest().length&&[...walls].sort().join()!==previous)break;
      }
      if(!shortest().length)walls.clear();
      update();
    });
    const clear=button('','Clear',()=>{walls.clear();update();});
    const reset=button('','Reset view',()=>{yaw=-.48;tilt=.91;paint();});
    const tools=el('div','route-tools',[shuffle,clear,reset]);
    const node=el('section','route-board',[
      el('div','route-head',[el('h3','','Shortest path'),status]),
      el('div','route-stage',[canvas]),el('div','route-foot',[tip,tools])
    ]);
    const ctx=canvas.getContext('2d');
    let render,faces=[];
    function paint(){
      if(disposed||frame||!render)return;
      frame=requestAnimationFrame(()=>{frame=0;if(!disposed)render();});
    }
    function update(){
      route=shortest();
      status.textContent=route.length?(route.length-1)+' moves':'Blocked · remove a wall';
      clear.disabled=!walls.size;
      paint();
    }
    function toggle(i){
      if(!editable(i))return;
      if(walls.has(i))walls.delete(i);else walls.add(i);
      update();
    }
    // Use the actual projected faces for picking, including the sides of raised walls.
    function hit(e){
      const rect=canvas.getBoundingClientRect();
      const x=(e.clientX-rect.left)*canvas.width/rect.width,y=(e.clientY-rect.top)*canvas.height/rect.height;
      for(let i=faces.length-1;i>=0;i--)if(ctx.isPointInPath(faces[i].shape,x,y))return faces[i].id;
      return -1;
    }
    canvas.onpointerdown=e=>{
      if(drag||e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt,moved:false};
    };
    canvas.onpointermove=e=>{
      if(drag){
        if(drag.id!==e.pointerId)return;
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(Math.hypot(dx,dy)>5)drag.moved=true;
        if(!drag.moved)return;
        yaw=drag.yaw+dx*.012;tilt=Math.max(.72,Math.min(1.43,drag.tilt+dy*.009));
        cursor=-1;
      }else cursor=hit(e);
      canvas.style.cursor=drag?'grabbing':editable(cursor)?'pointer':'grab';
      paint();
    };
    canvas.onpointerup=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const click=!drag.moved;
      drag=null;
      if(click)toggle(hit(e));
      canvas.style.cursor='grab';
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onpointerleave=()=>{cursor=-1;paint();};
    canvas.onfocus=()=>{if(cursor<0)cursor=31;paint();};
    canvas.onblur=()=>{cursor=-1;paint();};
    canvas.addEventListener('keydown',()=>{tip.textContent='Arrows move · Space edits · Q/E rotate';});
    canvas.addEventListener('blur',()=>{tip.textContent='Tap tiles to change walls · Drag to rotate';});
    canvas.onkeydown=e=>{
      if(cursor<0)cursor=31;
      const delta={ArrowRight:1,ArrowLeft:-1,ArrowDown:width,ArrowUp:-width}[e.key];
      if(delta){
        const j=cursor+delta;
        if(j>=0&&j<total&&Math.abs(j%width-cursor%width)<=1)cursor=j;
      }else if(e.key===' '||e.key==='Enter')toggle(cursor);
      else if(['q','e'].includes(e.key.toLowerCase()))yaw+=e.key.toLowerCase()==='q'?-.25:.25;
      else return;
      e.preventDefault();e.stopPropagation();paint();
    };

    function init(T){
      if(disposed)return;
      // Orthographic projection keeps every square the same size. Draw the visible
      // faces in depth order with ink outlines so a WebGL context isn't required.
      const model=new T.Group(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,100);
      camera.position.z=25;camera.updateMatrixWorld();
      const vector=new T.Vector3();
      render=()=>{
        const w=canvas.clientWidth,h=canvas.clientHeight;
        if(!w||!h)return;
        const scale=Math.min(devicePixelRatio||1,2);
        canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
        ctx.setTransform(scale,0,0,scale,0,0);
        ctx.lineJoin=ctx.lineCap='round';
        model.rotation.set(tilt,yaw,0,'XYZ');model.updateMatrixWorld();
        const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
        const size=Math.min((w-14)/(width*c+height*s),(h-14)/((height*c+width*s)*Math.sin(tilt)+1.6*Math.cos(tilt)));
        function point(x,y,z){
          vector.set(x,y-.25,z).applyMatrix4(model.matrixWorld).project(camera);
          return [w/2+vector.x*size,h/2-vector.y*size,vector.z];
        }
        function polygon(points,fill,stroke,id){
          const shape=new Path2D();
          for(const [x,y] of points)shape.lineTo(x,y);
          shape.closePath();
          ctx.fillStyle=fill;ctx.fill(shape);
          if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke(shape);}
          if(id!==undefined)faces.push({id,shape});
        }
        faces=[];
        const dark=document.documentElement.dataset.theme!=='light';
        const ink='#1a223b';
        const blocks=cells.map(i=>{
          const x=i%width-4,z=Math.floor(i/width)-3;
          return {i,x,z,depth:point(x,0,z)[2]};
        }).sort((a,b)=>b.depth-a.depth);
        const ring=[[-1,-1],[1,-1],[1,1],[-1,1]];
        polygon(ring.map(([x,z])=>point(x*4.53,-.54,z*3.54)),dark?'#050506':'#cdbda7');
        for(const {i,x,z} of blocks){
          const wall=walls.has(i),y=wall ? .54 : 0;
          const top=ring.map(([a,b])=>point(x+.49*a,y,z+.49*b));
          const base=ring.map(([a,b])=>point(x+.49*a,-.32,z+.49*b));
          for(let k=0;k<4;k++){
            const j=(k+1)%4;
            if(top[k][0]>top[j][0])polygon([base[k],base[j],top[j],top[k]],
              wall?(k%2?'#1a2a92':'#2944b8'):(k%2?'#9c8879':'#c7ad8c'),ink,i);
          }
          let fill=wall?'#506ff1':(dark?'#d4d8de':'#fff6df');
          if(route.includes(i))fill='#ffcd55';
          if(i===cursor&&editable(i))fill=wall?'#ff9067':'#9ccafc';
          polygon(top,fill,wall?ink:'#656277',i);
          const [px,py]=point(x,y,z);
          if(i===start||i===goal){
            const r=size*.35;
            if(i===goal){
              polygon(Array.from({length:10},(_,j)=>{
                const a=j*Math.PI/5-Math.PI/2,l=j%2?r*.48:r;
                return [px+Math.cos(a)*l,py+Math.sin(a)*l];
              }),ink,ink);
            }else{
              ctx.beginPath();ctx.arc(px,py,r*.8,0,Math.PI*2);ctx.fillStyle='#f2542d';ctx.fill();
              ctx.strokeStyle=ink;ctx.stroke();
            }
          }else if(route.includes(i)){
            ctx.beginPath();ctx.arc(px,py,Math.max(1.5,size*.065),0,Math.PI*2);ctx.fillStyle='#925013';ctx.fill();
          }
        }
      };
      paint();
    }
    update();
    const resize=new ResizeObserver(paint);resize.observe(canvas);
    const theme=new MutationObserver(paint);theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    three().then(init).catch(()=>{node.replaceChildren(el('p','','Path board unavailable. Reload to try again.'));});
    return {node,stop(){disposed=true;resize.disconnect();theme.disconnect();cancelAnimationFrame(frame);}};
  };
})();