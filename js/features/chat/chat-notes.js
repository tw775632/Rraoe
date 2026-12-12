    const input =document.getElementById("input");
    const messages =document.getElementById("messages");
    const chatArea =document.getElementById("chatArea");
    //注释状态：选中的消息/元素、临时展开的塔罗注释气泡
    let selectedNoteMsg = null;
    let selectedNoteEl = null;
    let expandedNoteMsg = null;
    let expandedNoteEl = null;
    let noteDialogMsg = null;

    //长按 1 秒进入选中态；滑动超过 10px 视为滚动，取消长按
    //2.582 onTap 可选：只有轻点（没滑动、没进长按）才回调，图片靠它开大图
    function bindNoteLongPress(el,msg,onTap){
        //2.56.1 user / peer 都能长按：user 的菜单只有「引用」，peer 保留注释项
        el.style.userSelect = "none";//长按不选中文字
        el.style.webkitUserSelect = "none";
        let timer = null;
        let startX = 0, startY = 0, moved = false;
        let longPressed = false;//这一下按下已经进过长按态，抬手不能再算轻点
        function cancelTimer(){
            if(timer){ clearTimeout(timer); timer = null; }
        }
        el.addEventListener("pointerdown",function(event){
            if(event.pointerType === "mouse" && event.button !== 0) return;
            startX = event.clientX; startY = event.clientY; moved = false; longPressed = false;
            cancelTimer();
            timer = setTimeout(function(){
                timer = null;
                if(moved) return;
                longPressed = true;//标记：这次是长按，抬手时不触发 onTap
                if(selectedNoteMsg === msg){//再次长按同一目标：退出
                    exitNoteSelection();
                    return;
                }
                enterNoteSelection(msg, el);
            },1000);
        });
        el.addEventListener("pointermove",function(event){
            if(Math.abs(event.clientX - startX) > 10 || Math.abs(event.clientY - startY) > 10){
                moved = true;
                cancelTimer();
            }
        });
        ["pointerup","pointercancel","pointerleave"].forEach(function(type){
            el.addEventListener(type, cancelTimer);
        });
        //2.582 轻点判定：滑动过、进过长按都不算，只认原地抬手的单次点击
        el.addEventListener("pointerup",function(event){
            if(event.pointerType === "mouse" && event.button !== 0) return;
            if(!onTap || moved || longPressed) return;
            onTap();
        });
        el.addEventListener("contextmenu",function(event){
            event.preventDefault();//不弹浏览器原生长按菜单
        });
    }

    //进入选中态：压暗目标、按状态出菜单；塔罗有注释时展开注释气泡
    function enterNoteSelection(msg, el){
        if(selectedNoteEl) selectedNoteEl.classList.remove("msgSelected");
        selectedNoteMsg = msg;
        selectedNoteEl = el;
        el.classList.add("msgSelected");
        if(msg.type === "tarotCard" && msg.note && !msg.noteHidden){
            const bubble = el.parentNode.querySelector(".msgNoteBubble");
            if(bubble){
                expandedNoteMsg = msg;
                expandedNoteEl = bubble;
                bubble.style.display = "";
            }
        }
        showNoteMenu(msg, el);
    }

    //退出选中态：只收起菜单和压暗，不改注释气泡、不改隐藏状态
    function exitNoteSelection(){
        if(selectedNoteEl) selectedNoteEl.classList.remove("msgSelected");
        selectedNoteMsg = null;
        selectedNoteEl = null;
        document.getElementById("noteMenu").classList.remove("show");
    }

    //菜单状态机：无注释 / 有注释未隐藏 / 注释已隐藏
    function showNoteMenu(msg, el){
        const menu = document.getElementById("noteMenu");
        menu.innerHTML = "";
        const isMedia = msg.type === "image" || msg.type === "sticker";//2.581 图片/表情包不做注释，长按只给引用
        //2.61 顺序固定：引用排最左，注释类按钮排在引用右边；以后再加按钮统一 push 到最后
        const noteItems = (msg.who === "user" || isMedia)
            ? []//2.56.1 user 只给引用，不出现注释项
            : (!msg.note
                ? [{action:"edit",label:"添加注释"}]
                : (msg.noteHidden
                    ? [{action:"show",label:"显示注释"}]
                    : [{action:"edit",label:"更改注释"},{action:"hide",label:"隐藏注释"}]));
        const items = [{action:"quote",label:"引用"}].concat(noteItems);//引用固定在最左
        items.forEach(function(item){
            const btn = document.createElement("button");
            btn.type = "button";
            const iconMap = {"添加注释":"pencil","更改注释":"pen-line","隐藏注释":"eye-off","显示注释":"eye","引用":"quote"};//2.54 菜单项配图标
            const iconName = iconMap[item.label];
            if(iconName){
                btn.className = "noteIconBtn";
                btn.dataset.icon = iconName;
                btn.setAttribute("aria-label", item.label);
                btn.title = item.label;
            }else{
                btn.textContent = item.label;//没有配图标就回退文字
            }
            btn.addEventListener("click",function(event){
                event.stopPropagation();
                handleNoteAction(item.action, msg);
            });
            menu.appendChild(btn);
        });
        hydrateIcons(menu);//菜单是动态生成的，append 后补填图标
        checkIcons();//注释菜单生成后自检一次
        menu.classList.add("show");
        const rect = el.getBoundingClientRect();
        const menuWidth = menu.offsetWidth;
        const menuHeight = menu.offsetHeight;
        let left = rect.left;
        let top = rect.bottom + 6;
        if(left + menuWidth > window.innerWidth - 8) left = window.innerWidth - menuWidth - 8;
        if(top + menuHeight > window.innerHeight - 8) top = rect.top - menuHeight - 6;
        menu.style.left = Math.max(8, left) + "px";
        menu.style.top = Math.max(8, top) + "px";
    }

    async function handleNoteAction(action, msg){
        if(action === "edit"){
            openNoteDialog(msg);
            return;
        }
        if(action === "quote"){//2.56.1 引用：取文本与称呼快照，进待发状态
            const text = msgQuoteText(msg);//塔罗与普通消息同一取法
            pendingQuote = { text: text, name: displayNameOf(msg.who) };//称呼取引用当时的显示名
            exitNoteSelection();
            showQuotePreview();
            input.focus();
            return;
        }
        if(action === "hide"){
            msg.noteHidden = true;
            expandedNoteMsg = null;//隐藏后不再临时展开
            expandedNoteEl = null;
            await saveData("messages","all",messagesData);
            exitNoteSelection();
            renderMessages();
            return;
        }
        if(action === "show"){
            msg.noteHidden = false;
            expandedNoteMsg = msg;//恢复后直接显示注释气泡
            await saveData("messages","all",messagesData);
            exitNoteSelection();
            renderMessages();
        }
    }

    //自绘注释弹窗：确认写入/更新，取消不改；空内容确认按“删除注释”处理
    function openNoteDialog(msg){
        noteDialogMsg = msg;
        document.getElementById("noteInput").value = msg.note || "";
        document.getElementById("noteMenu").classList.remove("show");
        document.getElementById("noteModal").classList.add("show");
    }
    function closeNoteDialog(){
        document.getElementById("noteModal").classList.remove("show");
        noteDialogMsg = null;
    }
    async function confirmNoteDialog(){
        if(!noteDialogMsg) return;
        const msg = noteDialogMsg;
        const value = document.getElementById("noteInput").value.trim();
        if(value === ""){//空内容确认：清空即删除注释
            delete msg.note;
            delete msg.noteHidden;
            if(expandedNoteMsg === msg){
                expandedNoteMsg = null;
                expandedNoteEl = null;
            }
        }else{
            msg.note = value;
            delete msg.noteHidden;
            if(msg.type === "tarotCard"){
                expandedNoteMsg = msg;//塔罗确认后直接显示注释气泡
            }
        }
        await saveData("messages","all",messagesData);
        closeNoteDialog();
        exitNoteSelection();
        renderMessages();
    }

    document.getElementById("noteCancelBtn").addEventListener("click", closeNoteDialog);
    document.getElementById("noteConfirmBtn").addEventListener("click", confirmNoteDialog);

    //点空白处退出选中态
    document.addEventListener("pointerdown",function(event){
        if(!selectedNoteMsg) return;
        const menu = document.getElementById("noteMenu");
        if(menu.contains(event.target)) return;
        if(selectedNoteEl && selectedNoteEl.contains(event.target)) return;
        exitNoteSelection();
    });
