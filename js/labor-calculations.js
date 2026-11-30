(function(root){'use strict';
function calculateWorkerClaims(input){
  input=input||{};
  var wage=Number(input.wage)||0,minWage=Number(input.minWage)||0,worked=Number(input.worked)||0;
  var yearDays=Number(input.yearDays)||365,arrearsDays=Number(input.arrearsDays)||0;
  var leaveDays=Number(input.leaveDays)||0,overtime=Number(input.overtime)||0;
  var other=Number(input.other)||0,paid=Number(input.paid)||0;
  if(!wage||!minWage||!worked||worked>yearDays||yearDays<365||yearDays>366)return{error:'اطلاعات لازم برای محاسبه مطالبات کامل نیست یا معتبر نیست'};
  var bonusDaily=Math.min(wage*60,minWage*90);
  var bonus=bonusDaily*worked/yearDays;
  var arrears=wage*arrearsDays,leave=wage*leaveDays;
  var gross=arrears+bonus+leave+overtime+other,net=gross-paid;
  var rows=[
    ['مزد روزانه مبنا',wage,false],
    ['مزد معوقه، '+arrearsDays+' روز',arrears,false],
    ['عیدی و پاداش متناسب با کارکرد',bonus,false],
    ['بازخرید مرخصی مانده، '+leaveDays+' روز',leave,false],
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
var api={calculateWorkerClaims:calculateWorkerClaims};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DaftarLaborCalculations=api;
})(typeof window!=='undefined'?window:globalThis);
