export const SENDER_PHONE = "72511952";

export const loadLabelLogo=()=>new Promise((resolve,reject)=>{
  const img=new Image();
  img.onload=()=>resolve(img);img.onerror=reject;
  img.src=new URL("/thawb-logo.png",window.location.origin).href;
});
const drawLabelText=(ctx,text,x,y,size,{weight=700,align="right",direction="rtl",color="#111",maxWidth}={})=>{
  ctx.save();ctx.fillStyle=color;ctx.font=`${weight} ${size}px Arial, Tahoma, sans-serif`;
  ctx.textAlign=align;ctx.textBaseline="alphabetic";ctx.direction=direction;
  ctx.fillText(String(text??"--"),x,y,maxWidth);ctx.restore();
};

function startLabel(canvas, logo) {
  canvas.width = 768;
  canvas.height = 1152;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,768,1152);ctx.strokeStyle="#111";ctx.lineWidth=4;ctx.strokeRect(2,2,764,1148);
  const line=(x1,y1,x2,y2,width=3)=>{ctx.beginPath();ctx.lineWidth=width;ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
  ctx.drawImage(logo,319,14,130,130);line(0,154,768,154,5);
  return {ctx, line};
}

export const ORDER_TYPES_EN=["Cotton Full","Full Leather","Cotton & Leather","Hoodie","Mix"];
export const ORDER_TYPES_AR=["قطن كامل","جلد كامل","قطن وجلد","هودي","مكس"];

function digits(value) {
  return value.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));
}

function phoneNumber(value) {
  return digits(value.trim()).replace(/[\s()-]/g, "");
}

export function shippingDetails(draft) {
  return {
    id: draft.id.trim(),
    phone: phoneNumber(draft.phone),
    senderPhone: phoneNumber(draft.senderPhone),
    deliveryArea: draft.deliveryArea.trim().replace(/\s+/g, " "),
    deliveryPaid: draft.deliveryPaid,
    customer: draft.customer.trim(),
    jackets: digits(draft.jackets.trim()),
    orderType: draft.orderType.trim(),
  };
}

export function invalidShippingField(label) {
  const phone = /^\+?\d{7,15}$/;
  if (!label.id) return "id";
  if (!phone.test(label.phone)) return "phone";
  if (!phone.test(label.senderPhone)) return "senderPhone";
  if (!label.deliveryArea) return "deliveryArea";
  if (label.jackets && !/^[1-9]\d*$/.test(label.jackets)) return "jackets";
  if (typeof label.deliveryPaid !== "boolean") return "deliveryPaid";
  return null;
}

// Share the warehouse PDF layout with the standalone preview, PDF and printer.
export function renderShippingLabel(o, logo, rtl, canvas = document.createElement("canvas")) {
  const {ctx,line}=startLabel(canvas,logo);

  drawLabelText(ctx,"رقم الطلب",728,188,18,{maxWidth:220});
  drawLabelText(ctx,"ORDER NUMBER",40,188,16,{align:"left",direction:"ltr",color:"#4B5563",maxWidth:220});
  drawLabelText(ctx,(o.id||"").toUpperCase(),384,246,52,{weight:900,align:"center",direction:"ltr",maxWidth:680});
  line(0,272,768,272);

  drawLabelText(ctx,"اسم المستلم",728,308,18,{maxWidth:260});
  drawLabelText(ctx,"RECEIVER",40,308,16,{align:"left",direction:"ltr",color:"#4B5563",maxWidth:220});
  drawLabelText(ctx,o.customer||"--",384,372,36,{weight:800,align:"center",direction:"rtl",maxWidth:688});
  line(0,404,768,404);line(384,404,384,544,2);

  drawLabelText(ctx,"رقم المستلم",728,440,17,{maxWidth:250});
  drawLabelText(ctx,"رقم المرسل",344,440,17,{maxWidth:250});
  drawLabelText(ctx,o.phone||"--",576,504,30,{weight:900,align:"center",direction:"ltr",maxWidth:330});
  drawLabelText(ctx,(o.senderPhone ?? SENDER_PHONE) || "--",192,504,30,{weight:900,align:"center",direction:"ltr",maxWidth:330});
  line(0,544,768,544);

  drawLabelText(ctx,"منطقة التوصيل",728,584,18,{maxWidth:280});
  drawLabelText(ctx,"DELIVERY AREA",40,584,16,{align:"left",direction:"ltr",color:"#4B5563",maxWidth:250});
  drawLabelText(ctx,o.deliveryArea||"--",384,662,40,{weight:900,align:"center",direction:/^[^\p{L}]*[a-z]/iu.test(o.deliveryArea)?"ltr":"rtl",maxWidth:688});
  line(0,700,768,700);line(250,700,250,842,2);

  const orderType=o.orderType?(rtl?ORDER_TYPES_AR[ORDER_TYPES_EN.indexOf(o.orderType)]||o.orderType:o.orderType):(rtl?"غير محدد":"Not set");
  drawLabelText(ctx,"عدد الجاكيتات",224,742,17,{maxWidth:200});
  drawLabelText(ctx,o.jackets === "" ? "--" : o.jackets || 0,125,810,38,{weight:900,align:"center",direction:"ltr",maxWidth:210});
  drawLabelText(ctx,"نوع الطلب",728,742,17,{maxWidth:220});
  drawLabelText(ctx,orderType,509,810,28,{weight:900,align:"center",direction:rtl?"rtl":"ltr",maxWidth:470});
  line(0,842,768,842);
  drawLabelText(ctx,o.deliveryPaid===null?"--":o.deliveryPaid===false?"التوصيل غير مدفوع":"التوصيل مدفوع",384,877,28,{weight:900,align:"center",maxWidth:688});
  drawLabelText(ctx,o.deliveryPaid===null?"--":o.deliveryPaid===false?"DELIVERY UNPAID":"DELIVERY PAID",384,903,18,{weight:800,align:"center",direction:"ltr",maxWidth:688});

  if (!o.id) return canvas;
  const safe=(o.id||"ORDER").toUpperCase().replace(/[^0-9A-Z.-]/g,"").slice(0,20)||"ORDER";
  const units=[];const narrow=2,wide=5,gap=3;
  for(let i=0;i<safe.length;i++){
    const pat=safe.charCodeAt(i)%2===0?[wide,narrow,wide,narrow,narrow]:[narrow,wide,narrow,wide,narrow];
    for(let j=0;j<pat.length;j++)units.push({bar:j%2===0,width:pat[j],gap:j%2===1?gap:0});
    units.push({bar:false,width:gap,gap:0});
  }
  const totalUnits=units.reduce((sum,u)=>sum+u.width+u.gap,0);const scale=Math.min(2.4,610/totalUnits);
  let bx=(768-totalUnits*scale)/2;ctx.fillStyle="#000";
  units.forEach(u=>{if(u.bar)ctx.fillRect(bx,914,u.width*scale,116);bx+=(u.width+u.gap)*scale;});
  drawLabelText(ctx,(o.id||"").toUpperCase(),384,1072,22,{weight:900,align:"center",direction:"ltr",maxWidth:650});
  return canvas;
}
