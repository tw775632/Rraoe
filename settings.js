//日期型设置：只接受 YYYY-MM-DD，其它一律当空（没备份过 / 没关过）
function normalizeDateKey(raw){
    if(typeof raw !== "string"){
        return "";
    }
    const trimmed = raw.trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : "";
}

//备注规则：允许为空（清空就是回到「备注区」占位），trim 后最多 20 字
function normalizeRemark(raw){
    if(typeof raw !== "string"){
        return "";
    }
    return Array.from(raw.trim()).slice(0,20).join("");
}

//名字统一规则：非字符串、空白、空串回落到默认值；trim 后最多 8 个字符
function normalizeDisplayName(raw,fallback){
    if(typeof raw !== "string"){
        return fallback;
    }
    const trimmed = raw.trim();
    if(trimmed === ""){
        return fallback;
    }
    return Array.from(trimmed).slice(0,8).join("");
}
//读到的设置和默认值合并：缺项补默认，越界拉回范围，保证最多不少于最少
function normalizeSettings(saved){
    const result = Object.assign({},defaultSettings);
    if(saved && typeof saved === "object"){
        Object.keys(defaultSettings).forEach(function(key){
            if(NAME_SETTING_KEYS.indexOf(key) !== -1){
                return;//文字项在下面单独处理
            }
            if(FLAG_SETTING_KEYS.indexOf(key) !== -1){
                return;//2.59 布尔项在下面单独处理
            }
            const value = Number(saved[key]);
            if(!isNaN(value)){
                result[key] = value;
            }
        });
        result.userName = normalizeDisplayName(saved.userName, defaultSettings.userName);
        result.peerName = normalizeDisplayName(saved.peerName, defaultSettings.peerName);
        result.peerRemark = normalizeRemark(saved.peerRemark);//备注可以为空
        result.lastBackupAt = normalizeDateKey(saved.lastBackupAt);
        result.backupReminderDismissedDate = normalizeDateKey(saved.backupReminderDismissedDate);
        //2.59 老备份里没有这个键时回落关闭：只有明确 true 才算开
        result.keepAliveEnabled = saved.keepAliveEnabled === true;
    }
    result.minCount = Math.min(10, Math.max(1, Math.round(result.minCount)));
    result.maxCount = Math.min(10, Math.max(1, Math.round(result.maxCount)));
    if(result.maxCount < result.minCount){//最多不能少于最少
        result.maxCount = result.minCount;
    }
    result.waitSeconds = Math.min(10, Math.max(0, result.waitSeconds));//等待上限 10 秒，和界面一致
    result.minDelay = Math.min(60, Math.max(0, result.minDelay));//最快 0–60 秒
    result.maxDelay = Math.min(60, Math.max(result.minDelay, result.maxDelay));//最慢不小于最快，且不超过 60
    result.letterReminderHour = Math.min(23, Math.max(0, Math.round(result.letterReminderHour)));//2.61 提醒寄信夹在 0–23 的整点
    return result;
}
//数据里 who 仍是 "user"/"peer"，界面显示统一走这里；改名只影响显示
function displayNameOf(who){
    if(who === "user"){
        return appSettings.userName;
    }
    if(who === "peer"){
        return appSettings.peerName;
    }
    return who;
}

//把界面上写死的 user/peer 文案换成当前显示名
function renderDisplayCopy(){
    const waitLabel = document.getElementById("waitSettingLabel");
    if(waitLabel){
        waitLabel.textContent = "听 "+displayNameOf("user")+" 说完";
    }
    const peerBtn = document.getElementById("peerSend");
    if(peerBtn){
        peerBtn.textContent = displayNameOf("peer")+"Send";
    }
}

async function saveSettings(){
    await saveData("settings", "all", appSettings);
}
//2.47 聊天详情页直接调用：校验 -> 保存 -> 刷新所有显示；返回规整后的名字
async function setDisplayNames(user,peer){
    appSettings = normalizeSettings(Object.assign({},appSettings,{
        userName:user,
        peerName:peer,
    }));
    await saveSettings();
    renderSettingsForm();//设置页标签、提示条、顶栏
    renderMessages();//历史消息署名
    renderChatDetailForm();//详情页头像与称呼
    return {userName:appSettings.userName, peerName:appSettings.peerName};
}
//把头像铺到元素上；没有头像时清掉图片，露出原来的灰底占位
function applyAvatarImage(el, who){
    el.style.backgroundImage = avatarUrls[who] ? 'url("' + avatarUrls[who] + '")' : "";
    if(el.classList.contains("msgAvatar")){
        el.classList.toggle("msgAvatarPhoto", !!avatarUrls[who]);
    }
}

//详情页：两个头像 + 下方称呼
function renderChatDetailForm(){
    applyAvatarImage(document.getElementById("userAvatarBtn"), "user");
    applyAvatarImage(document.getElementById("peerAvatarBtn"), "peer");
    document.getElementById("userNameBtn").textContent = displayNameOf("user");
    document.getElementById("peerNameBtn").textContent = displayNameOf("peer");
}

//称呼弹层：确认后交给 setDisplayNames，同步顶栏/提示条/设置页
function openNameModal(who){
    nameDialogWho = who;
    document.getElementById("nameModalTitle").textContent = who === "user" ? "修改我的称呼" : "修改对方称呼";
    const input = document.getElementById("nameModalInput");
    input.value = displayNameOf(who);
    document.getElementById("nameModal").classList.add("show");
    input.focus();
    input.select();
}
function closeNameModal(){
    document.getElementById("nameModal").classList.remove("show");
    nameDialogWho = null;
}
async function confirmNameModal(){
    if(!nameDialogWho) return;
    const value = document.getElementById("nameModalInput").value;
    const isUser = nameDialogWho === "user";
    await setDisplayNames(
        isUser ? value : appSettings.userName,
        isUser ? appSettings.peerName : value
    );
    closeNameModal();
}