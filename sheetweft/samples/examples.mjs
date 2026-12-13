// Original vector stationery. Run from the repository root with node sheetweft/samples/examples.mjs.
import {PDFDocument,StandardFonts,rgb} from "pdf-lib";
import {writeFileSync,mkdirSync} from "node:fs";
const dir="sheetweft/public/examples/";
mkdirSync(dir,{recursive:true});
const cases=[
 ["Poppy","#fff0d0","#173e2b","#f43e17","#d12c18","#1d2617",6,46,46],
 ["Daisy","#203f30","#ffefc1","#ffefc7","#f5d284","#ed9827",13,48,21],
 ["Cosmos","#f5afbf","#522040","#be1641","#931945","#fbcb40",8,48,34],
 ["Flax","#ffe586","#152758","#3d56d5","#2836a3","#ebefff",5,46,42],
 ["Aster","#28215c","#f7d9b8","#e7b1fa","#bb8dde","#fa883d",15,48,19],
];
const toColor=hex=>rgb(...[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255));
const w=252,h=144;
for(const side of ["front","back"]){
 const doc=await PDFDocument.create();
 doc.setAuthor("SheetWeft");doc.setTitle("Field studies - sample "+side+"s");doc.setCreator("SheetWeft");doc.setProducer("SheetWeft");
 const plain=await doc.embedFont(StandardFonts.Helvetica),headline=await doc.embedFont(StandardFonts.TimesRomanBold),strong=await doc.embedFont(StandardFonts.HelveticaBold);
 for(const [i,[name,bg,ink,petal,shade,dot,count,radius,width]]of cases.entries()){
   const p=doc.addPage([w,h]);
   const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="252" height="144" viewBox="0 0 252 144">`];
   function rect(x,y,width,height,fill){
     parts.push(`<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`);
     p.drawRectangle({x,y:h-y-height,width,height,color:toColor(fill)})
   }
   function type(s,x,y,size,f=plain,color=ink){
    parts.push(`<text x="${x}" y="${y}" font-size="${size}" font-family="${f===headline?"Georgia,Times New Roman,serif":"Arial,sans-serif"}" font-weight="${f===plain?"normal":"bold"}" fill="${color}">${s}</text>`);
    p.drawText(s,{x,y:h-y,size,font:f,color:toColor(color)})
   }
   function circle(x,y,r,fill){
     parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`);
     p.drawCircle({x,y:h-y,size:r,color:toColor(fill)})
   }
   function path(d,fill){
    parts.push(`<path d="${d}" fill="${fill}"/>`);
    p.drawSvgPath(d,{x:0,y:h,color:toColor(fill)})
   }
   function flower(cx,cy,scale=1){
    const point=(a,length,lateral)=>[cx+scale*(Math.cos(a)*length-Math.sin(a)*lateral),cy+scale*(Math.sin(a)*length+Math.cos(a)*lateral)].map(x=>x.toFixed(2)).join(" ");
    for(let n=0;n<count;n++){
     const a=(n/count+.085*i)*Math.PI*2;
     const r=radius*(.94+.115*Math.cos(n*3.7)+.022*n/count);
     const u=width*(.89+.13*Math.sin(1.28*n));
     const m=Math.min(1,7/count);
     path("M "+point(a,0,0)+" C "+point(a,r*.42,-u*.39)+" "+point(a,r*.77,-u*.69)+" "+point(a,r,-u*.19)+" C "+point(a,r*1.09,-u*.03)+" "+point(a,r*.92,u*.48)+" "+point(a,r*.8,u*.44)+" C "+point(a,r*.61,u*.5)+" "+point(a,r*.29,u*.14)+" "+point(a,0,0)+" Z",n%4===0?shade:petal)
    }
    circle(cx,cy,scale*(count>9?13:10),dot);
    for(let j=0;j<12;j++){
     const angle=j*Math.PI/6;
     circle(cx+Math.cos(angle)*scale*8,cy+Math.sin(angle)*scale*8,.83*scale,ink)
    }
   }
   rect(0,0,w,h,bg);
   if(side==="front"){
    type("FIELD  STUDIES    /    0"+(i+1),15,21,7.5,strong);
    type(name,14,80,name.length>=6?33:36,headline);
    type("BOTANICAL  SERIES",15,128,7.6,strong);
    const stem=(i===1||i===4)?"#b2d98d":"#23613f";
    path("M 190 58 C 174 99 158 122 164 144 L 168 144 C 160 119 187 89 194 63 Z",stem);
    path("M 167 136 C 176 120 196 105 221 106 C 212 127 193 131 167 136 Z",stem);
    path("M 166 134 C 150 129 136 114 138 94 C 155 100 166 113 166 134 Z",stem);
    flower(190,58);
   }else{
    type("FIELD  STUDIES",14,21,7.8,strong);
    type("0"+(i+1)+"  /  05",210,21,7.4,strong);
    rect(14,30,224,.6,ink);
    type(name,14,65,26,headline);
    type("COLLECTION  NO.  0"+(i+1),15,80,7.5,strong);
    rect(15,101,145,.5,ink);rect(15,120,145,.5,ink);
    flower(204,85,.62)
   }
   parts.push("</svg>");
   writeFileSync(dir+side+"-"+i+".svg",parts.join("\n"))
 }
 writeFileSync(dir+side+"s.pdf",await doc.save())
}