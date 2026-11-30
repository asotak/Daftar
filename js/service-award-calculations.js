(function(root){'use strict';
function calculateServiceAward(input){
  input=input||{};
  var reason=input.reason||'m24',start=input.startDay,end=input.endDay,wage=Number(input.wage),proportional=input.proportional!==false,addMonths=input.addMonths;
  if(start==null||end==null||!wage||typeof addMonths!=='function')return{status:'missing'};
  if(end<start)return{status:'invalid-range'};
  var endExclusive=end+1,years=0;
  while(addMonths(start,12*(years+1))<=endExclusive)years++;
  var anniversary=addMonths(start,12*years),nextAnniversary=addMonths(start,12*(years+1));
  var remaining=endExclusive-anniversary,fraction=remaining/(nextAnniversary-anniversary);
  var multiplier=reason==='m32'?2:1,units=years+(proportional?fraction:0);
  var eligible=!(reason==='m24'&&years<1),amount=eligible?wage*multiplier*units:0;
  var names={
    m24:'ماده ۲۴ - پایان قرارداد موقت یا کار معین',
    m27:'ماده ۲۷ - فسخ به‌خاطر قصور',
    m31:'ماده ۳۱ - بازنشستگی یا ازکارافتادگی کلی',
    m32:'ماده ۳۲ - کاهش توانایی ناشی از کار'
  };
  var notes={
    m24:'شرط: حداقل یک سال سابقه طبق قرارداد، متوالی یا متناوب.',
    m27:'علاوه بر مطالبات و حقوق معوقه. فسخ نیازمند نظر مثبت شورای اسلامی کار، انجمن صنفی یا هیأت تشخیص است.',
    m31:'علاوه بر مستمری بازنشستگی یا ازکارافتادگی که سازمان تأمین اجتماعی می‌پردازد. سی روز مزد برای هر سال.',
    m32:'به تشخیص کمیسیون پزشکی. دو ماه آخرین حقوق برای هر سال.'
  }[reason];
  var rows=[
    ['مبنای قانونی',names[reason],true],
    ['سابقه',String(years)+' سال و '+String(remaining)+' روز',true],
    ['آخرین حقوق ماهانه',wage],
    ['ضریب',reason==='m32'?'دو ماه حقوق برای هر سال':'یک ماه حقوق برای هر سال',true],
    ['مبلغ',eligible?amount:'کمتر از یک سال - مشمول نیست',!eligible]
  ];
  var resultNotes=[notes];
  if(eligible&&remaining>0&&proportional)resultNotes.push('کسر سال به نسبت روز حساب شد: '+remaining+' روز از '+(nextAnniversary-anniversary)+' روز. متن قانون درباره‌ی کسر سال صریح نیست و این روش رویه‌ی معمول است.');
  if(eligible&&remaining>0&&!proportional)resultNotes.push('کسر سال حساب نشد، فقط سال‌های کامل.');
  resultNotes.push('اینکه پایه سنوات و مزایای دیگر جزو «آخرین حقوق» باشند، به ماده ۳۴ و ۳۶ و رویه‌ی دادگاه بستگی دارد. عدد را خودتان وارد کنید.');
  return{status:'ok',years:years,remainingDays:remaining,yearLength:nextAnniversary-anniversary,fraction:fraction,multiplier:multiplier,units:units,eligible:eligible,amount:amount,rows:rows,notes:resultNotes};
}
var api={calculateServiceAward:calculateServiceAward};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DaftarServiceAwardCalculations=api;
})(typeof window!=='undefined'?window:globalThis);
