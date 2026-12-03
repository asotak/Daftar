(function(root){'use strict';
function calculateServiceAward(input){
  input=input||{};
  var reason=input.reason||'m24',start=Number(input.startDay),end=Number(input.endDay),wage=Number(input.wage),proportional=reason==='m24'?true:input.proportional!==false,addMonths=input.addMonths;
  if(input.startDay==null||input.endDay==null||typeof addMonths!=='function')return{status:'missing'};
  if(!Number.isFinite(start)||!Number.isFinite(end)||!Number.isFinite(wage)||wage<0||['m24','m27','m31','m32'].indexOf(reason)<0)return{status:'invalid',error:'تاریخ‌ها، مزد و علت خاتمه رابطه کار باید معتبر باشند.'};
  if(wage===0)return{status:'missing'};
  if(end<start)return{status:'invalid-range'};
  var endExclusive=end+1,years=0;
  while(addMonths(start,12*(years+1))<=endExclusive)years++;
  var anniversary=addMonths(start,12*years),nextAnniversary=addMonths(start,12*(years+1));
  var remaining=endExclusive-anniversary,fraction=remaining/(nextAnniversary-anniversary);
  var multiplier=reason==='m32'?2:1,units=years+(proportional?fraction:0),amount=wage*multiplier*units;
  var names={
    m24:'ماده ۲۴ و تبصره ۴ ماده ۷ - پایان قرارداد موقت یا کار معین',
    m27:'ماده ۲۷ - فسخ به‌خاطر قصور',
    m31:'ماده ۳۱ - بازنشستگی یا ازکارافتادگی کلی',
    m32:'ماده ۳۲ - کاهش توانایی ناشی از کار'
  };
  var notes={
    m24:'برای قرارداد موقت، مزایای پایان کار به نسبت مدت کارکرد محاسبه می‌شود؛ سابقه کمتر از یک سال به‌تنهایی موجب صفر شدن سنوات نیست. مبنا: تبصره ۴ ماده ۷ و ماده ۲۴ قانون کار.',
    m27:'علاوه بر مطالبات و حقوق معوقه. فسخ نیازمند نظر مثبت شورای اسلامی کار، انجمن صنفی یا هیأت تشخیص است.',
    m31:'علاوه بر مستمری بازنشستگی یا ازکارافتادگی که سازمان تأمین اجتماعی می‌پردازد. سی روز مزد برای هر سال.',
    m32:'به تشخیص کمیسیون پزشکی. دو ماه آخرین حقوق برای هر سال.'
  }[reason]||'مبنای قانونی و استحقاق باید با نوع خاتمه رابطه کار تطبیق داده شود.';
  var rows=[
    ['مبنای قانونی',names[reason]||'مبنای پایان کار',true],
    ['سابقه',String(years)+' سال و '+String(remaining)+' روز',true],
    ['آخرین حقوق ماهانه',wage],
    ['ضریب',reason==='m32'?'دو ماه حقوق برای هر سال':'یک ماه حقوق برای هر سال',true],
    ['مبلغ',amount]
  ];
  var resultNotes=[notes];
  if(remaining>0&&proportional)resultNotes.push('کسر سال به نسبت روز حساب شد: '+remaining+' روز از '+(nextAnniversary-anniversary)+' روز. در قرارداد موقت، تناسب با مدت کارکرد باید رعایت شود.');
  if(remaining>0&&!proportional)resultNotes.push('کسر سال حساب نشد و فقط سال‌های کامل محاسبه شد؛ این روش باید با علت خاتمه و مقررات مربوط تطبیق داده شود.');
  resultNotes.push('اینکه پایه سنوات و مزایای دیگر جزو «آخرین حقوق» باشند، به مواد ۳۴ و ۳۶ و رویه‌ی قابل اعمال بستگی دارد. عدد مبنا را با فیش و قرارداد احراز کنید.');
  return{status:'ok',years:years,remainingDays:remaining,yearLength:nextAnniversary-anniversary,fraction:fraction,multiplier:multiplier,units:units,eligible:true,amount:amount,rows:rows,notes:resultNotes};
}
var api={calculateServiceAward:calculateServiceAward};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DaftarServiceAwardCalculations=api;
})(typeof window!=='undefined'?window:globalThis);
