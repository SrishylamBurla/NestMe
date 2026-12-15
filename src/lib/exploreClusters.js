// Group markers by pixel distance at the current map zoom.
// Return all member listings, including multiple listings at identical coordinates.
export function groupProjectedPoints(points, radius = 78) {
  const parents = points.map((_,i)=>i);
  const root = i => { while (parents[i]!==i) {parents[i]=parents[parents[i]];i=parents[i];} return i; };
  const cells = new Map();
  points.forEach((p,i)=>{
    const x=Math.floor(p.x/radius), y=Math.floor(p.y/radius);
    for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) {
      for(const j of cells.get(`${x+dx},${y+dy}`)||[]) {
        const other=points[j];
        if ((p.x-other.x)**2+(p.y-other.y)**2<=radius**2) parents[root(i)]=root(j);
      }
    }
    const key=`${x},${y}`;
    if(!cells.has(key)) cells.set(key,[]);
    cells.get(key).push(i);
  });
  const groups=new Map();
  points.forEach((p,i)=>{
    const key=root(i);
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(p);
  });
  return [...groups.values()];
}
