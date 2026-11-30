(function(root){
'use strict';
function n(v){var x=Number(v);return Number.isFinite(x)?x:0;}
function fa(v){return String(v).replace(/\d/g,function(d){return '۰۱۲۳۴۵۶۷۸۹'[Number(d)];});}
function moneyRow(label,value){return[label,value,'money'];}
function textRow(label,value){return[label,String(value),'text'];}
function result(rows,notes,values){return{status:'ok',rows:rows,notes:notes,values:values||{}};}
function calculateUnemployment(input){
 input=input||{};
 var min=n(input.minimumDailyWage),hist=n(input.insuredMonths),married=!!input.married;
 var dependents=Math.min(n(input.dependents),4),used=n(input.usedMonths);
 var avg=n(input.averageDailyWage)||(n(input.last90Total)/(n(input.workDays)||90));
 if(!avg)return{status:'missing'};
 var brackets=[[6,24,6,12],[25,120,12,18],[121,180,18,26],[181,240,26,36],[241,99999,36,50]],bracket=null;
 brackets.forEach(function(r){if(hist>=r[0]&&hist<=r[1])bracket=r;});
 var base=avg*.55,add=dependents*.1*min,sum=base+add,cap=avg*.8,benefit=Math.min(sum,cap);
 var rows=[moneyRow('متوسط مزد روزانه',avg),moneyRow('۵۵ درصد متوسط مزد',base)];
 if(dependents)rows.push(moneyRow('افزوده برای '+fa(dependents)+' نفر تحت تکفل',add));
 rows.push(moneyRow('سقف ۸۰ درصد متوسط مزد',cap),moneyRow('مقرری روزانه',benefit),moneyRow('مقرری ماهانه، سی روز',benefit*30));
 var notes=[],duration=0,remaining=0;
 if(!bracket){rows.push(textRow('مدت پرداخت','سابقه کمتر از ۶ ماه - مشمول نیست'));notes.push('ماده ۶: حداقل ۶ ماه سابقه پرداخت بیمه لازم است، مگر در بیکاری ناشی از حوادث قهری موضوع تبصره ۲ ماده ۲.');}
 else{
  duration=(married||dependents>0)?bracket[3]:bracket[2];remaining=Math.max(0,duration-used);
  rows.push(textRow('حداکثر مدت با این سابقه',fa(duration)+' ماه'));
  if(used)rows.push(textRow('مانده پس از '+fa(used)+' ماه استفاده‌شده',fa(remaining)+' ماه'));
  rows.push(moneyRow('جمع مقرری برای مدت مانده',benefit*30*remaining));
 }
 if(benefit<min){rows.push(moneyRow('اگر کف حداقل دستمزد اعمال شود',min));notes.push('مقرری محاسبه‌شده از حداقل دستمزد کمتر است. ماده ۷ می‌گوید مجموع نباید از حداقل دستمزد کمتر و از ۸۰ درصد متوسط مزد بیشتر باشد، و در این حالت دو شرط با هم نمی‌خوانند. متن قانون اولویتی نمی‌دهد.');}
 notes.push('روش محاسبه: ۵۵ درصد متوسط مزد، به‌اضافه ۱۰ درصد حداقل دستمزد برای هر تحت تکفل تا چهار نفر، و سقف ۸۰ درصد. ماده ۷ بند ب.','متوسط مزد: جمع دریافتی مشمول حق بیمه در ۹۰ روز آخر تقسیم بر روزهای کار. ماده ۷ تبصره ۱.','اگر زن و شوهر هر دو بیکار باشند، فقط یکی از آن‌ها از افزایش فرزندان بهره می‌برد. تبصره ۴.');
 return result(rows,notes,{dailyBenefit:benefit,monthlyBenefit:benefit*30,durationMonths:duration,remainingMonths:remaining});
}
function calculateRetirement(input){
 input=input||{};
 var male=input.male!==false,age=n(input.age),years=n(input.insuredYears),hard=Math.min(n(input.hazardousYears),years);
 var avg=n(input.averageMonthlyWage)||(n(input.last24Total)/24);
 if(!avg||!years)return{status:'missing'};
 var effective=years+hard*.5,used=Math.min(effective,35),pension=avg*used/30;
 var rows=[moneyRow('متوسط مزد ماهانه، دو سال آخر',avg),textRow('سابقه پرداخت حق بیمه',fa(years)+' سال')];
 if(hard)rows.push(textRow('سابقه با ضریب کار سخت و زیان‌آور',fa(effective)+' سال، هر سال کار سخت یک‌ونیم سال'));
 rows.push(textRow('سال‌های محاسبه‌شده',fa(used)+' از حداکثر ۳۵'),moneyRow('مستمری ماهانه',pension),moneyRow('مستمری سالانه، دوازده ماه',pension*12));
 var routes=[];
 if(years>=20&&age>=(male?60:55))routes.push('سن '+(male?'مرد ۶۰':'زن ۵۵')+' سال با حداقل ۲۰ سال سابقه');
 if(years>=30&&age>=(male?50:45))routes.push('۳۰ سال سابقه با سن '+(male?'۵۰':'۴۵')+' سال');
 if(years>=35)routes.push('۳۵ سال سابقه، بدون شرط سنی');
 if(hard>=20)routes.push('۲۰ سال کار سخت و زیان‌آور، به شرط توالی ۲۰ سال یا تناوب ۲۵ سال');
 rows.push(textRow('برآورد شرایط بازنشستگی',routes.length?'با اطلاعات واردشده این مسیر محتمل است: '+routes.join(' - '):'با اطلاعات واردشده هیچ‌کدام از مسیرهای شناخته‌شده محتمل نیست'));
 var notes=['احراز قطعی شرایط بازنشستگی با سازمان تأمین اجتماعی است. این بخش فقط برآورد است و مسیرهای انتقالی و استثناها را در نظر نمی‌گیرد. مبلغ مستمری جدا از احراز شرایط حساب شده است.','فرمول: یک‌سی‌ام متوسط مزد ضرب در سنوات پرداخت حق بیمه، حداکثر ۳۵ سی‌ام. ماده ۷۷. متوسط مزد: جمع مزد مشمول بیمه در دو سال آخر تقسیم بر ۲۴.'];
 if(effective>35)notes.push('سابقه بیش از ۳۵ سال است و مستمری به سقف ۳۵ سی‌ام رسید.');
 notes.push('حداقل سابقه عمومی طبق جزء ۳ بند ب تبصره ۲ ماده ۷۶ به ۲۰ سال رسیده است. زنان با ۲۰ سال سابقه و ۴۲ سال سن در صورت پرداخت حق بیمه ۲۰ روز اضافه، طبق تبصره ۴ می‌توانند بازنشسته شوند.','افزایش سالانه و حداقل مستمری ۱۴۰۵ در این عدد لحاظ نشده است. اگر مستمری واقعی را از سازمان دارید، آن را ملاک قرار دهید.');
 return result(rows,notes,{effectiveYears:effective,calculatedYears:used,monthlyPension:pension,eligibleRoutes:routes});
}
function calculateDisability(input){
 input=input||{};
 var kind=input.kind||'work',pct=n(input.percent),years=n(input.insuredYears),dependent=!!input.dependent,minimum=n(input.minimumPension);
 var avg=n(input.averageMonthlyWage)||(n(input.wageTotal)&&n(input.workDays)?n(input.wageTotal)/n(input.workDays)*30:0);
 if(!avg||((kind!=='work'&&kind!=='nonwork')&&!pct))return{status:'missing'};
 if(kind!=='nonwork'&&!years)years=0;
 var raw=avg*years/30,lo=avg*.5,hi=avg,total=Math.min(Math.max(raw,lo),hi),help=0;
 if(dependent&&total<avg*.6)help=Math.min(total*.1,avg*.6-total);
 var totalPlus=total+help;
 var names={work:'ازکارافتادگی کلی ناشی از کار - ماده ۷۱ و ۷۲',nonwork:'ازکارافتادگی کلی غیرناشی از کار - ماده ۷۵',partial:'ازکارافتادگی جزئی ناشی از کار - ماده ۷۳',organ:'نقص عضو ناشی از کار - ماده ۷۴'};
 var rows=[textRow('نوع',names[kind]||names.work),moneyRow('متوسط مزد ماهانه، ۷۲۰ روز آخر',avg)];
 var notes=['متوسط مزد: جمع مزد مشمول بیمه در ۷۲۰ روز قبل از حادثه یا بیماری، تقسیم بر روزهای کار، ضرب در ۳۰. ماده ۷۲ تبصره ۲.'];
 rows.push(moneyRow('مستمری پایه، یک‌سی‌ام ضرب در '+fa(years)+' سال',raw),moneyRow('مستمری کلی پس از کف ۵۰ و سقف ۱۰۰ درصد',total));
 if(help)rows.push(moneyRow('کمک ۱۰ درصد برای تحت تکفل',help));
 if(dependent&&!help)notes.push('کمک ۱۰ درصد تحت تکفل فقط وقتی داده می‌شود که مستمری از ۶۰ درصد متوسط مزد کمتر باشد و جمع از ۶۰ درصد نگذرد.');
 var finalAmount;
 if(kind==='work'||kind==='nonwork'){
  finalAmount=totalPlus;rows.push(moneyRow('مستمری ماهانه',finalAmount));
  if(kind==='nonwork')notes.push('شرط ماده ۷۵: حداقل حق بیمه یک سال کار، شامل ۹۰ روز در یک سال آخر، ظرف ده سال قبل از حادثه یا بیماری. تشخیص با کمیسیون پزشکی است.');
  else notes.push('در ازکارافتادگی ناشی از کار مدت پرداخت حق بیمه شرط نیست.');
 }else if(kind==='partial'){
  notes.push('ماده ۷۳ می‌گوید مستمری جزئی درصدی از مستمری کلی استحقاقی است. متن صریح نیست که کمک ۱۰ درصدی تحت تکفل در این مبنا بیاید یا نه. در این محاسبه آمده است.');
  finalAmount=totalPlus*pct/100;rows.push(textRow('درصد ازکارافتادگی',fa(pct)+' درصد'),moneyRow('مستمری ماهانه، درصد ضرب در مستمری کلی',finalAmount));
  if(pct<33||pct>66)notes.push('ماده ۷۳ برای ۳۳ تا ۶۶ درصد است. عدد واردشده خارج از این محدوده است.');
 }else{
  finalAmount=36*totalPlus*pct/100;rows.push(textRow('درصد نقص عضو',fa(pct)+' درصد'),moneyRow('غرامت یک‌جا، ۳۶ برابر مستمری ضرب در درصد',finalAmount));
  if(pct<10||pct>33)notes.push('ماده ۷۴ برای ۱۰ تا ۳۳ درصد است. عدد واردشده خارج از این محدوده است.');
 }
 if(minimum&&kind!=='organ'&&finalAmount<minimum){rows.push(moneyRow('اگر حداقل مستمری واردشده اعمال شود',minimum));notes.push('مستمری محاسبه‌شده از حداقل مستمری وارد‌شده کمتر است. حداقل مستمری در متن‌های فرستاده‌شده نبود و باید از اعلام سازمان وارد شود.');}
 notes.push('تحت تکفل بودن همسر، فرزند، پدر و مادر طبق تبصره ۱ ماده ۷۲ است.');
 return result(rows,notes,{basePension:total,dependentAddition:help,monthlyOrLumpSum:finalAmount});
}
function calculateSurvivors(input){
 input=input||{};
 var minimum=n(input.minimumDailyWage),pension=n(input.deceasedPension),spouses=n(input.spouses),children=n(input.children),orphans=Math.min(n(input.orphanChildren),children);
 var father=!!input.father,mother=!!input.mother,mode=input.mode||'pension',years=n(input.years);
 var groups=[];
 if(spouses)groups.push({name:spouses>1?'هر همسر، از '+fa(spouses)+' همسر دائم':'همسر',each:.5/spouses,count:spouses});
 if(children-orphans>0)groups.push({name:'هر فرزند',each:.25,count:children-orphans});
 if(orphans>0)groups.push({name:'هر فرزند فاقد پدر و مادر',each:.5,count:orphans});
 if(father)groups.push({name:'پدر',each:.2,count:1});
 if(mother)groups.push({name:'مادر',each:.2,count:1});
 if(!groups.length)return{status:'missing'};
 var sum=0;groups.forEach(function(g){sum+=g.each*g.count;});
 var scale=sum>1?1/sum:1,rows=[],notes=[],base,total=0;
 if(mode==='lump'){
  if(!years)return{status:'missing'};
  base=years*minimum*30;rows.push(moneyRow('غرامت یک‌جا، '+fa(years)+' ماه حداقل دستمزد',base));
  groups.forEach(function(g){rows.push(moneyRow(g.name+(g.count>1?' - '+fa(g.count)+' نفر':''),base*g.each*scale));});
  notes.push('فوت با سابقه یک تا ده سال: برای هر سال سابقه، یک ماه حداقل دستمزد کارگر عادی در زمان فوت، یک‌جا و به نسبت سهام ماده ۸۳. ماده ۸۰ بند ۳ تبصره ۳.','حداقل دستمزد ماهانه از عدد ثبت‌شده‌ی ۱۴۰۵ حساب شد، یعنی روزانه ضرب در ۳۰. اگر فوت در سال دیگری بوده، عدد پایین صفحه را عوض کنید.');
 }else{
  if(!pension)return{status:'missing'};
  base=pension;rows.push(moneyRow('مستمری استحقاقی متوفی',pension));
  groups.forEach(function(g){var each=pension*g.each*scale;total+=each*g.count;rows.push(moneyRow(g.name+(g.count>1&&g.name.indexOf('همسر')<0?' - '+fa(g.count)+' نفر':''),each));});
  rows.push(moneyRow('جمع مستمری بازماندگان',total));
  notes.push('سهم‌ها طبق ماده ۸۳: همسر پنجاه درصد مستمری متوفی که بین چند همسر دائم مساوی تقسیم می‌شود، هر فرزند بیست‌وپنج درصد و اگر پدر و مادر را از دست داده باشد پنجاه درصد، پدر و مادر هر کدام بیست درصد.');
  if(sum>1)notes.push('جمع سهم‌ها از ۱۰۰ درصد گذشت و سهم همه به نسبت کم شد، طبق همان ماده.');
  notes.push('مستمری استحقاقی متوفی: اگر بازنشسته یا ازکارافتاده‌ی کلی بوده همان مستمری، و اگر در حال کار فوت کرده مستمری ازکارافتادگی کلی که برایش برقرار می‌شد. ماده ۸۳ تبصره. این عدد را از ماشین‌حساب‌های بازنشستگی و ازکارافتادگی بگیرید یا از سازمان.');
 }
 rows.push(moneyRow('هزینه کفن و دفن، مصوبه شورای عالی',minimum*30));
 notes.push('کفن و دفن: معادل حداقل دستمزد ماهانه‌ی سال فوت، طبق مصوبه‌ی ۱۳۸۶/۱۱/۲۰ شورای عالی تأمین اجتماعی. حداقل دستمزد ۱۴۰۵ ضرب در ۳۰ گرفته شد.','شرایط فوت بیمه‌شده طبق ماده ۸۰: بازنشسته، ازکارافتاده‌ی کلی مستمری‌بگیر، فوت با حداقل یک سال حق بیمه در ده سال آخر که ۹۰ روز آن در سال آخر باشد، یا فوت ناشی از کار. برای سابقه ۱۰ تا ۲۰ سال متن «به نسبت سنوات» می‌گوید و فرمول نسبت را نداده است.','شرایط همسر، فرزند و والدین طبق ماده ۸۱ و ۸۲ باید جداگانه احراز شود.');
 return result(rows,notes,{shareTotal:sum>1?1:sum,scale:scale,totalMonthlyPension:total});
}

function calculateSickness(input){
 input=input||{};
 var minimum=n(input.minimumDailyWage),cause=input.cause||'work',hospitalized=!!input.hospitalized;
 var dependent=!!input.dependent,days=n(input.days),employerPays=!!input.employerPays;
 var avg=n(input.averageDailyWage)||(n(input.last90Total)/(n(input.workDays)||90));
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
 var notes=['نرخ: با تحت تکفل داشتن همسر، فرزند، پدر یا مادر سه‌چهارم آخرین مزد روزانه، بدون تحت تکفل دوسوم، و بدون تحت تکفل با بستری به هزینه‌ی سازمان یک‌دوم. ماده ۶۲ بندهای ۳ و ۴.','در حادثه یا بیماری حرفه‌ای از روز اول پرداخت می‌شود. در بیماری عادی اگر بستری نشود از روز چهارم. ماده ۶۲ بند ۱.','مزد روزانه: جمع دریافتی مشمول حق بیمه در ۹۰ روز قبل از شروع بیماری تقسیم بر روزهای کار. ماده ۶۳. غرامت نباید از غرامت حداقل مزد کارگر عادی کمتر باشد، پس کف حداقل مزد ۱۴۰۵ اعمال شد.','پرداخت تا زمانی ادامه دارد که ازکارافتادگی تشخیص داده نشده باشد. اگر طبق قانون دیگری کارفرما مکلف به پرداخت حقوق باشد، ماده ۶۴ را ببینید.'];
 return result(rows,notes,{dailyBenefit:daily,payableDays:payableDays,totalBenefit:daily*payableDays,waitingDays:Math.min(waiting,days)});
}
var api={calculateSickness:calculateSickness,calculateUnemployment:calculateUnemployment,calculateRetirement:calculateRetirement,calculateDisability:calculateDisability,calculateSurvivors:calculateSurvivors};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DaftarSocialInsuranceCalculations=api;
})(typeof window!=='undefined'?window:globalThis);
