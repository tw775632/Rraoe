//2.65 时光碎片存储：fragments 是唯一内容源，messages 只留占位
//fragments 记录：{ id, text, tag, imageId, time, peerReplyIds:[] }
//messages 占位：{ who:"user", type:"fragment", fragmentId, time }
let fragmentsData = [];//内存副本：聊天渲染查表、总览页、导出都读它
let fragmentsLoaded = false;//是否已经从库里读过

//id 规则：frag_ + 毫秒时间戳的 36 进制 + 6 位随机 36 进制
//例：frag_m5k2p1_9f3a2b（同一毫秒内也不会撞）
function newFragmentId() {
    return "frag_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
}

async function loadFragmentsOnce() {
    if (fragmentsLoaded) {
        return fragmentsData;
    }
    const saved = await loadData("fragments", "fragments");
    fragmentsData = Array.isArray(saved) ? saved : [];
    fragmentsLoaded = true;
    return fragmentsData;
}

async function saveFragments() {
    await saveData("fragments", "fragments", fragmentsData);
}

//按 id 查一条碎片：聊天渲染用；查不到返回 null（调用方按缺失显示）
function findFragmentById(id) {
    if (!id) {
        return null;
    }
    return fragmentsData.find(function (item) {
        return item && item.id === id;
    }) || null;
}

//保存一条碎片：先写 fragments（内容源），再写 messages 占位
async function saveNewFragment(fragmentText, fragmentTag, imageId) {
    const time = new Date().toLocaleString();//形如 2026/12/15 20:31:05，parseMsgTime 能解析
    const fragment = {
        id: newFragmentId(),
        text: fragmentText,
        tag: normalizeTagName(fragmentTag) || "#未分类",//2.671 标签名统一成「带一个 #」
        imageId: imageId || "",//2.66 碎片配图：images 仓库里的键（拿不到图就是空串）
        time: time,
        peerReplyIds: []    //peer 回复本版不实现，结构先留好
    };
    //1.碎片库：唯一内容源
    await loadFragmentsOnce();
    fragmentsData.push(fragment);
    await saveFragments();
    //2.聊天记录：只放占位，键仍是全站统一的 all
    messagesData.push({
        who: "user",
        type: "fragment",
        fragmentId: fragment.id,
        time: time
    });
    await saveData("messages", "all", messagesData);
    //3.重绘聊天（总览页下次进入时自己重读）
    renderMessages();
    //4.2.70 立刻给这块碎片排一批 peer 回复（不走「听 user 说完」的合并）
    scheduleFragmentReplyBatch(fragment.id);
}

//删除一条碎片：删记录 + messages 占位改成墓碑 + 落库 + 重绘
async function deleteFragment(id) {
    await loadFragmentsOnce();
    const index = fragmentsData.findIndex(function (item) {
        return item && item.id === id;
    });
    if (index === -1) {
        return false;//没有这条
    }
    fragmentsData.splice(index, 1);
    await saveFragments();

    //占位改墓碑：保留 who 与 time，聊天里的日期分隔 / 时间戳 / 日历定位都不受影响
    const holder = messagesData.find(function (msg) {
        return msg && msg.type === "fragment" && msg.fragmentId === id;
    });
    if (holder) {
        holder.type = "fragmentGone";
        holder.text = "[这次曾经是一块时光碎片]";
        delete holder.fragmentId;//墓碑不再指向任何碎片
        await saveData("messages", "all", messagesData);
    }
    renderMessages();
    return true;
}

/* ---------- 2.68 详情页：改文字 / 改图片 ---------- */

//改碎片文字：messages 里只有占位，内容只在 fragments 上改
async function updateFragmentText(id, text) {
    await loadFragmentsOnce();
    const fragment = fragmentsData.find(function (item) {
        return item && item.id === id;
    });
    if (!fragment) {
        return false;
    }
    fragment.text = text;
    await saveFragments();
    renderMessages();
    return true;
}

//2.70 改碎片标签：标签名统一成「带一个 #」，空则回落 #未分类
async function updateFragmentTag(id, tag) {
    await loadFragmentsOnce();
    const fragment = fragmentsData.find(function (item) {
        return item && item.id === id;
    });
    if (!fragment) {
        return false;
    }
    fragment.tag = normalizeTagName(tag) || "#未分类";
    await saveFragments();
    renderMessages();
    return true;
}

//改碎片图片：只换 id，旧图删不删由调用方判断（可能还有别的碎片在用）
async function updateFragmentImageId(id, imageId) {
    await loadFragmentsOnce();
    const fragment = fragmentsData.find(function (item) {
        return item && item.id === id;
    });
    if (!fragment) {
        return false;
    }
    fragment.imageId = imageId || "";
    await saveFragments();
    renderMessages();
    return true;
}


/* ---------- 2.67 标签库：改名 / 删除 / 落设置 ---------- */

//2.671 把用户输入整理成规范标签名：剥掉开头所有 #，再统一补一个 #
//「旅行」「#旅行」「##旅行」「# #旅行」→ 「#旅行」；只有 # 或空白 → 空串
function normalizeTagName(raw) {
    let name = String(raw || "").trim();
    while (name.charAt(0) === "#") {
        name = name.slice(1).trim();
    }
    if (name === "") {
        return "";
    }
    return "#" + name;
}

//写标签库：统一走 normalizeFragmentTags，保证 #未分类 在第一位
async function saveFragmentTags(tags) {
    appSettings.fragmentTags = normalizeFragmentTags(tags);
    await saveSettings();
}

//标签改名：碎片上的 tag 跟着改，设置里原位置替换（顺序不变）
async function renameFragmentTag(oldTag, newTag) {
    await loadFragmentsOnce();
    fragmentsData.forEach(function (item) {
        if (item && item.tag === oldTag) {
            item.tag = newTag;
        }
    });
    await saveFragments();

    const tags = (appSettings.fragmentTags || []).map(function (tagName) {
        return tagName === oldTag ? newTag : tagName;
    });
    await saveFragmentTags(tags);
    renderMessages();//聊天里的碎片卡片标签同步
}

//删除标签：该标签下的碎片全部归到 #未分类，设置里移除
async function deleteFragmentTag(tag) {
    await loadFragmentsOnce();
    fragmentsData.forEach(function (item) {
        if (item && item.tag === tag) {
            item.tag = "#未分类";
        }
    });
    await saveFragments();

    const tags = (appSettings.fragmentTags || []).filter(function (tagName) {
        return tagName !== tag;
    });
    await saveFragmentTags(tags);
    renderMessages();//聊天里的碎片卡片标签同步
}