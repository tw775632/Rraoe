//2.552 查找聊天记录：本版只渲染月历与记录统计，点击日期不跳转（2.553 再做）
//日期键：YYYY-MM-DD，供 data-date 与记录统计共用
function chatHistoryDateKey(date){
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}
//按日期键还原 Date，只用于取最早记录所在月份
function chatHistoryParseKey(key){
    const parts = key.split("-");
    return new Date(+parts[0], +parts[1] - 1, +parts[2]);
}
//一个月渲染成：标题 + 横线 + 日期网格；有记录黑、无记录灰
function buildChatHistoryMonth(year, month, dayCount, today){
    const card = document.createElement("div");
    card.className = "calMonth";
    card.dataset.month = year + "-" + String(month + 1).padStart(2, "0");

    const days = new Date(year, month + 1, 0).getDate();//这个月有多少天
    let monthHasRecord = false;
    for(let d = 1; d <= days; d++){
        if(dayCount[chatHistoryDateKey(new Date(year, month, d))]){
            monthHasRecord = true;
            break;
        }
    }
    if(!monthHasRecord){
        card.classList.add("noRecord");//整月无记录：标题灰色
    }

    const title = document.createElement("div");
    title.className = "calMonthTitle";
    title.textContent = (month + 1) + "月";

    const line = document.createElement("div");
    line.className = "calMonthLine";//月份标题与日期之间的横线

    const grid = document.createElement("div");
    grid.className = "calGrid";
    const firstWeekDay = new Date(year, month, 1).getDay();//周日 0 开始，和表头对齐
    for(let i = 0; i < firstWeekDay; i++){
        const blank = document.createElement("div");
        blank.className = "calDay empty";//占位不显示，只为列对齐
        grid.appendChild(blank);
    }
    for(let d = 1; d <= days; d++){
        const cell = document.createElement("div");
        cell.className = "calDay";
        const key = chatHistoryDateKey(new Date(year, month, d));
        cell.dataset.date = key;//2.553 预留：按日期跳转定位
        cell.textContent = d;
        if(dayCount[key]){
            cell.dataset.hasRecord = "1";
            cell.tabIndex = 0;//2.553 有记录的日期支持键盘跳转
            cell.setAttribute("role", "button");
            cell.setAttribute("aria-label", key + " 有聊天记录，回车跳转");
        }else{
            cell.classList.add("noRecord");
        }
        if(year === today.getFullYear() && month === today.getMonth() && d === today.getDate()){
            cell.classList.add("today");
        }
        grid.appendChild(cell);
    }

    card.appendChild(title);
    card.appendChild(line);
    card.appendChild(grid);
    return card;
}
//统计每天记录数（user / peer / 塔罗都算），从最早记录月份连续排到当前月份
let chatHistoryMonths = [];//当前渲染出来的月份列表，供下拉与滚动复用
function renderChatHistory(){
    const list = document.getElementById("chatCalendarList");
    const monthText = document.getElementById("chatHistoryMonthText");
    const today = new Date();
    closeChatHistoryMonthList();//重进页面时先收起月份浮层
    monthText.textContent = today.getFullYear() + "年" + String(today.getMonth() + 1).padStart(2, "0") + "月";

    const dayCount = {};
    messagesData.forEach(function(msg){
        const date = parseMsgTime(msg.time);//复用时间戳解析，缺时间的老消息直接跳过
        if(!date){
            return;
        }
        const key = chatHistoryDateKey(date);
        dayCount[key] = (dayCount[key] || 0) + 1;
    });

    list.innerHTML = "";
    chatHistoryMonths = [];
    const keys = Object.keys(dayCount).sort();
    if(keys.length === 0){
        const empty = document.createElement("div");
        empty.className = "calEmpty";
        empty.textContent = "暂无聊天记录";
        list.appendChild(empty);
        return;
    }

    const first = chatHistoryParseKey(keys[0]);
    let startYear = first.getFullYear();
    let startMonth = first.getMonth();
    const endYear = today.getFullYear();
    const endMonth = today.getMonth();
    if(startYear * 12 + startMonth > endYear * 12 + endMonth){//脏数据兜底：起点不晚于当前月
        startYear = endYear;
        startMonth = endMonth;
    }
    for(let y = startYear, m = startMonth; y * 12 + m <= endYear * 12 + endMonth; ){
        list.appendChild(buildChatHistoryMonth(y, m, dayCount, today));
        const key = y + "-" + String(m + 1).padStart(2, "0");
        chatHistoryMonths.push({ key: key, label: y + "年" + String(m + 1).padStart(2, "0") + "月" });
        m++;
        if(m > 11){
            m = 0;
            y++;
        }
    }

    //打开时滚到当前月份、今天位置（列表自己滚，顶栏与周表不动）
    const target = list.querySelector(".calDay.today") || list.querySelector('.calMonth[data-month="' + today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + '"]');
    if(target){
        const listRect = list.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        list.scrollTop = list.scrollTop + (targetRect.top - listRect.top) - list.clientHeight / 2 + targetRect.height / 2;
    }

    hydrateIcons(list);
    checkIcons();
}
//入口：从聊天详情页进入；返回键回到聊天详情页
document.getElementById("chatHistoryEntryBtn").addEventListener("click", function(){
    showPage("chatHistoryPage");
});
document.getElementById("chatHistoryBackBtn").addEventListener("click", function(){
    showPage("chatDetailPage");
});

//2.553 月份下拉：列出当前渲染范围内的所有月份
function closeChatHistoryMonthList(){
    const pop = document.getElementById("chatHistoryMonthPopover");
    pop.classList.remove("show");
    document.getElementById("chatHistoryMonthBtn").setAttribute("aria-expanded", "false");
}
//把列表滚到指定月份：月份标题贴顶，留 8px
function scrollChatHistoryMonth(key){
    const list = document.getElementById("chatCalendarList");
    const monthEl = list.querySelector('.calMonth[data-month="' + key + '"]');
    if(!monthEl){
        return;
    }
    const listRect = list.getBoundingClientRect();
    const monthRect = monthEl.getBoundingClientRect();
    list.scrollTop += monthRect.top - listRect.top - 8;
}
function openChatHistoryMonthList(){
    const pop = document.getElementById("chatHistoryMonthPopover");
    const btn = document.getElementById("chatHistoryMonthBtn");
    const currentText = document.getElementById("chatHistoryMonthText").textContent;
    pop.innerHTML = "";
    chatHistoryMonths.forEach(function(item){
        const option = document.createElement("button");
        option.type = "button";
        option.className = "monthOption";
        option.dataset.month = item.key;
        option.textContent = item.label;
        if(item.label === currentText){
            option.classList.add("active");
        }
        option.addEventListener("click", function(){
            document.getElementById("chatHistoryMonthText").textContent = item.label;
            closeChatHistoryMonthList();
            scrollChatHistoryMonth(item.key);
        });
        pop.appendChild(option);
    });
    pop.classList.add("show");
    btn.setAttribute("aria-expanded", "true");
    //浮层贴在按钮下方，并保证不超出屏幕
    const btnRect = btn.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(btnRect.left, window.innerWidth - pop.offsetWidth - 8)) + "px";
    pop.style.top = (btnRect.bottom + 4) + "px";
    const first = pop.querySelector(".monthOption.active") || pop.querySelector(".monthOption");
    if(first){
        first.focus();//键盘打开后可直接上下选择
    }
}
document.getElementById("chatHistoryMonthBtn").addEventListener("click", function(e){
    e.stopPropagation();//避免被“点空白关闭”立刻收起
    const pop = document.getElementById("chatHistoryMonthPopover");
    if(pop.classList.contains("show")){
        closeChatHistoryMonthList();
    }else{
        openChatHistoryMonthList();
    }
});
//点空白或按 Esc 关闭月份列表
document.addEventListener("click", function(e){
    const pop = document.getElementById("chatHistoryMonthPopover");
    if(!pop.classList.contains("show")){
        return;
    }
    if(e.target.closest("#chatHistoryMonthPopover") || e.target.closest("#chatHistoryMonthBtn")){
        return;
    }
    closeChatHistoryMonthList();
});
document.addEventListener("keydown", function(e){
    if(e.key === "Escape"){
        closeChatHistoryMonthList();
    }
});

//2.553 日历跳转标记：非空表示本次进入聊天页是为了定位某天，期间不执行“滚到最新”
let pendingJumpDate = null;

//把聊天区滚到指定日期的第一条消息：目标贴到顶部附近（留 12px）；找不到返回 false
function scrollChatToDate(dateKey){
    const area = document.getElementById("chatArea");
    const target = document.querySelector('#messages .msgItem[data-date="' + dateKey + '"]');
    if(!target){
        return false;
    }
    const delta = target.getBoundingClientRect().top - area.getBoundingClientRect().top;
    area.scrollTop += delta - 12;
    return true;
}

//2.553 点击有记录的日期：回聊天页并定位到当天第一条消息（不重绘、不高亮）
function jumpToChatDate(dateKey){
    pendingJumpDate = dateKey;//先立标记：切页时不要贴底
    showPage("chatPage");//切到聊天页（因标记在，这里不会滚到最新）
    renderMessages();//先渲染，渲染尾部会消费标记并定位到目标消息
}
document.getElementById("chatCalendarList").addEventListener("click", function(e){
    const cell = e.target.closest(".calDay");
    if(!cell || cell.dataset.hasRecord !== "1" || !cell.dataset.date){
        return;//无记录的日期点击无效
    }
    jumpToChatDate(cell.dataset.date);
});
document.getElementById("chatCalendarList").addEventListener("keydown", function(e){
    if(e.key !== "Enter" && e.key !== " "){
        return;
    }
    const cell = e.target.closest(".calDay");
    if(!cell || cell.dataset.hasRecord !== "1" || !cell.dataset.date){
        return;
    }
    e.preventDefault();
    jumpToChatDate(cell.dataset.date);//键盘也能跳
});