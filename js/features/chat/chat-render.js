//消息渲染：微信式气泡 + 塔罗卡；peer 注释通过长按操作
function renderMessages() {
    messages.innerHTML = "";
    let lastWho = null;      //上一条的发送者
    let lastDayKey = "";     //上一条所在日期
    let lastMinuteKey = "";  //上一条的“日期+时:分”
    messagesData.forEach(function (msg) {
        const isUser = msg.who === "user";
        const msgDate = parseMsgTime(msg.time);
        const dayKey = msgDate ? msgDayKey(msgDate) : "";
        const showDay = !!msgDate && dayKey !== lastDayKey;//首条与跨天首条都显示日期
        const clock = msgDate ? formatMsgClock(msgDate) : "";
        const minuteKey = msgDate ? dayKey + " " + clock : "";
        //同分钟只标第一条；换发送者重新标；跨天时也标
        const showTime = !!msgDate && (showDay || lastWho !== msg.who || minuteKey !== lastMinuteKey);

        const item = document.createElement("div");
        item.className = "msgItem " + (isUser ? "msgItemUser" : "msgItemPeer");
        if (showDay) {
            const dayLine = document.createElement("div");
            dayLine.className = "msgDay";
            dayLine.textContent = formatMsgDay(msgDate);
            item.appendChild(dayLine);
        }
        if (showTime && msg.type !== "question") {//2.751 提问卡片不显示时间戳
            const timeLine = document.createElement("div");
            timeLine.className = "msgTime";
            timeLine.textContent = clock;
            item.appendChild(timeLine);
        }
        lastWho = msg.who;//换人判断按原始发送者
        if (msgDate) {
            item.dataset.date = dayKey;//2.553 日历跳转按日期定位到这条
            lastDayKey = dayKey;
            lastMinuteKey = minuteKey;
        } else {
            lastMinuteKey = "";//缺时间的消息之后，下一条有时间的重新标
        }

        const row = document.createElement("div");
        row.className = "msgRow " + (isUser ? "msgRowUser" : "msgRowPeer");

        const avatar = document.createElement("div");
        avatar.className = "msgAvatar " + (isUser ? "msgAvatarUser" : "msgAvatarPeer");
        applyAvatarImage(avatar, msg.who);//有头像铺图片，没有仍是灰方块

        const stack = document.createElement("div");
        stack.className = "msgStack " + (isUser ? "msgStackUser" : "msgStackPeer");
        //气泡/卡片与下方元素（原消息、注释气泡）纵向排列，宽度上限沿用统一的变量
        stack.style.display = "flex";
        stack.style.flexDirection = "column";
        stack.style.maxWidth = getComputedStyle(document.documentElement).getPropertyValue("--msg-max-width").trim() || "70%";
        if (msg.type === "image") {
            //2.5821 图片比文字窄一档：上限换成气泡最大宽度的 3/4；图本身更窄时仍按原图宽，不放大
            stack.style.maxWidth = getComputedStyle(document.documentElement).getPropertyValue("--msg-image-max-width").trim() || "50%";
        }
        if (msg.type === "fragment") {
            //2.65 碎片卡片按 --msg-max-width 的一半算宽度：先给 msgStack 一个确定的宽度
            stack.style.width = "100%";
        }
        stack.style.minWidth = "0";
        stack.style.alignItems = isUser ? "flex-end" : "flex-start";

        const hasNote = !!msg.note;
        const noteVisible = hasNote && !msg.noteHidden;
        let contentEl;
        let imageTapSrc = "";//2.582 取到图才记下来，占位图保持空串

        if (msg.type === "image" || msg.type === "sticker") {
            //2.64 聊天图片走 images 仓库（imageId），表情包仍走 media（mediaId）
            const src = msg.type === "image" ? chatImageSrcOf(msg) : mediaSrcOf(msg);
            if (src) {
                contentEl = document.createElement("div");
                contentEl.className = (msg.type === "sticker" ? "msgSticker" : "msgImage") + " " + (isUser ? "msgMediaUser" : "msgMediaPeer");
                const img = document.createElement("img");
                img.src = src;
                img.alt = msg.type === "sticker" ? "表情包" : "图片";
                if (msg.type === "image" && msg.width) {
                    //2.581 按原比例显示：宽度取记录的像素宽，超过气泡最大宽度由 CSS max-width 收住
                    img.style.width = msg.width + "px";
                    img.style.height = "auto";
                }
                contentEl.appendChild(img);
                if (msg.type === "image") {
                    imageTapSrc = src;//2.582 轻点开大图用这张
                }
            } else {
                //媒体不在本机（例如导入了轻量化备份）：给个占位提示，不报错
                contentEl = document.createElement("div");
                contentEl.className = "msgBubble " + (isUser ? "msgBubbleUser" : "msgBubblePeer") + " msgMediaMissing";
                contentEl.textContent = "这张" + (msg.type === "sticker" ? "表情包" : "图片") + "不在本机（轻量化备份不含媒体）";
            }
            stack.appendChild(contentEl);
        } else if (msg.type === "tarotCard") {
            //塔罗：卡片形态；高度按消息区行高×4 推算，宽度由 9:16 推出
            contentEl = document.createElement("div");
            contentEl.className = "msgTarot";
            const msgStyle = getComputedStyle(messages);
            const msgLineHeight = parseFloat(msgStyle.lineHeight) || (parseFloat(msgStyle.fontSize) || 15) * 1.4;
            const cardHeight = msgLineHeight * 6;
            contentEl.style.height = cardHeight + "px";
            contentEl.style.width = (cardHeight * 9 / 16) + "px";

            const inner = document.createElement("div");
            inner.className = "msgTarotInner" + (msg.position === "逆位" ? " reversed" : "");
            const nameLine = document.createElement("div");
            nameLine.className = "msgTarotName";
            nameLine.textContent = msg.cardName;
            inner.appendChild(nameLine);
            const posLine = document.createElement("div");
            posLine.className = "msgTarotPosition";
            posLine.textContent = msg.position;
            inner.appendChild(posLine);
            contentEl.appendChild(inner);

            if (hasNote) {//有注释：右上角紫色心形，卡片不显示注释正文
                const heart = document.createElement("div");
                heart.className = "msgTarotHeart";
                heart.textContent = "♥";
                contentEl.appendChild(heart);
            }
            stack.appendChild(contentEl);

            if (noteVisible) {//有注释且未隐藏：气泡默认显示，临时展开状态不再决定可见性
                const noteBubble = document.createElement("div");
                noteBubble.className = "msgNoteBubble";
                noteBubble.textContent = msg.note;
                noteBubble.style.display = "";
                expandedNoteEl = noteBubble;
                if (!isUser) {
                    bindNoteLongPress(noteBubble, msg);
                }
                stack.appendChild(noteBubble);
            }
        } else if (msg.type === "fragment") {
            //2.65 占位只带 fragmentId，内容按 id 去 fragments 里查
            const fragment = findFragmentById(msg.fragmentId);
            contentEl = document.createElement("div");
            contentEl.className = "msgFragmentCard";
            if (!fragment) {
                //查不到内容（老数据没 id / 只导入了 messages）：退化成灰色提示块
                contentEl.classList.add("msgFragmentMissing");
                contentEl.textContent = "[这块时光碎片已经找不到了]";
            } else {
                const imageBox = document.createElement("div");
                imageBox.className = "msgFragmentImage";
                const src = fragment.imageId ? (chatImageMap[fragment.imageId] || "") : "";
                if (src) {
                    const img = document.createElement("img");
                    img.src = src;
                    img.alt = "碎片图片";
                    imageBox.appendChild(img);
                } else {
                    imageBox.classList.add("empty");
                }
                contentEl.appendChild(imageBox);

                const fragText = document.createElement("div");
                fragText.className = "msgFragmentText";
                fragText.textContent = fragment.text || "";
                contentEl.appendChild(fragText);

                //2.70 peer 回复区：后 3 行显示这块碎片收到的回复（三个空格连接）
                const fragPeer = document.createElement("div");
                fragPeer.className = "msgFragmentPeer";
                fragPeer.textContent = fragmentPeerDisplayText(fragment.id);
                contentEl.appendChild(fragPeer);

                const fragTag = document.createElement("div");
                fragTag.className = "msgFragmentTag";
                fragTag.textContent = fragment.tag || "#未分类";
                contentEl.appendChild(fragTag);
            }
            stack.appendChild(contentEl);
            if (fragment) {
                bindFragmentTap(contentEl, fragment.id);//2.68 轻点打开放大详情页
            }
        } else if (msg.type === "fragmentGone") {
            //2.65 墓碑：居中灰字，不带头像
            contentEl = document.createElement("div");
            contentEl.className = "msgFragmentGone";
            contentEl.textContent = msg.text || "[这次曾经是一块时光碎片]";
        } else if (msg.type === "question") {
            //2.75 提问卡片：整条气泡宽、固定 6 行，问题一行，下方是状态 / 结果
            contentEl = document.createElement("div");
            contentEl.className = "msgQuestionCard";

            const questionText = document.createElement("div");
            questionText.className = "msgQuestionText";
            questionText.textContent = msg.questionText || "";
            contentEl.appendChild(questionText);

            const questionBody = document.createElement("div");
            questionBody.className = "msgQuestionBody";
            const questionResult = msg.questionResult;
            if (!questionResult) {
                const hint = document.createElement("div");
                hint.className = "msgQuestionHint";
                hint.textContent = "peer正在思考……";
                questionBody.appendChild(hint);
            } else if (msg.questionMode === QUESTION_MODE_SCORE) {
                const line = document.createElement("div");
                line.className = "msgQuestionAnswer";
                line.textContent = displayNameOf("peer") + "：" + questionResult.score + "分";
                questionBody.appendChild(line);
                questionBody.appendChild(buildQuestionScoreRow(questionResult.score));//选中的那个反色
            } else {
                const line = document.createElement("div");
                line.className = "msgQuestionAnswer";
                const picked = Array.isArray(questionResult.picked) ? questionResult.picked : [];
                line.textContent = displayNameOf("peer") + "：" + picked.join("、");
                questionBody.appendChild(line);
            }
            contentEl.appendChild(questionBody);
            stack.appendChild(contentEl);
        } else {
            contentEl = document.createElement("div");
            contentEl.className = "msgBubble " + (isUser ? "msgBubbleUser" : "msgBubblePeer");
            contentEl.style.maxWidth = "100%";//宽度由外层 msgStack 统一限制
            const textLine = document.createElement("div");
            textLine.textContent = noteVisible ? msg.note : msg.text;
            contentEl.appendChild(textLine);
            if (noteVisible) {
                const original = document.createElement("div");
                original.className = "msgOriginal";
                original.textContent = msg.text;
                stack.appendChild(original);
            }
            stack.appendChild(contentEl);
        }

        //碎片卡片、墓碑与提问卡片：不接长按，不出任何编辑栏
        if (msg.type === "fragment" || msg.type === "fragmentGone" || msg.type === "question") {
            contentEl.style.touchAction = "pan-y";
        } else {
            contentEl.style.touchAction = "pan-x pan-y";
            const tapPreview = imageTapSrc
                ? function () { openChatImagePreview(imageTapSrc); }
                : null;
            bindNoteLongPress(contentEl, msg, tapPreview);
        }

        if (msg.type === "fragmentGone") {
            item.appendChild(contentEl);//墓碑：不带头像、居中
        } else if (msg.type === "question") {
            item.appendChild(contentEl);//2.751 提问卡片：不带头像、不套 row，靠 CSS 居中
        } else if (isUser) {
            row.appendChild(stack);
            row.appendChild(avatar);
            item.appendChild(row);
        } else {
            row.appendChild(avatar);
            row.appendChild(stack);
            item.appendChild(row);
        }
        if (msg.quote) {//2.61 引用框移到气泡/塔罗卡下方（行内顺序：灰字 → 气泡 → 引用框），user / peer 通用
            const quoteEl = document.createElement("div");
            quoteEl.className = "msgQuote " + (isUser ? "msgQuoteUser" : "msgQuotePeer");
            quoteEl.textContent = (msg.quote.name ? msg.quote.name + "：" : "") + (msg.quote.text || "");//昵称与内容同字号同色
            item.appendChild(quoteEl);
            item.classList.add("msgItemQuoted");//行下边距归零，间距由引用框 margin-top 控制
        }
        messages.appendChild(item);
    });
    hydrateIcons(messages);//消息重绘后补填动态图标
    checkIcons();//消息重绘后自检一次
    if (pendingJumpDate) {
        const jumpDate = pendingJumpDate;
        pendingJumpDate = null;//标记只用一次，用完恢复正常贴底
        if (!scrollChatToDate(jumpDate)) {
            chatArea.scrollTop = chatArea.scrollHeight;//目标不存在时退回最新，避免停在顶部
        }
    } else {
        chatArea.scrollTop = chatArea.scrollHeight;
    }
    if(typeof refreshFragmentDetailIfOpen === "function"){
        refreshFragmentDetailIfOpen();//2.70 详情页开着时，注释 / 回复变化跟着刷新
    }
}

//2.70 某块碎片的 peer 回复文字：按时间顺序、三个空格连接；注释优先（注释被隐藏则用原文）
function fragmentPeerDisplayText(fragmentId){
    if(!fragmentId){
        return "";
    }
    return messagesData.filter(function(msg){
        return msg && msg.replyFragId === fragmentId;
    }).map(function(msg){
        if(msg.note && !msg.noteHidden){
            return msg.note;
        }
        return msgQuoteText(msg);
    }).filter(function(text){
        return text !== "";
    }).join("   ");
}

//2.68 碎片卡片轻点打开详情页：移动超过 10px 或按住超过 700ms 都不算点击，
//滚动、长按都不会误触发（碎片本来就没有长按菜单）
function bindFragmentTap(el, fragmentId){
    if(!el || !fragmentId){
        return;
    }
    let startX = 0;
    let startY = 0;
    let startAt = 0;
    let tracking = false;
    el.addEventListener("pointerdown", function(event){
        if(event.button !== undefined && event.button !== 0){
            return;
        }
        tracking = true;
        startX = event.clientX;
        startY = event.clientY;
        startAt = Date.now();
    });
    el.addEventListener("pointerup", function(event){
        if(!tracking){
            return;
        }
        tracking = false;
        const dx = Math.abs(event.clientX - startX);
        const dy = Math.abs(event.clientY - startY);
        if(dx > 10 || dy > 10){//拖动 = 滚动，不打开
            return;
        }
        if(Date.now() - startAt > 700){//长按不打开
            return;
        }
        if(typeof openFragmentDetail === "function"){
            openFragmentDetail(fragmentId);
        }
    });
    el.addEventListener("pointercancel", function(){
        tracking = false;
    });
}
