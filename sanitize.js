/* ===================== HARENA – sanering av rapport-HTML =====================
   Stridsrapporter kan komma från andra spelare (försvarsnotiser, lagspel,
   klanstrider). De får bara innehålla de taggar och klasser som rapporterna
   använder. Allt annat tas bort innan det visas. */
const SAFE_TAGS=new Set(['P','B','I','U','EM','STRONG','BR','DIV','SPAN','SMALL','TABLE','THEAD','TBODY','TFOOT','TR','TH','TD','H4','H5','UL','OL','LI','HR']);
const DROP_TAGS=new Set(['SCRIPT','STYLE','IFRAME','FRAME','FRAMESET','OBJECT','EMBED','SVG','MATH','LINK','META','BASE','IMG','PICTURE','SOURCE','VIDEO','AUDIO','CANVAS','FORM','INPUT','BUTTON','TEXTAREA','SELECT','OPTION','TEMPLATE','NOSCRIPT','A','AREA','MAP','DIALOG','DETAILS']);
function cleanReport(html){
  if(html==null)return '';
  const tpl=document.createElement('template');tpl.innerHTML=String(html);
  const walk=node=>{for(const el of [...node.childNodes]){
    if(el.nodeType===3)continue;
    if(el.nodeType!==1){el.remove();continue}
    const tag=el.tagName.toUpperCase();
    if(DROP_TAGS.has(tag)){el.remove();continue}
    walk(el);
    if(!SAFE_TAGS.has(tag)){el.replaceWith(...el.childNodes);continue}
    for(const a of [...el.attributes]){
      if(a.name==='class'&&/^[a-zA-Z0-9 _-]{0,80}$/.test(a.value))continue;
      el.removeAttribute(a.name)}
  }};
  walk(tpl.content);
  return tpl.innerHTML}
window.cleanReport=cleanReport;
