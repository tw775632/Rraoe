//2.8 主页面小组件：上 2/3 图片（固定 id 存 media 仓库）+ 下 1/3 纪念日天数
const HOME_WIDGET_MEDIA_ID = "home-widget-image";//固定 id：同一个位置只留一条，换图就是覆盖
const HOME_WIDGET_GUIDE_TEXT = "点这里设定纪念日";//未设定纪念日时下 1/3 的引导字
const ANNIVERSARY_WHEEL_ROW = 44;//一行 44px，与 CSS 的 .anniversaryWheel .wheelItem 高度一致
const ANNIVERSARY_YEAR_FLOOR = 1900;//年份下限；当前选中年份更早时按它往下让，保证一定能表示
const ANNIVERSARY_YEAR_AHEAD = 50;//年份上限 = 今年 + 50

let homeWidgetImageUrl = "";//小组件图片缓存：空串表示没设过，走浅灰占位
//弹窗里的临时状态：点「确认」才写进设置
let anniversaryWheelYear = 0;
let anniversaryWheelMonth = 1;
let anniversaryWheelDay = 1;
let anniversaryWheelYears = [];//年份列的可选值（数字）
let anniversaryWheelOpened = false;//没展开日期滚轮就点确认时，保留原来的日期不动

/* ===== 天数 ===== */
//该年月实际天数；month 传 1–12，下个月第 0 天就是本月最后一天（闰年 2 月自动 29）
function daysInMonth(year, month){
    return new Date(year, month, 0).getDate();
}

//纪念日和今天都归零到本地 0 点再相减，再除以一天取整：不受时区与 DST 的小时偏移影响
//返回 null = 没设定；0 = 就是今天；正数 = 过去多少天；负数 = 还有多少天
function anniversaryDayDiff(){
    const parsed = parseAnniversaryDate(appSettings.anniversaryDate);
    if(!parsed){
        return null;
    }
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(parsed.year, parsed.month - 1, parsed.day);
    return Math.round((today.getTime() - target.getTime()) / 86400000);
}

/* ===== 渲染 ===== */
function renderHomeWidget(){
    const imageBtn = document.getElementById("homeWidgetImageBtn");
    const daysEl = document.getElementById("homeWidgetDays");
    const metaEl = document.getElementById("homeWidgetMeta");
    if(!imageBtn || !daysEl || !metaEl){
        return;
    }
    imageBtn.style.backgroundImage = homeWidgetImageUrl ? 'url("' + homeWidgetImageUrl + '")' : "";
    const parsed = parseAnniversaryDate(appSettings.anniversaryDate);
    if(!parsed){//未设定：不显示天数，只留一行引导字
        daysEl.textContent = "";
        daysEl.style.display = "none";
        metaEl.textContent = HOME_WIDGET_GUIDE_TEXT;
        metaEl.classList.add("isGuide");
        return;
    }
    const diff = anniversaryDayDiff();
    daysEl.style.display = "";
    metaEl.classList.remove("isGuide");
    if(diff > 0){//过去的纪念日：显示已经过去的天数
        daysEl.textContent = String(diff);
        daysEl.classList.remove("isWide");
    }else if(diff === 0){//就是今天
        daysEl.textContent = "今天";
        daysEl.classList.add("isWide");
    }else{//未来的纪念日：显示「还有 N 天」，不出负数
        daysEl.textContent = "还有 " + Math.abs(diff) + " 天";
        daysEl.classList.add("isWide");
    }
    metaEl.textContent = parsed.year + "年" + parsed.month + "月" + parsed.day + "日"
        + (appSettings.anniversaryText ? " · " + appSettings.anniversaryText : "");
}

/* ===== 图片：media 仓库固定 id，和聊天背景 / 主页面壁纸同一套路 ===== */
async function loadHomeWidgetImage(){
    const item = mediaMap[HOME_WIDGET_MEDIA_ID];
    homeWidgetImageUrl = item && isEmbeddedDataUrl(item.data) ? item.data : "";
}

//固定 id 覆盖式写入：先在副本上拼好，写库成功后才改内存
async function saveHomeWidgetImage(dataUrl){
    const nextMedia = mediaData.filter(function(item){ return !item || item.id !== HOME_WIDGET_MEDIA_ID; });
    nextMedia.push({
        id: HOME_WIDGET_MEDIA_ID,
        kind: MEDIA_KIND_HOME_WIDGET,
        mime: mediaMimeOf(dataUrl),
        data: dataUrl,
        createdAt: Date.now(),
    });
    await saveData("media", "all", nextMedia);
    mediaData = nextMedia;
    rebuildMediaMap();
    homeWidgetImageUrl = dataUrl;
}

//恢复默认：删掉固定 id 那条记录并清缓存，立刻还原浅灰占位
async function clearHomeWidgetImage(){
    const nextMedia = mediaData.filter(function(item){ return !item || item.id !== HOME_WIDGET_MEDIA_ID; });
    await saveData("media", "all", nextMedia);
    mediaData = nextMedia;
    rebuildMediaMap();
    homeWidgetImageUrl = "";
    renderHomeWidget();
}

//选图：先清 value，同一张图也能再选一次
function openHomeWidgetPicker(){
    const input = document.getElementById("homeWidgetImageFileInput");
    input.value = "";
    input.click();
}

function closeHomeWidgetChoice(){
    document.getElementById("homeWidgetChoiceModal").classList.remove("show");
}

//选完图：非图片 / 解码失败 / 压缩异常 / 写库失败都静默返回，原图不变
async function handleHomeWidgetFile(file){
    if(!file || !/^image\//.test(file.type)){
        return;
    }
    let dataUrl;
    try{
        dataUrl = await prepareBackgroundImage(file);//复用背景图那套：长边 1600 / JPEG 0.82 / 只缩不放 / 不裁剪
    }catch(error){
        return;
    }
    if(!dataUrl){
        return;
    }
    try{
        await saveHomeWidgetImage(dataUrl);
    }catch(error){
        return;
    }
    renderHomeWidget();
}

/* ===== 纪念日滚轮：三列各自吸附，scrollTop ÷ 行高四舍五入就是选中项 ===== */
function markAnniversaryColumn(wheelId, activeIndex){
    const wheel = document.getElementById(wheelId);
    if(!wheel){
        return;
    }
    const track = wheel.querySelector(".wheelTrack");
    if(!track){
        return;
    }
    Array.prototype.forEach.call(track.children, function(row, i){
        row.classList.toggle("active", i === activeIndex);
    });
}

//铺一列：先清空再逐项建，最后滚到选中项（弹窗已展开才能写 scrollTop）
function fillAnniversaryColumn(wheelId, trackId, texts, activeIndex){
    const wheel = document.getElementById(wheelId);
    const track = document.getElementById(trackId);
    if(!wheel || !track){
        return;
    }
    track.innerHTML = "";
    texts.forEach(function(text){
        const row = document.createElement("div");
        row.className = "wheelItem";
        row.textContent = text;
        track.appendChild(row);
    });
    void wheel.offsetHeight;//先让布版生效，再写 scrollTop，避免滚不到位
    wheel.scrollTop = activeIndex * ANNIVERSARY_WHEEL_ROW;//选中项正好落在中间高亮带
    markAnniversaryColumn(wheelId, activeIndex);
}

function anniversaryWheelIndex(wheelId, count){
    const wheel = document.getElementById(wheelId);
    if(!wheel || count <= 0){
        return 0;
    }
    return Math.min(count - 1, Math.max(0, Math.round(wheel.scrollTop / ANNIVERSARY_WHEEL_ROW)));
}

function buildAnniversaryYearList(focusYear){
    const max = Math.max(new Date().getFullYear() + ANNIVERSARY_YEAR_AHEAD, focusYear);
    const min = Math.min(ANNIVERSARY_YEAR_FLOOR, focusYear);
    const list = [];
    for(let year = min; year <= max; year++){
        list.push(year);
    }
    return list;
}

function fillAnniversaryYearWheel(){
    anniversaryWheelYears = buildAnniversaryYearList(anniversaryWheelYear);
    const index = Math.max(0, anniversaryWheelYears.indexOf(anniversaryWheelYear));
    fillAnniversaryColumn("anniversaryYearWheel", "anniversaryYearTrack", anniversaryWheelYears.map(function(year){
        return year + "年";
    }), index);
}

function fillAnniversaryMonthWheel(){
    const texts = [];
    for(let month = 1; month <= 12; month++){
        texts.push(month + "月");
    }
    fillAnniversaryColumn("anniversaryMonthWheel", "anniversaryMonthTrack", texts, anniversaryWheelMonth - 1);
}

//日的列按当前年月重建：闰年 2 月是 29 天；选中的日超出就夹到月末
function fillAnniversaryDayWheel(){
    const total = daysInMonth(anniversaryWheelYear, anniversaryWheelMonth);
    if(anniversaryWheelDay > total){
        anniversaryWheelDay = total;
    }
    const texts = [];
    for(let day = 1; day <= total; day++){
        texts.push(day + "日");
    }
    fillAnniversaryColumn("anniversaryDayWheel", "anniversaryDayTrack", texts, anniversaryWheelDay - 1);
}

function openAnniversaryModal(){
    const parsed = parseAnniversaryDate(appSettings.anniversaryDate);
    const now = new Date();
    anniversaryWheelYear = parsed ? parsed.year : now.getFullYear();
    anniversaryWheelMonth = parsed ? parsed.month : now.getMonth() + 1;
    anniversaryWheelDay = parsed ? parsed.day : now.getDate();
    anniversaryWheelOpened = false;
    anniversaryWheelYears = [];
    document.getElementById("anniversaryTextInput").value = appSettings.anniversaryText;
    document.getElementById("anniversaryWheelArea").classList.remove("open");
    document.getElementById("anniversaryModal").classList.add("show");
}

function closeAnniversaryModal(){
    document.getElementById("anniversaryModal").classList.remove("show");
}

//点「设定纪念日」才展开日期选择：必须先展开再铺，display:none 时 scrollTop 设不进去
function openAnniversaryWheels(){
    anniversaryWheelOpened = true;
    document.getElementById("anniversaryWheelArea").classList.add("open");
    fillAnniversaryYearWheel();
    fillAnniversaryMonthWheel();
    fillAnniversaryDayWheel();
}

/* ===== 事件 ===== */
//上 2/3：没图直接选图；已有图先弹「更换图片 / 恢复默认 / 取消」
document.getElementById("homeWidgetImageBtn").addEventListener("click", function(){
    if(!homeWidgetImageUrl){
        openHomeWidgetPicker();
        return;
    }
    document.getElementById("homeWidgetChoiceModal").classList.add("show");
});

document.getElementById("homeWidgetChooseBtn").addEventListener("click", function(){
    closeHomeWidgetChoice();
    openHomeWidgetPicker();
});

document.getElementById("homeWidgetResetBtn").addEventListener("click", async function(){
    closeHomeWidgetChoice();
    await clearHomeWidgetImage();
});

document.getElementById("homeWidgetCancelBtn").addEventListener("click", closeHomeWidgetChoice);
document.getElementById("homeWidgetChoiceModal").addEventListener("click", function(event){
    if(event.target === this){
        closeHomeWidgetChoice();//点遮罩关闭
    }
});

document.getElementById("homeWidgetImageFileInput").addEventListener("change", function(){
    const file = this.files && this.files[0];
    this.value = "";
    if(file){
        handleHomeWidgetFile(file);
    }
});

//下 1/3：整条可点，打开纪念日弹窗
document.getElementById("homeWidgetAnniversaryBtn").addEventListener("click", openAnniversaryModal);
document.getElementById("anniversaryPickBtn").addEventListener("click", openAnniversaryWheels);
document.getElementById("anniversaryCancelBtn").addEventListener("click", closeAnniversaryModal);
document.getElementById("anniversaryModal").addEventListener("click", function(event){
    if(event.target === this){
        closeAnniversaryModal();//点遮罩关闭
    }
});

//文本上限 10 个字符：按字符数截断，别让 emoji 之类占两位
document.getElementById("anniversaryTextInput").addEventListener("input", function(){
    const limited = Array.from(this.value).slice(0, 10).join("");
    if(limited !== this.value){
        this.value = limited;
    }
});

//年份列滚动：变了就按新年月重建日的列（闰年 2 月天数跟着变）
document.getElementById("anniversaryYearWheel").addEventListener("scroll", function(){
    const index = anniversaryWheelIndex("anniversaryYearWheel", anniversaryWheelYears.length);
    markAnniversaryColumn("anniversaryYearWheel", index);
    const year = anniversaryWheelYears[index];
    if(year === undefined || year === anniversaryWheelYear){
        return;
    }
    anniversaryWheelYear = year;
    fillAnniversaryDayWheel();
});

//月份列滚动：同样联动日的列
document.getElementById("anniversaryMonthWheel").addEventListener("scroll", function(){
    const index = anniversaryWheelIndex("anniversaryMonthWheel", 12);
    markAnniversaryColumn("anniversaryMonthWheel", index);
    const month = index + 1;
    if(month === anniversaryWheelMonth){
        return;
    }
    anniversaryWheelMonth = month;
    fillAnniversaryDayWheel();
});

//日的列滚动：只更新选中值
document.getElementById("anniversaryDayWheel").addEventListener("scroll", function(){
    const total = daysInMonth(anniversaryWheelYear, anniversaryWheelMonth);
    const index = anniversaryWheelIndex("anniversaryDayWheel", total);
    markAnniversaryColumn("anniversaryDayWheel", index);
    anniversaryWheelDay = index + 1;
});

//确认：文本总是保存；日期只有展开过滚轮才覆盖，没展开就保留原来的
document.getElementById("anniversaryConfirmBtn").addEventListener("click", async function(){
    const text = normalizeAnniversaryText(document.getElementById("anniversaryTextInput").value);
    const date = anniversaryWheelOpened
        ? anniversaryWheelYear + "-" + String(anniversaryWheelMonth).padStart(2, "0") + "-" + String(anniversaryWheelDay).padStart(2, "0")
        : appSettings.anniversaryDate;
    appSettings = normalizeSettings(Object.assign({}, appSettings, {
        anniversaryDate: date,
        anniversaryText: text,
    }));
    closeAnniversaryModal();
    renderHomeWidget();//先按新值重绘，再落库
    await saveSettings();
});
