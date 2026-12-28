// Coordinates supplied in coarse lattice units. Exclude the ghost rim.
export function sampleFine(block,X,Y,Z,out,measure){
 const [w,h,n]=block.shape
 let x=(X-block.origin[0])*2,y=(Y-block.origin[1])*2,z=(Z-block.origin[2])*2
 if(x<2||x>=w-2||y<2||y>=h-2||z<0||z>=n-2)return false
 if(block.solid[(x|0)+w*((y|0)+h*(z|0))]){out.set(0,0,0);return -1}
 const wall=Math.max(0,1-2*z)
 x-=.5;y-=.5;z=Math.max(0,z-.5)
 const base=(x|0)+w*((y|0)+h*(z|0))
 x%=1;y%=1;z%=1
 let u=0,v=0,s=0,p=0,a=0
 for(let k=0;k<8;k++){
 const i=base+(k&1)+(k&2?w:0)+(k&4?w*h:0)
 if(block.solid[i])continue
 const r=(k&1?x:1-x)*(k&2?y:1-y)*(k&4?z:1-z)
 u+=r*block.field[3*i];v+=r*block.field[3*i+1];s+=r*block.field[3*i+2]
 if(measure){p+=r*block.pressure[i];a+=r}
 }
 if(measure)measure.cp=a?p/a:0
 out.set(u*(1-wall)+block.road.ratio*wall,v*(1-wall),s*(1-wall))
 return true
}
