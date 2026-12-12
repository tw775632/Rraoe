function hydrateIcons(root){
    if(typeof ICONS === "undefined") return;
    (root || document).querySelectorAll("[data-icon]").forEach(function(el){
        const name = el.getAttribute("data-icon");
        if(el.getAttribute("data-icon-filled") === name) return;//避免重复 innerHTML
        el.innerHTML = ICONS[name] || "";
        el.setAttribute("data-icon-filled", name);
    });
}
//图标自检：只写控制台，不弹窗、不改界面，生产环境也保留，方便自查
const ICON_BUTTON_IDS = ["backHomeBtn","chatMoreBtn","composerPlusBtn","chatDetailBackBtn","newGroupBtn","newCardBtn","selectToggleBtn","searchToggleBtn","groupPanelBtn","batchMoveBtn","exportWordsBtn","importWordsBtn","exportBtn","importBtn","exportConfirmBtn","emojiBtn","recordBtn","chatHistoryEntryBtn","chatHistoryBackBtn","chatHistoryMonthBtn","quoteCancelBtn","mailboxBackBtn","letterSendBtn","letterWriteCloseBtn","letterReadCloseBtn","letterReplyBtn","backupReminderCloseBtn","exportLiteBtn"];
let iconCheckPassed = false;//自检通过只播报一次，后面各重绘点静默通过
//把图标所在的按钮描述成 #id 或 button.class，方便定位
function iconHost(el){
    const btn = el.closest("button");
    if(btn && btn.id){
        return "#" + btn.id;
    }
    if(btn && btn.className){
        return "button." + String(btn.className).trim().split(/\s+/).join(".");
    }
    return el.tagName.toLowerCase();
}
function checkIcons(){
    const unknown = [];//ICONS 里没有的键
    const missing = [];//该有图标却没有占位的地方
    document.querySelectorAll("[data-icon]").forEach(function(el){
        const name = el.getAttribute("data-icon");
        if(typeof ICONS === "undefined" || !Object.prototype.hasOwnProperty.call(ICONS, name)){
            unknown.push(name + " @ " + iconHost(el));
        }
    });
    document.querySelectorAll(".btnIcon").forEach(function(el){
        if(!el.hasAttribute("data-icon")){
            missing.push("无 data-icon @ " + iconHost(el));
        }
    });
    ICON_BUTTON_IDS.forEach(function(id){
        const btn = document.getElementById(id);
        if(btn && !btn.querySelector("[data-icon]")){
            missing.push("无图标占位 @ #" + id);
        }
    });
    if(unknown.length === 0 && missing.length === 0){
        if(!iconCheckPassed){//自检在每个重绘点都会跑，控制台只留第一次的通过记录，不刷屏
            iconCheckPassed = true;
            console.info("[图标自检] 图标自检通过");
        }
        return true;
    }
    if(unknown.length > 0) console.warn("[图标自检] 未知图标键：", unknown);
    if(missing.length > 0) console.warn("[图标自检] 缺少图标占位：", missing);
    console.info("[图标自检] 未知键 " + unknown.length + " 个，缺占位 " + missing.length + " 个");
    return false;
}
