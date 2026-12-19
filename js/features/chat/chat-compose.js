//2.56.1 待发引用：只存文本与称呼快照，原消息改动/删除不影响；发送时随消息写入
let pendingQuote = null;
function showQuotePreview(){
    const bar = document.getElementById("quotePreview");
    const textEl = document.getElementById("quotePreviewText");
    textEl.textContent = pendingQuote ? (pendingQuote.name + "：" + pendingQuote.text) : "";//2.56.1 带「昵称：」前缀
    bar.style.display = pendingQuote ? "flex" : "none";
}
function clearPendingQuote(){
    pendingQuote = null;
    showQuotePreview();
}
document.getElementById("quoteCancelBtn").addEventListener("click", function(){
    clearPendingQuote();//取消待发引用，不动已发送的消息
    input.focus();
});

//输入框自适应高度：最多 4 行，超过后框内滚动
function autoResizeInput(){
    input.style.height = "auto";
    const style = getComputedStyle(input);
    const lineHeight = parseFloat(style.lineHeight) || 20;
    const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    const paddingV = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const maxHeight = lineHeight * 4 + paddingV + border;
    const isEmpty = input.value === "";
    //空内容直接按一行算，避免 placeholder 换行影响 scrollHeight
    const fullHeight = isEmpty ? (lineHeight + paddingV + border) : (input.scrollHeight + border);
    input.style.height = Math.min(fullHeight, maxHeight) + "px";
    input.style.overflowY = (!isEmpty && fullHeight > maxHeight) ? "auto" : "hidden";//第 5 行起框内滚动
}

//程序清空输入框也会触发 input 事件，这里用标记排除，不算用户在打字
input.addEventListener("input",function(){
    autoResizeInput();
    if(isProgrammaticInput){
        return;
    }
    noteUserTyping();
});

//发送函数：只由回车触发（Send 按钮已移除）
async function sendMessage() {
        const text =input.value;
        if(text.trim() === "") return;

        //池子空就不发（现在池子里必有塔罗，留着兜底）
        if(pickReplies(1).length === 0){
            alert("还没有字卡，先添加几张吧");
            return;
        }

        //先把 user 消息入库、清空输入框并保持焦点
        const newMsg = { who:"user",text:text, time:new Date().toLocaleString() };
        if(pendingQuote){//2.56.1 引用一并写入：{ text, name } 快照
            newMsg.quote = { text: pendingQuote.text, name: pendingQuote.name };
        }
        messagesData.push(newMsg);
        await saveData("messages","all",messagesData);
        appendMessage(newMsg);//2.9 只追加这一条，不再重绘全部历史消息
        isProgrammaticInput = true;//这行清空是程序做的，不能算“用户在打字”
        input.value = "";
        input.focus();
        autoResizeInput();//发送后回落到一行高度
        isProgrammaticInput = false;
        clearPendingQuote();//发送后清掉待发引用，预览框同时隐藏

        //进入「听 user 说完」窗口：已有待回复批次就合并，只回一次
        beginUserReplyWindow();
    }

        //按Enter键发送消息
input.addEventListener("keydown",function(event){
    if(event.key === "Enter"&& !event.isComposing){
        event.preventDefault();//回车发送，不在输入框里换行
        sendMessage();
    }
    });
