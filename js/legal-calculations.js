(function(root){'use strict';
function number(value){var z=Number(String(value).replace(/[۰-۹]/g,function(x){return '۰۱۲۳۴۵۶۷۸۹'.indexOf(x);}).replace(/[٠-٩]/g,function(x){return '٠١٢٣٤٥٦٧٨٩'.indexOf(x);}).replace(/[٬,]/g,'').trim());return isFinite(z)?z:NaN;}
function calculateIndexedDebt(principal,startIndex,endIndex,partialText,kind){
  if(!(principal>0&&startIndex>0&&endIndex>0))return{error:'اصل مبلغ و هر دو شاخص باید بزرگ‌تر از صفر باشند'};
  var balance=principal,previous=startIndex,rows=[],hasPartials=!!String(partialText||'').trim();
  if(hasPartials){
    var lines=String(partialText).split(/\r?\n/).filter(function(line){return line.trim();});
    for(var i=0;i<lines.length;i++){
      var parts=lines[i].split('=');
      if(parts.length!==2)return{error:'قالب پرداخت جزئی درست نیست؛ هر سطر را به شکل شاخص=مبلغ وارد کنید'};
      var index=number(parts[0]),amount=number(parts[1]);
      if(!(index>0&&amount>=0&&index>=previous&&index<=endIndex))return{error:'شاخص پرداخت‌ها باید مثبت، صعودی و حداکثر برابر شاخص نهایی باشد؛ مبلغ نیز نامنفی باشد'};
      balance=balance*index/previous;
      if(amount>balance)return{error:'مبلغ یکی از پرداخت‌های جزئی از مانده تعدیل‌شده بیشتر است'};
      balance-=amount;previous=index;rows.push(['مانده پس از پرداخت با شاخص '+index,balance]);
    }
  }
  var total=balance*endIndex/previous;
  return{total:total,rows:rows,hasPartials:hasPartials,principal:principal,startIndex:startIndex,endIndex:endIndex,kind:kind};
}
var api={calculateIndexedDebt:calculateIndexedDebt};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DaftarLegalCalculations=api;
})(typeof window!=='undefined'?window:globalThis);
