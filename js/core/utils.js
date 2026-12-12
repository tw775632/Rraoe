    //2.551 时间戳：把已有 time 字符串解析成 Date；解析不出就返回 null（不伪造时间）
    function parseMsgTime(raw){
        if(!raw) return null;
        const str = String(raw).trim();
        if(str === "") return null;
        const m = str.match(/^(\d{4})[\/\-年.](\d{1,2})[\/\-月.](\d{1,2})日?(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
        if(m){
            return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
        }
        const fallback = new Date(str);
        return isNaN(fallback.getTime()) ? null : fallback;
    }
    //时:分（24 小时制，补零）
    function formatMsgClock(date){
        return String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
    }
    //本年只显示「X月X日」，非本年显示「XXXX年X月X日」
    function formatMsgDay(date){
        const month = date.getMonth() + 1;
        const day = date.getDate();
        if(date.getFullYear() === new Date().getFullYear()){
            return month + "月" + day + "日";
        }
        return date.getFullYear() + "年" + month + "月" + day + "日";
    }
    //同一天判断用的键
    function msgDayKey(date){
        return date.getFullYear() + "-" + (date.getMonth() + 1) + "-" + date.getDate();
    }

//min–max 之间的随机整数（含两端）
function randomInt(min,max){
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    return lo + Math.floor(Math.random() * (hi - lo + 1));
}

//min–max 之间的随机秒数
function randomSeconds(min,max){
    return min + Math.random() * (max - min);
}

//等一会儿
function sleep(ms){
    return new Promise(function(resolve){
        setTimeout(resolve, ms);
    });
}

//当天日期为yyyy-MM-dd
function getDateStamp() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth()+1).padStart(2,"0");
    const d = String(now.getDate()).padStart(2,"0");
    return String(y)+ m + d;
}
