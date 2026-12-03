(function(root){'use strict';
function calculateWorkerClaims(input){
  input=input||{};
  var wage=Number(input.wage)||0,minWage=Number(input.minWage)||0,worked=Number(input.worked)||0;
  var yearDays=Number(input.yearDays)||365,arrearsDays=Number(input.arrearsDays)||0;
  var leaveDays=Number(input.leaveDays)||0,overtime=Number(input.overtime)||0;
  var other=Number(input.other)||0,paid=Number(input.paid)||0;
  if([wage,minWage,worked,yearDays,arrearsDays,leaveDays,overtime,other,paid].some(function(x){return !Number.isFinite(x);})||!(wage>0&&minWage>0&&worked>0)||!Number.isInteger(yearDays)||![365,366].includes(yearDays)||worked>yearDays||[arrearsDays,leaveDays,overtime,other,paid].some(function(x){return x<0;}))return{error:'مزد، حداقل مزد، کارکرد، روزهای سال و همه اقلام مطالبات باید معتبر و نامنفی باشند.'};
  var bonusDaily=Math.min(wage*60,minWage*90);
  var bonus=bonusDaily*worked/yearDays;
  var arrears=wage*arrearsDays,leave=wage*leaveDays;
  var gross=arrears+bonus+leave+overtime+other,net=gross-paid;
  var rows=[
    ['مزد روزانه مبنا',wage,false],
    ['مزد معوقه، '+arrearsDays+' روز',arrears],
    ['عیدی و پاداش متناسب با کارکرد',bonus,false],
    ['بازخرید مرخصی مانده، '+leaveDays+' روز',leave],
    ['اضافه‌کاری و سایر اقلام تأییدشده',overtime,false],
    ['سایر مطالبات واردشده',other,false],
    ['جمع مطالبات پیش از کسورات',gross,false],
    ['مبالغ پرداخت‌شده/علی‌الحساب',paid,false],
    ['مانده محاسباتی',net,false]
  ];
  var notes=[
    'این برگه برای یک سال/دوره محاسباتی طراحی شده است. اگر رابطه کار چند سال را دربرمی‌گیرد، عیدی هر سال را جداگانه با مزد و حداقل مزد همان سال محاسبه کنید.',
    'فرمول عیدی این برگه: کمترینِ ۶۰ برابر مزد روزانه کارگر و ۹۰ برابر حداقل مزد روزانه همان سال، سپس ضرب در نسبت روزهای کارکرد به ۳۶۵ یا ۳۶۶ روز. مبنای قانونی: قانون تعیین عیدی و پاداش سالانه کارگران، مصوب ۱۳۷۰.',
    'بازخرید مرخصی با تعداد روزهای مانده‌ای محاسبه می‌شود که کاربر وارد کرده است؛ تشخیص مانده قابل پرداخت و محدودیت‌های ذخیره مرخصی باید با سوابق و ماده ۶۶ قانون کار تطبیق شود.',
    'مزد معوقه، اضافه‌کاری و سایر مطالبات باید با اسناد کارکرد، قرارداد، فیش‌ها و مقررات مربوط احراز شوند. اضافه‌کاری را به‌صورت مبلغ نهاییِ تأییدشده وارد کنید.',
    'سنوات پایان کار در ابزار جداگانه «حق سنوات و پایان کار» محاسبه می‌شود تا از دوباره‌شماری جلوگیری شود. مالیات، حق بیمه و سایر کسورات در این نسخه منظور نشده‌اند.',
    'واحد تمام ورودی‌ها و خروجی‌ها ریال است. این گزارش برآورد محاسباتی است و جایگزین احراز رابطه کار، تشخیص مبنای مزد یا نظر مرجع حل اختلاف نیست.'
  ];
  return{rows:rows,notes:notes,values:{bonus:bonus,arrears:arrears,leave:leave,gross:gross,net:net}};
}

function calculateOvertime(input){
  input=input||{};
  var wage=Number(input.wage)||0,dailyHours=Number(input.dailyHours)||0;
  var overtimeHours=Number(input.overtimeHours)||0,nightHours=Number(input.nightHours)||0;
  var nightOvertimeHours=Number(input.nightOvertimeHours)||0,fridayDays=Number(input.fridayDays)||0;
  var shiftPercent=Number(input.shiftPercent)||0;
  if(wage===0)return{status:'missing'};
  if(!Number.isFinite(wage)||wage<0||!(dailyHours>0&&dailyHours<=24)||[overtimeHours,nightHours,nightOvertimeHours,fridayDays,shiftPercent].some(function(x){return !Number.isFinite(x)||x<0;})||[0,10,15,22.5].indexOf(shiftPercent)<0)return{status:'invalid',error:'مزد باید مثبت، ساعت کار بین صفر و ۲۴، ساعات و روزها نامنفی و نوع نوبت‌کاری معتبر باشد.'};
  var day=wage/30,hour=day/dailyHours,rows=[
    ['مزد روزانه، ماهانه تقسیم بر ۳۰',day,false],
    ['مزد ساعتی',hour,false]
  ],total=0;
  if(overtimeHours){var a=overtimeHours*hour*1.4;total+=a;rows.push(['اضافه‌کار روز، '+overtimeHours+' ساعت با ضریب ۱٫۴',a,false]);}
  if(nightHours&&!shiftPercent){var b=nightHours*hour*.35;total+=b;rows.push(['فوق‌العاده‌ی کار شب، '+nightHours+' ساعت، ۳۵ درصد اضافه',b,false]);}
  if(nightOvertimeHours){var factor=shiftPercent?1.4:1.75,d=nightOvertimeHours*hour*factor;total+=d;rows.push(['اضافه‌کار شب، '+nightOvertimeHours+' ساعت با ضریب '+String(factor).replace('.', '٫'),d,false]);}
  if(fridayDays){var e=fridayDays*day*.4;total+=e;rows.push(['کار در جمعه، '+fridayDays+' روز، ۴۰ درصد اضافه بر مزد',e,false]);}
  if(shiftPercent){var f=wage*shiftPercent/100;total+=f;rows.push(['فوق‌العاده‌ی نوبت‌کاری، '+shiftPercent+' درصد',f,false]);}
  rows.push(['جمع مبالغ بالا',total,false]);
  var notes=[
    'اضافه‌کار: ۴۰ درصد اضافه بر مزد هر ساعت کار عادی، با موافقت کارگر. ماده ۵۹. حداکثر ۴ ساعت در روز مگر در موارد استثنایی، و ۸ ساعت در موارد ماده ۶۰.',
    'کار شب بین ساعت ۲۲ تا ۶ است و ۳۵ درصد اضافه فقط به کارگران غیرنوبتی تعلق می‌گیرد. ماده ۵۳ و ۵۸.',
    'اضافه‌کار شب با ضریب ۱٫۷۵ حساب شد، یعنی ۴۰ درصد اضافه‌کار به‌اضافه ۳۵ درصد کار شب. متن قانون جمع این دو را صریح نگفته و این روش رایج است.',
    'کار در جمعه برای کارگر غیرنوبتی: ۴۰ درصد اضافه بر مزد آن روز. ماده ۶۲ تبصره ۱.',
    'نوبت‌کاری: ۱۰ درصد برای صبح و عصر، ۱۵ درصد برای صبح، عصر و شب، و ۲۲٫۵ درصد برای صبح و شب یا عصر و شب. ماده ۵۶. روی حقوق ماهانه حساب شد.',
    'مزد ساعتی با تقسیم مزد روزانه بر ساعت کار عادی روزانه به دست آمد. '+(dailyHours<8?'ساعت کار ۴۴ ساعت در هفته، یعنی روزانه ۷٫۳۳ ساعت.':'ساعت کار ۸ ساعت در روز.')
  ];
  if(nightOvertimeHours>0)notes.unshift('هشدار: طبق ماده ۶۱، ارجاع کار اضافی به کارگرانی که کار شبانه یا کار خطرناک، سخت و زیان‌آور انجام می‌دهند ممنوع است. اگر این ساعات واقعاً کار شده، سطر بالا فقط برای مطالبه‌ی مبلغ آن است و مشروعیت اضافه‌کار را ثابت نمی‌کند.');
  if(shiftPercent>0&&(nightHours>0||nightOvertimeHours>0))notes.unshift('نوبت‌کاری انتخاب شده است. فوق‌العاده‌ی ۳۵ درصد کار شب طبق ماده ۵۸ فقط برای کارگران غیرنوبتی است، پس برای ساعات شب حساب نشد و اضافه‌کار شب با ضریب ۱٫۴ آمد.');
  return{status:'ok',rows:rows,notes:notes,values:{dailyWage:day,hourlyWage:hour,total:total}};
}
function calculateLeaveRedemption(input){
  input=input||{};
  var wage=Number(input.wage)||0,months=Number(input.months),used=Number(input.usedDays)||0;
  var hazardous=!!input.hazardous,basis=Number(input.annualBasisDays)||30;
  var carried=Number(input.carriedDays)||0,carryYears=Number(input.carryYears)||1;
  if(wage===0)return{status:'missing'};
  if(!Number.isFinite(wage)||wage<0||!Number.isFinite(months)||months<0||months>12||!Number.isFinite(used)||used<0||!Number.isFinite(carried)||carried<0||!Number.isFinite(carryYears)||carryYears<1||!Number.isInteger(carryYears)||![26,30].includes(basis))return{status:'invalid',error:'مزد باید مثبت، ماه کارکرد بین صفر و ۱۲، روزهای استفاده و ذخیره نامنفی، سال‌های ذخیره عدد صحیح و مبنای مرخصی ۲۶ یا ۳۰ روز باشد.'};
  var annualDays=hazardous?35:basis,earned=annualDays/12*months,daily=wage/30;
  var carryCap=9*carryYears,carryAllowed=Math.min(carried,carryCap);
  var totalDays=earned+carryAllowed;
  if(used>totalDays)return{status:'invalid',error:'روزهای مرخصی استفاده‌شده از مرخصی استحقاقی و ذخیره‌شده بیشتر است؛ مانده منفی قابل بازخرید نیست.'};
  var remaining=totalDays-used;
  var round2=function(x){return String(Math.round(x*100)/100).replace('.', '٫');};
  var rows=[
    ['مزد روزانه، ماهانه تقسیم بر ۳۰',daily,false],
    ['مرخصی سالانه',String(annualDays)+' روز'+(hazardous?'، کار سخت و زیان‌آور':(basis===26?'، روز کاری بدون جمعه‌ها':'')),true],
    ['مرخصی استحقاقی سال جاری',round2(earned)+' روز',true]
  ];
  if(carried)rows.push(['ذخیره‌ی سال‌های قبل، پس از سقف ۹ روز در هر سال',round2(carryAllowed)+' روز',true]);
  if(used)rows.push(['استفاده‌شده',round2(used)+' روز',true]);
  rows.push(['مانده',round2(remaining)+' روز',true],['مبلغ بازخرید',remaining*daily,false]);
  var notes=[];
  if(carried>carryCap)notes.push('ذخیره‌ی واردشده '+carried+' روز بود، ولی طبق ماده ۶۶ از هر سال فقط تا ۹ روز قابل ذخیره است. برای '+carryYears+' سال سقف '+carryCap+' روز اعمال شد.');
  notes.push(
    'مرخصی سالانه یک ماه با احتساب چهار روز جمعه است و برای کار کمتر از یک سال به نسبت مدت کار حساب می‌شود. ماده ۶۴. برای کار سخت و زیان‌آور پنج هفته. ماده ۶۵.',
    'مبنای ۳۰ روز یعنی جمعه‌ها هم جزو مرخصی شمرده می‌شوند. مبنای ۲۶ روز کاری را بعضی مراجع و دادگاه‌ها برای بازخرید می‌پذیرند، چون جمعه‌ها خودشان تعطیل‌اند. متن قانون حکم صریحی درباره‌ی این انتخاب در بازخرید ندارد و باید طبق رویه‌ی شعبه انتخاب شود.',
    'هنگام فسخ یا پایان قرارداد، بازنشستگی، ازکارافتادگی کلی یا تعطیلی کارگاه مطالبات مرخصی به کارگر و در صورت فوت به ورثه پرداخت می‌شود. ماده ۷۱.',
    'عدد حقوق، مزد و مزایای مشمول است که خودتان وارد می‌کنید.'
  );
  return{status:'ok',rows:rows,notes:notes,values:{dailyWage:daily,earnedDays:earned,carriedDays:carryAllowed,remainingDays:remaining,amount:remaining*daily}};
}

var api={calculateWorkerClaims:calculateWorkerClaims,calculateOvertime:calculateOvertime,calculateLeaveRedemption:calculateLeaveRedemption};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DaftarLaborCalculations=api;
})(typeof window!=='undefined'?window:globalThis);
