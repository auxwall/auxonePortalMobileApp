/* Local, text-only invoice reader shared by the two portals and the mobile app. */
(() => {
  'use strict';
  const maxBytes = 12 * 1024 * 1024;
  const maxItems = 250;
  const clean = s => s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  const join = cells => clean(cells.map(c => c.text).join(' '));
  const normalized = s => clean(s).toLowerCase().replace(/[.:#]+$/g, '').trim();
  const stop = /^(?:amount in words|amount payable|sub\s*total|grand total|total(?:\s+(?:due|amount))?|vat(?:\s*\(.*?\))?|tax summary|terms(?: and conditions)?|bank(?:ing| account)? details|page \d+\s*(?:of|\/)\s*\d+|this is a system generated document)(?:\s|:|$)/i;
  const metaLine = /^(?:date|trn|vat|tel(?:ephone)?|phone|e-?mail|address|invoice|tax invoice|qtn|quote|ref|job no)\b/i;

  function linesFromPage(items, viewport) {
    const cells = [];
    for (const item of items) {
      if (typeof item.str !== 'string' || !clean(item.str)) continue;
      const [x,y] = viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
      cells.push({x,y,w:Math.abs(item.width),h:Math.max(1,Math.abs(item.height)),text:clean(item.str)});
    }
    cells.sort((a,b) => a.y-b.y || a.x-b.x);
    const rows = [];
    for (const cell of cells) {
      let row = rows[rows.length-1];
      if (!row || cell.y-row.y > Math.min(3, Math.max(1.3, cell.h*0.31))) {
        row={y:cell.y,cells:[]}; rows.push(row);
      }
      row.cells.push(cell);
    }
    for (const row of rows) row.cells.sort((a,b) => a.x-b.x);
    return rows;
  }

  function tableHeader(row) {
    const c = row.cells;
    const name = c.find(t => /^(?:particulars|(?:item|product|material|service)(?:\s+(?:name|description|details))?|description(?: of (?:goods|services|items))?)$/.test(normalized(t.text)));
    const qty = c.find(t => /^(?:qty|quantity)$/.test(normalized(t.text)));
    if (!name || !qty || name.x >= qty.x) return null;
    const serial = c.find(t => t.x<name.x && /^(?:#|no|s\s*\/?\s*n|s\.?\s*(?:no|l)\.?\s*(?:no)?|sr\.?\s*no|line)$/.test(t.text.toLowerCase().replace(/[.:]+$/,'')));
    const right = c.find(t => t.x > qty.x + qty.w && /^(?:unit|price|rate|total|amount|vat|tax|uom)/i.test(t.text));
    const center = qty.x + qty.w/2;
    return {
      serialEnd: serial ? name.x-Math.max(2,name.h*.55) : null,
      nameStart: name.x-Math.max(4,name.h),
      qtyStart: qty.x-Math.max(6,qty.h*1.4),
      qtyEnd: right ? (center+right.x+Math.min(right.w,35)/2)/2 : qty.x+Math.max(40,qty.w*1.75)
    };
  }

  function headerFields(rows,width,draft) {
    for (let i=0;i<rows.length;i++) {
      const {cells,y} = rows[i];
      for (let j=0;j<cells.length;j++) {
        const c=cells[j], rest=cells.slice(j);
        if (!draft.project_code && /^(?:(?:tax\s+)?invoice\s*(?:number|no\.?|#)|no\.?|inv\.?\s*(?:no\.?|#))(?=\s|[:#]|$)/i.test(c.text)) {
          const m=join(rest).match(/^(?:(?:tax\s+)?invoice\s*(?:number|no\.?|#)|no\.?|inv\.?\s*(?:no\.?|#))\s*[:#]?\s*([\w/.-]*\d[\w/.-]*)\b/i);
          if(m) draft.project_code=m[1];
        }
        const sub=c.text.match(/^(?:sub|subject)\s*(?:[.:]\s*(.*)|$)/i);
        if(sub && !draft.name) {
          draft.name=clean([sub[1]||'',join(rest.slice(1))].join(' '));
          const left=rest[1]?.x ?? c.x;
          let last=y;
          for(let k=i+1;k<rows.length && rows[k].y-last<=Math.max(13,c.h*1.6);k++){
            const next=rows[k], first=next.cells[0];
            if(!first || Math.abs(first.x-left)>c.h*1.6 || metaLine.test(first.text) || tableHeader(next) || stop.test(first.text))break;
            draft.name=mergeLines(draft.name,join(next.cells)); last=next.y;
          }
        }
        const bill=c.text.match(/^(?:bill(?:ed)?\s+to|customer\s+name)\b\s*[:.]?\s*(.*)$/i) ||
          c.text.match(/^customer\s*(?:[:.]\s*(.*)|$)/i);
        if(bill && !draft.project_company) {
          const near=cell=>cell.x>=c.x-3 && cell.x<c.x+width*0.39;
          const inline=rest.slice(1).filter(t=>near(t)&&t.x-c.x-c.w<c.h*5&&!metaLine.test(t.text));
          let company=clean(bill[1]||join(inline));
          if(!company){
            for(const next of rows.slice(i+1)){
              if(next.y-y>Math.max(48,c.h*5))break;
              const block=next.cells.filter(near);
              if(!block.length || Math.abs(block[0].x-c.x)>c.h*2)continue;
              const candidate=join(block);if(metaLine.test(candidate))break;
              company=candidate;break;
            }
          }
          draft.project_company=company;
        }
      }
    }
  }

  function mergeLines(a,b) {
    if (!a) return b;
    if (/[a-z]-$/i.test(a) && /^[a-z]/.test(b)) return a.slice(0,-1)+b;
    return a+(a.endsWith('-')?'':' ')+b;
  }
  function extractItems(rows, columns, draft) {
    const anchors=[], descriptions=[];
    for(const row of rows) {
      if (row.cells.some(c => stop.test(c.text) && (c.x < columns.nameStart || c.x >= columns.qtyStart)) ||
          (!row.cells.some(c => c.x < columns.nameStart) && stop.test(row.cells[0].text))) break;
      const serial=columns.serialEnd===null ? null : row.cells.find(c=>c.x<columns.serialEnd && /^\d{1,6}[.)]?$/.test(c.text));
      const qCells=row.cells.filter(c=>c.x+c.w/2 >= columns.qtyStart && c.x+c.w/2 < columns.qtyEnd);
      const qty=qCells.length===1 ? qCells[0].text : '';
      const nameCells=row.cells.filter(c=>c.x>=columns.nameStart && c.x<columns.qtyStart && !qCells.includes(c));
      if (nameCells.length) descriptions.push({y:row.y,text:join(nameCells),h:nameCells[0].h});
      if(serial || (columns.serialEnd===null && qty)) anchors.push({y:row.y,quantity:qty,parts:[]});
    }
    if(!anchors.length)return;
    // Rows on printed invoices can center the quantity between two description baselines.
    let index=0;
    for(const part of descriptions) {
      while(index+1<anchors.length && Math.abs(part.y-anchors[index+1].y)<Math.abs(part.y-anchors[index].y)) index++;
      if(Math.abs(part.y-anchors[index].y)<=Math.max(30,part.h*8)) anchors[index].parts.push(part.text);
    }
    for(const item of anchors) {
      const name=item.parts.reduce(mergeLines,'');
      const qty=item.quantity.trim().replace(/^(\d{1,3}(?:,\d{3})+)(\.\d+)?$/,(_,n,f)=>n.replace(/,/g,'')+(f||''));
      const whole=/^\d+(?:\.0+)?$/.test(qty) && +qty>=1 && +qty<=100000000;
      draft.items.push({item_name:name,planned_qty:whole?String(Number(qty)):''});
      if(draft.items.length>maxItems)throw Error('This invoice has more than 250 items. Use a smaller invoice or enter the project manually.');
    }
  }

  function parsePage(rows,width,draft,previous) {
    const start=rows.findIndex(row=>tableHeader(row));
    headerFields(start<0?rows:rows.slice(0,start),width,draft);
    if(start>=0) {
      const columns=tableHeader(rows[start]);
      extractItems(rows.slice(start+1),columns,draft);
      return columns;
    }
    if(previous) {
      // Accept a continuation without a repeated header only when its first data row is identifiable.
      const at=rows.findIndex(row=>row.cells.some(c=> previous.serialEnd!==null && c.x<previous.serialEnd && /^\d{1,6}[.)]?$/.test(c.text))
        && row.cells.some(c=>c.x+c.w/2>=previous.qtyStart && c.x+c.w/2<previous.qtyEnd && /^\d/.test(c.text)));
      if(at>=0)extractItems(rows.slice(at),previous,draft);
    }
    return previous;
  }

  async function read(bytes,workerURL) {
    if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>maxBytes)throw Error('Choose a PDF up to 12 MB.');
    const lib=globalThis.AuxInvoicePdf;
    if(!lib)throw Error('The invoice reader could not open. Reload the portal and try again.');
    if(workerURL)lib.GlobalWorkerOptions.workerSrc=workerURL;
    const task=lib.getDocument({data:bytes, isEvalSupported:false, useWorkerFetch:false, disableWorkerRendering:true,
      useSystemFonts:false, disableFontFace:true, useWasm:false, enableXfa:false, verbosity:0});
    try{
      const pdf=await task.promise;
      if(pdf.numPages>50)throw Error('Choose an invoice with 50 pages or fewer.');
      const draft={name:'',project_code:'',project_company:'',items:[]};
      let previous=null,hasText=false,wordCount=0;
      for(let i=1;i<=pdf.numPages;i++){
        const page=await pdf.getPage(i), viewport=page.getViewport({scale:1});
        const {items}=await page.getTextContent();
        wordCount+=items.length;
        if(wordCount>150000)throw Error('This PDF has too much text to import. Enter the project manually.');
        const rows=linesFromPage(items,viewport);
        if (rows.length) hasText=true;
        previous=parsePage(rows,viewport.width,draft,previous);
        page.cleanup();
      }
      if(!hasText)throw Error('This PDF has no selectable text. Choose the original digital invoice or enter the project manually.');
      if(!draft.name&&!draft.project_code&&!draft.project_company&&!draft.items.length)throw Error('No project fields were recognized. Choose a sales invoice or enter the project manually.');
      return draft;
    } catch(e) {
      if(e.name==='PasswordException')throw Error('Choose an unlocked copy of the invoice.');
      if(/^(?:InvalidPDFException|UnknownErrorException|FormatError)$/.test(e.name))throw Error('This PDF could not be read. Choose the original digital invoice.');
      throw e;
    } finally {await task.destroy();}
  }
  globalThis.AuxInvoiceReader={read,maxBytes,maxItems};
})();
