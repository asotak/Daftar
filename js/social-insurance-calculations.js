(function(root){
'use strict';
function n(v){var x=Number(v);return Number.isFinite(x)?x:0;}
function fa(v){return String(v).replace(/\d/g,function(d){return '۰۱۲۳۴۵۶۷۸۹'[Number(d)];});}
function moneyRow(label,value){return[label,value,'money'];}
function textRow(label,value){return[label,String(value),'text'];}
function result(rows,notes,values){return{status:'ok',rows:rows,notes:notes,values:values||{}};}
function invalid(message){return{status:'invalid',error:message};}
function calculateUnemployment(input){
 input=input||{};
 var min=n(input.minimumDailyWage),hist=n(input.insuredMonths),married=!!input.married;
 var rawDependents=n(input.dependents),dependents=Math.floor(rawDependents),used=n(input.usedMonths),age=n(input.age),retirementAge=n(input.retirementAge);
 var avg=n(input.averageDailyWage)||(n(input.last90Total)/(n(input.workDays)||90));
 var male=input.male!==false;
 if(!(min>0&&avg>0))return{status:'missing'};
 if(!Number.isFinite(hist)||hist<0||!Number.isFinite(used)||used<0||!Number.isFinite(age)||age<0||!Number.isFinite(rawDependents)||rawDependents<0||rawDependents>4||rawDependents!==dependents||!Number.isFinite(retirementAge)||retirementAge<0)return invalid('سابقه، ماه‌های استفاده‌شده، سن و تعداد افراد تحت تکفل باید عدد معتبر و نامنفی باشند؛ افراد تحت تکفل حداکثر چهار نفر و عدد صحیح است.');
 if(hist<6)return{status:'ineligible',error:'سابقه پرداخت حق بیمه کمتر از شش ماه است؛ در حالت عادی استحقاق مقرری احراز نمی‌شود. استثنای حوادث قهری موضوع تبصره ۲ ماده ۲ باید جداگانه بررسی شود.'};
 if(avg<min||avg*.8<min)return invalid('با ورودی‌های فعلی، کف حداقل مزد از سقف ۸۰ درصد متوسط مزد بیشتر می‌شود یا متوسط مزد از حداقل مزد کمتر است؛ ورودی را با لیست بیمه و روزهای کار بررسی کنید. به‌علت تعارض دو حد قانونی، عدد قطعی محاسبه نشد.');
 var brackets=[[6,24,6,12],[25,120,12,18],[121,180,18,26],[181,240,26,36],[241,99999,36,50]],bracket=null;
 brackets.forEach(function(r){if(hist>=r[0]&&hist<=r[1])bracket=r;});
 var base=avg*.55,add=dependents*.1*min,sum=base+add,cap=avg*.8,benefit=Math.max(min,Math.min(sum,cap));
 var rows=[moneyRow('متوسط مزد روزانه',avg),moneyRow('۵۵ درصد متوسط مزد',base)];
 if(dependents)rows.push(moneyRow('افزوده برای '+fa(dependents)+' نفر تحت تکفل',add));
 rows.push(moneyRow('کف حداقل دستمزد روزانه',min),moneyRow('سقف ۸۰ درصد متوسط مزد',cap),moneyRow('مقرری روزانه',benefit),moneyRow('مقرری ماهانه، سی روز',benefit*30));
 var notes=[],duration=0,remaining=0,extended=false;
 if(!bracket){rows.push(textRow('مدت پرداخت','سابقه کمتر از ۶ ماه - مشمول نیست'));notes.push('ماده ۶: حداقل ۶ ماه سابقه پرداخت بیمه لازم است، مگر در بیکاری ناشی از حوادث قهری موضوع تبصره ۲ ماده ۲.');}
 else{
  duration=(married||dependents>0)?bracket[3]:bracket[2];
  if(age>=55&&retirementAge>age){
    var until=Math.max(0,Math.ceil((retirementAge-age)*12));
    if(until>duration){duration=until;extended=true;}
  }
  remaining=Math.max(0,duration-used);
  rows.push(textRow('حداکثر مدت با این سابقه',fa(duration)+' ماه'));
  if(used)rows.push(textRow('مانده پس از '+fa(used)+' ماه استفاده‌شده',fa(remaining)+' ماه'));
  if(extended)rows.push(textRow('قاعده افراد ۵۵ سال و بیشتر','ادامه احتمالی تا سن بازنشستگی، با فرض سن بازنشستگی '+(male?'۶۰':'۵۵')+' سال'));
  rows.push(moneyRow('جمع مقرری برای مدت مانده',benefit*30*remaining));
 }
 notes.push('روش محاسبه: ۵۵ درصد متوسط مزد، به‌اضافه ۱۰ درصد حداقل دستمزد برای هر تحت تکفل تا چهار نفر، با کف حداقل دستمزد و سقف ۸۰ درصد متوسط مزد. ماده ۷ بند ب.','متوسط مزد: جمع دریافتی مشمول حق بیمه در ۹۰ روز آخر تقسیم بر روزهای کار. ماده ۷ تبصره ۱.','اگر زن و شوهر هر دو بیکار باشند، فقط یکی از آن‌ها از افزایش فرزندان بهره می‌برد. تبصره ۴.');
 if(age>=55&&!extended)notes.push('برای افراد ۵۵ سال و بیشتر، امکان استمرار مقرری تا سن بازنشستگی قانونی وجود دارد؛ چون سن بازنشستگی متناسب با وضعیت بیمه‌ای و مقررات خاص است، برنامه بدون ورود و احراز سن بازنشستگی از سوی شعبه آن را به‌طور خودکار افزایش نداده است.');
 if(extended)notes.push('مدت استمرار تا سن بازنشستگیِ واردشده محاسبه شد؛ صحت سن بازنشستگی و عدم اشتغال مجدد باید توسط سازمان تأمین اجتماعی احراز شود.');
 return result(rows,notes,{dailyBenefit:benefit,monthlyBenefit:benefit*30,durationMonths:duration,remainingMonths:remaining,extendedToRetirementAge:extended});
}
function calculateRetirement(input){
 input=input||{};
 var male=input.male!==false,age=n(input.age),years=n(input.insuredYears),rawHard=n(input.hazardousYears),hard=Math.max(0,rawHard);
 var pattern=input.hazardousPattern||'unknown';
 var avg=n(input.averageMonthlyWage)||(n(input.last24Total)/24);
 if(!(avg>0)||years<=0)return{status:'missing'};
 if(age<0||years<0||rawHard<0||rawHard>years)return invalid('سن و سابقه نمی‌توانند منفی باشند و سابقه سخت نباید از کل سابقه بیمه بیشتر باشد.');
 var hardQualified=(pattern==='consecutive'&&hard>=20)||(pattern==='intermittent'&&hard>=25);
 var effective=years+(hardQualified?hard*.5:0),used=Math.min(effective,35),pension=avg*used/30;
 var rows=[moneyRow('متوسط مزد ماهانه، دو سال آخر',avg),textRow('سابقه پرداخت حق بیمه',fa(years)+' سال')];
 if(hard)rows.push(textRow('سابقه سخت و زیان‌آور',fa(hard)+' سال'));
 if(hardQualified)rows.push(textRow('سابقه مؤثر پس از ضریب ۱٫۵',fa(effective)+' سال'));
 else if(hard)rows.push(textRow('اعمال ضریب سخت و زیان‌آور','انجام نشد؛ شرط ۲۰ سال متوالی یا ۲۵ سال متناوب با ورودی فعلی احراز نشد'));
 rows.push(textRow('سال‌های محاسبه‌شده',fa(used)+' از حداکثر ۳۵'),moneyRow('مستمری ماهانه برآوردی',pension),moneyRow('مستمری سالانه، دوازده ماه',pension*12));
 var routes=[];
 if(years>=20&&age>=(male?60:55))routes.push('سن '+(male?'مرد ۶۰':'زن ۵۵')+' سال با حداقل ۲۰ سال سابقه');
 if(years>=30&&age>=(male?50:45))routes.push('۳۰ سال سابقه با سن '+(male?'۵۰':'۴۵')+' سال');
 if(years>=35)routes.push('۳۵ سال سابقه، بدون شرط سنی');
 if(hardQualified)routes.push('مسیر سخت و زیان‌آور با احراز ۲۰ سال متوالی یا ۲۵ سال متناوب');
 if(!male&&years>=20&&age>=42)routes.push('مسیر زنان ۴۲ ساله با ۲۰ سال سابقه؛ نیازمند بررسی شرط پرداخت ۲۰ روز در ماه');
 rows.push(textRow('مسیرهای پایه بازنشستگی، پیش از تطبیق ماده ۲۹',routes.length?routes.join(' - '):'با اطلاعات واردشده مسیر پایه‌ای شناسایی نشد'));
 var notes=['احراز قطعی شرایط بازنشستگی با سازمان تأمین اجتماعی است. مبلغ مستمری جدا از احراز شرایط محاسبه شده است.','فرمول برآورد مستمری: یک‌سی‌ام متوسط مزد ضرب در سنوات قابل احتساب، حداکثر ۳۵ سی‌ام. ماده ۷۷. متوسط مزد: جمع مزد مشمول بیمه در دو سال آخر تقسیم بر ۲۴.','برای بیمه‌پردازان عادی، افزایش سنوات الزامی ماده ۲۹ برنامه هفتم در این مسیرهای پایه محاسبه نشده است؛ محاسبه آن به سابقه دقیق در تاریخ لازم‌الاجرا شدن قانون، زمان احراز بازنشستگی و سن بیمه‌پرداز نیاز دارد. بنابراین این فهرست احراز قطعی استحقاق نیست. شاغلان سخت و زیان‌آور، ایثارگران و معلولان تابع مقررات خاص خود هستند.'];
 if(hard)notes.push('ضریب ۱٫۵ فقط در صورت احراز سابقه سخت و زیان‌آور ۲۰ سال متوالی یا ۲۵ سال متناوب و تأیید شغل و پرداخت حق بیمه اعمال می‌شود.');
 notes.push('شاغلان مشاغل سخت و زیان‌آور طبق تبصره ۳ ماده ۲۹ برنامه هفتم از افزایش عمومی سنوات الزامی بازنشستگی مستثنا و تابع قوانین خاص خود هستند. سابقه و مقررات انتقالی باید توسط شعبه تأمین اجتماعی تطبیق شود.','حداقل مستمری و افزایش سالانه ۱۴۰۵ در این برآورد اعمال نشده است.');
 return result(rows,notes,{effectiveYears:effective,calculatedYears:used,monthlyPension:pension,candidateRoutes:routes,hardQualified:hardQualified});
}
function calculateDisability(input){
 input=input||{};
 var kind=input.kind||'work',pct=n(input.percent),years=n(input.insuredYears),dependent=!!input.dependent,minimum=n(input.minimumPension);
 var avg=n(input.averageMonthlyWage)||(n(input.wageTotal)&&n(input.workDays)?n(input.wageTotal)/n(input.workDays)*30:0);
 if(!avg)return{status:'missing'};
 if(years<0||pct<0||pct>100)return invalid('سابقه و درصد باید در محدوده معتبر باشند.');
 if(kind==='nonwork'&&(n(input.yearsInLast10)<1||n(input.yearsInLast10)>10||n(input.daysInLastYear)<90||n(input.daysInLastYear)>366))return invalid('برای ازکارافتادگی کلی غیرناشی از کار، حداقل یک سال سابقه در ده سال قبل و ۹۰ روز حق بیمه در سال آخر باید احراز شود (ماده ۷۵).');
 if(kind==='partial'&&(pct<33||pct>66))return invalid('درصد ازکارافتادگی جزئی باید بین ۳۳ تا ۶۶ درصد باشد (ماده ۷۳).');
 if(kind==='organ'&&(pct<10||pct>33))return invalid('درصد نقص عضو باید بین ۱۰ تا ۳۳ درصد باشد (ماده ۷۴).');
 if(['work','nonwork','partial','organ'].indexOf(kind)<0)return invalid('نوع ازکارافتادگی معتبر نیست.');
 var raw=avg*years/30,lo=avg*.5,hi=avg,total=Math.min(Math.max(raw,lo),hi),help=0;
 if(dependent&&total<avg*.6)help=Math.min(total*.1,avg*.6-total);
 var totalPlus=total+help;
 var names={work:'ازکارافتادگی کلی ناشی از کار - ماده ۷۱ و ۷۲',nonwork:'ازکارافتادگی کلی غیرناشی از کار - ماده ۷۵',partial:'ازکارافتادگی جزئی ناشی از کار - ماده ۷۳',organ:'نقص عضو ناشی از کار - ماده ۷۴'};
 var rows=[textRow('نوع',names[kind]),moneyRow('متوسط مزد ماهانه، ۷۲۰ روز آخر',avg),moneyRow('مستمری پایه پیش از کف و سقف',raw),moneyRow('مستمری کلی پس از کف ۵۰ و سقف ۱۰۰ درصد',total)];
 var notes=['متوسط مزد: جمع مزد مشمول بیمه در ۷۲۰ روز قبل از حادثه یا بیماری، تقسیم بر روزهای کار، ضرب در ۳۰. ماده ۷۲ تبصره ۲.'];
 if(help)rows.push(moneyRow('کمک ۱۰ درصد برای تحت تکفل',help));
 if(dependent&&!help)notes.push('کمک ۱۰ درصد تحت تکفل فقط وقتی داده می‌شود که مستمری از ۶۰ درصد متوسط مزد کمتر باشد و جمع از ۶۰ درصد نگذرد.');
 var finalAmount;
 if(kind==='work'||kind==='nonwork'){
  finalAmount=totalPlus;rows.push(moneyRow('مستمری ماهانه',finalAmount));
  if(kind==='nonwork')notes.push('شرایط سابقه ماده ۷۵ بر اساس ورودی‌های این فرم احراز شد؛ تشخیص تاریخ ابتلا و ازکارافتادگی با کمیسیون پزشکی و سازمان است.');
  else notes.push('در ازکارافتادگی ناشی از کار مدت پرداخت حق بیمه شرط نیست.');
 }else if(kind==='partial'){
  notes.push('ماده ۷۳: مستمری جزئی درصدی از مستمری کلی استحقاقی است. احتساب کمک تحت تکفل در این مبنا نیازمند تطبیق با بخشنامه اجرایی است.');
  finalAmount=totalPlus*pct/100;rows.push(textRow('درصد ازکارافتادگی',fa(pct)+' درصد'),moneyRow('مستمری ماهانه، درصد ضرب در مستمری کلی',finalAmount));
 }else{
  finalAmount=36*totalPlus*pct/100;rows.push(textRow('درصد نقص عضو',fa(pct)+' درصد'),moneyRow('غرامت یک‌جا، ۳۶ برابر مستمری ضرب در درصد',finalAmount));
 }
 if(minimum&&kind!=='organ'&&finalAmount<minimum){rows.push(moneyRow('حداقل مستمری واردشده',minimum));notes.push('حداقل مستمری واردشده از مبلغ محاسبه‌شده بیشتر است؛ اعمال آن باید با نوع مستمری و مقررات سال مربوط تطبیق شود.');}
 notes.push('تحت تکفل بودن همسر، فرزند، پدر و مادر طبق تبصره ۱ ماده ۷۲ باید جداگانه احراز شود.');
 return result(rows,notes,{basePension:total,dependentAddition:help,monthlyOrLumpSum:finalAmount});
}
function calculateSurvivors(input){
 input=input||{};
 var minimum=n(input.minimumDailyWage),pension=n(input.deceasedPension),rawSpouses=n(input.spouses),rawChildren=n(input.children),rawOrphans=n(input.orphanChildren),spouses=Math.floor(rawSpouses),children=Math.floor(rawChildren),orphans=Math.floor(rawOrphans);
 var father=!!input.father,mother=!!input.mother,years=n(input.years),avg=n(input.averageMonthlyWage),deathDateDay=input.deathDateDay,lawCutoffDay=input.lawCutoffDay,priorBenefitsStatus=input.priorBenefitsStatus||'unknown',deathCause=input.deathCause||'unknown',standardEligibility=input.standardEligibility||'unknown';
 if([minimum,pension,rawSpouses,rawChildren,rawOrphans,years,avg].some(function(x){return !Number.isFinite(x)||x<0;}))return invalid('مزد، سابقه و تعداد بازماندگان باید عدد معتبر و نامنفی باشند.');
 if([rawSpouses,rawChildren,rawOrphans].some(function(x){return Math.floor(x)!==x;})||orphans>children)return invalid('تعداد همسران و فرزندان باید عدد صحیح باشد و تعداد فرزندان فاقد پدر و مادر از کل فرزندان بیشتر نباشد.');
 if(['unknown','work','other','pensioner'].indexOf(deathCause)<0)return invalid('علت یا وضعیت فوت معتبر نیست.');
 if(['unknown','eligible','ineligible'].indexOf(standardEligibility)<0)return invalid('وضعیت احراز شرایط بند ۳ ماده ۸۰ معتبر نیست.');
 if(['unknown','not-used','used'].indexOf(priorBenefitsStatus)<0)return invalid('وضعیت استفاده قبلی از تعهدات معتبر نیست.');
 var groups=[];
 if(spouses)groups.push({type:'spouse',name:spouses>1?'هر همسر، از '+fa(spouses)+' همسر دائم':'همسر',each:.5/spouses,count:spouses});
 if(children-orphans>0)groups.push({type:'child',name:'هر فرزند',each:.25,count:children-orphans});
 if(orphans>0)groups.push({type:'orphan-child',name:'هر فرزند فاقد پدر و مادر',each:.5,count:orphans});
 if(father)groups.push({type:'parent',name:'پدر',each:.2,count:1});
 if(mother)groups.push({type:'parent',name:'مادر',each:.2,count:1});
 if(!groups.length)return{status:'missing'};
 if(deathCause==='unknown')return invalid('علت فوت باید مشخص شود؛ فوت ناشی از کار و فوت غیرناشی از کار مسیرهای قانونی متفاوت دارند.');
 var rows=[],notes=[],base,total=0;
 if(deathCause==='work'||deathCause==='pensioner'){
  if(!(pension>0))return invalid(deathCause==='work'?'در فوت ناشی از کار یا بیماری حرفه‌ای، سابقه بیمه شرط نیست؛ اما مبلغ مستمری استحقاقی باید از شعبه تأمین اجتماعی احراز و وارد شود.':'در فوت بیمه‌شده بازنشسته یا ازکارافتاده کلی مستمری‌بگیر، مبلغ مستمری حین فوت باید از حکم یا شعبه وارد شود.');
  base=pension;
  rows.push(moneyRow(deathCause==='work'?'مستمری استحقاقی تأییدشده متوفی':'مستمری حین فوتِ بازنشسته یا ازکارافتاده کلی',base));
  notes.push(deathCause==='work'?'فوت ناشی از حادثه کار یا بیماری حرفه‌ای، بند ۴ ماده ۸۰؛ سابقه بیمه شرط نیست. علت فوت و مبلغ مستمری باید با تأیید سازمان احراز شود.':'فوت بیمه‌شده بازنشسته یا ازکارافتاده کلی مستمری‌بگیر، بندهای ۱ و ۲ ماده ۸۰؛ مبنا مستمری حین فوتِ تأییدشده است.');
 }else if(years<1){
  return{status:'ineligible',error:'در فوت غیرناشی از کار با کمتر از یک سال سابقه، شرایط عمومی ماده ۸۰ و قانون متناسب‌سازی زیر ده سال احراز نمی‌شود؛ استحقاق باید با شعبه بررسی شود.'};
 }else if(years<10){
  if(deathCause==='unknown')return invalid('برای سابقه کمتر از ده سال، ناشی از کار بودن یا نبودن فوت باید مشخص شود.');
  if(standardEligibility==='eligible'){
   if(!(pension>0))return invalid('شرایط بند ۳ ماده ۸۰ احراز شده است؛ مبلغ مستمری استحقاقی را از حکم یا شعبه وارد کنید.');
   base=pension;
   rows.push(moneyRow('مستمری استحقاقی تأییدشده متوفی',base));
   notes.push('شرایط بند ۳ ماده ۸۰ به تأیید شعبه رسیده است؛ مبلغ مستمری استحقاقی از حکم/شعبه اخذ شود و سهم بازماندگان طبق ماده ۸۳ محاسبه می‌شود.');
  }else if(standardEligibility==='ineligible'){
   if(!Number.isFinite(deathDateDay)||!Number.isFinite(lawCutoffDay))return invalid('برای استفاده از قانون تعیین تکلیف سابقه زیر ده سال، تاریخ دقیق فوت لازم است.');
   if(deathDateDay<lawCutoffDay)return invalid('تاریخ فوت پیش از ۱۳۷۶/۰۷/۲۷ است و در محدوده قانون تعیین تکلیف سابقه زیر ده سال قرار نمی‌گیرد.');
   if(priorBenefitsStatus!=='not-used')return invalid('برای این مسیر باید عدم استفاده قبلی از تعهدات مرتبط تا ۱۳۹۲/۰۹/۱۱ احراز شود؛ در غیر این صورت محاسبه خودکار متوقف است.');
   groups=groups.filter(function(g){return g.type==='spouse'||g.type==='child'||g.type==='orphan-child';});
   if(!groups.length)return{status:'ineligible',error:'طبق تبصره ۱ قانون تعیین تکلیف مصوب ۱۳۹۲، مستمری متناسب با سنوات زیر ده سال برای همسر و فرزندان واجد شرایط است؛ برای والدین باید غرامت مقطوع و مقررات جداگانه بررسی شود.'};
   if(!(avg>0&&minimum>0))return{status:'missing'};
   base=Math.max(avg*years/30,minimum*years);
   rows.push(moneyRow('متوسط مزد ماهانه در ۷۲۰ روز آخر',avg),textRow('سابقه بیمه‌پردازی',fa(years)+' سال'),moneyRow('مستمری پایه متناسب با سنوات',base));
   notes.push('قانون تعیین تکلیف تأمین اجتماعی اشخاص دارای ده سال و کمتر سابقه، مصوب ۱۳۹۲: با احراز فقدان شرایط بند ۳ ماده ۸۰ و سایر شرایط زمانی، مستمری متناسب با سنوات برای همسر و فرزندان واجد شرایط محاسبه شد. حداقل متناسب با سنوات: حداقل مزد ماهانه × سنوات ÷ ۳۰.');
   notes.push('والدین در این مسیر مشمول مستمری متناسب با سنوات نیستند؛ غرامت مقطوع احتمالی والدین باید جداگانه طبق بخشنامه و وضعیت تاریخ فوت بررسی شود.');
  }else{
   return invalid('برای سابقه یک تا ده سال، احراز یا عدم احراز شرایط بند ۳ ماده ۸۰ باید از شعبه تأمین اجتماعی مشخص شود؛ برنامه حدس نمی‌زند.');
  }
 }else if(years<20){
  if(!(avg>0&&minimum>0))return{status:'missing'};
  base=Math.max(avg*years/30,minimum*years);
  rows.push(moneyRow('متوسط مزد ماهانه در ۷۲۰ روز آخر',avg),textRow('سابقه بیمه‌پردازی',fa(years)+' سال'),moneyRow('مستمری پایه متناسب با سنوات',base));
  notes.push('برای فوت بیمه‌شده دارای ده تا بیست سال سابقه، مستمری به نسبت سنوات و سهم‌های ماده ۸۳ برقرار می‌شود؛ حداقل متناسب با سنوات نیز اعمال شد. تبصره ۳ ماده ۸۰ اصلاحی ۱۴۰۳/۰۸/۰۲ و بخشنامه اجرایی.');
 }else{
  if(!(pension>0))return invalid('برای سابقه بیست سال و بیشتر در این مسیر، مبلغ مستمری استحقاقی متوفی را از حکم یا شعبه وارد کنید؛ محاسبه مستقل شرایط ماده ۸۰ نیازمند بررسی سوابق است.');
  base=pension;
  rows.push(moneyRow('مستمری استحقاقی تأییدشده متوفی',base));
  notes.push('مبلغ مستمری استحقاقی متوفی از حکم یا شعبه وارد شده است؛ انطباق شرایط ماده ۸۰ و نحوه محاسبه باید با پرونده بیمه‌ای تأیید شود.');
 }
 var sum=0;groups.forEach(function(g){sum+=g.each*g.count;});
 var scale=sum>0?1/sum:1;
 groups.forEach(function(g){var each=base*g.each*scale;total+=each*g.count;rows.push(moneyRow(g.name+(g.count>1&&g.name.indexOf('همسر')<0?' - '+fa(g.count)+' نفر':''),each));});
 rows.push(moneyRow('جمع مستمری بازماندگان',total));
 if(sum>1)notes.push('جمع فروض ماده ۸۳ از ۱۰۰ درصد بیشتر بود؛ سهم بازماندگان به نسبت کاهش یافت تا سقف مستمری رعایت شود.');
 else if(sum<1)notes.push('طبق ماده ۸۳ و بخشنامه اجرایی سازمان تأمین اجتماعی، صددرصد مستمری استحقاقی میان بازماندگان واجد شرایط، به نسبت سهام قانونی تقسیم شد.');
 rows.push(moneyRow('کمک هزینه کفن و دفن، بر مبنای حداقل مزد روز فوت',minimum*30));
 notes.push('سهم‌ها طبق ماده ۸۳: همسر ۵۰ درصد که بین همسران دائم مساوی تقسیم می‌شود، هر فرزند ۲۵ درصد و فرزند فاقد پدر و مادر ۵۰ درصد، پدر و مادر هر کدام ۲۰ درصد.','شرایط استحقاق همسر، فرزند و والدین طبق مواد ۸۱ و ۸۲ باید جداگانه احراز شود.');
 return result(rows,notes,{shareTotal:sum>0?1:0,scale:scale,totalMonthlyPension:total,baseMonthlyPension:base});
}
function calculateSickness(input){
 input=input||{};
 var minimum=n(input.minimumDailyWage),cause=input.cause||'work',hospitalized=!!input.hospitalized;
 var dependent=!!input.dependent,days=n(input.days),employerPays=!!input.employerPays;
 var avg=n(input.averageDailyWage)||(n(input.last90Total)/(n(input.workDays)||90));
 if(days<0||avg<0||minimum<0)return invalid('روزهای بیماری، مزد و حداقل مزد باید نامنفی باشند.');
 if(!avg||!days)return{status:'missing'};
 var rate=dependent?.75:(hospitalized?.5:2/3);
 var rateText=dependent?'سه‌چهارم':(hospitalized?'یک‌دوم، بستری به هزینه سازمان':'دوسوم');
 var base=Math.max(avg,minimum),waiting=(cause==='ill'&&!hospitalized)?3:0;
 var payableDays=Math.max(0,days-waiting),daily=base*rate;
 if(employerPays)return result([moneyRow('غرامت دستمزد از سازمان',0)],['طبق ماده ۶۴، وقتی کارفرما به موجب قوانین و مقررات دیگر مکلف است مزد یا حقوق بیمار را بپردازد، سازمان فقط عهده‌دار معالجه است و غرامت دستمزد پرداخت نمی‌کند. مزد را باید از کارفرما مطالبه کرد.'],{dailyBenefit:0,payableDays:0,totalBenefit:0});
 var rows=[moneyRow('آخرین مزد روزانه',avg)];
 if(avg<minimum)rows.push(moneyRow('مبنا پس از کف حداقل مزد روزانه',base));
 rows.push(textRow('نرخ غرامت',rateText),moneyRow('غرامت روزانه',daily),textRow('روزهای عدم توانایی کار',fa(days)+' روز'));
 if(waiting)rows.push(textRow('سه روز اول بدون پرداخت',fa(Math.min(waiting,days))+' روز'));
 rows.push(moneyRow('جمع غرامت',daily*payableDays));
 var notes=['نرخ: با تحت تکفل داشتن همسر، فرزند، پدر یا مادر سه‌چهارم آخرین مزد روزانه، بدون تحت تکفل دوسوم، و بدون تحت تکفل با بستری به هزینه‌ی سازمان یک‌دوم. ماده ۶۲ بندهای ۳ و ۴.','در حادثه یا بیماری حرفه‌ای از روز اول پرداخت می‌شود. در بیماری عادی اگر بستری نشود از روز چهارم. ماده ۶۲ بند ۱.','مزد روزانه: جمع دریافتی مشمول حق بیمه در ۹۰ روز قبل از شروع بیماری تقسیم بر روزهای کار. ماده ۶۳. غرامت نباید از غرامت حداقل مزد کارگر عادی کمتر باشد، پس کف حداقل مزد اعمال شد.','پرداخت تا زمانی ادامه دارد که ازکارافتادگی تشخیص داده نشده باشد. اگر طبق قانون دیگری کارفرما مکلف به پرداخت حقوق باشد، ماده ۶۴ را ببینید.'];
 return result(rows,notes,{dailyBenefit:daily,payableDays:payableDays,totalBenefit:daily*payableDays,waitingDays:Math.min(waiting,days)});
}
var api={calculateSickness:calculateSickness,calculateUnemployment:calculateUnemployment,calculateRetirement:calculateRetirement,calculateDisability:calculateDisability,calculateSurvivors:calculateSurvivors};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DaftarSocialInsuranceCalculations=api;
})(typeof window!=='undefined'?window:globalThis);
