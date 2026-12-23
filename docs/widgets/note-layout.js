  function noteLayout(count, edges, aspect, three=false){
    if(count<2)return count?[{x:0,y:0,z:0}]:[];
    // Compact adjacency lists. Walk each connected component without recursion,
    // so even a chain of 100,000 notes is safe.
    function adjacency(){
      const start=new Uint32Array(count+1),near=new Uint32Array(edges.length*2);
      for(let i=0;i<edges.length;i++){
        start[edges[i][0]]++;start[edges[i][1]]++;
      }
      for(let i=1;i<=count;i++)start[i]+=start[i-1];
      for(let i=0;i<edges.length;i++){
        const a=edges[i][0],b=edges[i][1];
        near[--start[a]]=b;near[--start[b]]=a;
      }
      return {start,near};
    }
    const {start,near}=adjacency();

    function walk(){
      const stack=new Uint32Array(count),order=new Uint32Array(count),seen=new Uint8Array(count);
      let top=0,pos=0;
      for(let root=0;root<count;root++){
        if(seen[root])continue;
        seen[root]=1;stack[top++]=root;
        while(top){
          const i=stack[--top];
          order[pos++]=i;
          for(let k=start[i];k<start[i+1];k++){
            const j=near[k];
            if(!seen[j]){seen[j]=1;stack[top++]=j;}
          }
        }
      }
      return order;
    }
    const order=walk();

    // Bisect the available space in traversal order. Each branch occupies
    // nearby cells. A seeded jitter keeps the cloud organic and repeatable.
    const X=new Float64Array(count),Y=new Float64Array(count),Z=new Float64Array(count);
    const box=[1,1,three?1:0],centre=[0,0,0];
    const scale=three?Math.cbrt(count):Math.sqrt(count);
    const stretch=three?1:Math.sqrt(aspect/1.45);
    let seed=17;
    function coordinate(axis){
      seed=Math.imul(seed,1664525)+1013904223|0;
      return centre[axis]+box[axis]*seed/0x100000000*1.5;
    }
    function scatter(first,n,axis){
      if(n===1){
        const x=coordinate(0),y=coordinate(1),z=coordinate(2);
        // Map the outer faces of the box to a disc or ball.
        const r=scale*Math.sqrt(Math.max(x*x,y*y,z*z)/(x*x+y*y+z*z||1));
        const i=order[first];
        X[i]=r*x*stretch;Y[i]=r*y/stretch;Z[i]=r*z;
        return;
      }
      const next=(axis+1)%(three?3:2),half=n>>1;
      const size=box[axis],mid=centre[axis];
      box[axis]=size*half/n;
      centre[axis]=mid-size+box[axis];
      scatter(first,half,next);
      centre[axis]=mid+box[axis];
      box[axis]=size-box[axis];
      scatter(first+half,n-half,next);
      box[axis]=size;centre[axis]=mid;
    }
    scatter(0,count,0);

    // Pull hubs towards their neighbours. On large graphs this single
    // linear pass replaces all-pairs forces and iterative convergence.
    function pull(){
      for(let i=0;i<count;i++){
        const degree=start[i+1]-start[i];
        if(!degree)continue;
        let dx=0,dy=0,dz=0;
        for(let k=start[i];k<start[i+1];k++){
          const j=near[k];
          dx+=X[j]-X[i];dy+=Y[j]-Y[i];dz+=Z[j]-Z[i];
        }
        const weight=.92/(degree+2);
        X[i]+=dx*weight;Y[i]+=dy*weight;Z[i]+=dz*weight;
      }
    }
    pull();

    if(count<=32){
      // With a small set, briefly relax the cloud in all active dimensions.
      const dx=new Float64Array(count),dy=new Float64Array(count),dz=new Float64Array(count);
      function force(i,j,spring){
        const x=X[i]-X[j],y=Y[i]-Y[j],z=Z[i]-Z[j];
        const d2=x*x+y*y+z*z+.0001;
        const f=spring ? .28*(1.2/Math.sqrt(d2)-1) : .08/d2+Math.max(0,1.3/Math.sqrt(d2)-1)*.45;
        dx[i]+=x*f;dy[i]+=y*f;dz[i]+=z*f;
        dx[j]-=x*f;dy[j]-=y*f;dz[j]-=z*f;
      }
      for(let step=0;step<80;step++){
        for(let i=0;i<count;i++){
          dx[i]=-.06*X[i]/stretch;dy[i]=-.06*Y[i]*stretch;dz[i]=-.06*Z[i];
          for(let j=0;j<i;j++)force(i,j,false);
        }
        for(const [a,b] of edges)force(a,b,true);
        for(let i=0;i<count;i++){
          const k=Math.min(1,(80-step)*.005/Math.sqrt(dx[i]*dx[i]+dy[i]*dy[i]+dz[i]*dz[i]));
          X[i]+=dx[i]*k;Y[i]+=dy[i]*k;Z[i]+=dz[i]*k;
        }
      }
    }
    const points=new Array(count);
    for(let i=0;i<count;i++)points[i]={x:X[i]*150,y:Y[i]*(three?150:104),z:three?Z[i]*150:0};
    return points;
  }
