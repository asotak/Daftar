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
function calculatePayrollTax(gross,exemption,bracketWidths,rates){
  gross=Number(gross);exemption=Number(exemption);
  if(!Number.isFinite(gross)||gross<0||!Number.isFinite(exemption)||exemption<0)return{error:'درآمد و معافیت باید عدد نامنفی باشند'};
  if(!Array.isArray(bracketWidths)||bracketWidths.length!==4||!Array.isArray(rates)||rates.length!==5)return{error:'برای محاسبه پلکانی چهار مرز و پنج نرخ لازم است'};
  var limits=bracketWidths.map(Number),taxRates=rates.map(Number);
  if(limits.some(function(x,i){return !Number.isFinite(x)||x<=0||(i>0&&x<=limits[i-1]);})||taxRates.some(function(x){return !Number.isFinite(x)||x<0||x>100;}))return{error:'مرزهای تجمعی پلکان باید صعودی و مثبت و نرخ‌ها بین صفر تا صد باشند'};
  var taxable=Math.max(0,gross-exemption),remaining=taxable,total=0,rows=[],previous=0;
  limits.forEach(function(limit,i){var width=limit-previous,amount=Math.min(remaining,width),tax=amount*taxRates[i]/100;rows.push({label:'مالیات پله '+(i+1),taxable:amount,rate:taxRates[i],tax:tax});total+=tax;remaining=Math.max(0,remaining-amount);previous=limit;});
  var lastTax=remaining*taxRates[4]/100;rows.push({label:'مالیات پله پنجم و مازاد',taxable:remaining,rate:taxRates[4],tax:lastTax});total+=lastTax;
  return{gross:gross,exemption:exemption,taxable:taxable,total:total,rows:rows};
}
var api={calculateIndexedDebt:calculateIndexedDebt,calculatePayrollTax:calculatePayrollTax};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DaftarLegalCalculations=api;
})(typeof window!=='undefined'?window:globalThis);
