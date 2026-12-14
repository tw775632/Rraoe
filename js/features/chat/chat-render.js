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
        if (showTime) {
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
        stack.style.minWidth = "0";
        stack.style.alignItems = isUser ? "flex-end" : "flex-start";

        const hasNote = !!msg.note;
        const noteVisible = hasNote && !msg.noteHidden;
        let contentEl;
        let imageTapSrc = "";//2.582 取到图才记下来，占位图保持空串

        if (msg.type === "image" || msg.type === "sticker") {
            const src = mediaSrcOf(msg);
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
            //造一个卡片外壳
            contentEl = document.createElement("div");
            contentEl.className = "msgFragmentCard";
            //加入文字
            const fragText = document.createElement("div");
            fragText.className = "msgFragmentText";
            fragText.textContent = msg.text;
            contentEl.appendChild(fragText);
            //加入标签
            const fragTag = document.createElement("div");
            fragTag.className = "msgFragmentTag";
            fragTag.textContent = msg.tag || "#未分类";
            contentEl.appendChild(fragTag);
            //放进消息查找
            stack.appendChild(contentEl);
            
        } else {
            contentEl = document.createElement("div");
            contentEl.className = "msgBubble " + (isUser ? "msgBubbleUser" : "msgBubblePeer");
            contentEl.style.maxWidth = "100%";//宽度由外层 msgStack 统一限制
            const textLine = document.createElement("div");
            textLine.textContent = noteVisible ? msg.note : msg.text;//有注释时气泡只显示注释
            contentEl.appendChild(textLine);
            if (noteVisible) {//2.61 原消息降级为气泡外灰字，位置改到气泡上方
                const original = document.createElement("div");
                original.className = "msgOriginal";
                original.textContent = msg.text;
                stack.appendChild(original);//先进栈：灰字在上
            }
            stack.appendChild(contentEl);//气泡跟在灰字后面
        }
        contentEl.style.touchAction = "pan-x pan-y";

        //2.582 轻点开预览：只有取到图才给回调，占位图点了没反应
        const tapPreview = imageTapSrc
            ? function () { openChatImagePreview(imageTapSrc); }
            : null;
        bindNoteLongPress(contentEl, msg, tapPreview);//2.56.1 user 消息也支持长按（只出引用项）

        if (isUser) {
            row.appendChild(stack);//user 靠右
            row.appendChild(avatar);
        } else {
            row.appendChild(avatar);//peer 靠左
            row.appendChild(stack);
        }
        item.appendChild(row);//时间/日期在行上方，不参与气泡与头像布局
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
}
