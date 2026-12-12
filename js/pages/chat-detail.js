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

//头像与称呼入口：详情页只保留这一套，不再有称呼输入框
[["userAvatarBtn","user"],["peerAvatarBtn","peer"]].forEach(function(pair){
    document.getElementById(pair[0]).addEventListener("click",function(){
        avatarPickWho = pair[1];
        const fileInput = document.getElementById("avatarFileInput");
        fileInput.value = "";//允许连续选同一张图
        fileInput.click();
    });
});
document.getElementById("avatarFileInput").addEventListener("change",function(){
    handleAvatarFile(this.files && this.files[0]);
});
[["userNameBtn","user"],["peerNameBtn","peer"]].forEach(function(pair){
    document.getElementById(pair[0]).addEventListener("click",function(){
        openNameModal(pair[1]);
    });
});
document.getElementById("nameModalCancelBtn").addEventListener("click",closeNameModal);
document.getElementById("nameModalConfirmBtn").addEventListener("click",confirmNameModal);
document.getElementById("nameModalInput").addEventListener("keydown",function(e){
    if(e.key === "Enter"){
        e.preventDefault();
        confirmNameModal();//回车等同确认
    }
});

//2.58 备注：点顶栏标题弹出「更改备注」，存进 settings.peerRemark，刷新后仍在
function openRemarkDialog(){
    const input = document.getElementById("remarkInput");
    input.value = appSettings.peerRemark || "";
    document.getElementById("remarkModal").classList.add("show");
    setTimeout(function(){ input.focus(); input.select(); },0);
}
function closeRemarkDialog(){
    document.getElementById("remarkModal").classList.remove("show");
}
async function saveRemark(){
    const value = document.getElementById("remarkInput").value;
    appSettings = normalizeSettings(Object.assign({},appSettings,{peerRemark:value}));
    await saveSettings();
    renderTypingState();//只刷新顶栏这一行；其它地方仍用 peer 名
    closeRemarkDialog();
}
document.getElementById("chatTitle").addEventListener("click", openRemarkDialog);
document.getElementById("remarkCancelBtn").addEventListener("click", closeRemarkDialog);
document.getElementById("remarkSaveBtn").addEventListener("click", saveRemark);
document.getElementById("remarkModal").addEventListener("click",function(event){
    if(event.target === this) closeRemarkDialog();//点遮罩关闭
});
