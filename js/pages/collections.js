function renderTypeBar(){    //顶部类型切换条：字卡 / 词典拼句 / 拍一拍 / 表情包
    const bar = document.getElementById("typeBar");
    bar.innerHTML = "";
    Object.keys(COLLECTION_TYPES).forEach(function(typeKey){
        const type = COLLECTION_TYPES[typeKey];
        const btn = document.createElement("button");
        btn.className = "typeBtn";
        btn.textContent = type.name;
        if(typeKey === currentCollectionType){
            btn.classList.add("active");
        }
        if(!type.ready){//还没做的类型先灰掉
            btn.disabled = true;
            btn.title = "这个类型还没做";
        }
        btn.addEventListener("click",function(){
            switchCollectionType(typeKey);
        });
        bar.appendChild(btn);
    });
    //顶栏“新增字卡”跟着当前类型改名字：2.54 只改 aria-label/title，不写 textContent（否则会把图标 span 清掉）
    document.getElementById("newCardBtn").setAttribute("aria-label",
        "新增" + COLLECTION_TYPES[currentCollectionType].name);
    document.getElementById("newCardBtn").title =
        "新增" + COLLECTION_TYPES[currentCollectionType].name;
}

//切换类型：每个类型各自记住上次看的分组
function switchCollectionType(typeKey){
    if(typeKey === currentCollectionType){
        return;
    }
    //离开前，把当前类型看到的分组记下来
    currentGroupByType[currentCollectionType] = currentGroup;
    currentCollectionType = typeKey;
    currentGroup = currentGroupByType[typeKey] || "未分组";
    //目标类型还没有“未分组”时补一个并写库，刷新后仍在
    ensureUngroupedForType(typeKey);
    //记住的分组被删了就退回未分组
    if(!findGroupByName(currentGroup)){
        currentGroup = "未分组";
    }
    //切类型时清掉搜索、高亮、多选状态
    searchKeyword = "";
    highlightWord = "";
    document.getElementById("searchInput").value = "";
    selectMode = false;
    pickedWords = [];
    runSearch();
    renderWordsEditor();
}

function renderGroupBar(){
    const groupBar = document.getElementById("groupBar");
    groupBar.innerHTML = "";

    groupsOfCurrentType().forEach(function(group){
        const btn = document.createElement("button");
        btn.className="groupBtn";
        const chars = Array.from(group.name);
        if(chars.length > 4){
            btn.textContent = chars.slice(0,4).join("") + "…";
        }else{
            btn.textContent = group.name;
        }
        btn.title = group.name;
        if(group.name === currentGroup){
            btn.classList.add("active");
        }
        btn.addEventListener("click",function(){
            currentGroup = group.name;
            renderWordsEditor();
        });
        groupBar.appendChild(btn);
    });
}
function renderCardList(){
    const cardList = document.getElementById("cardList");
    cardList.innerHTML = "";
    const group = findGroupByName(currentGroup);
    if(!group){
        return;
    }
    group.words.forEach(function(word,index){
        const card = document.createElement("div");
        card.className="cardBtn";
        if(selectMode){
            if(pickedWords.indexOf(word) !== -1){
                card.classList.add("cardPicked");
            }
            card.addEventListener("click",function(){
                togglePick(word);
            });
        }
        const textSpan = document.createElement("span");
        textSpan.textContent = word;
 
        const warpBtn = document.createElement("div");
        warpBtn.className = "cardActions";//三个按钮一起靠右边

        const editBtn = document.createElement("button");
        editBtn.className = "cardEdit";
        editBtn.dataset.icon = "pen-line";
        editBtn.setAttribute("aria-label", "编辑");
        editBtn.title = "编辑";
        editBtn.addEventListener("click",async function(){
            const input = prompt("修改"+currentTypeName()+"内容，取消不保存",word);
            if(input === null){
                return;
            }
            const trimmed = input.trim();
            if(trimmed === "" || trimmed === word){
                return;
            }
            if(isWordExist(trimmed)){
                alert("字卡["+trimmed+"]已存在");
                return;
            }
            group.words[index] = trimmed;
            await saveData("collections", "all", wordGroups);
            renderWordsEditor();
        });

        const moveBtn = document.createElement("button");
        moveBtn.className = "cardMove";
        moveBtn.dataset.icon = "tag";
        moveBtn.setAttribute("aria-label", "分组");
        moveBtn.title = "分组";
        moveBtn.addEventListener("click",function(){
            openMoveModal(word,group.name);//记住是哪张卡、从哪个组出发
        });

        const delBtn = document.createElement("button");
        delBtn.className = "cardX";
        delBtn.dataset.icon = "X";//图标由 icons.js 填充，颜色仍由 .cardX 的 color 控制
        delBtn.setAttribute("aria-label", "删除");
        delBtn.title = "删除";
        delBtn.addEventListener("click",async function(){
            const ok = confirm("确定删除字卡["+word+"]吗？");
            if(!ok){
                return;
            }
            group.words.splice(index,1);
            await saveData("collections", "all", wordGroups);
            renderWordsEditor();
        });
        warpBtn.appendChild(editBtn);
        warpBtn.appendChild(moveBtn);
        warpBtn.appendChild(delBtn);
        card.appendChild(textSpan);
        card.appendChild(warpBtn);
        if(selectMode){
            card.classList.add("cardSelectable");
            const tick = document.createElement("span");
            tick.className = "cardTick";
            tick.textContent = pickedWords.indexOf(word) !== -1 ? "✓" : "〇";
            card.insertBefore(tick,textSpan);
        }
        cardList.appendChild(card);
        if(word === highlightWord){
            card.classList.add("cardHit");
            card.scrollIntoView({block:"center"});
        }
    });
    renderSelectTools();
}
function renderWordsEditor(){
    renderTypeBar();
    renderGroupBar();
    renderCardList();
    hydrateIcons(document.getElementById("cardList"));//字卡上的 X 等动态图标
    checkIcons();//字卡页重绘后自检一次
}
//多选批量操作
let selectMode=false;//是否正在多选模式下
let pickedWords = [];//已选中的字卡
let batchMoveWords = [];//批量移动的字卡
let batchMoveFrom = "";//批量移动的出发分组

//把不属于当前分组的选中项丢掉并同步工具条
function renderSelectTools(){
    const tools = document.getElementById("selectTools");
    const cardList = document.getElementById("cardList");
    const group = findGroupByName(currentGroup);
        const nowWords = group ? group.words : [];

        //切过分组后，旧分组内选中的自动失效
        pickedWords = pickedWords.filter(function(word){
            return nowWords.indexOf(word) !== -1;
        });
        
        if(selectMode){
            tools.style.display = "flex";
            cardList.classList.add("selectMode");
        }else{
            tools.style.display = "none";
            cardList.classList.remove("selectMode");
        }

        //2.54 多选状态只切 class/aria-label，图标由 span.btnIcon 提供，不写 textContent
        document.getElementById("selectToggleBtn").classList.toggle("exitSelect", selectMode);
        document.getElementById("selectToggleBtn").setAttribute("aria-label",
             selectMode ? "退出多选" : "多选");
        document.getElementById("selectAllBtn").textContent = 
                (nowWords.length > 0 && pickedWords.length === nowWords.length) ? "取消全选" : "全选";
            document.getElementById("selectedCount").textContent =
                pickedWords.length>0 ? "已选 "+pickedWords.length+"张" : "";
}

//选中/取消选中一张
function togglePick(word){
    const pos = pickedWords.indexOf(word);
    if(pos !== -1){
        pickedWords.splice(pos,1);
    }else{
        pickedWords.push(word);
    }
    renderCardList();
}

//进入/退出多选模式 
document.getElementById("selectToggleBtn").addEventListener("click",function(){
    if(selectMode){
        selectMode = false;
        pickedWords = [];
        renderWordsEditor();
        return;
    }
    selectMode = true;
    pickedWords = [];
    highlightWord = "";
    searchKeyword = "";
    document.getElementById("searchInput").value = "";
    runSearch();
    renderWordsEditor();
});

//全选/取消全选
document.getElementById("selectAllBtn").addEventListener("click",function(){
    const group = findGroupByName(currentGroup);
    if(!group){
        return;
    }
    if(pickedWords.length === group.words.length){
        pickedWords = [];
    }else{
        pickedWords = group.words.slice();
    }
    renderCardList();
});

//批量删除
document.getElementById("batchDeleteBtn").addEventListener("click",async function(){
    if(pickedWords.length === 0){
        alert("请选择要删除的字卡");
        return;
    }
    const ok = confirm("确定删除选中的"+pickedWords.length+"张字卡吗？");
    if(!ok){
        return;
    }
    const group = findGroupByName(currentGroup);
    if(!group){
        return;
    }
    group.words = group.words.filter(function(word){
        return pickedWords.indexOf(word) === -1;
    });
    pickedWords = [];
    await saveData("collections", "all", wordGroups);
    renderWordsEditor();
});

//批量重新分组
document.getElementById("batchMoveBtn").addEventListener("click",function(){
    if(pickedWords.length === 0){
        alert("请选择要更改分组的字卡");
        return;
    }
    batchMoveWords = pickedWords.slice();
    batchMoveFrom = currentGroup;
    document.getElementById("moveCardName").textContent = 
        "已选 "+batchMoveWords.length+"张字卡（来自"+batchMoveFrom+"）";
    document.getElementById("newGroupNameInput").value = "";

    const select = document.getElementById("moveGroupSelect");
    select.innerHTML = "";
    groupsOfCurrentType().forEach(function(group){
        const option = document.createElement("option");
        option.value = group.name;
        option.textContent = group.name;
        select.appendChild(option);
    });
    select.value = "未分组";
    document.getElementById("moveModal").classList.add("show");
});

//点空白处取消高亮
document.getElementById("collectionsPage").addEventListener("click",function(event){
    if(highlightWord === ""){
        return;
    }
    if(event.target.closest(".cardBtn")){
        return;
    }
    if(event.target.closest("#searchResult")){
        return;
    }
    highlightWord = "";
    renderWordsEditor();
});
//搜索字卡
let searchKeyword = "";//搜索关键词,空字符串表示没有在查找
let highlightWord = "";//高亮显示的字卡,空字符串表示不高亮显示

//在“当前类型”里找（去空白、转小写、包含匹配
function runSearch(){
    const keyword = searchKeyword.replace(/\s+/g,"").toLowerCase();
    const resultBox = document.getElementById("searchResult");
    const cardList = document.getElementById("cardList");
    resultBox.innerHTML = "";

    if(keyword === ""){
        resultBox.style.display = "none";
        cardList.style.display = "";
        return;
    }

    //把命中的字卡连同它的分组一起收集起来
    const hits = [];
    groupsOfCurrentType().forEach(function(group){
        group.words.forEach(function(word){
            const plain = String(word).replace(/\s+/g,"").toLowerCase();
            if(plain.indexOf(keyword) !== -1){
                hits.push({name:group.name,word:word});
            }
        });
    });

    resultBox.style.display = "flex";
    cardList.style.display = "none";

    if(hits.length === 0){
        const empty = document.createElement("p");
        empty.className = "searchEmpty";
        empty.textContent = "没有找到包含"+searchKeyword.trim()+"的字卡";
        resultBox.appendChild(empty);
        return;
    }

    hits.forEach(function(hit){
        const item = document.createElement("button");
        item.className="searchItem";

        const wordSpan = document.createElement("span");
        wordSpan.textContent = hit.word;

        const groupSpan = document.createElement("span");
        groupSpan.className = "searchGroup";
        groupSpan.textContent = hit.name;

        item.appendChild(wordSpan);
        item.appendChild(groupSpan);
        item.addEventListener("click",function(event){
            event.stopPropagation();
            currentGroup = hit.name;
            highlightWord = hit.word;
            searchKeyword = "";
            document.getElementById("searchInput").value = "";
            runSearch();
            renderWordsEditor();
            setSearchOpen(false);//2.58 跳到卡片后收起搜索
        });
        resultBox.appendChild(item);
    });
}

//边打边搜
document.getElementById("searchInput").addEventListener("input",function(){
    searchKeyword = this.value;
    runSearch();
});

//2.58 搜索按钮：同一颗按钮切换图标——search 展开、search-x 收起
function setSearchIcon(name){
    const btn = document.getElementById("searchToggleBtn");
    const span = btn.querySelector("[data-icon]");
    if(!span || span.getAttribute("data-icon") === name) return;
    span.setAttribute("data-icon", name);
    span.removeAttribute("data-icon-filled");//换键后要重新填一次 svg
    hydrateIcons(btn);
    btn.classList.toggle("searching", name === "search-x");//红色只在 search-x 时出现
    btn.setAttribute("aria-label", name === "search-x" ? "收起搜索" : "搜索字卡");
    btn.title = name === "search-x" ? "收起搜索" : "搜索字卡";
}

//2.58 搜索框按需展开：默认收起不占位置，展开时聚焦输入框
function setSearchOpen(open){
    const area = document.getElementById("searchArea");
    if(open){
        area.classList.add("show");
        setSearchIcon("search-x");//图标原地变成红色 search-x
        setTimeout(function(){
            document.getElementById("searchInput").focus();//展开后直接可打字
        },0);
        return;
    }
    area.classList.remove("show");
    setSearchIcon("search");//还原成放大镜
    //收起时统一清掉关键词：筛选取消、完整列表恢复
    searchKeyword = "";
    document.getElementById("searchInput").value = "";
    runSearch();
}

//点搜索按钮：开 / 关都是这一颗按钮自己
document.getElementById("searchToggleBtn").addEventListener("click",function(event){
    event.stopPropagation();
    setSearchOpen(!document.getElementById("searchArea").classList.contains("show"));
});

//点空白或操作字卡卡片时收起；搜索框与搜索按钮自己的点击不算
document.addEventListener("click",function(event){
    const area = document.getElementById("searchArea");
    if(!area.classList.contains("show")) return;
    if(event.target.closest("#searchArea")) return;
    if(event.target.closest("#searchToggleBtn")) return;
    setSearchOpen(false);
});


//判断某类型里是是否已经有这张字卡
function isWordExistInType(word,type){
        return wordGroups.some(function(g){
            return (g.type || "wordCard") === type && g.words.indexOf(word)!== -1;
    });
}

//判断一个字卡是否全局存在
function isWordExist(word){
    return groupsOfCurrentType().some(function(g){
        return g.words.indexOf(word)!== -1;
    });
}
//把一个分组里的重复字卡去除，留下先出现的
function dedupeWordGroups(list){
    const seen = new Set();
    const result = [];
    list.forEach(function(group){
        const groupType = group.type || "wordCard";
        const cleanWord = [];
        group.words.forEach(function(word){
            const key = groupType + "\u0000" + word;
            if(!seen.has(key)){
                seen.add(key);
                cleanWord.push(word);
        }
    });
    result.push({name:group.name,words:cleanWord,type:group.type});
});
return result;
}
//打开弹窗
function openCardModal(){
    document.getElementById("cardTitleInput").value = "";
    //弹窗文案跟着当前类型走（字卡 / 词典拼句 / …）
    document.getElementById("cardModalTitle").textContent = "新增" + currentTypeName();
    document.getElementById("cardTitleInput").placeholder = "每行一条" + currentTypeName() + "，回车换行";
    
    const select = document.getElementById("cardGroupSelect");
    select.innerHTML = "";
    groupsOfCurrentType().forEach(function(group){
        const option = document.createElement("option");
        option.value = group.name;
        option.textContent = group.name;
        select.appendChild(option);
    });
    select.value = "未分组";//默认未分组
    
    document.getElementById("cardModal").classList.add("show");
    document.getElementById("cardTitleInput").focus();
}
//关闭弹窗
function closeCardModal(){
    document.getElementById("cardModal").classList.remove("show");
}

//移动字卡
let movingWord = "";//正在移动的字卡
let movingFrom = "";//正在从哪个分组移动字卡

function openMoveModal(word,fromGroupName){
    movingWord = word;
    movingFrom = fromGroupName;
    batchMoveWords = [];
    batchMoveFrom = "";
    document.getElementById("moveModalTitle").textContent = "分组" + currentTypeName();
    document.getElementById("moveCardName").textContent = currentTypeName()+"："+word;
    document.getElementById("newGroupNameInput").value = "";////每次打开清空“新分组”输入框

    const select = document.getElementById("moveGroupSelect");
    select.innerHTML = "";
    groupsOfCurrentType().forEach(function(group){
        const option = document.createElement("option");
        option.value = group.name;
        option.textContent = group.name;
        select.appendChild(option);
    });
    select.value = "未分组";//默认未分组，把字卡收回总部
    document.getElementById("moveModal").classList.add("show");
}
function closeMoveModal(){
    document.getElementById("moveModal").classList.remove("show");
    batchMoveWords = [];
    batchMoveFrom = "";
}
document.getElementById("moveCancelBtn").addEventListener("click",function(){
    closeMoveModal();
});
document.getElementById("moveConfirmBtn").addEventListener("click",async function(){
    const newName = document.getElementById("newGroupNameInput").value.trim();
    //填了新名字就以新名字为准，没填就用下拉里的
    const targetName = newName !==""?newName:document.getElementById("moveGroupSelect").value;
    
    if(batchMoveWords.length > 0){
        if(newName !== "" && findGroupByName(newName)){
            alert("分组重复");
            return;
        }
        if(targetName === batchMoveFrom){
            alert("目标分组与当前分组相同");
            return;
        }
        let toGroup = findGroupByName(targetName);
        if(!toGroup){
            toGroup = {name:targetName,words:[],type:currentCollectionType};
            wordGroups.push(toGroup);
        }
        const fromGroup = findGroupByName(batchMoveFrom);
        batchMoveWords.forEach(function(word){
            const pos = fromGroup.words.indexOf(word);
            if(pos === -1){
                return;
            }
            if(toGroup.words.indexOf(word) !== -1){
                alert("目标分组里已有这张字卡");
                return;
            }
            fromGroup.words.splice(pos,1);//从原分组移除
            toGroup.words.push(word);//加入目标分组
        });
        pickedWords = [];
        await saveData("collections", "all", wordGroups);
        closeMoveModal();
        currentGroup = toGroup.name;
        renderWordsEditor();
        return;
    }

    if(targetName === movingFrom){
        alert("这张字卡已经在这个分组里了");
        return;
    }
    //输入的新名字和已有分组重复，提示并取消
    if(newName !== "" && findGroupByName(newName)){
        alert("分组重复");
        return;
    }
    let toGroup = findGroupByName(targetName);
//目标分组里已有同一张字卡，提示并取消
    if(toGroup && toGroup.words.indexOf(movingWord) !== -1){
        alert("目标分组里已有这张字卡");
        return;
    }
    if (!toGroup){//名字不存在，新建分组
        toGroup = {name:targetName,words:[],type:currentCollectionType};
        wordGroups.push(toGroup);
    }
    const fromGroup = findGroupByName(movingFrom);
    const pos = fromGroup.words.indexOf(movingWord);
    if(pos !== -1){
        fromGroup.words.splice(pos,1);//从原分组移除
    }
        toGroup.words.push(movingWord);//加入目标分组
        
        await saveData("collections", "all", wordGroups);
        closeMoveModal();
        currentGroup = toGroup.name;
        renderWordsEditor();
    });
    
//按行拆分，每行算一张字卡
document.getElementById("modalSaveBtn").addEventListener("click",async function(){
    const text = document.getElementById("cardTitleInput").value;
    const lines = text.split("\n");
    const groupName = document.getElementById("cardGroupSelect").value;
    const group = findGroupByName(groupName);

    let addedCount = 0;
    let skipCount = 0;
    lines.forEach(function(line){
        const word = line.trim();
        if(word === ""){
            return;
        }
        if(isWordExist(word)){
            skipCount++;
            return;
        }
        group.words.push(word);
        addedCount++;
    });
    if(addedCount === 0){
        alert("没有新增"+currentTypeName()+"(空行、重复已跳过)");
        return;
    }
    await saveData("collections", "all", wordGroups);
    closeCardModal();
    currentGroup = group.name;
    renderWordsEditor();
    if(skipCount > 0){
        alert("已添加"+addedCount+"条字卡,已跳过"+skipCount+"条字卡");
    }
});
document.getElementById("modalCancelBtn").addEventListener("click",function(){
    closeCardModal();
});
//顶栏新增按钮打开弹窗
document.getElementById("newCardBtn").addEventListener("click",function(){
    openCardModal();
});
document.getElementById("newGroupBtn").addEventListener("click",async function(){
    const name = prompt("请输入分组名称");
    if(name === null)return;
    const trimmed = name.trim();
    if(trimmed === "")return;
    if(trimmed === "未分组"){
        alert("未分组不能新增");
        return;
    }
    if(findGroupByName(trimmed)){
        alert("分组重复");
        return;
    }
        wordGroups.push({name:trimmed,words:[],type:currentCollectionType});
        currentGroup = trimmed;
        await saveData("collections", "all", wordGroups);
        renderWordsEditor();
});
//分组管理面板
function closeGroupsPanel(){
    document.getElementById("groupPanelModal").classList.remove("show");
    batchMoveWords = [];
    batchMoveFrom = "";
}
    //点击展开键，出现面板
    document.getElementById("groupPanelBtn").addEventListener("click",function(){
        renderGroupPanelRow();
        document.getElementById("groupPanelModal").classList.add("show");
    });
    //关闭面板
    document.getElementById("groupPanelCloseBtn").addEventListener("click",function(){
        closeGroupsPanel();
    });

//把当前类型的分组变成面板里的一行：组名+上移+下移+改名+删除
function renderGroupPanelRow(){
    const box = document.getElementById("groupPanelRows");
    box.innerHTML = "";
    const list = groupsOfCurrentType();//只看当前类型
    list.forEach(function(group,index){
        const row = document.createElement("div")
        row.className = "groupRow";

        //点组名=切换到这个分组，并且关掉面板
        const nameBtn = document.createElement("button");
        nameBtn.className = "groupRowName";
        nameBtn.textContent = group.name;
        if(group.name === currentGroup){
            nameBtn.classList.add("active");
        }
        nameBtn.addEventListener("click",function(){
            currentGroup = group.name;
            renderWordsEditor();
            closeGroupsPanel();
        });
        row.appendChild(nameBtn);
        
        if(group.name !== "未分组"){//未分组固定第一
            const upBtn = document.createElement("button");
            upBtn.className = "groupMiniBtn iconOnlyBtn";
            upBtn.dataset.icon = "arrow-up";//图标由 hydrateIcons 填充
            upBtn.setAttribute("aria-label", "上移");
            upBtn.title = "上移";
            if(index <= 1){//前面是未分组，不能上移
                upBtn.disabled = true;
            }
            upBtn.addEventListener("click",async function(){
                await moveGroup(group,-1)
            });
            row.appendChild(upBtn);

            const downBtn = document.createElement("button");
            downBtn.className = "groupMiniBtn iconOnlyBtn";
            downBtn.dataset.icon = "arrow-down";
            downBtn.setAttribute("aria-label", "下移");
            downBtn.title = "下移";
            if(index >= list.length - 1){//本类型最后一个
                downBtn.disabled = true;
            }
            downBtn.addEventListener("click",async function(){
                await moveGroup(group,1)
            });
            row.appendChild(downBtn);

            const renameBtn = document.createElement("button");
            renameBtn.className = "groupMiniBtn iconOnlyBtn";
            renameBtn.dataset.icon = "pen-line";
            renameBtn.setAttribute("aria-label", "改名");
            renameBtn.title = "改名";
            renameBtn.addEventListener("click",async function(){
                await renameGroups(group.name);
            });
            row.appendChild(renameBtn);

            const delBtn = document.createElement("button");
            delBtn.className = "groupMiniBtn danger";
            delBtn.textContent = "删除";
            delBtn.addEventListener("click",function(){
                openDeleteGroup(group.name);
            });
            row.appendChild(delBtn);
        }
        box.appendChild(row);
    });
    hydrateIcons(box);//面板里的上移/下移/改名图标
    checkIcons();//分组管理重绘后自检一次
}

//调整分组顺序：只在当前类型内换，未分组永远置顶
async function moveGroup(group,delta){
    const list = groupsOfCurrentType();
    const pos = list.indexOf(group);
    const targetPos = pos + delta;
    if(pos < 1 || targetPos < 1 || targetPos >= list.length){
        return;
    }
    const targetGroup = list[targetPos];
    const gi = wordGroups.indexOf(group);
    const ti = wordGroups.indexOf(targetGroup);
    wordGroups[gi] = targetGroup;
    wordGroups[ti] = group;
    await saveData("collections", "all", wordGroups);
    renderGroupBar();
    renderGroupPanelRow();
}

//重命名：只改一个分组
async function renameGroups(oldName){
    const group = findGroupByName(oldName);
    if (!group){
        return;
    }
    const input = prompt("请输入新分组名称");
    if(input === null){
        return;
    }
    const trimmed = input.trim();
    if(trimmed === ""||trimmed === oldName){
        return;
    }
    if(trimmed === "未分组"){
        alert("不能改名为未分组");
        return;
    }
    if(groupsOfCurrentType().some(function(g){
        return g.name === trimmed;
    })){
        alert("分组重复");
        return;
    }
    group.name = trimmed;
    if(currentGroup === oldName){
        currentGroup = trimmed;
    }
    await saveData("collections", "all", wordGroups);
    renderWordsEditor();
    renderGroupPanelRow();
}

//删除分组
let deletingGroupName = "";

function openDeleteGroup(name){
    deletingGroupName = name;
    const typeName = currentTypeName();
    document.getElementById("deleteGroupText").textContent = "分组" + name;
    document.getElementById("deleteGroupHint").textContent = "组内还有"+typeName+"，请选择如何处理";
    document.getElementById("deleteGroupAllBtn").textContent = "删除分组及组内所有"+typeName;
    document.getElementById("deleteGroupKeepBtn").textContent = "只删除分组、"+typeName+"并入未分组";
    document.getElementById("deleteGroupModal").classList.add("show");
   }
   function closeDeleteGroup(){
    document.getElementById("deleteGroupModal").classList.remove("show");
    deletingGroupName = "";
   }

//分组与组内字卡一起删除
document.getElementById("deleteGroupAllBtn").addEventListener("click",async function(){
    const group = findGroupByName(deletingGroupName);
    if (!group){
        closeDeleteGroup();
        return;
    }
    //按对象反查它在总库的位置再删
    const groupPos = wordGroups.indexOf(group);
    if(groupPos !== -1){
        wordGroups.splice(groupPos,1);
    }
    if(currentGroup === deletingGroupName){
        currentGroup = "未分组";
    }
    await saveData("collections", "all", wordGroups);
    closeDeleteGroup();
    renderWordsEditor();
    renderGroupPanelRow();
});

//选项二：只删除分组，字卡并入未分组
document.getElementById("deleteGroupKeepBtn").addEventListener("click",async function(){
    const group = findGroupByName(deletingGroupName);//只在当前类型里找
    if(!group){
        closeDeleteGroup();
        return;
    }
    const groupType = group.type || "wordCard";
    const ungrouped = wordGroups.find(function(g){
        return g.name === "未分组" && (g.type || "wordCard") === groupType;
    });
    if(ungrouped){
        group.words.forEach(function(word){
            if(ungrouped.words.indexOf(word) === -1){
                ungrouped.words.push(word);
            }
        });
    }
    //字卡已并入未分组，这个分组本身也要删掉
    wordGroups.splice(wordGroups.indexOf(group),1);
    if(currentGroup === deletingGroupName){
        currentGroup = "未分组";
    }
    await saveData("collections", "all", wordGroups);
    closeDeleteGroup();
    renderWordsEditor();
    renderGroupPanelRow();
});
    //选项三：取消
    document.getElementById("deleteGroupCancelBtn").addEventListener("click",function(){
        closeDeleteGroup();
    });
    //词库类型表
    //key:分组类型,value:分组对象
    const COLLECTION_TYPES = {
        wordCard:{name:"字卡", ready:true},
        dictWord:{name:"词典拼句",ready:false},
        patTap:{name:"拍一拍",ready:false},
        sticker:{name:"表情包",ready:false},
    };
    let currentCollectionType = "wordCard";

//当前类型的中文名：界面文案统一从这里取，避免把“字卡”写死
function currentTypeName(){
    return COLLECTION_TYPES[currentCollectionType].name;
}

//给每个组补类型，保证words一定是数组；原地改，保留其他未知的字段
function ensureGroupTypes(list){
    list.forEach(function(group){
        if(!group.type){
            group.type = "wordCard";
        }
        if(!Array.isArray(group.words)){
            group.words = [];
        }
    });
    return list;
}

//保证每个有数据的类型都有一个“未分组”，并排在该类型最前面
function normalizeUngroupedGroups(list){
    const result = [];
    Object.keys(COLLECTION_TYPES).forEach(function(typeKey){
        const groupsOfType = list.filter(function(g){
            return (g.type || "wordCard") === typeKey;
        });
        if(groupsOfType.length === 0){
            return;//这个类型还没有数据，先不造空组
        }
        const ungrouped = groupsOfType.find(function(g){
            return g.name === "未分组";
        });
        result.push(ungrouped || {name:"未分组",words:[],type:typeKey});
        groupsOfType.forEach(function(g){
            if(g.name !== "未分组"){
                result.push(g);
            }
        });
    });
    //兜底：不认识类型的组原样放到最后，别丢
    list.forEach(function(g){
        const t = g.type || "wordCard";
        if(!COLLECTION_TYPES[t]){
            result.push(g);
        }
    });
    return result;
}

//确保某个类型有且只有一个“未分组”：缺了就补上、排到该类型最前，并写库
async function ensureUngroupedForType(typeKey){
    const exists = wordGroups.some(function(g){
        return g.name === "未分组" && (g.type || "wordCard") === typeKey;
    });
    if(exists){
        return;
    }
    wordGroups.push({name:"未分组",words:[],type:typeKey});
    wordGroups = normalizeUngroupedGroups(wordGroups);//合并现有分组，不重复、不丢字卡
    await saveData("collections", "all", wordGroups);
}
//当前类型的所有组：老数据没有type的按字卡算
function groupsOfCurrentType(){
    return wordGroups.filter(function(g){
        return (g.type || "wordCard") === currentCollectionType;
    });
}
//按名字在当前类型里找组，找不到返回undefined
function findGroupByName(name){
    return wordGroups.find(function(g){
        return g.name === name && (g.type || "wordCard") === currentCollectionType;
    });
}
