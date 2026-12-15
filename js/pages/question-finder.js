//2.76 查找问题卡片：列出全部提问 + 只匹配问题文本的模糊搜索
let questionFinderKeyword = "";//当前搜索词（进页面时清空）

//模糊匹配：忽略大小写与所有空格，只比较问题文本，包含即命中
function questionMatchesKeyword(msg, keyword){
    const key = String(keyword || "").toLowerCase().replace(/\s+/g, "");
    if(key === ""){
        return true;
    }
    const text = String(msg && msg.questionText ? msg.questionText : "").toLowerCase().replace(/\s+/g, "");
    return text.indexOf(key) !== -1;
}

//提问时间：2026年12月15日 14:30（年月日不补零，分钟补两位，24 小时制）
function questionFinderTimeText(time){
    const date = parseMsgTime(time);
    if(!date){
        return "";
    }
    const minute = date.getMinutes();
    return date.getFullYear() + "年" + (date.getMonth() + 1) + "月" + date.getDate() + "日 " +
        date.getHours() + ":" + (minute < 10 ? "0" + minute : minute);
}

//一张列表卡片：题目一行 + 右上角时间 + 与聊天里同款的结果区
function buildQuestionFinderCard(msg){
    const card = document.createElement("div");
    card.className = "msgQuestionCard questionFinderCard";//沿用聊天卡片底色描边，宽度由 CSS 铺满

    const head = document.createElement("div");
    head.className = "questionFinderCardHead";

    const text = document.createElement("div");
    text.className = "msgQuestionText questionFinderCardText";
    text.textContent = msg.questionText || "";
    head.appendChild(text);

    const time = document.createElement("div");
    time.className = "questionFinderCardTime";
    time.textContent = questionFinderTimeText(msg.time);
    head.appendChild(time);

    card.appendChild(head);
    card.appendChild(buildQuestionStatusBody(msg));//2.76 与聊天卡片共用同一套结果渲染
    return card;
}

//列表：type === "question"，按 time 从新到旧；卡片不可点击
function renderQuestionFinder(){
    const listBox = document.getElementById("questionFinderList");
    if(!listBox){
        return;
    }
    const list = messagesData.filter(function(msg){
        return msg && msg.type === "question";
    }).sort(function(a, b){
        const da = parseMsgTime(a.time);
        const db = parseMsgTime(b.time);
        return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);//新到旧，解析不出时间的沉到最后
    }).filter(function(msg){
        return questionMatchesKeyword(msg, questionFinderKeyword);
    });

    listBox.innerHTML = "";
    if(list.length === 0){
        const empty = document.createElement("div");
        empty.className = "fragEmpty";
        empty.textContent = questionFinderKeyword ? "没有找到匹配的问题" : "还没有提过问题";
        listBox.appendChild(empty);
        return;
    }
    list.forEach(function(msg){
        listBox.appendChild(buildQuestionFinderCard(msg));
    });
}

/* ---------- 搜索开关：与字卡页同一套交互 ---------- */

function setQuestionFinderSearchIcon(name){
    const btn = document.getElementById("questionFinderSearchBtn");
    const span = btn ? btn.querySelector("[data-icon]") : null;
    if(!btn || !span){
        return;
    }
    if(span.getAttribute("data-icon") !== name){
        span.setAttribute("data-icon", name);
        span.removeAttribute("data-icon-filled");//换键后要重新填一次 svg
        hydrateIcons(btn);
    }
    btn.classList.toggle("searching", name === "search-x");//红色只在 search-x 时出现
    btn.setAttribute("aria-label", name === "search-x" ? "收起搜索" : "搜索问题");
    btn.title = name === "search-x" ? "收起搜索" : "搜索问题";
}

function setQuestionFinderSearchOpen(open){
    const area = document.getElementById("questionFinderSearchArea");
    if(!area){
        return;
    }
    if(open){
        area.classList.add("show");
        setQuestionFinderSearchIcon("search-x");
        setTimeout(function(){
            document.getElementById("questionFinderSearchInput").focus();
        }, 0);
        return;
    }
    area.classList.remove("show");
    setQuestionFinderSearchIcon("search");
    questionFinderKeyword = "";//收起即清空关键词，列表恢复全部
    document.getElementById("questionFinderSearchInput").value = "";
    renderQuestionFinder();
}

//进页面时调用：清空搜索状态并重画列表（离开即等于状态被清）
function resetQuestionFinder(){
    questionFinderKeyword = "";
    const input = document.getElementById("questionFinderSearchInput");
    if(input){
        input.value = "";
    }
    setQuestionFinderSearchOpen(false);
    renderQuestionFinder();
}

document.getElementById("questionFinderSearchInput").addEventListener("input", function(){
    questionFinderKeyword = this.value;
    renderQuestionFinder();
});

document.getElementById("questionFinderSearchBtn").addEventListener("click", function(event){
    event.stopPropagation();
    setQuestionFinderSearchOpen(!document.getElementById("questionFinderSearchArea").classList.contains("show"));
});

//点空白或操作列表时收起；搜索框与搜索键自己的点击不算
document.addEventListener("click", function(event){
    const area = document.getElementById("questionFinderSearchArea");
    if(!area || !area.classList.contains("show")){
        return;
    }
    if(event.target.closest("#questionFinderSearchArea")){
        return;
    }
    if(event.target.closest("#questionFinderSearchBtn")){
        return;
    }
    setQuestionFinderSearchOpen(false);
});

document.getElementById("questionFinderBackBtn").addEventListener("click", function(){
    showPage("chatDetailPage");//返回聊天详情
});

document.getElementById("questionFinderEntryBtn").addEventListener("click", function(){
    showPage("questionFinderPage");
});
